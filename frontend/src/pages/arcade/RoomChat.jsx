import { useEffect, useRef, useState } from 'react';

export default function RoomChat({ socketRef, messages = [], connected = false }) {
  const [expanded, setExpanded] = useState(false);
  const [draft, setDraft] = useState('');
  const bottomRef = useRef(null);

  useEffect(() => {
    if (expanded) bottomRef.current?.scrollIntoView({ block: 'end' });
  }, [expanded, messages.length]);

  const sendMessage = (event) => {
    event.preventDefault();
    const text = draft.trim();
    const socket = socketRef.current;
    if (!text || !connected || socket?.readyState !== WebSocket.OPEN) return;
    socket.send(JSON.stringify({ type: 'chat', text }));
    setDraft('');
  };

  return (
    <aside className={`arcade-room-chat${expanded ? ' is-expanded' : ''}`} aria-label="Game room chat">
      {expanded && (
        <div className="arcade-room-chat-panel">
          <div className="arcade-room-chat-heading">
            <div>
              <strong>Room chat</strong>
              <span>{connected ? 'Connected to this game' : 'Reconnect to chat'}</span>
            </div>
            <button type="button" className="arcade-quiet-button" onClick={() => setExpanded(false)}>
              Close
            </button>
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
            {!messages.length && <li className="arcade-room-chat-empty">No messages yet. Say hi.</li>}
            <li ref={bottomRef} aria-hidden="true" />
          </ol>
          <form className="arcade-room-chat-form" onSubmit={sendMessage}>
            <label className="arcade-sr-only" htmlFor="arcade-game-chat-message">Message your game room</label>
            <input
              id="arcade-game-chat-message"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              maxLength={500}
              placeholder="Message the room…"
              disabled={!connected}
            />
            <button type="submit" className="arcade-button" disabled={!connected || !draft.trim()}>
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
