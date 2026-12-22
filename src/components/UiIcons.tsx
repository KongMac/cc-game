import type { ReactNode } from 'react';

export interface UiIconProps {
  size?: number;
  className?: string;
  color?: string;
  strokeWidth?: number;
}

function SvgIcon({
  size = 16,
  className,
  color,
  strokeWidth = 1.6,
  children,
}: UiIconProps & { children: ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color ?? 'currentColor'}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      style={{ flexShrink: 0, display: 'inline-block', verticalAlign: 'middle' }}
    >
      {children}
    </svg>
  );
}

/** Sharp faceted tactical bolt (replaces ⚡) */
export function IconBolt(props: UiIconProps) {
  return (
    <SvgIcon {...props}>
      <polygon points="13 2 4 14 11.5 14 10.5 22 20 10 12.5 10 13 2" />
    </SvgIcon>
  );
}

/** Precision 4-point star emblem + micro sparkle (replaces ✨ ✦ 🌟) */
export function IconStarlight(props: UiIconProps) {
  return (
    <SvgIcon {...props}>
      <path d="M12 2.5L14.3 9.7L21.5 12L14.3 14.3L12 21.5L9.7 14.3L2.5 12L9.7 9.7L12 2.5Z" />
      <circle cx="19" cy="5" r="1" fill="currentColor" stroke="none" />
    </SvgIcon>
  );
}

/** Minimalist streamlined orbital craft (replaces 🚀) */
export function IconRocketLaunch(props: UiIconProps) {
  return (
    <SvgIcon {...props}>
      <path d="M14.5 9.5L9.5 14.5" />
      <path d="M20 4C16 4.2 12.3 5.8 9.6 8.5L6.5 11.6L12.4 17.5L15.5 14.4C18.2 11.7 19.8 8 20 4Z" />
      <path d="M9.5 8.5L5.5 8.8L4 11.5L6.5 11.6" />
      <path d="M15.5 14.5L15.2 18.5L12.5 20L12.4 17.5" />
      <path d="M5 19L8 16" />
    </SvgIcon>
  );
}

/** Latitude/longitude precision globe (replaces 🌐) */
export function IconGlobe(props: UiIconProps) {
  return (
    <SvgIcon {...props}>
      <circle cx="12" cy="12" r="9.5" />
      <ellipse cx="12" cy="12" rx="4.2" ry="9.5" />
      <line x1="2.8" y1="9" x2="21.2" y2="9" />
      <line x1="2.8" y1="15" x2="21.2" y2="15" />
    </SvgIcon>
  );
}

/** Geometric hexagonal cipher key (replaces 🔑) */
export function IconKey(props: UiIconProps) {
  return (
    <SvgIcon {...props}>
      <polygon points="7.5 7 11 9 11 13 7.5 15 4 13 4 9 7.5 7" />
      <line x1="11" y1="11" x2="21" y2="11" />
      <line x1="17" y1="11" x2="17" y2="15" />
      <line x1="20" y1="11" x2="20" y2="14" />
    </SvgIcon>
  );
}

/** Offset dual-card silhouette with center star-diamond (replaces 🎴 🃏) */
export function IconCardDeck(props: UiIconProps) {
  return (
    <SvgIcon {...props}>
      <rect x="7" y="4" width="12" height="16" rx="2" />
      <path d="M7 7H5.5C4.67 7 4 7.67 4 8.5V19.5C4 20.33 4.67 21 5.5 21H14.5C15.33 21 16 20.33 16 19.5V20" />
      <polygon points="13 9 15 12 13 15 11 12 13 9" />
    </SvgIcon>
  );
}

/** Three-peak sovereign geometric crown (replaces 👑) */
export function IconCrown(props: UiIconProps) {
  return (
    <SvgIcon {...props}>
      <path d="M3 17L4.5 7L9.5 11.5L12 5.5L14.5 11.5L19.5 7L21 17H3Z" />
      <line x1="4" y1="20" x2="20" y2="20" />
    </SvgIcon>
  );
}

