import {
  GoogleAuthProvider,
  deleteUser,
  onAuthStateChanged,
  reauthenticateWithPopup,
  signInAnonymously,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db } from './firebase';
/** @typedef {import('./game').Mode} Mode */

// Everything about accounts that talks to Firebase. It's loaded on demand (see account.jsx), so
// the game itself starts without waiting for it.

/**
 * @typedef {object} ModeStats
 * @property {number} played
 * @property {number} won
 */

/**
 * @typedef {object} Profile
 * @property {string} nickname
 * @property {Record<Mode, ModeStats>} stats
 */

/**
 * @typedef {object} SignedInUser
 * @property {string} uid
 * @property {boolean} guest Guests are signed in anonymously: a random id, no email or name.
 */

const provider = new GoogleAuthProvider();
const userDoc = (uid) => doc(db, 'users', uid);

export const watchUser = (callback) =>
  onAuthStateChanged(auth, (user) => callback(user ? { uid: user.uid, guest: user.isAnonymous } : null));

export async function signInWithGoogle() {
  await signInWithPopup(auth, provider);
}

// Signs a guest in anonymously so they can play online; returns their id.
export async function signInAsGuest() {
  if (auth.currentUser) return auth.currentUser.uid;
  return (await signInAnonymously(auth)).user.uid;
}

export const signOutUser = () => signOut(auth);

// Loads the player's profile, or null on their first sign-in, before they've chosen a nickname.
/** @param {string} uid */
export async function loadProfile(uid) {
  const snap = await getDoc(userDoc(uid));
  if (!snap.exists()) return null;
  const data = snap.data();
  return { nickname: data.nickname, stats: data.stats };
}

// Creates the profile with the nickname the player chose, so we never copy their real name from
// their Google account.
/**
 * @param {string} uid
 * @param {string} nickname
 */
export async function createProfile(uid, nickname) {
  const profile = {
    nickname,
    stats: { race: { played: 0, won: 0 }, capture: { played: 0, won: 0 } },
  };
  await setDoc(userDoc(uid), { ...profile, createdAt: serverTimestamp() });
  return profile;
}

export const saveNickname = (uid, nickname) => updateDoc(userDoc(uid), { nickname });

export const recordGame = (uid, mode, won) =>
  updateDoc(userDoc(uid), {
    [`stats.${mode}.played`]: increment(1),
    [`stats.${mode}.won`]: increment(won ? 1 : 0),
  });

// Firebase only deletes an account right after a sign-in, so we ask Google to confirm first. Then
// the player's online games and record are erased, and finally the account itself.
export async function deleteAccount() {
  const user = auth.currentUser;
  if (!user) return;
  await reauthenticateWithPopup(user, provider);
  const games = await getDocs(query(collection(db, 'games'), where('uids', 'array-contains', user.uid)));
  await Promise.all(games.docs.map((g) => deleteDoc(g.ref)));
  await deleteDoc(userDoc(user.uid));
  await deleteUser(user);
}
