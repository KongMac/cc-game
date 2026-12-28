#!/usr/bin/env python3
"""
Studio-Quality Multi-Speaker Microsoft Edge Neural TTS MP3 Generator (v20)

Extracts all listening tracks from:
  1. src/data/listeningSpeakingExamBank.ts  (LISTENING_EXAM_PACKS -> pack.id)
  2. src/data/unitFullMissionEngine.ts      (SECTOR_LISTENING_SUPPLEMENTS -> item.id)
  3. src/data/haidianExam.ts                (HAIDIAN_LISTENING_MISSIONS -> m.id & m.id-mono)
  4. src/data/listeningSignalCatcher.ts     (24 sc-01..sc-24 drills, when present)

For each track:
  - Synthesizes every turn asynchronously via Microsoft Edge Neural TTS
    (multi-speaker US & UK male/female voices, Semaphore(6) + auto retry)
  - Trims edge silence on each turn WAV (24kHz mono PCM16) for crisp conversational pacing
  - Concatenates turns with exact 300ms pause and records sample-accurate [startSec, endSec]
  - Applies broadcast loudness normalization (loudnorm I=-16 TP=-1.5 LRA=11)
  - Encodes to compact 32kbps 24kHz mono MP3 in public/audio/listening/<trackId>.mp3
  - Verifies every MP3 via ffprobe and writes BOTH:
      * public/audio/listening/manifest.json
      * src/data/listeningAudioManifest.ts
"""

from __future__ import annotations

import argparse
import asyncio
import hashlib
import json
import os
import re
import subprocess
import sys
import tempfile
import wave
from pathlib import Path
from typing import Any

import edge_tts


REPO_ROOT = Path(__file__).resolve().parents[1]
OUT_AUDIO_DIR = REPO_ROOT / "public" / "audio" / "listening"
OUT_MANIFEST_JSON = OUT_AUDIO_DIR / "manifest.json"
OUT_MANIFEST_TS = REPO_ROOT / "src" / "data" / "listeningAudioManifest.ts"
CACHE_META_PATH = REPO_ROOT / "scratch" / "v20_tts_cache_index.json"

SAMPLE_RATE = 24000
PAUSE_MS = 300
PAUSE_SAMPLES = int(SAMPLE_RATE * PAUSE_MS / 1000)
CONCURRENCY = 6

VOICE_SETS = {
    "US_A": {"F": "en-US-AriaNeural", "M": "en-US-GuyNeural", "N": "en-US-AriaNeural"},
    "US_B": {"F": "en-US-JennyNeural", "M": "en-US-ChristopherNeural", "N": "en-US-GuyNeural"},
    "UK": {"F": "en-GB-SoniaNeural", "M": "en-GB-RyanNeural", "N": "en-GB-SoniaNeural"},
}

INLINE_SPEAKER_RE = re.compile(
    r"\b(Boy|Man|Dad|Father|Male|M|Girl|Woman|Mom|Mother|Female|F|Teacher|Coach|Narrator|N)\s*:\s*",
    re.IGNORECASE,
)


def parse_inline_audio_text(text: str) -> list[dict[str, str]]:
    """Splits inline 'Boy: ... Girl: ...' dialogue text into typed speaker turns."""
    matches = list(INLINE_SPEAKER_RE.finditer(text))
    if not matches:
        clean = " ".join(text.split()).strip()
        return [{"speaker": "N", "text": clean}] if clean else []

    turns: list[dict[str, str]] = []
    for idx, m in enumerate(matches):
        raw_role = m.group(1).lower()
        start = m.end()
        end = matches[idx + 1].start() if idx + 1 < len(matches) else len(text)
        utterance = " ".join(text[start:end].split()).strip()
        if not utterance:
            continue
        if raw_role in ("boy", "man", "dad", "father", "male", "m"):
            sp = "M"
        elif raw_role in ("girl", "woman", "mom", "mother", "female", "f"):
            sp = "F"
        else:
            sp = "N"
        turns.append({"speaker": sp, "text": utterance})
    return turns


