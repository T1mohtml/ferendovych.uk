import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import ArcadeProfilePanel from './ArcadeProfile.jsx';
import { ArcadeProfileProvider, useArcadeProfile } from './ArcadeProfileContext.js';
import AdminCallAlert from './AdminCallAlert.jsx';
import ArcadeCatalogManager from './ArcadeCatalogManager.jsx';

function getErrorMessage(error) {
  return error instanceof Error ? error.message : 'Something went wrong. Please try again.';
}

function ArcadeChatAdminContent() {
  const { user, loading } = useArcadeProfile();
  const [status, setStatus] = useState(null);
  const [siteAdminPassword, setSiteAdminPassword] = useState('');
  const [invite, setInvite] = useState(null);
  const [redeemCode, setRedeemCode] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [arcadePinDisabled, setArcadePinDisabled] = useState(null);
  const [arcadePinStatusError, setArcadePinStatusError] = useState('');

  const loadStatus = useCallback(async (isActive = () => true) => {
    const response = await fetch('/api/arcade-chat-admin');
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Could not load chat admin status.');
    if (!isActive()) return;
    setStatus(result);
    if (!result.isAdmin) {
      setArcadePinDisabled(null);
      setArcadePinStatusError('');
      return;
    }

    setArcadePinDisabled(null);
    setArcadePinStatusError('');
    const bypassResponse = await fetch('/api/arcade-pin-bypass');
    const bypassResult = await bypassResponse.json();
    if (!bypassResponse.ok) {
      if (isActive()) {
        setArcadePinStatusError(bypassResult.error || 'Could not load the emergency PIN setting.');
      }
      return;
    }
    if (isActive()) setArcadePinDisabled(bypassResult.disabled === true);
  }, []);

  useEffect(() => {
    if (!user) {
      setStatus(null);
      setArcadePinDisabled(null);
      setArcadePinStatusError('');
      return;
    }
    let active = true;
    loadStatus(() => active)
      .catch((requestError) => {
        if (active) setError(getErrorMessage(requestError));
      });
    return () => { active = false; };
  }, [user, loadStatus]);

  const submitAdminAction = async (action, details = {}, headers = {}) => {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const response = await fetch('/api/arcade-chat-admin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({ action, ...details }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not complete the chat admin action.');
      if (action !== 'redeem') {
        if (action === 'invite') setInvite({ code: result.code, expiresAt: result.expiresAt });
        await loadStatus();
      } else {
        setRedeemCode('');
        await loadStatus();
        setMessage('This Arcade profile is now a chat administrator.');
      }
      return result;
    } catch (requestError) {
      setError(getErrorMessage(requestError));
      return null;
    } finally {
      setBusy(false);
    }
  };

  const bootstrap = async (event) => {
    event.preventDefault();
    const result = await submitAdminAction(
      'bootstrap',
      {},
      { 'Admin-Key': siteAdminPassword },
    );
    setSiteAdminPassword('');
    if (result) setMessage('This profile is now the first chat administrator.');
  };

  const createInvite = async () => {
    await submitAdminAction('invite');
  };

  const redeemInvite = async (event) => {
    event.preventDefault();
    await submitAdminAction('redeem', { code: redeemCode.trim() });
  };

  const revokeAdmin = async (targetProfileId) => {
    await submitAdminAction('revoke', { targetProfileId });
  };

  const removeGlobalBan = async (targetProfileId) => {
    await submitAdminAction('global-unban', { targetProfileId });
  };

  const removeGlobalGhostBan = async (targetProfileId) => {
    await submitAdminAction('global-ghost-unban', { targetProfileId });
  };

  const toggleArcadePin = async () => {
    const disabled = !arcadePinDisabled;
    if (
      disabled
      && !window.confirm('Disable the PIN gate for the Arcade games for everyone? Visitors with the Arcade URL will be able to open the games. This does not grant admin access.')
    ) {
      return;
    }

    setBusy(true);
    setError('');
    setMessage('');
    try {
      const response = await fetch('/api/arcade-pin-bypass', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ disabled }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not update the emergency PIN setting.');
      setArcadePinDisabled(result.disabled === true);
      setArcadePinStatusError('');
      setMessage(result.disabled
        ? 'The Arcade PIN is disabled for all game visitors.'
        : 'The Arcade PIN is required again to open the games.');
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="arcade-page">
      <header className="arcade-header">
        <p className="arcade-eyebrow">ARCADE · CHAT SETTINGS</p>
        <h1>Chat admin<span>.</span></h1>
        <p className="arcade-lede">
          Manage Arcade chat and the site-wide admin panel.
        </p>
      </header>
      <section className="arcade-panel arcade-chat-admin-panel" aria-label="Arcade chat administration">
        <Link className="arcade-back-button" to="/arcade">← Back to Arcade</Link>
        <ArcadeProfilePanel />

        {loading ? (
          <p className="arcade-note">Checking your Arcade profile…</p>
        ) : !user ? (
          <p className="arcade-note">Sign in with an Arcade profile above to manage or join chat administration.</p>
        ) : !status ? (
          <p className="arcade-note">Checking chat admin access…</p>
        ) : status?.isAdmin ? (
          <>
            <section className="arcade-emergency-panel" aria-label="Emergency Arcade PIN control">
              <h2>Emergency Arcade access</h2>
              <p>
                Disable the PIN gate for Arcade games if verification is unavailable. This does not grant access to /arcade/admin or site-admin controls. The switch is stored separately from the site database, so it can still work during a D1 outage.
              </p>
              {arcadePinDisabled === null ? (
                <div>
                  <p className={arcadePinStatusError ? 'arcade-error' : 'arcade-note'} role={arcadePinStatusError ? 'alert' : undefined}>
                    {arcadePinStatusError || 'Loading emergency access status…'}
                  </p>
                  {arcadePinStatusError && (
                    <button
                      type="button"
                      className="arcade-quiet-button"
                      onClick={() => loadStatus().catch((requestError) => setError(getErrorMessage(requestError)))}
                      disabled={busy}
                    >
                      Retry status
                    </button>
                  )}
                </div>
              ) : (
                <div className="arcade-emergency-controls">
                  <p role="status">
                    {arcadePinDisabled
                      ? 'PIN disabled — Arcade games are open to all visitors.'
                      : 'PIN required — visitors must enter the configured code to play.'}
                  </p>
                  <button
                    type="button"
                    className={arcadePinDisabled ? 'arcade-quiet-button' : 'arcade-button'}
                    onClick={toggleArcadePin}
                    disabled={busy}
                    aria-pressed={arcadePinDisabled}
                  >
                    {busy
                      ? 'Updating…'
                      : arcadePinDisabled
                        ? 'Re-enable PIN'
                        : 'Disable game PIN for everyone'}
                  </button>
                </div>
              )}
            </section>
            <h2>Chat administrators</h2>
            <p className="arcade-game-description">
              Up to two Arcade profiles can administer chat rooms. Invitations expire after 24 hours and work once.
              Every admin can issue or revoke admin access, manage rooms, delete messages, kick or mute members, issue chat-wide bans or silent ghost bans, and use the site admin panel.
            </p>
            <Link className="arcade-back-button" to="/admin">Open site admin panel</Link>
            <ArcadeCatalogManager />
            <ul className="arcade-chat-admin-list">
              {(status.admins || []).map((admin) => (
                <li key={admin.profileId}>
                  <div>
                    <strong>{admin.username}</strong>
                    <span>{admin.profileId === user.id ? 'You' : `Added ${new Date(admin.createdAt).toLocaleDateString()}`}</span>
                  </div>
                  {admin.profileId !== user.id && (
                    <button
                      type="button"
                      className="arcade-quiet-button"
                      onClick={() => revokeAdmin(admin.profileId)}
                      disabled={busy}
                    >
                      Remove access
                    </button>
                  )}
                </li>
              ))}
            </ul>
            {(status.admins || []).length < (status.maxAdmins || 2) && (
              <div className="arcade-chat-invite">
                <button type="button" className="arcade-button" onClick={createInvite} disabled={busy}>
                  {busy ? 'Creating invite…' : invite ? 'Create a new invite' : 'Create one-use invite'}
                </button>
                {invite && (
                  <div>
                    <label htmlFor="arcade-chat-admin-invite">Share this code with your second admin</label>
                    <input id="arcade-chat-admin-invite" readOnly value={invite.code} onFocus={(event) => event.target.select()} />
                    <p className="arcade-note">
                      Creating another invite invalidates this one. Expires {new Date(invite.expiresAt).toLocaleString()}.
                    </p>
                  </div>
                )}
              </div>
            )}
            <section className="arcade-chat-global-bans" aria-label="Chat-wide bans">
              <h3>Chat-wide bans</h3>
              {status.globalBans?.length ? (
                <ul className="arcade-chat-admin-list">
                  {status.globalBans.map((ban) => (
                    <li key={ban.profileId}>
                      <div>
                        <strong>{ban.username}</strong>
                        <span>Banned {new Date(ban.bannedAt).toLocaleDateString()}</span>
                      </div>
                      <button
                        type="button"
                        className="arcade-quiet-button"
                        onClick={() => removeGlobalBan(ban.profileId)}
                        disabled={busy}
                      >
                        Unban from chat
                      </button>
                    </li>
                  ))}
                </ul>
              ) : <p className="arcade-note">No chat-wide bans.</p>}
            </section>
            <section className="arcade-chat-global-bans" aria-label="Ghost-banned profiles">
              <h3>Ghost-banned profiles</h3>
              <p className="arcade-note">
                Their chat messages are silently discarded across Arcade rooms; they can still read chat.
              </p>
              {status.globalGhostBans?.length ? (
                <ul className="arcade-chat-admin-list">
                  {status.globalGhostBans.map((ban) => (
                    <li key={ban.profileId}>
                      <div>
                        <strong>{ban.username}</strong>
                        <span>Ghost-banned {new Date(ban.bannedAt).toLocaleDateString()}</span>
                      </div>
                      <button
                        type="button"
                        className="arcade-quiet-button"
                        onClick={() => removeGlobalGhostBan(ban.profileId)}
                        disabled={busy}
                      >
                        Remove ghost ban
                      </button>
                    </li>
                  ))}
                </ul>
              ) : <p className="arcade-note">No ghost-banned profiles.</p>}
            </section>
          </>
        ) : status?.initialized ? (
          <>
            <h2>Join chat administration</h2>
            <p className="arcade-game-description">Paste the one-use invite from an existing chat admin.</p>
            <form className="arcade-chat-invite" onSubmit={redeemInvite}>
              <label htmlFor="arcade-chat-admin-code">Invitation code</label>
              <input
                id="arcade-chat-admin-code"
                value={redeemCode}
                onChange={(event) => setRedeemCode(event.target.value)}
                maxLength={64}
                autoComplete="off"
                required
              />
              <button type="submit" className="arcade-button" disabled={busy}>
                {busy ? 'Checking invite…' : 'Redeem invite'}
              </button>
            </form>
          </>
        ) : (
          <>
            <h2>Set up chat administration</h2>
            <p className="arcade-game-description">
              The first chat admin must be an existing site admin. This check grants a role for Arcade chat only.
            </p>
            <form className="arcade-chat-invite" onSubmit={bootstrap}>
              <label htmlFor="arcade-site-admin-password">Existing site admin password</label>
              <input
                id="arcade-site-admin-password"
                type="password"
                value={siteAdminPassword}
                onChange={(event) => setSiteAdminPassword(event.target.value)}
                autoComplete="current-password"
                required
              />
              <button type="submit" className="arcade-button" disabled={busy}>
                {busy ? 'Verifying…' : 'Set up chat admin'}
              </button>
            </form>
          </>
        )}

        {message && <p className="arcade-note" role="status">{message}</p>}
        {error && <p className="arcade-error" role="alert">{error}</p>}
      </section>
    </main>
  );
}

export default function ArcadeChatAdmin() {
  return (
    <ArcadeProfileProvider>
      <AdminCallAlert />
      <ArcadeChatAdminContent />
    </ArcadeProfileProvider>
  );
}
