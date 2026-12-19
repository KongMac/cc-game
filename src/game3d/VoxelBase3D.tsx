import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { BASE_BUILDINGS } from '../data/gameCatalog';
import type { PlacedBuilding } from '../types/game';
import { createTargetLabelSprite, createVoxelBlockTexture } from './voxelTextures';

interface VoxelBase3DProps {
  baseGrid: PlacedBuilding[];
  selectedTile: number;
  onSelectTile: (tileIndex: number) => void;
}

const COLS = 6;
const ROWS = 4;
const TILE_GAP = 3.2;

function disposeObject3D(root: THREE.Object3D): void {
  const geos = new Set<THREE.BufferGeometry>();
  const mats = new Set<THREE.Material>();
  const texs = new Set<THREE.Texture>();
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.Line || obj instanceof THREE.Points) {
      if (obj.geometry) geos.add(obj.geometry);
    }
    if (
      obj instanceof THREE.Mesh ||
      obj instanceof THREE.Sprite ||
      obj instanceof THREE.Line ||
      obj instanceof THREE.Points
    ) {
      const matList = Array.isArray(obj.material) ? obj.material : obj.material ? [obj.material] : [];
      for (const m of matList) {
        if (!m || m.userData?.__sharedResource) continue;
        mats.add(m);
        for (const val of Object.values(m as unknown as Record<string, unknown>)) {
          if (val instanceof THREE.Texture && !val.userData?.__sharedResource) {
            texs.add(val);
          }
        }
      }
    }
  });
  for (const t of texs) t.dispose();
  for (const m of mats) m.dispose();
  for (const g of geos) g.dispose();
}

/**
 * Real Interactive 3D Three.js Tactical Voxel Base!
 * - 360° smooth orbit drag + wheel zoom
 * - Raycast click any 3D terrain block to select & build/upgrade multi-block 3D structures
 * - Animated floating enchanted book, pulsing redstone core, spinning 3D helicopter pad, glowing beacons!
 */