def extract_unit_supplements() -> list[dict[str, Any]]:
    """Extracts the 18 SECTOR_LISTENING_SUPPLEMENTS items from unitFullMissionEngine.ts."""
    path = REPO_ROOT / "src" / "data" / "unitFullMissionEngine.ts"
    src = path.read_text(encoding="utf-8")
    m_start = src.find("const SECTOR_LISTENING_SUPPLEMENTS")
    if m_start < 0:
        return []
    m_end = src.find("const SECTOR_LISTENING_BANDS", m_start)
    block = src[m_start : m_end if m_end > 0 else m_start + 35000]

    # Match each item's id and audioTextEn (supports single-line or multi-line string literal)
    item_re = re.compile(
        r"id:\s*'(ulst-[a-z0-9-]+)'[\s\S]*?audioTextEn:\s*\n?\s*(['\"])((?:\\.|(?!\2).)*)\2",
        re.MULTILINE,
    )
    tracks: list[dict[str, Any]] = []
    for idx, m in enumerate(item_re.finditer(block)):
        tid = m.group(1)
        raw_text = m.group(3).replace("\\'", "'").replace('\\"', '"')
        turns = parse_inline_audio_text(raw_text)
        if not turns:
            continue
        # Mix ~70% US / ~30% UK across the 18 unit supplements
        accent = "UK" if (idx % 3 == 2) else "US"
        tracks.append({"id": tid, "accent": accent, "turns": turns, "source": "unitFullMissionEngine"})
    return tracks


def extract_ts_modules_via_vite() -> list[dict[str, Any]]:
    """Uses Vite SSR loader to extract exact listening packs, Haidian missions, and Signal Catcher drills."""
    node_script = r"""
import fs from "fs";
import { createServer } from "vite";

const server = await createServer({
  server: { middlewareMode: true },
  appType: "custom",
  logLevel: "silent",
});

try {
  const out = [];

  // 1. listeningSpeakingExamBank.ts (LISTENING_EXAM_PACKS)
  const lsMod = await server.ssrLoadModule("/src/data/listeningSpeakingExamBank.ts");
  const packs = lsMod.LISTENING_EXAM_PACKS || [];
  const getAnn = typeof lsMod.getPackListeningAnnotations === "function"
    ? lsMod.getPackListeningAnnotations
    : null;
  for (let i = 0; i < packs.length; i++) {
    const p = packs[i];
    const ann = getAnn ? getAnn(p.id) : null;
    const accent = ann && (ann.accent === "UK" || ann.accent === "US")
      ? ann.accent
      : (i % 3 === 1 ? "UK" : "US");
    out.push({
      id: p.id,
      accent,
      source: "listeningSpeakingExamBank",
      turns: (p.dialogueTurns || []).map((t) => ({
        speaker: t.speaker === "M" || t.speaker === "F" ? t.speaker : "N",
        text: String(t.text || "").trim(),
      })).filter((t) => t.text.length > 0),
    });
  }

  // 2. haidianExam.ts (HAIDIAN_LISTENING_MISSIONS: dialogue + monologueTurns)
  const hdMod = await server.ssrLoadModule("/src/data/haidianExam.ts");
  const missions = hdMod.HAIDIAN_LISTENING_MISSIONS || [];
  for (let i = 0; i < missions.length; i++) {
    const m = missions[i];
    const accent = i % 3 === 2 ? "UK" : "US";
    if (Array.isArray(m.dialogue) && m.dialogue.length > 0) {
      out.push({
        id: m.id,
        accent,
        source: "haidianExam",
        turns: m.dialogue.map((t) => ({
          speaker: t.speaker === "M" || t.speaker === "F" ? t.speaker : "N",
          text: String(t.text || "").trim(),
        })).filter((t) => t.text.length > 0),
      });
    }
    if (Array.isArray(m.monologueTurns) && m.monologueTurns.length > 0) {
      out.push({
        id: `${m.id}-mono`,
        accent: i % 2 === 1 ? "UK" : "US",
        source: "haidianExam_mono",
        turns: m.monologueTurns.map((t) => ({
          speaker: t.speaker === "M" || t.speaker === "F" ? t.speaker : "N",
          text: String(t.text || "").trim(),
        })).filter((t) => t.text.length > 0),
      });
    }
  }

  // 3. listeningSignalCatcher.ts (sc-01..sc-24, if landed on disk)
  if (fs.existsSync("src/data/listeningSignalCatcher.ts")) {
    const scMod = await server.ssrLoadModule("/src/data/listeningSignalCatcher.ts");
    const drills =
      scMod.LISTENING_SIGNAL_CATCHER_DRILLS ||
      scMod.SIGNAL_CATCHER_DRILLS ||
      Object.values(scMod).find((v) => Array.isArray(v) && v.length > 0 && v[0]?.dialogueTurns && String(v[0]?.id || "").startsWith("sc-")) ||
      [];
    for (let i = 0; i < drills.length; i++) {
      const d = drills[i];
      const accent = d.accent === "UK" ? "UK" : "US";
      out.push({
        id: d.id,
        accent,
        source: "listeningSignalCatcher",
        turns: (d.dialogueTurns || []).map((t) => ({
          speaker: t.speaker === "M" || t.speaker === "F" ? t.speaker : "N",
          text: String(t.text || "").trim(),
        })).filter((t) => t.text.length > 0),
      });
    }
  }

  process.stdout.write("__TRACKS_JSON__" + JSON.stringify(out));
} finally {
  await server.close();
}
"""
    proc = subprocess.run(
        ["node", "--input-type=module", "-e", node_script],
        cwd=str(REPO_ROOT),
        capture_output=True,
        text=True,
        check=True,
    )
    marker = "__TRACKS_JSON__"
    idx = proc.stdout.find(marker)
    if idx < 0:
        raise RuntimeError(f"Failed to parse Vite track dump:\nSTDOUT={proc.stdout}\nSTDERR={proc.stderr}")
    return json.loads(proc.stdout[idx + len(marker) :])


