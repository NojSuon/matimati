/** @typedef {'A' | 'B'} Player */
/** @typedef {'race' | 'capture'} Mode */
/** @typedef {'online' | 'bot'} Opponent */

export const COLUMNS = 'ABCDEFGHIJK'.split('');
export const ROWS = 5;

export const MODES = [
  { id: 'race', name: "Ixi'im Beel" },
  { id: 'capture', name: "Noj Ba'atel" },
];

/**
 * @typedef {object} Piece
 * @property {string} id
 * @property {Player} player
 * @property {number} row
 * @property {number} col
 */

/**
 * @typedef {object} Move
 * @property {Player} player
 * @property {string} label
 */

// The capture made by the previous move, if it was one. Noj Ba'atel uses it for rescues and truces:
// `exchange` lists every piece involved so far, and `scoreBefore` the scores before it started.
/**
 * @typedef {object} LastCapture
 * @property {string} by
 * @property {string} victim
 * @property {boolean} rescue
 * @property {string[]} exchange
 * @property {Record<Player, number>} scoreBefore
 */

/**
 * @typedef {object} GameState
 * @property {Mode} mode
 * @property {Piece[]} pieces
 * @property {Piece[]} out Pieces captured in Noj Ba'atel, kept so a rescue or truce can bring them back.
 * @property {Record<Player, number>} crowned
 * @property {Record<Player, number>} captured
 * @property {Record<Player, boolean[] | null>} dice
 * @property {number | null} roll
 * @property {Player} turn
 * @property {Move[]} moves
 * @property {LastCapture | null} lastCapture
 * @property {'rescue' | 'truce' | null} event A special outcome of the last move, for the board to announce.
 * @property {Player | 'draw' | null} winner
 */

function startingPieces() {
  const pieces = [];
  for (let row = 0; row < ROWS; row++) {
    pieces.push({ id: `A${row}`, player: 'A', row, col: 0 });
    pieces.push({ id: `B${row}`, player: 'B', row, col: COLUMNS.length - 1 });
  }
  return pieces;
}

/** @param {Mode} mode */
export function newGame(mode) {
  return {
    mode,
    pieces: startingPieces(),
    out: [],
    crowned: { A: 0, B: 0 },
    captured: { A: 0, B: 0 },
    dice: { A: null, B: null },
    roll: null,
    turn: 'A',
    moves: [],
    lastCapture: null,
    event: null,
    winner: null,
  };
}

export const other = (player) => (player === 'A' ? 'B' : 'A');

// Player A marches left to right, player B right to left.
const direction = (player) => (player === 'A' ? 1 : -1);
export const homeCol = (player) => (player === 'A' ? 0 : COLUMNS.length - 1);
const onBoard = (col) => col >= 0 && col < COLUMNS.length;
export const targetCol = (piece, roll) => piece.col + direction(piece.player) * roll;

// Four two-faced dice: the roll is the number of marked faces, and no marks counts as 5.
export function throwDice() {
  return Array.from({ length: 4 }, () => Math.random() < 0.5);
}

/** @param {boolean[]} dice */
export function diceValue(dice) {
  const marked = dice.filter(Boolean).length;
  return marked === 0 ? 5 : marked;
}

/**
 * @param {GameState} state
 * @param {Piece} piece
 */
export function canMove(state, piece) {
  if (state.roll === null || state.winner || piece.player !== state.turn) return false;
  const col = targetCol(piece, state.roll);
  // Reaching or overshooting the end crowns the piece or sends it back to base.
  if (!onBoard(col) || col === homeCol(other(piece.player))) return true;
  // A team can have only one piece per column outside its home column.
  return !state.pieces.some((p) => p.player === piece.player && p.col === col);
}

/** @param {GameState} state */
export function legalMoves(state) {
  return state.pieces.filter((piece) => canMove(state, piece));
}

const endTurn = (state) => ({ ...state, roll: null, turn: other(state.turn) });

/**
 * @param {GameState} state
 * @param {boolean[]} dice
 */
export function applyRoll(state, dice) {
  if (state.roll !== null || state.winner) return state;
  const roll = diceValue(dice);
  const next = { ...state, dice: { ...state.dice, [state.turn]: dice }, roll };
  if (legalMoves(next).length > 0) return next;
  return endTurn({
    ...next,
    lastCapture: null,
    event: null,
    moves: [...next.moves, { player: state.turn, label: `${roll}-pass` }],
  });
}

// Where a piece would end up with the current roll. `col` is the column it lands on (the last column
// when it is crowned, its own home column when it goes back to base).
// A capture in Noj Ba'atel can also rescue a piece or trigger a truce (see movePiece).
/**
 * @typedef {object} MovePreview
 * @property {'move' | 'capture' | 'crown' | 'base'} kind
 * @property {number} col
 * @property {string} [capturedId]
 * @property {'rescue' | 'truce'} [effect]
 */

