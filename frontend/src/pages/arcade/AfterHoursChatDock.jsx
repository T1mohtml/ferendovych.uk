import { useEffect, useRef, useState } from 'react';
import { useArcadeProfile } from './ArcadeProfileContext.js';
import { useAfterHoursChat } from './AfterHoursChatContext.js';

export default function AfterHoursChatDock({ onOpenFullChat }) {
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
    dockExpanded,
    unreadCount,
    toggleDock,
    connect,
    requestRoom,
    leaveRoom,
    sendMessage,
  } = useAfterHoursChat();

  const [draft, setDraft] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [newRoomName, setNewRoomName] = useState('');
  const [newVisibility, setNewVisibility] = useState('public');
  const [nowMs, setNowMs] = useState(Date.now());
  const bottomRef = useRef(null);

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

  useEffect(() => {
    if (dockExpanded) bottomRef.current?.scrollIntoView({ block: 'end' });
  }, [dockExpanded, snapshot?.messages?.length, systemNotices.length]);

  const cooldownRemainingSec = cooldownUntil > nowMs
    ? Math.ceil((cooldownUntil - nowMs) / 1000)
    : 0;

  const activeRoom = snapshot?.room || room;

  const handleSend = (event) => {
    event.preventDefault();
    if (!draft.trim()) return;
    if (sendMessage(draft)) setDraft('');
  };

  return (
    <aside className={`arcade-afterhours-dock${dockExpanded ? ' is-expanded' : ''}`} aria-label="After-hours chat dock">
      {dockExpanded && (
        <div className="arcade-afterhours-dock-panel">
          <div className="arcade-room-chat-heading">
            <div>
              <strong>{activeRoom ? activeRoom.name : 'After-hours chat'}</strong>
              <span>
                {activeRoom
                  ? `${activeRoom.code} · ${connected ? `${snapshot?.members?.length || 0} online` : 'Reconnecting…'}`
                  : 'Connect while you play'}
              </span>
            </div>
            <div className="arcade-game-controls">
              {onOpenFullChat && (
                <button type="button" className="arcade-quiet-button" onClick={() => {
                  toggleDock(false);
                  onOpenFullChat();
                }}>
                  Full view
                </button>
              )}
              <button type="button" className="arcade-quiet-button" onClick={() => toggleDock(false)}>
                Minimize
              </button>
            </div>
          </div>

          {!user ? (
            <div className="arcade-afterhours-dock-setup">
              <p className="arcade-note">Pick a player name at the top of the Arcade page to join After-hours chat.</p>
            </div>
          ) : !room ? (
            <div className="arcade-afterhours-dock-setup">
              <form
                className="arcade-afterhours-dock-form"
                onSubmit={(event) => {
                  event.preventDefault();
                  requestRoom('join', { code: joinCode });
                }}
              >
                <label htmlFor="dock-chat-code">Join with room code</label>
                <div className="arcade-game-controls">
                  <input
                    id="dock-chat-code"
                    value={joinCode}
                    onChange={(event) => setJoinCode(event.target.value.toUpperCase())}
                    maxLength={7}
                    placeholder="ABC2345"
                    required
                  />
                  <button type="submit" className="arcade-button" disabled={busy || joinCode.length !== 7}>
                    Join
                  </button>
                </div>
              </form>

              <form
                className="arcade-afterhours-dock-form"
                onSubmit={(event) => {
                  event.preventDefault();
                  requestRoom('create', { name: newRoomName, visibility: newVisibility });
                }}
              >
                <label htmlFor="dock-chat-name">Or start a room</label>
                <input
                  id="dock-chat-name"
                  value={newRoomName}
                  onChange={(event) => setNewRoomName(event.target.value)}
                  minLength={2}
                  maxLength={32}
                  placeholder="Room name"
                  required
                />
                <div className="arcade-game-controls">
                  <select value={newVisibility} onChange={(event) => setNewVisibility(event.target.value)}>
                    <option value="public">Public</option>
                    <option value="private">Private</option>
                  </select>
                  <button type="submit" className="arcade-button" disabled={busy || newRoomName.trim().length < 2}>
                    Create
                  </button>
                </div>
              </form>

              {rooms.length > 0 && (
                <div className="arcade-afterhours-dock-rooms">
                  <strong>Public rooms</strong>
                  <ul>
                    {rooms.slice(0, 6).map((publicRoom) => (
                      <li key={publicRoom.code}>
                        <span>{publicRoom.name} ({publicRoom.onlineCount})</span>
                        <button
                          type="button"
                          className="arcade-quiet-button"
                          disabled={busy}
                          onClick={() => requestRoom('join', { code: publicRoom.code })}
                        >
                          Join
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {error && <p className="arcade-error" role="alert">{error}</p>}
            </div>
          ) : (
            <>
              <ol className="arcade-room-chat-messages" aria-live="polite" aria-relevant="additions">
                {(snapshot?.messages || []).map((message) => (
                  <li key={message.id}>
                    <strong>{message.username}</strong>
                    <p>{message.text}</p>
                    <time dateTime={new Date(message.createdAt).toISOString()}>
                      {new Date(message.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </time>
                  </li>
                ))}
                {systemNotices.map((notice) => (
                  <li key={notice.id} className="arcade-chat-system-notice">
                    <strong>System</strong>
                    <p>{notice.text}</p>
                  </li>
                ))}
                {!snapshot?.messages?.length && !systemNotices.length && (
                  <li className="arcade-room-chat-empty">No messages yet. Type /calladmin or /kaldadmin to alert an admin.</li>
                )}
                <li ref={bottomRef} aria-hidden="true" />
              </ol>

              {(cooldownRemainingSec > 0 || error) && (
                <div className="arcade-chat-status-strip">
                  {cooldownRemainingSec > 0 && (
                    <span className="arcade-cooldown-pill">Cooldown: {cooldownRemainingSec}s</span>
                  )}
                  {error && <span className="arcade-error">{error}</span>}
                </div>
              )}

              <div className="arcade-afterhours-dock-footer">
                <div className="arcade-game-controls">
                  {!connected && (
                    <button type="button" className="arcade-quiet-button" onClick={() => connect(room.code)}>
                      Reconnect
                    </button>
                  )}
                  <button
                    type="button"
                    className="arcade-quiet-button"
                    disabled={!connected}
                    onClick={() => sendMessage('/calladmin Requested moderation in After-hours chat')}
                  >
                    /calladmin
                  </button>
                  <button type="button" className="arcade-quiet-button" onClick={leaveRoom}>
                    Leave
                  </button>
                </div>
                <form className="arcade-room-chat-form" onSubmit={handleSend}>
                  <label className="arcade-sr-only" htmlFor="dock-chat-input">Message After-hours chat</label>
                  <input
                    id="dock-chat-input"
                    value={draft}
                    onChange={(event) => setDraft(event.target.value)}
                    maxLength={500}
                    placeholder={cooldownRemainingSec > 0 ? `Cooldown (${cooldownRemainingSec}s)…` : 'Say something or /calladmin…'}
                    disabled={!connected}
                  />
                  <button type="submit" className="arcade-button" disabled={!connected || !draft.trim() || cooldownRemainingSec > 0}>
                    Send
                  </button>
                </form>
              </div>
            </>
          )}
        </div>
      )}

      <button
        type="button"
        className="arcade-afterhours-dock-toggle"
        aria-expanded={dockExpanded}
        onClick={() => toggleDock()}
      >
        {dockExpanded
          ? 'Hide After-hours chat'
          : room
            ? `After-hours: ${activeRoom?.name || room.code}${unreadCount > 0 ? ` (${unreadCount})` : ''}`
            : 'After-hours chat'}
      </button>
    </aside>
  );
}