def pick_voice_map(track_id: str, accent: str) -> dict[str, str]:
    if accent == "UK":
        return VOICE_SETS["UK"]
    # Deterministic split between US_A (Aria/Guy) and US_B (Jenny/Christopher)
    h = int(hashlib.md5(track_id.encode("utf-8")).hexdigest()[:8], 16)
    return VOICE_SETS["US_A"] if (h % 2 == 0) else VOICE_SETS["US_B"]


def track_signature(track: dict[str, Any], voice_map: dict[str, str]) -> str:
    payload = {
        "id": track["id"],
        "accent": track["accent"],
        "turns": [
            {"speaker": t["speaker"], "voice": voice_map[t["speaker"]], "text": t["text"]}
            for t in track["turns"]
        ],
        "pause_ms": PAUSE_MS,
        "bitrate": "32k",
        "sr": SAMPLE_RATE,
        "v": 1,
    }
    return hashlib.sha256(json.dumps(payload, sort_keys=True).encode("utf-8")).hexdigest()[:16]


async def synth_turn_mp3(text: str, voice: str, out_mp3: Path) -> None:
    last_err: Exception | None = None
    for attempt in range(4):
        try:
            comm = edge_tts.Communicate(text, voice)
            await comm.save(str(out_mp3))
            if out_mp3.is_file() and out_mp3.stat().st_size > 200:
                return
            raise RuntimeError("Empty TTS output")
        except Exception as exc:
            last_err = exc
            await asyncio.sleep(0.8 * (attempt + 1))
    raise RuntimeError(f"edge_tts failed for voice={voice} text={text[:40]!r}: {last_err}")


def decode_and_trim_wav(src_mp3: Path, dst_wav: Path) -> float:
    """Decodes turn MP3 to 24kHz mono PCM16 WAV with gentle silence trim; returns exact seconds."""
    # Trim dead leading/trailing silence conservatively so speech starts/ends crisply
    af = (
        "silenceremove=start_periods=1:start_duration=0.02:start_threshold=-46dB,"
        "areverse,"
        "silenceremove=start_periods=1:start_duration=0.03:start_threshold=-46dB,"
        "areverse"
    )
    subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-loglevel",
            "error",
            "-i",
            str(src_mp3),
            "-af",
            af,
            "-ar",
            str(SAMPLE_RATE),
            "-ac",
            "1",
            "-c:a",
            "pcm_s16le",
            str(dst_wav),
        ],
        check=True,
    )
    with wave.open(str(dst_wav), "rb") as wf:
        nframes = wf.getnframes()
        rate = wf.getframerate()
    if nframes < int(SAMPLE_RATE * 0.15):
        # Fallback without silenceremove if a very quiet/short turn was over-trimmed
        subprocess.run(
            [
                "ffmpeg",
                "-y",
                "-loglevel",
                "error",
                "-i",
                str(src_mp3),
                "-ar",
                str(SAMPLE_RATE),
                "-ac",
                "1",
                "-c:a",
                "pcm_s16le",
                str(dst_wav),
            ],
            check=True,
        )
        with wave.open(str(dst_wav), "rb") as wf:
            nframes = wf.getnframes()
            rate = wf.getframerate()
    return nframes / float(rate)


