import { createContext, createElement, useContext, useEffect, useState } from 'react';

const ProfileContext = createContext(null);

async function requestProfile(action, details = {}) {
  const response = await fetch('/api/profile', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, ...details }),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'Could not update your profile.');
  return result;
}

export function ArcadeProfileProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    requestProfile('me')
      .then(({ user: currentUser }) => setUser(currentUser))
      .catch((requestError) => setError(requestError.message))
      .finally(() => setLoading(false));
  }, []);

  const authenticate = async (action, details) => {
    setError('');
    try {
      const { user: authenticatedUser } = await requestProfile(action, details);
      setUser(authenticatedUser);
      return authenticatedUser;
    } catch (requestError) {
      setError(requestError.message);
      throw requestError;
    }
  };

  const createGuest = async (username) => {
    let guestId;
    try {
      guestId = localStorage.getItem('arcade_guest_id');
    } catch {
      guestId = null;
    }
    if (!/^[0-9a-f-]{36}$/i.test(guestId || '')) guestId = crypto.randomUUID();
    try {
      localStorage.setItem('arcade_guest_id', guestId);
    } catch {
      // The server session still works when browser storage is unavailable.
    }
    return authenticate('guest', { guestId, username });
  };

  const logout = async () => {
    setError('');
    try {
      await requestProfile('logout');
      setUser(null);
    } catch (requestError) {
      setError(requestError.message);
      throw requestError;
    }
  };

  const value = {
    user,
    loading,
    error,
    setError,
    createGuest,
    register: (username, password) => authenticate('register', { username, password }),
    login: (username, password) => authenticate('login', { username, password }),
    logout,
  };
  return createElement(ProfileContext.Provider, { value }, children);
}

export function useArcadeProfile() {
  const profile = useContext(ProfileContext);
  if (!profile) throw new Error('useArcadeProfile must be used inside ArcadeProfileProvider.');
  return profile;
}
