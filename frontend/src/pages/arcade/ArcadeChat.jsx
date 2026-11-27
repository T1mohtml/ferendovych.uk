import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useArcadeProfile } from './ArcadeProfileContext.js';

function getErrorMessage(error) {
  return error instanceof Error ? error.message : 'Something went wrong. Please try again.';
}

export default function ArcadeChat() {
  const { user } = useArcadeProfile();
  const [rooms, setRooms] = useState([]);
  const [name, setName] = useState('');
  const [visibility, setVisibility] = useState('public');
  const [editRoomName, setEditRoomName] = useState('');
  const [editVisibility, setEditVisibility] = useState('public');
  const [roomCode, setRoomCode] = useState('');
  const [room, setRoom] = useState(null);
  const [snapshot, setSnapshot] = useState(null);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const [copyMessage, setCopyMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [connected, setConnected] = useState(false);
  const socketRef = useRef(null);
  const messagesEndRef = useRef(null);

  useEffect(() => () => socketRef.current?.close(), []);

  useEffect(() => {
    let active = true;
    const loadRooms = async () => {
      try {
        const response = await fetch('/api/chat?rooms=public');
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'Could not load chat rooms.');
        if (active) setRooms(result.rooms || []);
      } catch (requestError) {
        if (active) setError(getErrorMessage(requestError));
      }
    };
    loadRooms();
    const interval = window.setInterval(loadRooms, 15_000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView?.({ block: 'end' });
  }, [snapshot?.messages?.length]);

  const connect = (code) => {
    socketRef.current?.close();
    setSnapshot(null);
    setConnected(false);
    setError('');
    const url = new URL('/api/chat', window.location.href);
    url.protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    url.searchParams.set('code', code);
    const socket = new WebSocket(url);
    socketRef.current = socket;
    socket.addEventListener('open', () => {
      if (socketRef.current === socket) setConnected(true);
    });
    socket.addEventListener('message', (event) => {
      if (socketRef.current !== socket) return;
      let message;
      try {
        message = JSON.parse(event.data);
      } catch {
        setError('The room sent an unreadable update. Reconnect to continue.');
        return;
      }
      if (message.type === 'state') {
        setSnapshot(message);
        setError('');
      } else if (message.type === 'error') {
        setError(message.message);
      }
    });
    socket.addEventListener('error', () => {
      if (socketRef.current === socket) {
        setError('Could not connect to that chat room. Check your profile and connection.');
      }
    });
    socket.addEventListener('close', (event) => {
      if (socketRef.current !== socket) return;
      setConnected(false);
      if (event.code === 4003) setError('You were removed or banned from this chat room.');
      if (event.code === 4004) {
        socketRef.current = null;
        setRoom(null);
        setSnapshot(null);
        setError('This chat room was closed by its host or a chat administrator.');
      }
    });
  };

  const requestRoom = async (action, code = '') => {
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(action === 'create'
          ? { action, name, visibility }
          : { action, code }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not open that chat room.');
      const joinedRoom = result.room;
      setRoom(joinedRoom);
      setRoomCode(joinedRoom.code);
      setEditRoomName(joinedRoom.name);
      setEditVisibility(joinedRoom.visibility);
      connect(joinedRoom.code);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setBusy(false);
    }
  };

  const leaveRoom = () => {
    const socket = socketRef.current;
    socketRef.current = null;
    socket?.close();
    setRoom(null);
    setSnapshot(null);
    setConnected(false);
    setDraft('');
    setError('');
    setCopyMessage('');
  };

  const sendMessage = (event) => {
    event.preventDefault();
    const text = draft.trim();
    const socket = socketRef.current;
    if (!text || socket?.readyState !== WebSocket.OPEN) return;
    socket.send(JSON.stringify({ type: 'chat', text }));
    setDraft('');
  };

  const manageRoom = (action, details = {}) => {
    const socket = socketRef.current;
    if (socket?.readyState !== WebSocket.OPEN) return;
    socket.send(JSON.stringify({ type: 'manage', action, ...details }));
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
            Make a public hangout or share a private room code. Rooms have no app-set member limit.
          </p>
        </div>
        <Link className="arcade-quiet-button" to="/arcade/admin">Chat admin</Link>
      </div>

      {!user && <p className="arcade-note">Choose an Arcade nickname above before joining a room.</p>}

      {!room ? (
        <>
          <div className="arcade-chat-create">
            <label htmlFor="arcade-chat-room-name">Room name</label>
            <input
              id="arcade-chat-room-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              minLength={2}
              maxLength={32}
              placeholder="The late lobby"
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
              onClick={() => requestRoom('create')}
              disabled={!user || busy || name.trim().length < 2}
            >
              {busy ? 'Opening room…' : 'Create chat room'}
            </button>
          </div>
          <form
            className="arcade-join-room"
            onSubmit={(event) => {
              event.preventDefault();
              requestRoom('join', roomCode);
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
                      onClick={() => requestRoom('join', publicRoom.code)}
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
                {!snapshot?.messages?.length && <li className="arcade-note">No messages yet. Start the conversation.</li>}
                <li ref={messagesEndRef} aria-hidden="true" />
              </ol>
              <form className="arcade-chat-send" onSubmit={sendMessage}>
                <label className="arcade-sr-only" htmlFor="arcade-chat-message">Message this room</label>
                <input
                  id="arcade-chat-message"
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  maxLength={500}
                  placeholder="Say something…"
                  disabled={!connected}
                />
                <button type="submit" className="arcade-button" disabled={!connected || !draft.trim()}>
                  Send
                </button>
              </form>
            </section>
            <aside className="arcade-chat-members" aria-label="Room members">
              <h3>Here now · {snapshot?.members?.length || 0}</h3>
              <ul>
                {(snapshot?.members || []).map((member, index) => (
                  <li key={member.profileId || `${member.username}-${index}`}>
                    <span>
                      {member.username}
                      {member.isOwner ? ' · host' : ''}
                      {member.isAdmin ? ' · admin' : ''}
                    </span>
                    {snapshot?.isAdmin && member.profileId !== user?.id && member.profileId && (
                      <div className="arcade-chat-member-actions">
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
                      </div>
                    )}
                  </li>
                ))}
              </ul>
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
                Hosts can manage their room but cannot moderate members or administer other rooms. Room bans and mutes remain until an admin changes them.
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
            <button type="button" className="arcade-quiet-button" onClick={leaveRoom}>Leave room</button>
          </div>
        </>
      )}
      {!room && error && <p className="arcade-error" role="alert">{error}</p>}
      <p className="arcade-note">The room retains its latest 100 messages. Concurrent connections are subject to Cloudflare platform limits.</p>
    </section>
  );
}