/**
 * @param {GameState} state
 * @param {string} pieceId
 */
export function previewMove(state, pieceId) {
  const piece = state.pieces.find((p) => p.id === pieceId);
  if (!piece || !canMove(state, piece)) return null;

  const col = targetCol(piece, state.roll);
  const lastCol = homeCol(other(piece.player));

  // In the race a piece is crowned only by landing exactly on the last column.
  if (state.mode === 'race' && col === lastCol) return { kind: 'crown', col: lastCol };
  // Overshooting the end (or, in capture mode, reaching it) sends the piece back to base.
  if (!onBoard(col) || col === lastCol) return { kind: 'base', col: homeCol(piece.player) };
  // Moving into a column held by an enemy captures it, whatever its row. Nobody ever lands
  // in the enemy's home column, so pieces waiting at home are safe.
  const enemy = state.pieces.find((p) => p.player !== piece.player && p.col === col);
  if (!enemy) return { kind: 'move', col };

  // In Noj Ba'atel, capturing the piece that made the previous move's capture is special: if
  // that capture was itself a rescue, it's a truce; otherwise it rescues the piece it took.
  const last = state.lastCapture;
  const effect = state.mode === 'capture' && last?.by === enemy.id ? (last.rescue ? 'truce' : 'rescue') : undefined;
  return { kind: 'capture', col, capturedId: enemy.id, effect };
}

/**
 * @param {GameState} state
 * @param {string} pieceId
 */
export function movePiece(state, pieceId) {
  const preview = previewMove(state, pieceId);
  if (!preview) return state;

  const piece = state.pieces.find((p) => p.id === pieceId);
  const crowned = { ...state.crowned };
  let captured = { ...state.captured };
  let pieces = state.pieces.filter((p) => p.id !== piece.id);
  let out = state.out;
  let lastCapture = null;
  let to = COLUMNS[preview.col];

  if (preview.kind === 'crown') {
    crowned[piece.player]++;
    to = '♛';
  } else {
    pieces.push({ ...piece, col: preview.col });
    if (preview.kind === 'capture') {
      const enemy = pieces.find((p) => p.id === preview.capturedId);
      pieces = pieces.filter((p) => p !== enemy);
      captured[piece.player]++;
      to += '×';
      if (state.mode === 'race') {
        // In the race the captured piece starts over.
        pieces.push({ ...enemy, col: homeCol(enemy.player) });
      } else {
        // In capture mode it is out of the game...
        out = [...out, enemy];
        const previous = state.lastCapture;
        if (preview.effect === 'rescue') {
          // ...unless it rescues the piece the enemy just took: that piece returns to base and
          // the enemy loses the point for it.
          const rescued = out.find((p) => p.id === previous.victim);
          out = out.filter((p) => p !== rescued);
          pieces.push({ ...rescued, col: homeCol(rescued.player) });
          captured[enemy.player]--;
          lastCapture = {
            by: piece.id,
            victim: enemy.id,
            rescue: true,
            exchange: [...previous.exchange, piece.id],
            scoreBefore: previous.scoreBefore,
          };
          to += '↺';
        } else if (preview.effect === 'truce') {
          // Capturing the rescuer straight back is a truce: every piece involved in the exchange
          // returns to base, and the exchange's points are cancelled.
          const involved = new Set([...previous.exchange, piece.id, enemy.id]);
          const returning = [...pieces, ...out].filter((p) => involved.has(p.id));
          pieces = [
            ...pieces.filter((p) => !involved.has(p.id)),
            ...returning.map((p) => ({ ...p, col: homeCol(p.player) })),
          ];
          out = out.filter((p) => !involved.has(p.id));
          captured = { ...previous.scoreBefore };
          to += '⟲';
        } else {
          lastCapture = {
            by: piece.id,
            victim: enemy.id,
            rescue: false,
            exchange: [piece.id, enemy.id],
            scoreBefore: state.captured,
          };
        }
      }
    }
  }

  const roll = state.roll;

  return endTurn({
    ...state,
    pieces,
    out,
    crowned,
    captured,
    lastCapture,
    event: preview.effect ?? null,
    winner: findWinner(state.mode, crowned, captured),
    moves: [...state.moves, { player: piece.player, label: `${roll}-${COLUMNS[piece.col]},${to}` }],
  });
}

// Race: first to crown all five pieces. Capture: first to capture all five enemy pieces.
/**
 * @param {Mode} mode
 * @param {Record<Player, number>} crowned
 * @param {Record<Player, number>} captured
 */
function findWinner(
  mode,
  crowned,
  captured,
) {
  const players = ['A', 'B'];
  const score = mode === 'race' ? crowned : captured;
  return players.find((p) => score[p] === ROWS) ?? null;
}
