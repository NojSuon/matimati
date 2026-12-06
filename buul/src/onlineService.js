import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db } from './firebase';
import { newGame } from './game';
/** @typedef {import('./game').GameState} GameState */
/** @typedef {import('./game').Mode} Mode */
/** @typedef {import('./game').Player} Player */

// Online games live in games/{6-digit code}. Player A creates the game and player B joins it with
// the code; then each move writes the whole game state, and both players watch it live. Loaded on
// demand, like accountService.

/**
 * @typedef {object} OnlinePlayer
 * @property {string} uid
 * @property {string} nickname
 * @property {string} [color] Their piece colour (a PieceColor id). Checked when shown, since anyone could write anything.
 */

/**
 * @typedef {object} OnlineGame
 * @property {string} code
 * @property {Mode} mode
 * @property {'waiting' | 'playing' | 'left'} status left: one player has left; the game is deleted when the other leaves too.
 * @property {{ A: OnlinePlayer; B: OnlinePlayer | null }} players
 * @property {string[]} uids
 * @property {GameState} state
 * @property {Player | null} leftBy
 */

/** @typedef {{ side: Player } | { error: 'not-found' | 'full' }} JoinResult */

// Unfinished games are cleaned up two days after they start (see cleanUpGames).
const GAME_LIFETIME_MS = 2 * 24 * 60 * 60 * 1000;

const gameDoc = (code) => doc(db, 'games', code);
const randomCode = () => String(Math.floor(Math.random() * 1_000_000)).padStart(6, '0');

// Deletes this player's games that are over two days old, and, when starting a new game, their
// old invitations nobody joined. Runs on the players' own devices, so it needs no paid server
// features; a game abandoned by both players is removed the next time either of them is online.
/**
 * @param {string} uid
 * @param {string | null} keepCode
 * @param {boolean} dropWaiting
 */
export async function cleanUpGames(uid, keepCode, dropWaiting) {
  const mine = await getDocs(query(collection(db, 'games'), where('uids', 'array-contains', uid)));
  const now = Date.now();
  await Promise.all(
    mine.docs
      .filter((g) => g.id !== keepCode)
      .filter((g) => {
        const data = g.data();
        const expired = data.expireAt?.toMillis() ?? 0;
        return expired < now || (dropWaiting && data.status === 'waiting');
      })
      .map((g) => deleteDoc(g.ref).catch(() => {})),
  );
}

/**
 * @param {Mode} mode
 * @param {OnlinePlayer} player
 */
export async function createGame(mode, player) {
  await cleanUpGames(player.uid, null, true).catch(() => {});
  // The rules only allow creating a game whose code isn't taken, so a clash fails and we retry.
  for (let attempt = 0; ; attempt++) {
    const code = randomCode();
    try {
      await setDoc(gameDoc(code), {
        mode,
        status: 'waiting',
        players: { A: player, B: null },
        uids: [player.uid],
        state: newGame(mode),
        createdAt: serverTimestamp(),
        expireAt: Timestamp.fromMillis(Date.now() + GAME_LIFETIME_MS),
        leftBy: null,
      });
      return code;
    } catch (e) {
      if (attempt >= 4 || e.code !== 'permission-denied') throw e;
    }
  }
}

/**
 * @param {string} code
 * @param {OnlinePlayer} player
 */
export async function joinGame(code, player) {
  const snap = await getDoc(gameDoc(code));
  if (!snap.exists()) return { error: 'not-found' };
  const game = snap.data();
  // Rejoining a game you're already in (after a reload, say) just picks it up again.
  if (game.players.A.uid === player.uid) return { side: 'A' };
  if (game.players.B?.uid === player.uid) return { side: 'B' };
  if (game.status !== 'waiting') return { error: 'full' };
  await updateDoc(gameDoc(code), {
    'players.B': player,
    uids: [...game.uids, player.uid],
    status: 'playing',
  });
  return { side: 'B' };
}

// Calls back with the game on every change, or null once it no longer exists.
/**
 * @param {string} code
 * @param {(game: OnlineGame | null) => void} onChange
 * @param {(e: unknown) => void} onError
 */
export function watchGame(code, onChange, onError) {
  return onSnapshot(
    gameDoc(code),
    (snap) => onChange(snap.exists() ? ({ ...(snap.data()), code }) : null),
    onError,
  );
}

export const saveState = (code, state) => updateDoc(gameDoc(code), { state });

// Leaving a game nobody else is in (still waiting, or the other player already left) deletes it;
// otherwise the other player is told you left.
/**
 * @param {OnlineGame} game
 * @param {Player} side
 */
export async function leaveGame(game, side) {
  if (game.status === 'waiting' || game.status === 'left') await deleteDoc(gameDoc(game.code));
  else await updateDoc(gameDoc(game.code), { status: 'left', leftBy: side });
}