def concat_and_encode_track(
    turn_wavs: list[tuple[dict[str, str], Path, float]],
    out_mp3: Path,
) -> tuple[list[dict[str, Any]], float]:
    """Concatenates PCM16 WAVs with exact 300ms silence gaps, normalizes loudness, encodes 32kbps MP3."""
    combined_wav = out_mp3.with_suffix(".tmp.wav")
    pause_bytes = b"\x00\x00" * PAUSE_SAMPLES
    timestamps: list[dict[str, Any]] = []
    cursor_sec = 0.0

    try:
        with wave.open(str(combined_wav), "wb") as out_wf:
            out_wf.setnchannels(1)
            out_wf.setsampwidth(2)
            out_wf.setframerate(SAMPLE_RATE)

            for idx, (turn, wav_path, dur_sec) in enumerate(turn_wavs):
                start_sec = round(cursor_sec, 3)
                end_sec = round(cursor_sec + dur_sec, 3)
                timestamps.append(
                    {
                        "index": idx,
                        "speaker": turn["speaker"],
                        "startSec": start_sec,
                        "endSec": end_sec,
                    }
                )
                with wave.open(str(wav_path), "rb") as in_wf:
                    out_wf.writeframes(in_wf.readframes(in_wf.getnframes()))
                cursor_sec += dur_sec
                if idx < len(turn_wavs) - 1:
                    out_wf.writeframes(pause_bytes)
                    cursor_sec += PAUSE_MS / 1000.0

        # Normalize to broadcast -16 LUFS and encode compact 32kbps 24kHz mono MP3
        subprocess.run(
            [
                "ffmpeg",
                "-y",
                "-loglevel",
                "error",
                "-i",
                str(combined_wav),
                "-af",
                "loudnorm=I=-16:TP=-1.5:LRA=11",
                "-c:a",
                "libmp3lame",
                "-b:a",
                "32k",
                "-ar",
                str(SAMPLE_RATE),
                "-ac",
                "1",
                "-write_xing",
                "1",
                str(out_mp3),
            ],
            check=True,
        )
    finally:
        if combined_wav.exists():
            combined_wav.unlink()

    probed_dur = probe_audio_duration(out_mp3)
    return timestamps, round(probed_dur, 3)


def probe_audio_duration(mp3_path: Path) -> float:
    out = subprocess.check_output(
        [
            "ffprobe",
            "-v",
            "error",
            "-show_entries",
            "format=duration",
            "-of",
            "default=noprint_wrappers=1:nokey=1",
            str(mp3_path),
        ],
        text=True,
    ).strip()
    dur = float(out)
    if not (dur > 0.2):
        raise RuntimeError(f"Invalid probed duration {dur} for {mp3_path}")
    return dur