/** Chamfered armor shield with crisp check (replaces 🛡️) */
export function IconShield(props: UiIconProps) {
  return (
    <SvgIcon {...props}>
      <path d="M12 2.5L4.5 5.5V11.5C4.5 16.2 7.7 19.8 12 21.5C16.3 19.8 19.5 16.2 19.5 11.5V5.5L12 2.5Z" />
      <polyline points="9 12 11.2 14.2 15.5 9.8" />
    </SvgIcon>
  );
}

/** Precision 4-tick optic crosshair reticle (replaces 🎯) */
export function IconCrosshair(props: UiIconProps) {
  return (
    <SvgIcon {...props}>
      <circle cx="12" cy="12" r="7.5" />
      <line x1="12" y1="2" x2="12" y2="6" />
      <line x1="12" y1="18" x2="12" y2="22" />
      <line x1="2" y1="12" x2="6" y2="12" />
      <line x1="18" y1="12" x2="22" y2="12" />
      <circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none" />
    </SvgIcon>
  );
}

/** Minimalist refined flame arc (replaces 🔥) */
export function IconFlame(props: UiIconProps) {
  return (
    <SvgIcon {...props}>
      <path d="M12.5 2.5C13.5 6 10 7.8 10 11C10 12.6 11 13.8 12.2 14.2C13.8 13.4 14.6 11.5 14.4 9.5C16.9 11 18.5 13.4 18.5 16C18.5 19.2 15.7 21.5 12 21.5C8.3 21.5 5.5 19 5.5 15.5C5.5 11.4 8.5 7.2 12.5 2.5Z" />
    </SvgIcon>
  );
}

/** Faceted chamfer diamond crystal (replaces 💎) */
export function IconDiamond(props: UiIconProps) {
  return (
    <SvgIcon {...props}>
      <polygon points="6.5 4 17.5 4 21.5 9.5 12 20.5 2.5 9.5 6.5 4" />
      <line x1="2.5" y1="9.5" x2="21.5" y2="9.5" />
      <polyline points="8.5 4 12 9.5 15.5 4" />
      <line x1="12" y1="9.5" x2="12" y2="20.5" />
    </SvgIcon>
  );
}

/** Concentric dual-ring orbital energy core (replaces 🔴 🟠) */
export function IconOrbCore(props: UiIconProps) {
  return (
    <SvgIcon {...props}>
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="12" cy="12" r="4" />
      <line x1="12" y1="3.5" x2="12" y2="6" />
      <line x1="12" y1="18" x2="12" y2="20.5" />
    </SvgIcon>
  );
}

/** Minimal sleek championship trophy (replaces 🏆) */
export function IconTrophy(props: UiIconProps) {
  return (
    <SvgIcon {...props}>
      <path d="M7 4H17V9.5C17 12.5 14.8 15 12 15C9.2 15 7 12.5 7 9.5V4Z" />
      <path d="M7 6H4.5V8.5C4.5 10.2 5.6 11.4 7 11.8" />
      <path d="M17 6H19.5V8.5C19.5 10.2 18.4 11.4 17 11.8" />
      <line x1="12" y1="15" x2="12" y2="19.5" />
      <line x1="8" y1="20" x2="16" y2="20" />
    </SvgIcon>
  );
}

/** Isometric 3D tactical supply cube (replaces 📦 🎁) */
export function IconCrate(props: UiIconProps) {
  return (
    <SvgIcon {...props}>
      <polygon points="12 2.5 20.5 7.2 20.5 16.8 12 21.5 3.5 16.8 3.5 7.2 12 2.5" />
      <polyline points="3.5 7.2 12 12 20.5 7.2" />
      <line x1="12" y1="12" x2="12" y2="21.5" />
    </SvgIcon>
  );
}

/** Crisp straight geometric tactical rifle silhouette (replaces 🔫) */
export function IconRifle(props: UiIconProps) {
  return (
    <SvgIcon {...props}>
      <path d="M2 13L5.5 10.5H16.5L17.5 13H11.5L10 17H7.5L8.5 13H5.5L3 16.5H2V13Z" />
      <line x1="16.5" y1="11.2" x2="22" y2="11.2" />
      <line x1="9" y1="8.5" x2="13.5" y2="8.5" />
      <path d="M13 13L14 17.5" />
    </SvgIcon>
  );
}

