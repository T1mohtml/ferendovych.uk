import React, { useState, useEffect } from "react";
import { BrowserRouter as Router, Routes, Route, useLocation } from "react-router-dom";
import Home from "./pages/Home.jsx";
import Climbing from "./pages/Climbing.jsx";
import Admin from "./pages/Admin.jsx";
import ThemeToggle from "./components/ThemeToggle.jsx";
import Navigation from "./components/Navigation.jsx";
import Coding from "./pages/coding.jsx";
import Blog from "./pages/Blog.jsx";
import BlogPost from "./pages/BlogPost.jsx";
import Photography from "./pages/Photography.jsx";
import Arcade from "./pages/Arcade.jsx";
import ArcadeChatAdmin from "./pages/arcade/ArcadeChatAdmin.jsx";

function AppShell({ darkMode, toggleMode }) {
  const location = useLocation();
  const [siteStatus, setSiteStatus] = useState({
    loaded: false,
    underConstructionEnabled: false,
    underConstructionTitle: 'Under Construction',
    underConstructionMessage: 'This website is currently under construction. Please check back soon.',
    announcementEnabled: false,
    announcementMessage: '',
    hideNavigationEnabled: false,
    arcadeLinkEnabled: false,
  });

  useEffect(() => {
    let cancelled = false;

    const loadStatus = async () => {
      try {
        const response = await fetch(`/api/site-status?t=${Date.now()}`, {
          cache: 'no-store',
          headers: {
            'Cache-Control': 'no-cache',
          },
        });
        const data = await response.json();
        if (!cancelled && response.ok) {
          const normalized = {
            underConstructionEnabled: data.underConstructionEnabled ?? data.under_construction_enabled ?? false,
            underConstructionTitle: data.underConstructionTitle ?? data.under_construction_title ?? 'Under Construction',
            underConstructionMessage: data.underConstructionMessage ?? data.under_construction_message ?? 'This website is currently under construction. Please check back soon.',
            announcementEnabled: data.announcementEnabled ?? data.announcement_enabled ?? false,
            announcementMessage: data.announcementMessage ?? data.announcement_message ?? '',
            hideNavigationEnabled: data.hideNavigationEnabled ?? data.hide_navigation_enabled ?? false,
            arcadeLinkEnabled: data.arcadeLinkEnabled ?? data.arcade_link_enabled ?? false,
          };

          setSiteStatus((prev) => ({ ...prev, ...normalized, loaded: true }));
          return;
        }
      } catch {
        // ignore
      }

      if (!cancelled) {
        setSiteStatus((prev) => ({ ...prev, loaded: true }));
      }
    };

    loadStatus();
    const interval = setInterval(loadStatus, 20000);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [location.pathname]);

  const isAdminRoute = location.pathname.startsWith('/admin');
  const showAnnouncement = !isAdminRoute && siteStatus.announcementEnabled && siteStatus.announcementMessage;
  const navVisible = !siteStatus.hideNavigationEnabled;
  const themeTopOffset = navVisible
    ? (showAnnouncement ? 132 : 88)
    : (showAnnouncement ? 64 : 20);

  if (!siteStatus.loaded) {
    return null;
  }

  if (!isAdminRoute && siteStatus.underConstructionEnabled) {
    return (
      <div style={styles.bannedOverlay}>
        <div style={styles.bannedCard}>
          <h1 style={styles.bannedTitle}>{siteStatus.underConstructionTitle || 'Under Construction'}</h1>
          <p style={styles.bannedText}>{siteStatus.underConstructionMessage || 'This website is currently under construction. Please check back soon.'}</p>
          <p style={styles.bannedText}>Admin panel remains available.</p>
        </div>
      </div>
    );
  }

  return (
    <>
      {showAnnouncement && (
        <div style={styles.announcementBar}>{siteStatus.announcementMessage}</div>
      )}
      {navVisible && <Navigation topOffset={showAnnouncement ? 44 : 0} darkMode={darkMode} />}
      <ThemeToggle darkMode={darkMode} toggleMode={toggleMode} topOffset={themeTopOffset} />
      <Routes>
        <Route path="/" element={<Home arcadeLinkEnabled={siteStatus.arcadeLinkEnabled} />} />
        <Route path="/climbing" element={<Climbing />} />
        <Route path="/admin" element={<Admin />} />
        <Route path="/coding" element={<Coding darkMode={darkMode} />} />
        <Route path="/blog" element={<Blog />} />
        <Route path="/blog/:slug" element={<BlogPost />} />
        <Route path="/photography" element={<Photography />} />
        <Route path="/arcade" element={<Arcade />} />
        <Route path="/arcade/admin" element={<ArcadeChatAdmin />} />
      </Routes>
    </>
  );
}

function App() {
  const [darkMode, setDarkMode] = useState(() => {
    const savedTheme = localStorage.getItem('theme');
    if (savedTheme === 'dark') return true;
    if (savedTheme === 'light') return false;
    return true;
  });
  const [banState, setBanState] = useState({ loading: true, banned: false, reason: '', expires_at: null });

  useEffect(() => {
    document.body.style.backgroundColor = darkMode ? "#1a1a1a" : "#f0f0f0";
    document.body.style.color = darkMode ? "#f0f0f0" : "#1a1a1a";
    localStorage.setItem('theme', darkMode ? 'dark' : 'light');
  }, [darkMode]);

  useEffect(() => {
    let cancelled = false;

    const checkBan = async () => {
      try {
        const response = await fetch(`/api/check-ban?t=${Date.now()}`, {
          cache: 'no-store',
          headers: {
            'Cache-Control': 'no-cache',
          },
        });
        const data = await response.json();

        if (!cancelled && !response.ok && response.status === 403 && data?.banned) {
          setBanState({
            loading: false,
            banned: true,
            reason: data.reason || 'You are banned from this website.',
            expires_at: data.expires_at || null,
          });
          return;
        }

        if (!cancelled) {
          setBanState({ loading: false, banned: false, reason: '', expires_at: null });
        }
      } catch {
        if (!cancelled) {
          setBanState({ loading: false, banned: false, reason: '', expires_at: null });
        }
      }
    };

    checkBan();

    const interval = setInterval(checkBan, 10000);

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        checkBan();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    window.addEventListener('focus', handleVisibilityOrFocus);

    return () => {
      cancelled = true;
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.removeEventListener('focus', handleVisibilityOrFocus);
    };
  }, []);

  const toggleMode = () => setDarkMode((prev) => !prev);

  if (banState.loading) {
    return null;
  }

  if (banState.banned) {
    return (
      <div style={styles.bannedOverlay}>
        <div style={styles.bannedCard}>
          <h1 style={styles.bannedTitle}>Access denied</h1>
          <p style={styles.bannedText}><strong>Reason:</strong> {banState.reason}</p>
          <p style={styles.bannedText}>
            <strong>Ban expires:</strong>{' '}
            {banState.expires_at
              ? new Date(banState.expires_at.replace(' ', 'T') + 'Z').toLocaleString()
              : 'Permanent'}
          </p>
        </div>
      </div>
    );
  }

  return (
    <Router>
      <AppShell darkMode={darkMode} toggleMode={toggleMode} />
    </Router>
  );
}

export default App;

const styles = {
  bannedOverlay: {
    minHeight: '100vh',
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    background: '#0e0e0e',
    padding: '1rem',
  },
  bannedCard: {
    width: '100%',
    maxWidth: '560px',
    borderRadius: '20px',
    border: '1px solid rgba(239,68,68,0.25)',
    background: 'rgba(239,68,68,0.06)',
    backdropFilter: 'blur(16px)',
    WebkitBackdropFilter: 'blur(16px)',
    color: '#fff',
    padding: '2.5rem',
    boxShadow: '0 20px 60px rgba(0,0,0,0.5), 0 0 0 1px rgba(255,255,255,0.04)',
  },
  bannedTitle: {
    margin: '0 0 1rem 0',
    fontSize: '2rem',
    fontWeight: 800,
    background: 'linear-gradient(135deg, #fca5a5 0%, #ef4444 100%)',
    WebkitBackgroundClip: 'text',
    WebkitTextFillColor: 'transparent',
    backgroundClip: 'text',
  },
  bannedText: {
    margin: '0.5rem 0',
    color: 'rgba(255,255,255,0.65)',
    fontSize: '0.95rem',
    lineHeight: 1.6,
  },
  announcementBar: {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 1200,
    width: '100%',
    padding: '10px 14px',
    textAlign: 'center',
    color: '#fff',
    background: 'linear-gradient(90deg, #7c3aed 0%, #4f46e5 50%, #7c3aed 100%)',
    backgroundSize: '200% 100%',
    borderBottom: '1px solid rgba(255,255,255,0.15)',
    fontWeight: 600,
    fontSize: '0.9rem',
    letterSpacing: '0.01em',
  },
};