async def build_one_track(
    track: dict[str, Any],
    sem: asyncio.Semaphore,
    cache_index: dict[str, Any],
    force: bool,
) -> tuple[dict[str, Any], bool]:
    tid = track["id"]
    accent = track["accent"]
    voice_map = pick_voice_map(tid, accent)
    sig = track_signature(track, voice_map)
    out_mp3 = OUT_AUDIO_DIR / f"{tid}.mp3"

    # Incremental reuse if exact text/voice signature and MP3 file are already valid
    cached = cache_index.get(tid)
    if not force and cached and cached.get("sig") == sig and out_mp3.is_file() and out_mp3.stat().st_size > 1000:
        return cached["entry"], False

    async with sem:
        with tempfile.TemporaryDirectory(prefix=f"tts_{tid}_") as tmp_dir_str:
            tmp_dir = Path(tmp_dir_str)
            turn_wavs: list[tuple[dict[str, str], Path, float]] = []
            voices_used: list[str] = []

            for idx, turn in enumerate(track["turns"]):
                voice = voice_map.get(turn["speaker"], voice_map["N"])
                if voice not in voices_used:
                    voices_used.append(voice)
                raw_mp3 = tmp_dir / f"turn_{idx:02d}.mp3"
                trim_wav = tmp_dir / f"turn_{idx:02d}.wav"
                await synth_turn_mp3(turn["text"], voice, raw_mp3)
                dur = await asyncio.to_thread(decode_and_trim_wav, raw_mp3, trim_wav)
                turn_wavs.append((turn, trim_wav, dur))

            timestamps, total_dur = await asyncio.to_thread(concat_and_encode_track, turn_wavs, out_mp3)

    # Clamp final turn endSec to exact probed duration if MP3 encoder padding shifts by a few ms
    if timestamps and timestamps[-1]["endSec"] > total_dur:
        timestamps[-1]["endSec"] = total_dur

    entry = {
        "id": tid,
        "url": f"audio/listening/{tid}.mp3",
        "durationSec": total_dur,
        "accent": accent,
        "voices": voices_used,
        "turns": timestamps,
    }
    cache_index[tid] = {"sig": sig, "entry": entry}
    return entry, True


def write_manifests(entries: list[dict[str, Any]]) -> None:
    manifest_map = {e["id"]: e for e in sorted(entries, key=lambda x: x["id"])}
    OUT_MANIFEST_JSON.write_text(
        json.dumps(manifest_map, indent=2, ensure_ascii=False) + "\n", encoding="utf-8"
    )

    lines: list[str] = [
        "// Auto-generated by scripts/generate_listening_mp3.py — DO NOT EDIT MANUALLY.",
        "// Studio-quality multi-speaker Microsoft Edge Neural TTS MP3 manifest with exact turn timestamps.",
        "",
        "export interface ListeningAudioTurnTimestamp {",
        "  index: number;",
        "  speaker: 'M' | 'F' | 'N';",
        "  startSec: number;",
        "  endSec: number;",
        "}",
        "",
        "export interface ListeningAudioManifestEntry {",
        "  id: string;",
        "  url: string;",
        "  durationSec: number;",
        "  accent: 'US' | 'UK';",
        "  voices: string[];",
        "  turns: ListeningAudioTurnTimestamp[];",
        "}",
        "",
        "export const LISTENING_AUDIO_MANIFEST: Record<string, ListeningAudioManifestEntry> = {",
    ]

    for tid, entry in manifest_map.items():
        voices_lit = ", ".join(f"'{v}'" for v in entry["voices"])
        lines.append(f"  '{tid}': {{")
        lines.append(f"    id: '{entry['id']}',")
        lines.append(f"    url: '{entry['url']}',")
        lines.append(f"    durationSec: {entry['durationSec']},")
        lines.append(f"    accent: '{entry['accent']}',")
        lines.append(f"    voices: [{voices_lit}],")
        lines.append("    turns: [")
        for t in entry["turns"]:
            lines.append(
                f"      {{ index: {t['index']}, speaker: '{t['speaker']}', "
                f"startSec: {t['startSec']}, endSec: {t['endSec']} }},"
            )
        lines.append("    ],")
        lines.append("  },")

    lines.extend(
        [
            "};",
            "",
            "/**",
            " * Resolves a trackId to its neural MP3 manifest entry.",
            " * Also resolves child question IDs cleanly to their parent pack MP3",
            " * (e.g., `ls-g7a-01-q2` -> `ls-g7a-01`, `lst-g7-c1` -> `lst-g7`, `lst-g7-n1` -> `lst-g7-mono`).",
            " */",
            "export function getListeningAudioEntry(trackId: string): ListeningAudioManifestEntry | null {",
            "  if (!trackId) return null;",
            "  const direct = LISTENING_AUDIO_MANIFEST[trackId];",
            "  if (direct) return direct;",
            "  const packMatch = /^(.+)-q\\d+$/.exec(trackId);",
            "  if (packMatch && LISTENING_AUDIO_MANIFEST[packMatch[1]]) {",
            "    return LISTENING_AUDIO_MANIFEST[packMatch[1]];",
            "  }",
            "  const hdNoteMatch = /^(lst-[a-z0-9]+)-n\\d+$/.exec(trackId);",
            "  if (hdNoteMatch && LISTENING_AUDIO_MANIFEST[`${hdNoteMatch[1]}-mono`]) {",
            "    return LISTENING_AUDIO_MANIFEST[`${hdNoteMatch[1]}-mono`];",
            "  }",
            "  const hdChoiceMatch = /^(lst-[a-z0-9]+)-[ca]\\d+$/.exec(trackId);",
            "  if (hdChoiceMatch && LISTENING_AUDIO_MANIFEST[hdChoiceMatch[1]]) {",
            "    return LISTENING_AUDIO_MANIFEST[hdChoiceMatch[1]];",
            "  }",
            "  return null;",
            "}",
            "",
        ]
    )

    OUT_MANIFEST_TS.write_text("\n".join(lines), encoding="utf-8")


