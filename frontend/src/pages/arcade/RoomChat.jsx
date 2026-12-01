import { useEffect, useRef, useState } from 'react';

export default function RoomChat({ socketRef, messages = [], connected = false }) {
  const [expanded, setExpanded] = useState(false);
  const [draft, setDraft] = useState('');
  const [notices, setNotices] = useState([]);
  const [cooldownUntil, setCooldownUntil] = useState(0);
  const [nowMs, setNowMs] = useState(Date.now());
  const bottomRef = useRef(null);

  useEffect(() => {
    if (expanded) bottomRef.current?.scrollIntoView({ block: 'end' });
  }, [expanded, messages.length, notices.length]);

  useEffect(() => {
    const socket = socketRef.current;
    if (!connected || !socket) return undefined;
    const onMessage = (event) => {
      let msg;
      try {
        msg = JSON.parse(event.data);
      } catch {
        return;
      }
      if (msg.type === 'system') {
        setNotices((prev) => [
          ...prev,
          { id: crypto.randomUUID(), text: msg.message, tone: 'system', createdAt: Date.now() },
        ].slice(-6));
      } else if (msg.type === 'error' && msg.message) {
        if (msg.cooldownUntil) {
          setCooldownUntil(msg.cooldownUntil);
        }
        if (msg.cooldownUntil || msg.callAdminCooldownUntil || msg.message.includes('admin')) {
          setNotices((prev) => [
            ...prev,
            { id: crypto.randomUUID(), text: msg.message, tone: 'error', createdAt: Date.now() },
          ].slice(-6));
        }
      }
    };
    socket.addEventListener('message', onMessage);
    return () => socket.removeEventListener('message', onMessage);
  }, [connected, socketRef]);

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

  const sendText = (rawText) => {
    const text = rawText.trim();
    const socket = socketRef.current;
    if (!text || !connected || socket?.readyState !== WebSocket.OPEN) return false;
    socket.send(JSON.stringify({ type: 'chat', text }));
    return true;
  };

  const sendMessage = (event) => {
    event.preventDefault();
    if (sendText(draft)) setDraft('');
  };

  return (
    <aside className={`arcade-room-chat${expanded ? ' is-expanded' : ''}`} aria-label="Game room chat">
      {expanded && (
        <div className="arcade-room-chat-panel">
          <div className="arcade-room-chat-heading">
            <div>
              <strong>Room chat</strong>
              <span>{connected ? 'Connected · /calladmin or /kaldadmin' : 'Reconnect to chat'}</span>
            </div>
            <div className="arcade-game-controls">
              <button
                type="button"
                className="arcade-quiet-button"
                disabled={!connected}
                onClick={() => sendText('/calladmin Moderation requested in game room')}
              >
                /calladmin
              </button>
              <button type="button" className="arcade-quiet-button" onClick={() => setExpanded(false)}>
                Close
              </button>
            </div>
          </div>
          <ol className="arcade-room-chat-messages" aria-live="polite" aria-relevant="additions">
            {messages.map((message) => (
              <li key={message.id}>
                <strong>{message.username}</strong>
                <p>{message.text}</p>
                <time dateTime={new Date(message.createdAt).toISOString()}>
                  {new Date(message.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </time>
              </li>
            ))}
            {notices.map((notice) => (
              <li key={notice.id} className={`arcade-chat-system-notice${notice.tone === 'error' ? ' is-error' : ''}`}>
                <strong>{notice.tone === 'error' ? 'Notice' : 'System'}</strong>
                <p>{notice.text}</p>
              </li>
            ))}
            {!messages.length && !notices.length && (
              <li className="arcade-room-chat-empty">No messages yet. Say hi or type /calladmin.</li>
            )}
            <li ref={bottomRef} aria-hidden="true" />
          </ol>
          {cooldownRemainingSec > 0 && (
            <div className="arcade-chat-status-strip">
              <span className="arcade-cooldown-pill">Cooldown: {cooldownRemainingSec}s</span>
            </div>
          )}
          <form className="arcade-room-chat-form" onSubmit={sendMessage}>
            <label className="arcade-sr-only" htmlFor="arcade-game-chat-message">Message your game room</label>
            <input
              id="arcade-game-chat-message"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              maxLength={500}
              placeholder={cooldownRemainingSec > 0 ? `Cooldown (${cooldownRemainingSec}s)…` : 'Message the room…'}
              disabled={!connected}
            />
            <button type="submit" className="arcade-button" disabled={!connected || !draft.trim() || cooldownRemainingSec > 0}>
              Send
            </button>
          </form>
        </div>
      )}
      <button
        type="button"
        className="arcade-room-chat-toggle"
        aria-expanded={expanded}
        onClick={() => setExpanded((current) => !current)}
      >
        {expanded ? 'Hide game chat' : `Game chat${messages.length ? ` · ${messages.length}` : ''}`}
      </button>
    </aside>
  );
}
