import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
/** @typedef {import('react').ReactNode} ReactNode */
/** @typedef {import('./game').Mode} Mode */
/** @typedef {import('./accountService').Profile} Profile */

/** @typedef {typeof import('./accountService')} Service */

// needsNickname: signed in for the first time, and no profile until a nickname is chosen.
// guest: signed in anonymously to play online, with no account or profile.
/** @typedef {'loading' | 'signedOut' | 'guest' | 'needsNickname' | 'signedIn'} AccountStatus */

// Firebase error codes worth explaining to the player; anything else shows a general message.
/** @typedef {'unauthorized-domain' | 'popup-blocked' | 'network' | 'other'} AccountError */

/**
 * @typedef {object} Account
 * @property {AccountStatus} status
 * @property {string | null} uid
 * @property {Profile | null} profile
 * @property {AccountError | null} error
 * @property {string | null} errorCode The raw Firebase error code, shown in small print to help troubleshooting.
 * @property {boolean} busy
 * @property {() => Promise<void>} signIn
 * @property {() => Promise<string>} signInAsGuest Signs in anonymously if nobody is signed in and returns the player's id; throws on failure.
 * @property {() => Promise<void>} reloadProfile
 * @property {(nickname: string) => Promise<void>} createProfile
 * @property {() => Promise<void>} signOut
 * @property {(nickname: string) => Promise<void>} rename
 * @property {() => Promise<void>} deleteAccount
 * @property {(mode: Mode, won: boolean) => void} recordGame
 */

const AccountContext = createContext(null);

/** @param {unknown} e */
function toAccountError(e) {
  const code = e?.code ?? '';
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return null;
  if (code === 'auth/unauthorized-domain') return 'unauthorized-domain';
  if (code === 'auth/popup-blocked') return 'popup-blocked';
  if (code === 'auth/network-request-failed' || code === 'unavailable') return 'network';
  return 'other';
}

/** @param {{ children: ReactNode }} props */
export function AccountProvider({ children }) {
  const service = useRef(null);
  const [status, setStatus] = useState('loading');
  const [uid, setUid] = useState(null);
  const [profile, setProfile] = useState(null);
  const [error, setError] = useState(null);
  const [errorCode, setErrorCode] = useState(null);
  const [busy, setBusy] = useState(false);

  const fail = (e) => {
    console.error('Account error', e);
    setError(toAccountError(e));
    setErrorCode(e?.code ?? String(e));
  };

  // Load Firebase in the background once the game is on screen, then follow the sign-in state.
  useEffect(() => {
    service.current = import('./accountService');
    let unsubscribe = () => {};
    let cancelled = false;
    service.current.then((s) => {
      if (cancelled) return;
      unsubscribe = s.watchUser(async (user) => {
        setUid(user?.uid ?? null);
        if (!user || user.guest) {
          setProfile(null);
          setStatus(user ? 'guest' : 'signedOut');
          return;
        }
        try {
          const loaded = await s.loadProfile(user.uid);
          setProfile(loaded);
          setStatus(loaded ? 'signedIn' : 'needsNickname');
        } catch (e) {
          fail(e);
          setStatus('signedIn');
        }
      });
    });
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, []);

  // Runs an account action, showing it as busy and keeping any error for the Account popup.
  const run = useCallback(async (action) => {
    setBusy(true);
    setError(null);
    setErrorCode(null);
    try {
      await action(await service.current);
    } catch (e) {
      if (toAccountError(e)) fail(e);
    } finally {
      setBusy(false);
    }
  }, []);

  const account = {
    status,
    uid,
    profile,
    error,
    errorCode,
    busy,
    signIn: () => run((s) => s.signInWithGoogle()),
    signInAsGuest: async () => (await service.current).signInAsGuest(),
    reloadProfile: () =>
      run(async (s) => {
        const loaded = await s.loadProfile(uid);
        setProfile(loaded);
        setStatus(loaded ? 'signedIn' : 'needsNickname');
      }),
    createProfile: (nickname) =>
      run(async (s) => {
        setProfile(await s.createProfile(uid, nickname));
        setStatus('signedIn');
      }),
    signOut: () => run((s) => s.signOutUser()),
    rename: (nickname) =>
      run(async (s) => {
        await s.saveNickname(uid, nickname);
        setProfile((p) => (p ? { ...p, nickname } : p));
      }),
    deleteAccount: () => run((s) => s.deleteAccount()),
    recordGame: (mode, won) => {
      if (!uid || !profile) return;
      setProfile({
        ...profile,
        stats: {
          ...profile.stats,
          [mode]: { played: profile.stats[mode].played + 1, won: profile.stats[mode].won + (won ? 1 : 0) },
        },
      });
      service.current?.then((s) => s.recordGame(uid, mode, won)).catch(() => {});
    },
  };

  return <AccountContext.Provider value={account}>{children}</AccountContext.Provider>;
}

export function useAccount() {
  return useContext(AccountContext);
}