async def run_all(force: bool) -> int:
    OUT_AUDIO_DIR.mkdir(parents=True, exist_ok=True)
    CACHE_META_PATH.parent.mkdir(parents=True, exist_ok=True)

    cache_index: dict[str, Any] = {}
    if CACHE_META_PATH.is_file() and not force:
        try:
            cache_index = json.loads(CACHE_META_PATH.read_text(encoding="utf-8"))
        except Exception:
            cache_index = {}

    vite_tracks = extract_ts_modules_via_vite()
    unit_tracks = extract_unit_supplements()

    # Deduplicate by track ID preserving order
    by_id: dict[str, dict[str, Any]] = {}
    for tr in vite_tracks + unit_tracks:
        if tr["id"] not in by_id and tr["turns"]:
            by_id[tr["id"]] = tr
    all_tracks = list(by_id.values())

    by_src: dict[str, int] = {}
    for tr in all_tracks:
        by_src[tr["source"]] = by_src.get(tr["source"], 0) + 1
    print(f"Discovered {len(all_tracks)} listening tracks: {by_src}", flush=True)

    sem = asyncio.Semaphore(CONCURRENCY)
    tasks = [build_one_track(tr, sem, cache_index, force) for tr in all_tracks]
    results = await asyncio.gather(*tasks)

    entries: list[dict[str, Any]] = []
    synthesized_count = 0
    reused_count = 0
    for entry, did_synth in results:
        entries.append(entry)
        if did_synth:
            synthesized_count += 1
        else:
            reused_count += 1

    # Save incremental cache index
    CACHE_META_PATH.write_text(json.dumps(cache_index, indent=2, ensure_ascii=False), encoding="utf-8")
    write_manifests(entries)

    # Full ffprobe integrity verification across ALL MP3 files in manifest
    total_bytes = 0
    min_kb = 1e9
    max_kb = 0.0
    us_count = 0
    uk_count = 0
    for e in entries:
        mp3_path = REPO_ROOT / "public" / e["url"]
        if not mp3_path.is_file():
            raise RuntimeError(f"Missing output MP3: {mp3_path}")
        sz = mp3_path.stat().st_size
        probe_audio_duration(mp3_path)
        total_bytes += sz
        kb = sz / 1024.0
        min_kb = min(min_kb, kb)
        max_kb = max(max_kb, kb)
        if e["accent"] == "UK":
            uk_count += 1
        else:
            us_count += 1

    print(
        f"NEURAL_MP3_ALL_OK | tracks={len(entries)} (new={synthesized_count}, cached={reused_count}) | "
        f"US={us_count} UK={uk_count} | total={total_bytes/1024:.1f}KB ({total_bytes/(1024*1024):.2f}MB) | "
        f"per_track={min_kb:.1f}..{max_kb:.1f}KB",
        flush=True,
    )
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description="Generate v20 multi-speaker Edge Neural TTS listening MP3s")
    parser.add_argument("--force", action="store_true", help="Force re-synthesis of all tracks")
    args = parser.parse_args()
    return asyncio.run(run_all(force=args.force))


if __name__ == "__main__":
    sys.exit(main())
