import { useEffect, useRef, useState } from 'react';
import { useArcadeProfile } from './ArcadeProfileContext.js';

function playAdminPingSound() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    [880, 1174.66, 1318.5].forEach((freq, index) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + index * 0.11);
      gain.gain.setValueAtTime(0.16, now + index * 0.11);
      gain.gain.exponentialRampToValueAtTime(0.001, now + index * 0.11 + 0.25);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + index * 0.11);
      osc.stop(now + index * 0.11 + 0.26);
    });
  } catch {
    // Audio playback may be blocked before user interaction
  }
}

export default function AdminCallAlert({ onJumpToChatRoom }) {
  const { user } = useArcadeProfile();
  const [isAdmin, setIsAdmin] = useState(false);
  const [alerts, setAlerts] = useState([]);
  const [soundEnabled, setSoundEnabled] = useState(() => {
    try {
      return localStorage.getItem('arcade_admin_ping_sound') !== 'off';
    } catch {
      return true;
    }
  });
  const socketRef = useRef(null);
  const knownIdsRef = useRef(new Set());
  const soundEnabledRef = useRef(soundEnabled);
  soundEnabledRef.current = soundEnabled;

  const toggleSound = () => {
    setSoundEnabled((enabled) => {
      const next = !enabled;
      try {
        localStorage.setItem('arcade_admin_ping_sound', next ? 'on' : 'off');
      } catch {
        // The preference still applies until the page is closed.
      }
      return next;
    });
  };

  useEffect(() => {
    if (!user) {
      setIsAdmin(false);
      setAlerts([]);
      return undefined;
    }

    let active = true;
    const syncStatus = async () => {
      try {
        const res = await fetch('/api/arcade-chat-admin');
        if (!res.ok) return;
        const data = await res.json();
        if (!active) return;
        setIsAdmin(Boolean(data.isAdmin));
        if (data.isAdmin && Array.isArray(data.alerts)) {
          data.alerts.forEach((alert) => {
            if (!knownIdsRef.current.has(alert.id)) {
              knownIdsRef.current.add(alert.id);
              if (soundEnabledRef.current) playAdminPingSound();
            }
          });
          setAlerts(data.alerts);
        }
      } catch {
        // Ignore transient network errors
      }
    };

    syncStatus();
    const pollInterval = window.setInterval(syncStatus, 25_000);
    return () => {
      active = false;
      window.clearInterval(pollInterval);
    };
  }, [user]);

  useEffect(() => {
    if (!user || !isAdmin) {
      socketRef.current?.close();
      socketRef.current = null;
      return undefined;
    }

    let closed = false;
    let pingTimer = null;
    const url = new URL('/api/arcade-chat-admin?ws=1', window.location.href);
    url.protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const socket = new WebSocket(url);
    socketRef.current = socket;

    socket.addEventListener('open', () => {
      pingTimer = window.setInterval(() => {
        if (socket.readyState === WebSocket.OPEN) {
          socket.send(JSON.stringify({ type: 'ping' }));
        }
      }, 20_000);
    });

    socket.addEventListener('message', (event) => {
      if (closed || socketRef.current !== socket) return;
      let msg;
      try {
        msg = JSON.parse(event.data);
      } catch {
        return;
      }
      if (msg.type === 'admin-init' && Array.isArray(msg.alerts)) {
        msg.alerts.forEach((a) => knownIdsRef.current.add(a.id));
        setAlerts(msg.alerts);
      } else if (msg.type === 'admin-call' && msg.alert) {
        knownIdsRef.current.add(msg.alert.id);
        setAlerts((prev) => [...prev.filter((a) => a.id !== msg.alert.id), msg.alert]);
        if (soundEnabledRef.current) playAdminPingSound();
      } else if (msg.type === 'admin-alert-dismissed') {
        setAlerts((prev) => (msg.alertId ? prev.filter((a) => a.id !== msg.alertId) : []));
      }
    });

    return () => {
      closed = true;
      if (pingTimer) window.clearInterval(pingTimer);
      socket.close();
    };
  }, [isAdmin, user]);

  const dismissAlert = async (alertId) => {
    setAlerts((prev) => prev.filter((a) => a.id !== alertId));
    try {
      await fetch('/api/arcade-chat-admin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'dismiss-alert', alertId }),
      });
    } catch {
      // Best-effort dismiss
    }
  };

  if (!isAdmin) return null;

  if (alerts.length === 0) {
    return (
      <button
        type="button"
        className="arcade-admin-sound-toggle"
        aria-pressed={soundEnabled}
        onClick={toggleSound}
      >
        Admin alert sound: {soundEnabled ? 'on' : 'off'}
      </button>
    );
  }

  const latest = alerts[alerts.length - 1];

  return (
    <div className="arcade-admin-ping-overlay" role="alertdialog" aria-modal="false" aria-labelledby="admin-ping-title">
      <div className="arcade-admin-ping-card">
        <div className="arcade-admin-ping-badge">ADMIN PING · MODERATION REQUESTED ({alerts.length})</div>
        <h2 id="admin-ping-title">
          {latest.callerUsername} called an admin!
        </h2>
        <p className="arcade-admin-ping-meta">
          Where: <strong>{latest.roomName || latest.source || 'Arcade Chat'}</strong>
          {latest.roomCode ? <> · Code: <code>{latest.roomCode}</code></> : null}
          {' · '}
          {new Date(latest.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
        </p>
        {latest.reason && (
          <p className="arcade-admin-ping-reason">&ldquo;{latest.reason}&rdquo;</p>
        )}
        <div className="arcade-game-controls">
          <button
            type="button"
            className="arcade-quiet-button"
            aria-pressed={soundEnabled}
            onClick={toggleSound}
          >
            Sound {soundEnabled ? 'on' : 'off'}
          </button>
          {latest.source === 'after-hours-chat' && latest.roomCode && onJumpToChatRoom && (
            <button
              type="button"
              className="arcade-button"
              onClick={() => onJumpToChatRoom(latest.roomCode)}
            >
              Moderate room {latest.roomCode}
            </button>
          )}
          <button
            type="button"
            className="arcade-quiet-button"
            onClick={() => dismissAlert(latest.id)}
          >
            Dismiss alert
          </button>
        </div>
      </div>
    </div>
  );
}
