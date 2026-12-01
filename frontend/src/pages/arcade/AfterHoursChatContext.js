import { createContext, createElement, useCallback, useContext, useEffect, useRef, useState } from 'react';

const AfterHoursChatContext = createContext(null);

function getErrorMessage(error) {
  return error instanceof Error ? error.message : 'Something went wrong. Please try again.';
}

export function AfterHoursChatProvider({ children }) {
  const [rooms, setRooms] = useState([]);
  const [room, setRoom] = useState(null);
  const [snapshot, setSnapshot] = useState(null);
  const [error, setError] = useState('');
  const [systemNotices, setSystemNotices] = useState([]);
  const [cooldownUntil, setCooldownUntil] = useState(0);
  const [busy, setBusy] = useState(false);
  const [connected, setConnected] = useState(false);
  const [dockExpanded, setDockExpanded] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const socketRef = useRef(null);
  const lastSeenMessageIdRef = useRef(null);
  const dockExpandedRef = useRef(dockExpanded);
  dockExpandedRef.current = dockExpanded;

  useEffect(() => () => socketRef.current?.close(), []);

  const loadRooms = useCallback(async () => {
    try {
      const response = await fetch('/api/chat?rooms=public');
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not load chat rooms.');
      setRooms(result.rooms || []);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    }
  }, []);

  useEffect(() => {
    loadRooms();
    const interval = window.setInterval(loadRooms, 15_000);
    return () => window.clearInterval(interval);
  }, [loadRooms]);

  const appendNotice = useCallback((text, tone = 'system') => {
    setSystemNotices((prev) => [
      ...prev,
      { id: crypto.randomUUID(), text, tone, createdAt: Date.now() },
    ].slice(-8));
  }, []);

  const connect = useCallback((code) => {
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
        setCooldownUntil(message.myCooldownUntil || 0);
        const latestId = message.messages?.at(-1)?.id || null;
        if (latestId && latestId !== lastSeenMessageIdRef.current) {
          if (lastSeenMessageIdRef.current !== null && !dockExpandedRef.current) {
            setUnreadCount((count) => count + 1);
          }
          lastSeenMessageIdRef.current = latestId;
        }
      } else if (message.type === 'system') {
        appendNotice(message.message, 'system');
      } else if (message.type === 'error') {
        setError(message.message);
        if (message.cooldownUntil) {
          setCooldownUntil(message.cooldownUntil);
        }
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
  }, [appendNotice]);

  const requestRoom = useCallback(async (action, details = {}) => {
    setBusy(true);
    setError('');
    setSystemNotices([]);
    lastSeenMessageIdRef.current = null;
    setUnreadCount(0);
    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(action === 'create'
          ? { action, name: details.name, visibility: details.visibility || 'public' }
          : { action, code: details.code }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not open that chat room.');
      const joinedRoom = result.room;
      setRoom(joinedRoom);
      setCooldownUntil(0);
      connect(joinedRoom.code);
      return joinedRoom;
    } catch (requestError) {
      setError(getErrorMessage(requestError));
      return null;
    } finally {
      setBusy(false);
    }
  }, [connect]);

  const leaveRoom = useCallback(() => {
    const socket = socketRef.current;
    socketRef.current = null;
    socket?.close();
    setRoom(null);
    setSnapshot(null);
    setConnected(false);
    setError('');
    setSystemNotices([]);
    setCooldownUntil(0);
    setUnreadCount(0);
    lastSeenMessageIdRef.current = null;
  }, []);

  const sendMessage = useCallback((text) => {
    const trimmed = typeof text === 'string' ? text.trim() : '';
    const socket = socketRef.current;
    if (!trimmed || socket?.readyState !== WebSocket.OPEN) return false;
    socket.send(JSON.stringify({ type: 'chat', text: trimmed }));
    return true;
  }, []);

  const manageRoom = useCallback((action, details = {}) => {
    const socket = socketRef.current;
    if (socket?.readyState !== WebSocket.OPEN) return;
    socket.send(JSON.stringify({ type: 'manage', action, ...details }));
  }, []);

  const toggleDock = useCallback((next) => {
    setDockExpanded((curr) => {
      const resolved = typeof next === 'boolean' ? next : !curr;
      if (resolved) setUnreadCount(0);
      return resolved;
    });
  }, []);

  const value = {
    rooms,
    room,
    snapshot,
    error,
    setError,
    systemNotices,
    cooldownUntil,
    busy,
    connected,
    dockExpanded,
    unreadCount,
    setUnreadCount,
    toggleDock,
    loadRooms,
    connect,
    requestRoom,
    leaveRoom,
    sendMessage,
    manageRoom,
  };

  return createElement(AfterHoursChatContext.Provider, { value }, children);
}

export function useAfterHoursChat() {
  const ctx = useContext(AfterHoursChatContext);
  if (!ctx) throw new Error('useAfterHoursChat must be used inside AfterHoursChatProvider.');
  return ctx;
}