/** Compact angled tactical SMG silhouette */
export function IconSmg(props: UiIconProps) {
  return (
    <SvgIcon {...props}>
      <path d="M3 12.5H6L7.5 9.5H17.5V12.5H14.5L13.5 18H11.2L11.8 12.5H8.2L7 16.5H5L6 12.5H3Z" />
      <line x1="17.5" y1="11" x2="21.5" y2="11" />
      <line x1="10" y1="7.5" x2="14" y2="7.5" />
    </SvgIcon>
  );
}

/** Wide-bore tactical scattergun silhouette (replaces 💥) */
export function IconShotgun(props: UiIconProps) {
  return (
    <SvgIcon {...props}>
      <path d="M2.5 15L6 11H19.5V13.5H11L8.5 15.5L4.5 17L2.5 15Z" />
      <line x1="11.5" y1="14.5" x2="16.5" y2="14.5" />
      <line x1="19.5" y1="11.5" x2="22" y2="11.5" />
    </SvgIcon>
  );
}

/** High-magnification precision sniper scope reticle (replaces 🔭) */
export function IconSniper(props: UiIconProps) {
  return (
    <SvgIcon {...props}>
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="12" cy="12" r="3" />
      <line x1="12" y1="2" x2="12" y2="9" />
      <line x1="12" y1="15" x2="12" y2="22" />
      <line x1="2" y1="12" x2="9" y2="12" />
      <line x1="15" y1="12" x2="22" y2="12" />
    </SvgIcon>
  );
}

/** Compound tactical bow & arrow vector (replaces 🏹) */
export function IconBow(props: UiIconProps) {
  return (
    <SvgIcon {...props}>
      <path d="M8 3.5C15.5 6 15.5 18 8 20.5" />
      <polyline points="8 3.5 4.5 12 8 20.5" />
      <line x1="4.5" y1="12" x2="20.5" y2="12" />
      <polyline points="17.5 9.5 20.5 12 17.5 14.5" />
    </SvgIcon>
  );
}

/** Warm café cup with twin wisps of steam (replaces ☕) */
export function IconCoffee(props: UiIconProps) {
  return (
    <SvgIcon {...props}>
      <path d="M4.5 9.5H16V15C16 17.8 13.8 20 11 20H9.5C6.7 20 4.5 17.8 4.5 15V9.5Z" />
      <path d="M16 11H18C19.4 11 20.5 12.1 20.5 13.5C20.5 14.9 19.4 16 18 16H16" />
      <path d="M8.5 6.5C8.5 5.2 9.5 4.8 9.5 3.5" />
      <path d="M12.5 6.5C12.5 5.2 13.5 4.8 13.5 3.5" />
    </SvgIcon>
  );
}

/** Editorial postcard with postage stamp corner (replaces 💌 📒) */
export function IconPostcard(props: UiIconProps) {
  return (
    <SvgIcon {...props}>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <rect x="15" y="8" width="3" height="3.5" rx="0.5" />
      <line x1="6" y1="10" x2="11.5" y2="10" />
      <line x1="6" y1="13.5" x2="11.5" y2="13.5" />
      <line x1="6" y1="16.2" x2="9.5" y2="16.2" />
    </SvgIcon>
  );
}

/** Three-bar acoustic music equalizer wave (replaces 🎵) */
export function IconMusicWave(props: UiIconProps) {
  return (
    <SvgIcon {...props}>
      <line x1="6" y1="10" x2="6" y2="18" />
      <line x1="12" y1="5" x2="12" y2="19" />
      <line x1="18" y1="8.5" x2="18" y2="17" />
    </SvgIcon>
  );
}

