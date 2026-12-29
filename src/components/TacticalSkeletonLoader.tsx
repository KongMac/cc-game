import type { CSSProperties } from 'react';

export interface TacticalSkeletonLoaderProps {
  variant?: 'page' | 'stage3d' | 'modal' | 'starlight';
  label?: string;
  sublabel?: string;
}

const KEYFRAMES_CSS = `
@keyframes v22SkelSweep {
  0% { transform: translateX(-100%); }
  100% { transform: translateX(220%); }
}
@keyframes v22SkelReticle {
  0%, 100% { opacity: 0.65; }
  50% { opacity: 1; }
}
`;

function ShimmerBar({
  width = '100%',
  height = 12,
  radius = 6,
  isStarlight = false,
  style,
}: {
  width?: string | number;
  height?: number;
  radius?: number;
  isStarlight?: boolean;
  style?: CSSProperties;
}) {
  return (
    <div
      style={{
        position: 'relative',
        overflow: 'hidden',
        width,
        height,
        borderRadius: radius,
        background: isStarlight ? 'rgba(182, 132, 146, 0.14)' : 'rgba(255, 255, 255, 0.06)',
        ...style,
      }}
    >
      <div
        style={{
          position: 'absolute',
          inset: 0,
          width: '45%',
          background: isStarlight
            ? 'linear-gradient(90deg, transparent, rgba(200, 99, 130, 0.24), transparent)'
            : 'linear-gradient(90deg, transparent, rgba(226, 184, 107, 0.22), transparent)',
          animation: 'v22SkelSweep 1.35s ease-in-out infinite',
        }}
      />
    </div>
  );
}

function ReticleSvg({ accent }: { accent: string }) {
  return (
    <svg
      width={38}
      height={38}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      style={{ animation: 'v22SkelReticle 1.6s ease-in-out infinite', flexShrink: 0 }}
    >
      <circle cx="32" cy="32" r="24" stroke={accent} strokeOpacity="0.32" strokeWidth="1.5" />
      <circle cx="32" cy="32" r="14" stroke={accent} strokeWidth="2" />
      <path
        d="M32 6v10M32 48v10M6 32h10M48 32h10"
        stroke={accent}
        strokeWidth="2"
        strokeLinecap="round"
      />
      <circle cx="32" cy="32" r="3.5" fill={accent} />
    </svg>
  );
}

export function TacticalSkeletonLoader({
  variant = 'page',
  label,
  sublabel,
}: TacticalSkeletonLoaderProps) {
  const isStarlight = variant === 'starlight';
  const accent = isStarlight ? '#C86382' : '#E2B86B';
  const resolvedLabel =
    label ||
    (variant === 'stage3d'
      ? '3D 战术靶场加载中'
      : variant === 'modal'
        ? '模块数据同步中'
        : isStarlight
          ? '星穹手账空间就绪中'
          : 'APEX LEXICON · 苍穹终端同步中');
  const resolvedSublabel =
    sublabel || (isStarlight ? '暖光质感与学习进度载入中…' : '极速装载资源，请稍候…');

  if (variant === 'modal') {
    return (
      <div
        role="status"
        aria-live="polite"
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 9200,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 16,
          background: 'rgba(6, 9, 14, 0.84)',
          boxSizing: 'border-box',
        }}
      >
        <style>{KEYFRAMES_CSS}</style>
        <div
          style={{
            width: 'min(520px, 100%)',
            padding: '22px 20px',
            borderRadius: 14,
            background: '#11161F',
            border: '1px solid rgba(226, 184, 107, 0.24)',
            boxShadow: '0 24px 60px rgba(0, 0, 0, 0.72)',
            display: 'flex',
            flexDirection: 'column',
            gap: 14,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <ReticleSvg accent={accent} />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 }}>
              <div style={{ fontSize: 14, fontWeight: 800, color: '#F2F5FA', letterSpacing: '0.04em' }}>
                {resolvedLabel}
              </div>
              <div style={{ fontSize: 12, color: '#94A3B8' }}>{resolvedSublabel}</div>
            </div>
          </div>
          <ShimmerBar height={10} width="72%" />
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <ShimmerBar height={46} radius={10} />
            <ShimmerBar height={46} radius={10} />
            <ShimmerBar height={46} radius={10} />
            <ShimmerBar height={46} radius={10} />
          </div>
        </div>
      </div>
    );
  }

  if (variant === 'stage3d') {
    return (
      <div
        role="status"
        aria-live="polite"
        style={{
          position: 'relative',
          width: '100%',
          minHeight: 360,
          height: '100%',
          borderRadius: 12,
          overflow: 'hidden',
          background:
            'radial-gradient(circle at 50% 44%, rgba(226, 184, 107, 0.08) 0%, #0D131D 62%)',
          border: '1px solid rgba(255, 255, 255, 0.08)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 12,
          padding: 20,
          boxSizing: 'border-box',
        }}
      >
        <style>{KEYFRAMES_CSS}</style>
        <ReticleSvg accent={accent} />
        <div style={{ fontSize: 13.5, fontWeight: 800, color: '#E8EEF8', letterSpacing: '0.08em' }}>
          {resolvedLabel}
        </div>
        <div style={{ fontSize: 12, color: '#94A3B8' }}>{resolvedSublabel}</div>
        <ShimmerBar width={196} height={4} radius={999} style={{ marginTop: 4 }} />
      </div>
    );
  }

  // 'page' or 'starlight'
  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        minHeight: '100dvh',
        width: '100%',
        background: isStarlight
          ? 'linear-gradient(160deg, #FDF9F3 0%, #F4EAE3 100%)'
          : 'linear-gradient(170deg, #0F141D 0%, #0A0E15 100%)',
        color: isStarlight ? '#2B1E34' : '#EDF3FA',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
        boxSizing: 'border-box',
        gap: 16,
      }}
    >
      <style>{KEYFRAMES_CSS}</style>
      <div
        style={{
          width: 'min(480px, 100%)',
          padding: '22px 20px',
          borderRadius: 14,
          background: isStarlight ? 'rgba(255, 255, 255, 0.88)' : '#121822',
          border: isStarlight
            ? '1px solid rgba(200, 99, 130, 0.24)'
            : '1px solid rgba(226, 184, 107, 0.22)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 12,
        }}
      >
        <ReticleSvg accent={accent} />
        <div style={{ fontSize: 14.5, fontWeight: 800, letterSpacing: '0.08em' }}>
          {resolvedLabel}
        </div>
        <div
          style={{
            fontSize: 12,
            color: isStarlight ? '#7B6478' : '#94A3B8',
            textAlign: 'center',
          }}
        >
          {resolvedSublabel}
        </div>
        <ShimmerBar width="84%" height={4} radius={999} isStarlight={isStarlight} />
        <div
          style={{
            width: '100%',
            display: 'grid',
            gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
            gap: 8,
            marginTop: 4,
          }}
        >
          <ShimmerBar height={42} radius={8} isStarlight={isStarlight} />
          <ShimmerBar height={42} radius={8} isStarlight={isStarlight} />
          <ShimmerBar height={42} radius={8} isStarlight={isStarlight} />
        </div>
      </div>
    </div>
  );
}

export default TacticalSkeletonLoader;
