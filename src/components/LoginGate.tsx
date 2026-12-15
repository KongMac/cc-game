import { useState } from 'react';
import { Crosshair, KeyRound, ShieldCheck, Sparkles, User } from 'lucide-react';
import { SFX } from '../utils/sound';
import { PRESET_ACCOUNTS } from '../utils/storage';

interface LoginGateProps {
  onLogin: (accountId: string) => void;
}

export function LoginGate({ onLogin }: LoginGateProps) {
  const [username, setUsername] = useState('test');
  const [passcode, setPasscode] = useState('123456');
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanUser = username.trim().toLowerCase();
    const cleanPass = passcode.trim();
    if (!cleanUser) {
      setError('请输入特战代号 / 账号');
      return;
    }

    const preset = PRESET_ACCOUNTS.find((a) => a.username === cleanUser);
    if (preset && cleanPass !== preset.passcode) {
      setError(`通行码不正确（提示：${preset.username} 初始通行码为 ${preset.passcode}）`);
      SFX.damage();
      return;
    }

    SFX.extractSuccess();
    onLogin(cleanUser);
  };

  const quickEnter = (acc: string) => {
    SFX.extractSuccess();
    onLogin(acc);
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      <img
        src="./assets/tactical-valley.jpg"
        alt="Tactical Valley"
        style={{
          position: 'fixed',
          inset: 0,
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          filter: 'brightness(0.28) contrast(1.08)',
          zIndex: 0,
        }}
      />

      <div
        className="panel"
        style={{
          position: 'relative',
          zIndex: 2,
          width: '100%',
          maxWidth: 500,
          padding: 28,
          background: 'rgba(15, 20, 26, 0.94)',
          backdropFilter: 'blur(16px)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 20 }}>
          <img
            src="./assets/operator-avatar.jpg"
            alt="Operator"
            style={{
              width: 58,
              height: 58,
              borderRadius: 12,
              objectFit: 'cover',
              border: '1px solid var(--border-strong)',
            }}
          />
          <div>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--accent-amber)', letterSpacing: '0.08em' }}>
              DELTA LEXICON · OPERATOR ACCESS
            </div>
            <h1 style={{ fontSize: 24, marginTop: 2 }}>三角洲：词境突围</h1>
            <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
              干员身份核验 · 多账号独立存档
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div>
            <label
              htmlFor="login-username"
              style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: 5, marginBottom: 5 }}
            >
              <User size={13} /> 干员账号 / 代号
            </label>
            <input
              id="login-username"
              type="text"
              className="tactical-input"
              placeholder="输入账号（如 test 或 cc）"
              value={username}
              onChange={(e) => {
                setUsername(e.target.value);
                setError('');
              }}
              autoComplete="username"
            />
          </div>

          <div>
            <label
              htmlFor="login-passcode"
              style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: 5, marginBottom: 5 }}
            >
              <KeyRound size={13} /> 通行码
            </label>
            <input
              id="login-passcode"
              type="password"
              className="tactical-input"
              placeholder="输入通行码"
              value={passcode}
              onChange={(e) => {
                setPasscode(e.target.value);
                setError('');
              }}
              autoComplete="current-password"
            />
          </div>

          {error && (
            <div style={{ fontSize: 12.5, color: 'var(--accent-crimson)', fontWeight: 600 }}>
              {error}
            </div>
          )}

          <button id="btn-login-submit" type="submit" className="btn btn-primary btn-lg" style={{ marginTop: 4 }}>
            <Crosshair size={17} /> 接入作战终端
          </button>
        </form>

        <div style={{ marginTop: 20, paddingTop: 16, borderTop: '1px solid var(--border-hairline)' }}>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 10 }}>
            快捷通道（独立本地存档，互不干扰）：
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {PRESET_ACCOUNTS.map((acc) => (
              <button
                key={acc.username}
                id={`btn-quick-${acc.username}`}
                type="button"
                className="panel-inset"
                style={{
                  textAlign: 'left',
                  cursor: 'pointer',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 10,
                  borderColor: acc.isDemo ? 'rgba(229,169,60,0.4)' : 'var(--border-hairline)',
                }}
                onClick={() => quickEnter(acc.username)}
              >
                <div>
                  <div style={{ fontWeight: 700, fontSize: 13.5, display: 'flex', alignItems: 'center', gap: 6 }}>
                    {acc.isDemo ? <Sparkles size={14} color="var(--accent-amber)" /> : <ShieldCheck size={14} color="var(--accent-emerald)" />}
                    <span>{acc.displayName}</span>
                  </div>
                  <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 3 }}>
                    {acc.roleDesc}
                  </div>
                  <div style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--accent-cyan)', marginTop: 3 }}>
                    账号：{acc.username} / 通行码：{acc.passcode}
                  </div>
                </div>
                <span className={`tag ${acc.isDemo ? 'tag-amber' : 'tag-emerald'}`} style={{ flexShrink: 0 }}>
                  一键进入
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