export function VoxelBase3D({ baseGrid, selectedTile, onSelectTile }: VoxelBase3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const onSelectRef = useRef(onSelectTile);
  useEffect(() => {
    onSelectRef.current = onSelectTile;
  }, [onSelectTile]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0d131a);
    scene.fog = new THREE.FogExp2(0x0d131a, 0.018);

    const camera = new THREE.PerspectiveCamera(
      46,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      160
    );

    const isTouchDevice =
      typeof window !== 'undefined' &&
      (window.matchMedia?.('(pointer: coarse)').matches || window.innerWidth <= 900);
    const isLowEndMobile =
      isTouchDevice &&
      ((navigator.hardwareConcurrency || 4) <= 4 || (window.devicePixelRatio || 1) >= 3);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isLowEndMobile,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isTouchDevice ? 1.5 : 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.shadowMap.enabled = !isLowEndMobile;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // Lighting
    scene.add(new THREE.HemisphereLight(0xbcd4ec, 0x16202a, 1.0));
    const sun = new THREE.DirectionalLight(0xffe1b0, 1.45);
    sun.position.set(16, 28, 18);
    sun.castShadow = !isLowEndMobile;
    sun.shadow.mapSize.width = isTouchDevice ? 512 : 1024;
    sun.shadow.mapSize.height = isTouchDevice ? 512 : 1024;
    scene.add(sun);

    // Textures
    const texGrass = createVoxelBlockTexture('#274031', '#355943', 'grass');
    const texStone = createVoxelBlockTexture('#3a434d', '#4f5b69', 'stone');
    const texIron = createVoxelBlockTexture('#64748b', '#94a3b8', 'metal');
    const texGold = createVoxelBlockTexture('#b47b14', '#eab308', 'gold');
    const texHeli = createVoxelBlockTexture('#0f3d2e', '#2dd48a', 'emerald');

    // Floating Voxel Island Foundation
    const islandW = COLS * TILE_GAP + 2.4;
    const islandD = ROWS * TILE_GAP + 2.4;
    const bedrock = new THREE.Mesh(
      new THREE.BoxGeometry(islandW, 2.2, islandD),
      new THREE.MeshStandardMaterial({ map: texStone, roughness: 0.9 })
    );
    bedrock.position.set(0, -1.6, 0);
    bedrock.receiveShadow = true;
    scene.add(bedrock);

    // Decorative floating side voxel islets for sky-island atmosphere
    const decoCoords: [number, number, number, number][] = [
      [-15, -2.5, -10, 3.2],
      [16, -3.2, -9, 2.6],
      [-14, -2.0, 11, 2.4],
      [15, -2.4, 10, 3.0],
    ];
    decoCoords.forEach(([x, y, z, s]) => {
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(s, s * 0.7, s),
        new THREE.MeshStandardMaterial({ map: texStone, roughness: 0.95 })
      );
      m.position.set(x, y, z);
      scene.add(m);
    });

    const placedMap = new Map(baseGrid.map((b) => [b.tileIndex, b]));
    const clickableTiles: THREE.Mesh[] = [];
    const animatedParts: { obj: THREE.Object3D; mode: 'spin' | 'bob' | 'pulse'; baseY: number }[] = [];

    for (let idx = 0; idx < COLS * ROWS; idx++) {
      const col = idx % COLS;
      const row = Math.floor(idx / COLS);
      const wx = (col - (COLS - 1) / 2) * TILE_GAP;
      const wz = (row - (ROWS - 1) / 2) * TILE_GAP;
      const isSelected = idx === selectedTile;
      const placed = placedMap.get(idx);

      // Terrain Block Tile
      const tileMesh = new THREE.Mesh(
        new THREE.BoxGeometry(2.85, 0.6, 2.85),
        new THREE.MeshStandardMaterial({
          map: placed ? texStone : texGrass,
          emissive: isSelected ? 0xe5a93c : 0x000000,
          emissiveIntensity: isSelected ? 0.35 : 0,
          roughness: 0.85,
        })
      );
      tileMesh.position.set(wx, -0.2, wz);
      tileMesh.receiveShadow = true;
      tileMesh.castShadow = true;
      tileMesh.userData = { tileIndex: idx };
      scene.add(tileMesh);
      clickableTiles.push(tileMesh);

      if (isSelected) {
        const ring = new THREE.Mesh(
          new THREE.BoxGeometry(3.0, 0.68, 3.0),
          new THREE.MeshBasicMaterial({ color: 0xfacc15, wireframe: true })
        );
        ring.position.set(wx, -0.18, wz);
        scene.add(ring);
      }

      if (!placed) continue;

      const def = BASE_BUILDINGS.find((b) => b.id === placed.buildingId);
      const lvl = placed.level;
      const bGrp = new THREE.Group();
      bGrp.position.set(wx, 0.1, wz);

      if (placed.buildingId === 'watchtower') {
        const towerH = 1.8 + lvl * 0.75;
        const shaft = new THREE.Mesh(
          new THREE.BoxGeometry(1.4, towerH, 1.4),
          new THREE.MeshStandardMaterial({ map: texStone, roughness: 0.8 })
        );
        shaft.position.y = towerH / 2;
        shaft.castShadow = true;
        bGrp.add(shaft);

        const deck = new THREE.Mesh(
          new THREE.BoxGeometry(2.15, 0.45, 2.15),
          new THREE.MeshStandardMaterial({ map: texIron, metalness: 0.5 })
        );
        deck.position.y = towerH + 0.22;
        bGrp.add(deck);

        const beacon = new THREE.Mesh(
          new THREE.BoxGeometry(0.65, 0.65, 0.65),
          new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xe5a93c, emissiveIntensity: 0.9 })
        );
        beacon.position.y = towerH + 0.9;
        bGrp.add(beacon);
        animatedParts.push({ obj: beacon, mode: 'spin', baseY: beacon.position.y });
      } else if (placed.buildingId === 'enchant_table') {
        const obsidian = new THREE.Mesh(
          new THREE.BoxGeometry(1.9, 1.0, 1.9),
          new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.5 })
        );
        obsidian.position.y = 0.5;
        bGrp.add(obsidian);

        const lapisTop = new THREE.Mesh(
          new THREE.BoxGeometry(1.5, 0.25, 1.5),
          new THREE.MeshStandardMaterial({ color: 0x0284c7, emissive: 0x38bdf8, emissiveIntensity: 0.65 })
        );
        lapisTop.position.y = 1.1;
        bGrp.add(lapisTop);

        const book = new THREE.Mesh(
          new THREE.BoxGeometry(0.9, 0.22, 0.65),
          new THREE.MeshStandardMaterial({ map: texGold, emissive: 0xfacc15, emissiveIntensity: 0.5 })
        );
        book.position.y = 1.9 + lvl * 0.12;
        book.rotation.z = 0.25;
        bGrp.add(book);
        animatedParts.push({ obj: book, mode: 'bob', baseY: book.position.y });
      } else if (placed.buildingId === 'redstone_lab') {
        const body = new THREE.Mesh(
          new THREE.BoxGeometry(2.0, 1.2 + lvl * 0.35, 2.0),
          new THREE.MeshStandardMaterial({ map: texIron, metalness: 0.65, roughness: 0.4 })
        );
        body.position.y = (1.2 + lvl * 0.35) / 2;
        bGrp.add(body);

        const core = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.55, 0),
          new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xf43f5e, emissiveIntensity: 1.0 })
        );
        core.position.y = 1.6 + lvl * 0.38;
        bGrp.add(core);
        animatedParts.push({ obj: core, mode: 'spin', baseY: core.position.y });
      } else if (placed.buildingId === 'armor_forge') {
        const forge = new THREE.Mesh(
          new THREE.BoxGeometry(2.1, 1.4 + lvl * 0.28, 1.9),
          new THREE.MeshStandardMaterial({ map: texStone, roughness: 0.85 })
        );
        forge.position.y = (1.4 + lvl * 0.28) / 2;
        bGrp.add(forge);

        const lava = new THREE.Mesh(
          new THREE.BoxGeometry(1.1, 0.7, 0.2),
          new THREE.MeshBasicMaterial({ color: 0x2dd48a })
        );
        lava.position.set(0, 0.7, 0.98);
        bGrp.add(lava);

        const chimney = new THREE.Mesh(
          new THREE.BoxGeometry(0.65, 1.2, 0.65),
          new THREE.MeshStandardMaterial({ map: texIron })
        );
        chimney.position.set(0.5, 1.8 + lvl * 0.28, -0.4);
        bGrp.add(chimney);
      } else if (placed.buildingId === 'helipad') {
        const pad = new THREE.Mesh(
          new THREE.BoxGeometry(2.5, 0.35, 2.5),
          new THREE.MeshStandardMaterial({ map: texHeli, emissive: 0x0b4f38, emissiveIntensity: 0.6 })
        );
        pad.position.y = 0.18;
        bGrp.add(pad);

        // Mini 3D Helicopter parked on pad!
        const miniHeli = new THREE.Group();
        const hBody = new THREE.Mesh(
          new THREE.BoxGeometry(0.8, 0.55, 1.5),
          new THREE.MeshStandardMaterial({ color: 0x22d3ee, metalness: 0.5, roughness: 0.35 })
        );
        miniHeli.add(hBody);
        const hRotor = new THREE.Mesh(
          new THREE.BoxGeometry(2.1, 0.06, 0.16),
          new THREE.MeshStandardMaterial({ color: 0x0f172a })
        );
        hRotor.position.y = 0.42;
        miniHeli.add(hRotor);
        miniHeli.position.y = 0.75;
        bGrp.add(miniHeli);
        animatedParts.push({ obj: hRotor, mode: 'spin', baseY: hRotor.position.y });
      } else {
        // Rank Glory Monument
        const obeliskH = 2.0 + lvl * 0.65;
        const pillar = new THREE.Mesh(
          new THREE.BoxGeometry(1.1, obeliskH, 1.1),
          new THREE.MeshStandardMaterial({ map: texGold, metalness: 0.7, roughness: 0.25 })
        );
        pillar.position.y = obeliskH / 2;
        bGrp.add(pillar);

        const crown = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.62, 0),
          new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0xf43f5e, emissiveIntensity: 0.9 })
        );
        crown.position.y = obeliskH + 0.75;
        bGrp.add(crown);
        animatedParts.push({ obj: crown, mode: 'bob', baseY: crown.position.y });
      }

      if (def) {
        const sprite = createTargetLabelSprite(`${def.name} Lv.${lvl}`, undefined, def.color);
        sprite.position.y = 3.6 + lvl * 0.45;
        sprite.scale.set(3.0, 0.85, 1);
        bGrp.add(sprite);
      }

      scene.add(bGrp);
    }

    // Orbit Camera Controls (Mouse Drag + Touch Drag + Wheel Zoom)
    let theta = Math.PI * 0.22;
    let phi = 0.88;
    let radius = 21;
    let dragging = false;
    let moved = false;
    let lastX = 0;
    let lastY = 0;

    const updateCamera = () => {
      camera.position.set(
        radius * Math.sin(phi) * Math.sin(theta),
        radius * Math.cos(phi),
        radius * Math.sin(phi) * Math.cos(theta)
      );
      camera.lookAt(0, 0.8, 0);
    };
    updateCamera();

    const raycaster = new THREE.Raycaster();
    const pickNdc = new THREE.Vector2();
    const pickTileAt = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      const nx = ((clientX - rect.left) / rect.width) * 2 - 1;
      const ny = -((clientY - rect.top) / rect.height) * 2 + 1;
      pickNdc.set(nx, ny);
      raycaster.setFromCamera(pickNdc, camera);
      const hits = raycaster.intersectObjects(clickableTiles, false);
      if (hits.length > 0) {
        const idx = hits[0].object.userData.tileIndex as number;
        onSelectRef.current(idx);
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      dragging = true;
      moved = false;
      lastX = e.clientX;
      lastY = e.clientY;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      if (Math.abs(dx) + Math.abs(dy) > 4) moved = true;
      theta -= dx * 0.008;
      phi = Math.max(0.42, Math.min(1.32, phi - dy * 0.006));
      lastX = e.clientX;
      lastY = e.clientY;
      updateCamera();
    };
    const onPointerUp = (e: PointerEvent) => {
      if (dragging && !moved) {
        pickTileAt(e.clientX, e.clientY);
      }
      dragging = false;
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      radius = Math.max(12, Math.min(34, radius + e.deltaY * 0.015));
      updateCamera();
    };
    let lastPinchDist = 0;
    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        dragging = false;
        lastPinchDist = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY
        );
      }
    };
    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 2 && lastPinchDist > 0) {
        e.preventDefault();
        const dist = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY
        );
        radius = Math.max(12, Math.min(34, radius - (dist - lastPinchDist) * 0.05));
        lastPinchDist = dist;
        updateCamera();
      }
    };
    const onTouchEnd = () => {
      lastPinchDist = 0;
    };
    const onResize = () => {
      if (!container) return;
      camera.aspect = Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight);
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    };

    const dom = renderer.domElement;
    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerup', onPointerUp, { passive: true });
    dom.addEventListener('wheel', onWheel, { passive: false });
    dom.addEventListener('touchstart', onTouchStart, { passive: true });
    dom.addEventListener('touchmove', onTouchMove, { passive: false });
    dom.addEventListener('touchend', onTouchEnd, { passive: true });
    window.addEventListener('resize', onResize, { passive: true });

    let rafId = 0;
    let prevT = performance.now();
    let disposed = false;

    const animate = (now: number) => {
      if (disposed || document.hidden) {
        rafId = 0;
        return;
      }
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, (now - prevT) / 1000);
      prevT = now;

      if (!dragging) {
        theta += dt * 0.07; // Gentle cinematic orbit idle spin
        updateCamera();
      }
      for (const a of animatedParts) {
        if (a.mode === 'spin') a.obj.rotation.y += dt * 2.2;
        if (a.mode === 'bob') {
          a.obj.rotation.y += dt * 1.3;
          a.obj.position.y = a.baseY + Math.sin(now * 0.004) * 0.16;
        }
      }
      renderer.render(scene, camera);
    };

    const onVisibilityChange = () => {
      if (disposed) return;
      if (document.hidden) {
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
      } else if (!rafId) {
        prevT = performance.now();
        rafId = requestAnimationFrame(animate);
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    if (!document.hidden) {
      rafId = requestAnimationFrame(animate);
    }

    return () => {
      disposed = true;
      if (rafId) cancelAnimationFrame(rafId);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      dom.removeEventListener('wheel', onWheel);
      dom.removeEventListener('touchstart', onTouchStart);
      dom.removeEventListener('touchmove', onTouchMove);
      dom.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('resize', onResize);
      disposeObject3D(scene);
      texGrass.dispose();
      texStone.dispose();
      texIron.dispose();
      texGold.dispose();
      texHeli.dispose();
      renderer.dispose();
    };
  }, [baseGrid, selectedTile]);

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        height: 'clamp(290px, 46vh, 430px)',
        borderRadius: 12,
        overflow: 'hidden',
        border: '1px solid var(--border-strong)',
        touchAction: 'none',
      }}
    >
      <div ref={mountRef} style={{ width: '100%', height: '100%', cursor: 'grab', touchAction: 'none' }} />
      <div
        style={{
          position: 'absolute',
          left: 10,
          right: 10,
          bottom: 10,
          padding: '6px 10px',
          borderRadius: 7,
          background: 'rgba(11,15,20,0.82)',
          border: '1px solid var(--border-hairline)',
          fontSize: 11.5,
          color: 'var(--text-secondary)',
          pointerEvents: 'none',
        }}
      >
        3D 体素沙盒 · 单指拖拽 360° 旋转 · 双指捏合/滚轮缩放 · 点击任意地皮建造升级！
      </div>
    </div>
  );
}

