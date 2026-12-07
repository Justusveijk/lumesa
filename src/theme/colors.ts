export const WINE = '#9E2B3C';
export const WHITE = '#FFFFFF';

export type Palette = {
  mode: 'day' | 'night';
  bg: string;
  text: string;
  dim: string;
  soft: string;
  line: string;
  glow: string;
  inverseBg: string;
  inverseText: string;
  link: string;
  /** The lamp's own light: warm white at night so it reads as a light, wine by day. */
  lamp: string;
  /** Text and marks drawn on the lamp. */
  lampInk: string;
  /** The soft tint small buttons sit on. Works on the page and on a box. */
  tint: string;
  /** Only for things that can't be undone. */
  danger: string;
};

export const night: Palette = {
  mode: 'night',
  bg: '#1C1113',
  text: '#F5EDE8',
  dim: '#B9A9A4',
  soft: '#2B1C1F',
  line: 'rgba(245,237,232,0.25)',
  glow: 'rgba(255,236,222,0.55)',
  inverseBg: '#F5EDE8',
  inverseText: '#1C1113',
  link: '#F0A3AE',
  lamp: '#FFF3EA',
  lampInk: '#1C1113',
  tint: 'rgba(245,237,232,0.10)',
  danger: '#FF7B7F',
};

export const day: Palette = {
  mode: 'day',
  bg: '#FAF7F4',
  text: '#1A0E0C',
  dim: '#6B5E5B',
  soft: '#F0E9E5',
  line: 'rgba(26,14,12,0.2)',
  glow: 'rgba(158,43,60,0.4)',
  inverseBg: '#1A0E0C',
  inverseText: '#FFFFFF',
  link: WINE,
  lamp: WINE,
  lampInk: WHITE,
  tint: 'rgba(26,14,12,0.07)',
  danger: '#D93B41',
};

/** The reveal is the only full-colour screen. */
export const reveal: Palette = {
  mode: 'night',
  bg: WINE,
  text: WHITE,
  dim: WHITE,
  soft: 'rgba(255,255,255,0.12)',
  line: 'rgba(255,255,255,0.6)',
  glow: 'rgba(255,255,255,0.6)',
  inverseBg: WHITE,
  inverseText: WINE,
  link: WHITE,
  lamp: WHITE,
  lampInk: WINE,
  tint: 'rgba(255,255,255,0.16)',
  danger: WHITE,
};
