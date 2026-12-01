import { useEffect, useState } from 'react';
import { useArcadeProfile } from './ArcadeProfileContext.js';
import { useAfterHoursChat } from './AfterHoursChatContext.js';
import ArcadeRules from './ArcadeRules.jsx';

export default function ArcadeChat({ initialJoinCode = '', onClearInitialJoinCode }) {
  const { user } = useArcadeProfile();
  const {
    rooms,
    room,
    snapshot,
    error,
    systemNotices,
    cooldownUntil,
    busy,
    connected,
    connect,
    requestRoom,
    leaveRoom,
    sendMessage,
    manageRoom,
  } = useAfterHoursChat();

  const [name, setName] = useState('');
  const [visibility, setVisibility] = useState('public');
  const [editRoomName, setEditRoomName] = useState('');
  const [editVisibility, setEditVisibility] = useState('public');
  const [roomCode, setRoomCode] = useState('');
  const [draft, setDraft] = useState('');
  const [copyMessage, setCopyMessage] = useState('');
  const [cooldownSeconds, setCooldownSeconds] = useState(30);
  const [cooldownScope, setCooldownScope] = useState('room');
  const [nowMs, setNowMs] = useState(Date.now());

  useEffect(() => {
    if (snapshot?.room) {
      setEditRoomName(snapshot.room.name);
      setEditVisibility(snapshot.room.visibility);
    } else if (room) {
      setEditRoomName(room.name);
      setEditVisibility(room.visibility);
    }
  }, [room, snapshot?.room]);

  useEffect(() => {
    if (!initialJoinCode || !user) return;
    if (room?.code !== initialJoinCode) {
      requestRoom('join', { code: initialJoinCode });
    }
    onClearInitialJoinCode?.();
  }, [initialJoinCode, onClearInitialJoinCode, requestRoom, room?.code, user]);

  useEffect(() => {
    if (cooldownUntil <= Date.now()) return undefined;
    setNowMs(Date.now());
    const interval = window.setInterval(() => {
      const current = Date.now();
      setNowMs(current);
      if (current >= cooldownUntil) window.clearInterval(interval);
    }, 300);
    return () => window.clearInterval(interval);
  }, [cooldownUntil]);

  const cooldownRemainingSec = cooldownUntil > nowMs
    ? Math.ceil((cooldownUntil - nowMs) / 1000)
    : 0;

  const handleSend = () => {
    if (!draft.trim()) return;
    if (sendMessage(draft)) setDraft('');
  };

  const closeRoom = () => {
    if (window.confirm('Close this room for everyone? Its invite code will stop working.')) {
      manageRoom('close-room');
    }
  };

  const banMember = (member, scope) => {
    const message = scope === 'global'
      ? `Ban ${member.username} from all Arcade chat?`
      : `Ban ${member.username} from this room until an admin unbans them?`;
    if (window.confirm(message)) {
      manageRoom(scope === 'global' ? 'global-ban' : 'ban', {
        targetProfileId: member.profileId,
        ...(scope === 'global' ? { targetUsername: member.username } : {}),
      });
    }
  };

  const ghostBanMember = (member) => {
    if (window.confirm(`Silently discard ${member.username}'s messages across Arcade chat? They will not see an error.`)) {
      manageRoom('global-ghost-ban', {
        targetProfileId: member.profileId,
        targetUsername: member.username,
      });
    }
  };

  const activeRoom = snapshot?.room || room;
  const canManageRoom = snapshot?.isAdmin || snapshot?.isOwner;

  const copyRoomCode = async () => {
    try {
      await navigator.clipboard.writeText(room.code);
      setCopyMessage('Copied!');
    } catch {
      setCopyMessage('Copy is unavailable here. Select the code to share it.');
    }
  };

  return (
    <section className="arcade-game arcade-chat-game" aria-labelledby="arcade-chat-title">
      <div className="arcade-game-heading">
        <div>
          <h2 id="arcade-chat-title">After-hours chat</h2>
          <p className="arcade-game-description">
            Make a public hangout or share a private room code. Your connection stays active even while playing other games!
            Type <code>/calladmin</code> or <code>/kaldadmin</code> to ping online admins (once every 5 minutes).
          </p>
        </div>
      </div>

      {!user && <p className="arcade-note">Choose an Arcade nickname above before joining a room.</p>}

      {!room ? (
        <>
          <div className="arcade-chat-create">
            <label htmlFor="arcade-chat-room-name">Room name (required)</label>
            <input
              id="arcade-chat-room-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              minLength={2}
              maxLength={32}
              placeholder="The late lobby"
              required
            />
            <label htmlFor="arcade-chat-visibility">Visibility</label>
            <select
              id="arcade-chat-visibility"
              value={visibility}
              onChange={(event) => setVisibility(event.target.value)}
            >
              <option value="public">Public — listed for anyone to join</option>
              <option value="private">Private — invite code only</option>
            </select>
            <button
              type="button"
              className="arcade-button"
              onClick={() => requestRoom('create', { name, visibility })}
              disabled={!user || busy || name.trim().length < 2}
            >
              {busy ? 'Opening room…' : 'Create chat room'}
            </button>
          </div>
          <form
            className="arcade-join-room"
            onSubmit={(event) => {
              event.preventDefault();
              requestRoom('join', { code: roomCode });
            }}
          >
            <label htmlFor="arcade-chat-room-code">Join with a room code</label>
            <div className="arcade-game-controls">
              <input
                id="arcade-chat-room-code"
                value={roomCode}
                onChange={(event) => setRoomCode(event.target.value.toUpperCase())}
                maxLength={7}
                autoComplete="off"
                spellCheck="false"
                required
              />
              <button type="submit" className="arcade-button" disabled={!user || busy || roomCode.length !== 7}>
                Join room
              </button>
            </div>
          </form>
          <div className="arcade-directory-section">
            <h3>Public chat rooms</h3>
            {rooms.length ? (
              <ul className="arcade-directory-list">
                {rooms.map((publicRoom) => (
                  <li key={publicRoom.code}>
                    <div>
                      <strong>{publicRoom.name}</strong>
                      <span>{publicRoom.owner} · {publicRoom.onlineCount} online</span>
                    </div>
                    <button
                      type="button"
                      className="arcade-button"
                      onClick={() => requestRoom('join', { code: publicRoom.code })}
                      disabled={!user || busy}
                    >
                      Join
                    </button>
                  </li>
                ))}
              </ul>
            ) : <p className="arcade-note">No public rooms yet.</p>}
          </div>
        </>
      ) : (
        <>
          <div className="arcade-room-invite">
            <div>
              <span>
                {activeRoom.name} · {activeRoom.visibility === 'public' ? 'PUBLIC ROOM' : 'PRIVATE INVITE'}
                {activeRoom.locked ? ' · LOCKED' : ''}
              </span>
              <strong>{room.code}</strong>
            </div>
            <button type="button" className="arcade-quiet-button" onClick={copyRoomCode}>Copy code</button>
          </div>
          {copyMessage && <p className="arcade-note" aria-live="polite">{copyMessage}</p>}
          <p className="arcade-game-message" aria-live="polite">
            {connected
              ? `${snapshot?.members?.length || 0} members online`
              : 'Connecting to the room…'}
          </p>
          <div className="arcade-chat-layout">
            <section className="arcade-chat-history" aria-label="Room messages">
              <ol className="arcade-chat-messages" aria-live="polite" aria-relevant="additions">
                {(snapshot?.messages || []).map((message) => (
                  <li key={message.id}>
                    <div>
                      <strong>{message.username}</strong>
                      <time dateTime={new Date(message.createdAt).toISOString()}>
                        {new Date(message.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </time>
                    </div>
                    <p>{message.text}</p>
                    {snapshot?.isAdmin && (
                      <button
                        type="button"
                        className="arcade-chat-moderation-button"
                        onClick={() => manageRoom('delete-message', { messageId: message.id })}
                      >
                        Delete message
                      </button>
                    )}
                  </li>
                ))}
                {systemNotices.map((notice) => (
                  <li key={notice.id} className="arcade-chat-system-notice">
                    <div>
                      <strong>System</strong>
                      <time dateTime={new Date(notice.createdAt).toISOString()}>
                        {new Date(notice.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </time>
                    </div>
                    <p>{notice.text}</p>
                  </li>
                ))}
                {!snapshot?.messages?.length && !systemNotices.length && (
                  <li className="arcade-note">No messages yet. Start the conversation.</li>
                )}
              </ol>

              {cooldownRemainingSec > 0 && (
                <div className="arcade-chat-status-strip">
                  <span className="arcade-cooldown-pill">
                    Chat cooldown active: {cooldownRemainingSec}s remaining
                  </span>
                </div>
              )}

              <div className="arcade-chat-send">
                <label className="arcade-sr-only" htmlFor="arcade-chat-message">Message this room</label>
                <input
                  id="arcade-chat-message"
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  maxLength={500}
                  placeholder={cooldownRemainingSec > 0 ? `Cooldown (${cooldownRemainingSec}s)…` : 'Say something, or type /calladmin or /kaldadmin…'}
                  disabled={!connected}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
                      event.preventDefault();
                      handleSend();
                    }
                  }}
                />
                <button
                  type="button"
                  className="arcade-button"
                  onClick={handleSend}
                  disabled={!connected || !draft.trim() || cooldownRemainingSec > 0}
                >
                  Send
                </button>
              </div>
            </section>
            <aside className="arcade-chat-members" aria-label="Room members">
              <h3>Here now · {snapshot?.members?.length || 0}</h3>
              {canManageRoom && (
                <div className="arcade-cooldown-picker">
                  <label htmlFor="arcade-cooldown-duration">Manual cooldown (5–3600 seconds)</label>
                  <input
                    id="arcade-cooldown-duration"
                    type="number"
                    min="5"
                    max="3600"
                    step="1"
                    value={cooldownSeconds}
                    onChange={(event) => setCooldownSeconds(event.target.value === '' ? '' : Number(event.target.value))}
                  />
                  {snapshot?.isAdmin && (
                    <>
                      <label htmlFor="arcade-cooldown-scope">Apply to</label>
                      <select
                        id="arcade-cooldown-scope"
                        value={cooldownScope}
                        onChange={(event) => setCooldownScope(event.target.value)}
                      >
                        <option value="room">This room</option>
                        <option value="global">All After-hours rooms</option>
                      </select>
                    </>
                  )}
                </div>
              )}
              <ul>
                {(snapshot?.members || []).map((member, index) => {
                  const activeCooldown = (cooldownScope === 'global'
                    ? (snapshot?.globalCooldownMembers || [])
                    : (snapshot?.cooldownMembers || [])).find(
                    (entry) => entry.profileId === member.profileId && entry.until > nowMs,
                  );
                  return (
                    <li key={member.profileId || `${member.username}-${index}`}>
                      <span>
                        {member.username}
                        {member.isOwner ? ' · host' : ''}
                        {snapshot?.isAdmin && member.isAdmin ? ' · admin' : ''}
                      </span>
                      {canManageRoom && member.profileId !== user?.id && member.profileId && (
                        <div className="arcade-chat-member-actions">
                          {activeCooldown ? (
                            <button
                              type="button"
                              className="arcade-chat-moderation-button"
                              onClick={() => manageRoom(
                                cooldownScope === 'global' ? 'clear-global-cooldown' : 'clear-cooldown',
                                { targetProfileId: member.profileId },
                              )}
                            >
                              Clear cooldown
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="arcade-chat-moderation-button"
                              disabled={!Number.isInteger(cooldownSeconds) || cooldownSeconds < 5 || cooldownSeconds > 3600}
                              onClick={() => manageRoom(cooldownScope === 'global' ? 'global-cooldown' : 'cooldown', {
                                targetProfileId: member.profileId,
                                durationSec: cooldownSeconds,
                              })}
                            >
                              {cooldownScope === 'global' ? 'All rooms' : 'Cooldown'} {cooldownSeconds || 0}s
                            </button>
                          )}
                          {snapshot?.isAdmin && (
                            <>
                              <button type="button" className="arcade-chat-kick" onClick={() => manageRoom('kick', { targetProfileId: member.profileId })}>
                                Kick
                              </button>
                              <button type="button" className="arcade-chat-kick" onClick={() => banMember(member, 'room')}>
                                Ban room
                              </button>
                              <button type="button" className="arcade-chat-kick" onClick={() => manageRoom(
                                (snapshot.mutedMembers || []).some((entry) => entry.profileId === member.profileId) ? 'unmute' : 'mute',
                                { targetProfileId: member.profileId },
                              )}>
                                {(snapshot.mutedMembers || []).some((entry) => entry.profileId === member.profileId) ? 'Unmute' : 'Mute'}
                              </button>
                              <button type="button" className="arcade-chat-kick" onClick={() => banMember(member, 'global')}>
                                Ban all chat
                              </button>
                              <button type="button" className="arcade-chat-kick" onClick={() => ghostBanMember(member)}>
                                Ghost-ban all chat
                              </button>
                            </>
                          )}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
              {canManageRoom && !!snapshot?.cooldownMembers?.length && (
                <div className="arcade-chat-moderation-list">
                  <h4>Active cooldowns</h4>
                  {snapshot.cooldownMembers.map((entry) => (
                    <div key={entry.profileId}>
                      <span>{entry.username} ({entry.kind})</span>
                      <button
                        type="button"
                        className="arcade-chat-moderation-button"
                        onClick={() => manageRoom('clear-cooldown', { targetProfileId: entry.profileId })}
                      >
                        Clear
                      </button>
                    </div>
                  ))}
                </div>
              )}
              {snapshot?.isAdmin && !!snapshot?.globalCooldownMembers?.length && (
                <div className="arcade-chat-moderation-list">
                  <h4>Chat-wide cooldowns</h4>
                  {snapshot.globalCooldownMembers.map((entry) => (
                    <div key={entry.profileId}>
                      <span>{entry.username} · {Math.max(1, Math.ceil((entry.until - nowMs) / 1000))}s</span>
                      <button
                        type="button"
                        className="arcade-chat-moderation-button"
                        onClick={() => manageRoom('clear-global-cooldown', { targetProfileId: entry.profileId })}
                      >
                        Clear
                      </button>
                    </div>
                  ))}
                </div>
              )}
              {snapshot?.isAdmin && (
                <>
                  {!!snapshot.bannedMembers?.length && (
                    <div className="arcade-chat-moderation-list">
                      <h4>Room bans</h4>
                      {snapshot.bannedMembers.map((member) => (
                        <div key={member.profileId}>
                          <span>{member.username}</span>
                          <button type="button" className="arcade-chat-moderation-button" onClick={() => manageRoom('unban', { targetProfileId: member.profileId })}>
                            Unban
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                  {!!snapshot.mutedMembers?.length && (
                    <div className="arcade-chat-moderation-list">
                      <h4>Muted in this room</h4>
                      {snapshot.mutedMembers.map((member) => (
                        <div key={member.profileId}>
                          <span>{member.username}</span>
                          <button type="button" className="arcade-chat-moderation-button" onClick={() => manageRoom('unmute', { targetProfileId: member.profileId })}>
                            Unmute
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}
            </aside>
          </div>
          {canManageRoom && (
            <section className="arcade-chat-room-controls" aria-label="Room host controls">
              <h3>{snapshot?.isAdmin && !snapshot?.isOwner ? 'Administrator room controls' : 'Host controls'}</h3>
              <form onSubmit={(event) => {
                event.preventDefault();
                manageRoom('update-room', { name: editRoomName, visibility: editVisibility });
              }}>
                <label htmlFor="arcade-chat-edit-name">Room name</label>
                <input
                  id="arcade-chat-edit-name"
                  value={editRoomName}
                  onChange={(event) => setEditRoomName(event.target.value)}
                  minLength={2}
                  maxLength={32}
                  required
                />
                <label htmlFor="arcade-chat-edit-visibility">Visibility</label>
                <select
                  id="arcade-chat-edit-visibility"
                  value={editVisibility}
                  onChange={(event) => setEditVisibility(event.target.value)}
                >
                  <option value="public">Public</option>
                  <option value="private">Private</option>
                </select>
                <button type="submit" className="arcade-button">Save room settings</button>
              </form>
              <div className="arcade-game-controls">
                <button
                  type="button"
                  className="arcade-quiet-button"
                  onClick={() => manageRoom('lock', { locked: !activeRoom.locked })}
                >
                  {activeRoom.locked ? 'Unlock joining' : 'Lock joining'}
                </button>
                <button type="button" className="arcade-chat-kick" onClick={closeRoom}>Close room</button>
              </div>
              <p className="arcade-note">
                Hosts can manage room settings and apply temporary chat cooldowns. Chat admins can also kick, mute, or ban members.
              </p>
            </section>
          )}
          {error && <p className="arcade-error" role="alert">{error}</p>}
          <div className="arcade-game-controls">
            {!connected && (
              <button type="button" className="arcade-button" onClick={() => connect(room.code)}>
                Reconnect
              </button>
            )}
            <button
              type="button"
              className="arcade-quiet-button"
              disabled={!connected}
              onClick={() => sendMessage('/calladmin Moderation requested in chat')}
            >
              Call admin (/calladmin)
            </button>
            <button type="button" className="arcade-quiet-button" onClick={() => { setCopyMessage(''); leaveRoom(); }}>
              Leave room
            </button>
          </div>
        </>
      )}
      {!room && error && <p className="arcade-error" role="alert">{error}</p>}
      <ArcadeRules />
      <p className="arcade-note">The room retains its latest 100 messages. Spam (&gt;3 messages in 2s) triggers escalating cooldowns (5s → 30s → 2m+).</p>
    </section>
  );
}
