/** @typedef {import('react').CSSProperties} CSSProperties */
/** @typedef {import('./game').Player} Player */

// The colours a player can pick for their pieces. `ink` is the text colour on top of it (the
// Roll button, the scores), dark for the light colours so it stays readable.
export const PIECE_COLORS = [
  { id: 'turquoise', hex: '#0a8aa8', ink: '#ffffff' },
  { id: 'orange', hex: '#f39200', ink: '#ffffff' },
  { id: 'mayaRed', hex: '#b03a2e', ink: '#ffffff' },
  { id: 'mayaYellow', hex: '#f5d21f', ink: '#2e3f58' },
  { id: 'lightGreen', hex: '#7cc650', ink: '#2e3f58' },
  { id: 'mexicanPink', hex: '#e4007c', ink: '#ffffff' },
  { id: 'mayaBlue', hex: '#56a8e6', ink: '#2e3f58' },
  { id: 'purple', hex: '#7b4fa6', ink: '#ffffff' },
  { id: 'cacao', hex: '#7a4b2a', ink: '#ffffff' },
  { id: 'obsidian', hex: '#2b2b2b', ink: '#ffffff' },
];

/** @typedef {(typeof PIECE_COLORS)[number]['id']} PieceColor */

export const PIECE_COLOR_IDS = PIECE_COLORS.map((c) => c.id);

// Each side's colour when nobody picked one.
export const DEFAULT_COLORS = { A: 'turquoise', B: 'orange' };

export const isPieceColor = (value) =>
  PIECE_COLOR_IDS.includes(value);

// On each screen your own pick always wins. The other side keeps theirs (or its default) unless
// it is the same as yours; then it switches to turquoise, or orange if you are turquoise.
/**
 * @param {PieceColor} mine
 * @param {Player} mySide
 * @param {unknown} theirs
 */
export function resolveColors(mine, mySide, theirs) {
  const theirSide = mySide === 'A' ? 'B' : 'A';
  let other = isPieceColor(theirs) ? theirs : DEFAULT_COLORS[theirSide];
  if (other === mine) other = mine === 'turquoise' ? 'orange' : 'turquoise';
  return { [mySide]: mine, [theirSide]: other };
}

// The CSS variables the board's player-coloured parts read (see .bg-a, .bg-b in styles.css).
/** @param {Record<Player, PieceColor>} colors */
export function colorVariables(colors) {
  const find = (id) => PIECE_COLORS.find((c) => c.id === id);
  const a = find(colors.A);
  const b = find(colors.B);
  return { '--color-a': a.hex, '--ink-a': a.ink, '--color-b': b.hex, '--ink-b': b.ink };
}
