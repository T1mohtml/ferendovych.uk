import { useState } from 'react';
import { useArcadeProfile } from './ArcadeProfileContext.js';

export default function ArcadeProfilePanel() {
  const {
    user,
    loading,
    error,
    setError,
    createGuest,
    register,
    login,
    logout,
  } = useArcadeProfile();
  const [method, setMethod] = useState('guest');
  const [accountAction, setAccountAction] = useState('register');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');

  const submit = async (event) => {
    event.preventDefault();
    try {
      if (method === 'guest') await createGuest(username);
      else if (accountAction === 'register') await register(username, password);
      else await login(username, password);
      setPassword('');
    } catch {
      // The provider exposes request failures for the form to announce.
    }
  };

  const signOut = async () => {
    try {
      await logout();
    } catch {
      // The provider exposes request failures for the form to announce.
    }
  };

  return (
    <section className="arcade-profile" aria-label="Arcade profile">
      {loading ? (
        <p className="arcade-note">Checking your arcade profile…</p>
      ) : user ? (
        <div className="arcade-profile-current">
          <div>
            <span className="arcade-online-meta">PLAYING AS</span>
            <strong>{user.username}</strong>
            <small>{user.kind === 'guest' ? 'Guest profile · saved on this browser' : 'Account profile'}</small>
          </div>
          <button type="button" className="arcade-quiet-button" onClick={signOut}>Sign out</button>
        </div>
      ) : (
        <>
          <h2>Choose your player name</h2>
          <div className="arcade-profile-tabs" role="group" aria-label="Profile type">
            <button
              type="button"
              className={method === 'guest' ? 'is-selected' : ''}
              onClick={() => { setMethod('guest'); setError(''); }}
            >
              Guest
            </button>
            <button
              type="button"
              className={method === 'account' ? 'is-selected' : ''}
              onClick={() => { setMethod('account'); setError(''); }}
            >
              Account
            </button>
          </div>
          {method === 'account' && (
            <div className="arcade-profile-tabs" role="group" aria-label="Account action">
              <button
                type="button"
                className={accountAction === 'register' ? 'is-selected' : ''}
                onClick={() => { setAccountAction('register'); setError(''); }}
              >
                Create account
              </button>
              <button
                type="button"
                className={accountAction === 'login' ? 'is-selected' : ''}
                onClick={() => { setAccountAction('login'); setError(''); }}
              >
                Sign in
              </button>
            </div>
          )}
          <form className="arcade-profile-form" onSubmit={submit}>
            <label htmlFor="arcade-profile-name">
              {method === 'guest' ? 'Nickname' : 'Username'}
            </label>
            <input
              id="arcade-profile-name"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              minLength={method === 'guest' ? 2 : 3}
              maxLength={18}
              autoComplete="username"
              required
            />
            {method === 'account' && (
              <>
                <label htmlFor="arcade-profile-password">Password</label>
                <input
                  id="arcade-profile-password"
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  minLength={accountAction === 'register' ? 8 : undefined}
                  maxLength={128}
                  autoComplete={accountAction === 'register' ? 'new-password' : 'current-password'}
                  required
                />
              </>
            )}
            <button type="submit" className="arcade-button">
              {method === 'guest'
                ? 'Continue as guest'
                : accountAction === 'register' ? 'Create account' : 'Sign in'}
            </button>
          </form>
          {method === 'account' && (
            <p className="arcade-note">No email is collected. Password recovery is not available.</p>
          )}
        </>
      )}
      {error && <p className="arcade-error" role="alert">{error}</p>}
    </section>
  );
}