/** Minimalist haute-couture gown silhouette (replaces 👗) */
export function IconCouture(props: UiIconProps) {
  return (
    <SvgIcon {...props}>
      <path d="M9 4L12 7L15 4" />
      <path d="M9 4L8 9.5L16 9.5L15 4" />
      <path d="M8 9.5L4.5 20H19.5L16 9.5" />
      <line x1="8" y1="9.5" x2="16" y2="9.5" />
    </SvgIcon>
  );
}

/** Transparent-window fashion ita-bag silhouette (replaces 🎒) */
export function IconItaBag(props: UiIconProps) {
  return (
    <SvgIcon {...props}>
      <rect x="4" y="8" width="16" height="12.5" rx="2.5" />
      <path d="M8.5 8V6.5C8.5 4.6 10 3.2 12 3.2C14 3.2 15.5 4.6 15.5 6.5V8" />
      <rect x="7.5" y="11" width="9" height="6.5" rx="1.2" />
    </SvgIcon>
  );
}

/** Minimalist pet companion paw emblem (replaces 🐾) */
export function IconPaw(props: UiIconProps) {
  return (
    <SvgIcon {...props}>
      <circle cx="7.5" cy="8.5" r="1.6" />
      <circle cx="12" cy="6.5" r="1.6" />
      <circle cx="16.5" cy="8.5" r="1.6" />
      <path d="M12 11.5C9.2 11.5 7 13.5 7 15.8C7 17.5 8.5 18.5 10.2 18.5C11.1 18.5 11.5 18.1 12 18.1C12.5 18.1 12.9 18.5 13.8 18.5C15.5 18.5 17 17.5 17 15.8C17 13.5 14.8 11.5 12 11.5Z" />
    </SvgIcon>
  );
}

/** Precision open lexicon book (replaces 📘 📖) */
export function IconBook(props: UiIconProps) {
  return (
    <SvgIcon {...props}>
      <path d="M3.5 5.5H9.5C10.9 5.5 12 6.6 12 8V19.5C12 18.4 11.1 17.5 10 17.5H3.5V5.5Z" />
      <path d="M20.5 5.5H14.5C13.1 5.5 12 6.6 12 8V19.5C12 18.4 12.9 17.5 14 17.5H20.5V5.5Z" />
    </SvgIcon>
  );
}

/** Acoustic listening headphones (replaces 🎧) */
export function IconHeadphones(props: UiIconProps) {
  return (
    <SvgIcon {...props}>
      <path d="M4 13V12C4 7.6 7.6 4 12 4C16.4 4 20 7.6 20 12V13" />
      <rect x="3" y="13" width="3.5" height="6.5" rx="1.5" />
      <rect x="17.5" y="13" width="3.5" height="6.5" rx="1.5" />
    </SvgIcon>
  );
}

/** Precision fountain stylus pen (replaces ✍️) */
export function IconPen(props: UiIconProps) {
  return (
    <SvgIcon {...props}>
      <path d="M15.5 4.5L19.5 8.5L9 19H5V15L15.5 4.5Z" />
      <line x1="13" y1="7" x2="17" y2="11" />
    </SvgIcon>
  );
}

/** Crisp geometric checkmark (replaces ✓ ✅) */
export function IconCheck(props: UiIconProps) {
  return (
    <SvgIcon {...props}>
      <polyline points="4.5 12.5 9.5 17.5 19.5 6.5" />
    </SvgIcon>
  );
}

/** Minimalist titanium padlock (replaces 🔒) */
export function IconLock(props: UiIconProps) {
  return (
    <SvgIcon {...props}>
      <rect x="5" y="10.5" width="14" height="10" rx="2" />
      <path d="M8.5 10.5V7.5C8.5 5.6 10 4 12 4C14 4 15.5 5.6 15.5 7.5V10.5" />
      <circle cx="12" cy="15.5" r="1" fill="currentColor" stroke="none" />
    </SvgIcon>
  );
}

/** Crisp right chevron arrow */
export function IconChevronRight(props: UiIconProps) {
  return (
    <SvgIcon {...props}>
      <polyline points="9 5.5 15.5 12 9 18.5" />
    </SvgIcon>
  );
}
