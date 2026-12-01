import { useState, useEffect, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { buildPhotoPayload } from '../utils/photography';
import {
  DEFAULT_ARCADE_CATALOG,
  MAX_CUSTOM_ARCADE_GAMES,
  normalizeArcadeCatalog,
} from './arcade/catalog.js';
import ArcadeProfilePanel from './arcade/ArcadeProfile.jsx';
import ArcadeGameBuilder from './arcade/ArcadeGameBuilder.jsx';
import { ArcadeProfileProvider, useArcadeProfile } from './arcade/ArcadeProfileContext.js';

function AdminContent() {
  const { user, loading: profileLoading, logout } = useArcadeProfile();
  const [password, setPassword] = useState('');
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [authMethod, setAuthMethod] = useState('');
  const [namesList, setNamesList] = useState([]);
  const [bannedIps, setBannedIps] = useState([]);
  const [bannedAsns, setBannedAsns] = useState([]);
  const [status, setStatus] = useState('');
  const [loginError, setLoginError] = useState('');
  const [profileAdminError, setProfileAdminError] = useState('');
  const [isChecking, setIsChecking] = useState(false);
  const [banReason, setBanReason] = useState('Spam / bad language');
  const [banDurationValue, setBanDurationValue] = useState('7');
  const [banDurationUnit, setBanDurationUnit] = useState('days');
  const [banType, setBanType] = useState('full');
  const [manualIp, setManualIp] = useState('');
  const [manualAsn, setManualAsn] = useState('');
  const [activeTab, setActiveTab] = useState('overview');
  const [nameSearch, setNameSearch] = useState('');
  const [sortDirection, setSortDirection] = useState('desc');
  const [deleteIpInput, setDeleteIpInput] = useState('');
  const [guestbookLocked, setGuestbookLocked] = useState(false);
  const [guestbookLockMessage, setGuestbookLockMessage] = useState('Guestbook is temporarily locked by admin.');
  const [cooldownEnabled, setCooldownEnabled] = useState(true);
  const [cooldownMinutes, setCooldownMinutes] = useState(5);
  const [subnetProtectionEnabled, setSubnetProtectionEnabled] = useState(true);
  const [autoBanEnabled, setAutoBanEnabled] = useState(true);
  const [underConstructionEnabled, setUnderConstructionEnabled] = useState(false);
  const [underConstructionTitle, setUnderConstructionTitle] = useState('Under Construction');
  const [underConstructionMessage, setUnderConstructionMessage] = useState('This website is currently under construction. Please check back soon.');
  const [announcementEnabled, setAnnouncementEnabled] = useState(false);
  const [announcementMessage, setAnnouncementMessage] = useState('');
  const [hideNavigationEnabled, setHideNavigationEnabled] = useState(false);
  const [arcadeLinkEnabled, setArcadeLinkEnabled] = useState(false);
  const [arcadeDemoPin, setArcadeDemoPin] = useState('5643');
  const [arcadeCatalog, setArcadeCatalog] = useState(DEFAULT_ARCADE_CATALOG);
  const [arcadeAdminStatus, setArcadeAdminStatus] = useState(null);
  const [arcadeAdminInvite, setArcadeAdminInvite] = useState(null);
  const [arcadeAdminBusy, setArcadeAdminBusy] = useState(false);
  const [diagnostics, setDiagnostics] = useState(null);
  const [operationsData, setOperationsData] = useState(null);
  const [photoTitle, setPhotoTitle] = useState('');
  const [photoCaption, setPhotoCaption] = useState('');
  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreview, setPhotoPreview] = useState('');
  const [photoUploading, setPhotoUploading] = useState(false);
  const refreshAllRef = useRef(null);

  useEffect(() => {
    const storedKey = sessionStorage.getItem('adminKey');
    const storedToken = sessionStorage.getItem('adminToken');
    if (storedKey || storedToken) {
      setPassword(storedKey);
      setIsAuthenticated(true);
      setAuthMethod('password');
      refreshAllRef.current?.(storedKey);
    }
  }, []);

  const profileId = user?.id;
  useEffect(() => {
    if (profileLoading || sessionStorage.getItem('adminKey') || sessionStorage.getItem('adminToken')) return undefined;
    if (!profileId) {
      setIsAuthenticated(false);
      setAuthMethod('');
      setProfileAdminError('');
      return undefined;
    }

    let active = true;
    setIsChecking(true);
    fetch('/api/admin-settings')
      .then(async (response) => {
        if (!active) return;
        if (response.ok) {
          setProfileAdminError('');
          setIsAuthenticated(true);
          setAuthMethod('arcade-profile');
          await refreshAllRef.current?.('');
        } else {
          setIsAuthenticated(false);
          setAuthMethod('');
          setProfileAdminError('This Arcade profile is not a designated site administrator.');
        }
      })
      .catch(() => {
        if (active) {
          setIsAuthenticated(false);
          setAuthMethod('');
          setProfileAdminError('Could not verify Arcade administrator access.');
        }
      })
      .finally(() => {
        if (active) setIsChecking(false);
      });

    return () => { active = false; };
  }, [profileId, profileLoading]);

  const getAuthHeaders = (adminKey = password, extraHeaders = {}) => {
    const token = sessionStorage.getItem('adminToken');
    return {
      ...extraHeaders,
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(adminKey ? { 'Admin-Key': adminKey } : {}),
    };
  };

  const normalizeAsnInput = (value) => {
    const cleaned = String(value || '').trim().toUpperCase().replace(/^AS/, '');
    if (!cleaned) return '';

    const decimalMatch = cleaned.match(/^(\d+)\.0+$/);
    const normalizedDigits = decimalMatch ? decimalMatch[1] : cleaned;
    if (!/^\d{1,10}$/.test(normalizedDigits)) return '';
    return `AS${normalizedDigits}`;
  };

  const refreshAll = async (adminKey = password) => {
    await Promise.all([
      fetchNames(adminKey),
      fetchBannedIps(adminKey),
      fetchBannedAsns(adminKey),
      fetchAdminSettings(adminKey),
      fetchArcadeCatalog(adminKey),
      fetchArcadeAdminStatus(adminKey),
      fetchDiagnostics(adminKey),
      fetchOperations(adminKey),
    ]);
  };
  refreshAllRef.current = refreshAll;

  const fetchNames = async (adminKey = password) => {
    try {
      const response = await fetch('/api/get-names', {
        headers: getAuthHeaders(adminKey)
      });
      if (response.ok) {
        const data = await response.json();
        setNamesList(data);
      }
    } catch (error) {
      console.error('Failed to fetch names:', error);
    }
  };

  const fetchBannedIps = async (adminKey = password) => {
    try {
      const response = await fetch('/api/get-banned-ips', {
        headers: getAuthHeaders(adminKey)
      });
      if (response.ok) {
        const data = await response.json();
        setBannedIps(data);
      }
    } catch (error) {
      console.error('Failed to fetch banned IPs:', error);
    }
  };

  const fetchBannedAsns = async (adminKey = password) => {
    try {
      const response = await fetch('/api/get-banned-asns', {
        headers: getAuthHeaders(adminKey)
      });
      if (response.ok) {
        const data = await response.json();
        setBannedAsns(data);
      }
    } catch (error) {
      console.error('Failed to fetch banned ASNs:', error);
    }
  };

  const fetchAdminSettings = async (adminKey = password) => {
    try {
      const response = await fetch('/api/admin-settings', {
        headers: getAuthHeaders(adminKey)
      });

      if (response.ok) {
        const data = await response.json();
        setGuestbookLocked(Boolean(data.guestbook_locked));
        setGuestbookLockMessage(data.guestbook_lock_message || 'Guestbook is temporarily locked by admin.');
        setCooldownEnabled(data.cooldown_enabled !== false);
        setCooldownMinutes(Number(data.cooldown_minutes || 5));
        setSubnetProtectionEnabled(data.subnet_protection_enabled !== false);
        setAutoBanEnabled(data.auto_ban_enabled !== false);
        setUnderConstructionEnabled(Boolean(data.under_construction_enabled));
        setUnderConstructionTitle(data.under_construction_title || 'Under Construction');
        setUnderConstructionMessage(data.under_construction_message || 'This website is currently under construction. Please check back soon.');
        setAnnouncementEnabled(Boolean(data.announcement_enabled));
        setAnnouncementMessage(data.announcement_message || '');
        setHideNavigationEnabled(Boolean(data.hide_navigation_enabled));
        setArcadeLinkEnabled(Boolean(data.arcade_link_enabled));
        setArcadeDemoPin(data.arcade_demo_pin || '5643');
      }
    } catch (error) {
      console.error('Failed to fetch admin settings:', error);
    }
  };

  const fetchArcadeCatalog = async (adminKey = password) => {
    try {
      const response = await fetch('/api/arcade-catalog', {
        headers: getAuthHeaders(adminKey),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not load the Arcade catalog.');
      setArcadeCatalog(normalizeArcadeCatalog(data.catalog));
      if (data.warning) {
        setStatus(data.warning);
      } else if (data.needsCleanup) {
        setStatus('The imported Arcade catalog exceeds the custom-game limit. Remove extra custom games and save the catalog.');
      }
    } catch (error) {
      console.error('Failed to fetch Arcade catalog:', error);
      setStatus(error.message || 'Could not load the Arcade catalog.');
    }
  };

  const fetchArcadeAdminStatus = async (adminKey = password) => {
    try {
      const response = await fetch('/api/arcade-chat-admin', {
        headers: getAuthHeaders(adminKey),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not load Arcade administrator access.');
      setArcadeAdminStatus(data);
    } catch (error) {
      console.error('Failed to fetch Arcade administrator access:', error);
      setArcadeAdminStatus(null);
    }
  };

  const fetchDiagnostics = async (adminKey = password) => {
    try {
      const response = await fetch('/api/admin-diagnostics', {
        headers: getAuthHeaders(adminKey)
      });

      if (response.ok) {
        setDiagnostics(await response.json());
      }
    } catch (error) {
      console.error('Failed to fetch diagnostics:', error);
    }
  };

  const fetchOperations = async (adminKey = password) => {
    try {
      const response = await fetch('/api/admin-operations', {
        headers: getAuthHeaders(adminKey)
      });

      if (response.ok) {
        setOperationsData(await response.json());
      }
    } catch (error) {
      console.error('Failed to fetch operations:', error);
    }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoginError('');
    setIsChecking(true);

    try {
      const response = await fetch('/api/verify-admin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password })
      });

      if (response.ok) {
        const data = await response.json();
        sessionStorage.setItem('adminKey', password);
        if (data?.token) {
          sessionStorage.setItem('adminToken', data.token);
        }
        setIsAuthenticated(true);
        setAuthMethod('password');
        refreshAll(password);
      } else {
        setLoginError('Wrong password');
        setPassword('');
      }
    } catch (err) {
      setLoginError('Connection failed');
    } finally {
      setIsChecking(false);
    }
  };

  const handleLogout = () => {
    if (authMethod === 'arcade-profile') {
      logout().catch((error) => setStatus(error.message));
    }
    sessionStorage.removeItem('adminKey');
    sessionStorage.removeItem('adminToken');
    setPassword('');
    setIsAuthenticated(false);
    setAuthMethod('');
    setLoginError('');
    setBannedIps([]);
    setBannedAsns([]);
  };

  const handleBan = async (ip) => {
    if (!ip) return;
    if (!confirm(`Are you sure you want to ban the IP address ${ip}?`)) return;

    if (banDurationUnit !== 'permanent') {
      const durationNumber = Number(banDurationValue);
      if (!Number.isFinite(durationNumber) || durationNumber <= 0) {
        setStatus('Please set a valid ban duration.');
        return;
      }
    }

    try {
      const response = await fetch('/api/ban-ip', {
        method: 'POST',
        headers: getAuthHeaders(password, { 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          ip,
          reason: banReason,
          durationValue: banDurationUnit === 'permanent' ? null : Number(banDurationValue),
          durationUnit: banDurationUnit,
          banType,
        })
      });

      if (response.ok) {
        const durationLabel = banDurationUnit === 'permanent'
          ? 'permanent'
          : `${banDurationValue} ${banDurationUnit}`;

        setStatus(`IP ${ip} ${banType === 'shadow' ? 'shadow banned' : 'fully banned'} (${durationLabel})`);
        fetchBannedIps(password);
        setTimeout(() => setStatus(''), 3000);
      } else {
        const data = await response.json();
        setStatus(`Error: ${data.error}`);
      }
    } catch (error) {
      setStatus('Network error banning IP');
    }
  };

  const handleUnban = async (ip) => {
    if (!ip) return;
    if (!confirm(`Unban IP address ${ip}?`)) return;

    try {
      const response = await fetch('/api/unban-ip', {
        method: 'POST',
        headers: getAuthHeaders(password, { 'Content-Type': 'application/json' }),
        body: JSON.stringify({ ip }),
      });

      if (response.ok) {
        setStatus(`IP ${ip} unbanned`);
        setBannedIps((prev) => prev.filter((item) => item.ip_address !== ip));
        setTimeout(() => setStatus(''), 3000);
      } else {
        const data = await response.json();
        setStatus(`Error: ${data.error}`);
      }
    } catch (error) {
      setStatus('Network error unbanning IP');
    }
  };

  const handleManualBanOrExtend = () => {
    const ip = manualIp.trim();
    if (!ip) {
      setStatus('Type an IP address first.');
      return;
    }

    handleBan(ip);
  };

  const handleBanAsn = async (asn) => {
    const normalizedAsn = normalizeAsnInput(asn);
    if (!normalizedAsn) return;
    if (!confirm(`Ban/extend ASN ${normalizedAsn}?`)) return;

    if (banDurationUnit !== 'permanent') {
      const durationNumber = Number(banDurationValue);
      if (!Number.isFinite(durationNumber) || durationNumber <= 0) {
        setStatus('Please set a valid ban duration.');
        return;
      }
    }

    try {
      const response = await fetch('/api/ban-asn', {
        method: 'POST',
        headers: getAuthHeaders(password, { 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          asn: normalizedAsn,
          reason: banReason,
          durationValue: banDurationUnit === 'permanent' ? null : Number(banDurationValue),
          durationUnit: banDurationUnit,
          banType,
        }),
      });

      const data = await response.json();
      if (response.ok) {
        setStatus(data.message || `ASN ${normalizedAsn} updated.`);
        setManualAsn('');
        fetchBannedAsns(password);
        setTimeout(() => setStatus(''), 3000);
      } else {
        setStatus(`Error: ${data.error}`);
      }
    } catch (error) {
      setStatus('Network error banning ASN');
    }
  };

  const handleUnbanAsn = async (asn) => {
    const normalizedAsn = normalizeAsnInput(asn);
    if (!normalizedAsn) return;
    if (!confirm(`Unban ASN ${normalizedAsn}?`)) return;

    try {
      const response = await fetch('/api/unban-asn', {
        method: 'POST',
        headers: getAuthHeaders(password, { 'Content-Type': 'application/json' }),
        body: JSON.stringify({ asn: normalizedAsn }),
      });

      const data = await response.json();
      if (response.ok) {
        setStatus(data.message || `ASN ${normalizedAsn} unbanned.`);
        setBannedAsns((prev) => prev.filter((item) => item.asn !== normalizedAsn));
        setTimeout(() => setStatus(''), 3000);
      } else {
        setStatus(`Error: ${data.error}`);
      }
    } catch (error) {
      setStatus('Network error unbanning ASN');
    }
  };

  const handleManualAsnBan = () => {
    const asn = normalizeAsnInput(manualAsn);
    if (!asn) {
      setStatus('Type a valid ASN first (e.g. AS13335 or 13335).');
      return;
    }

    handleBanAsn(asn);
  };

  const handleDelete = async (id) => {
    if (!confirm('Are you sure you want to delete this specific signature?')) return;

    try {
      const response = await fetch(`/api/delete-name?id=${id}`, {
        method: 'DELETE',
        headers: getAuthHeaders(password)
      });

      if (response.ok) {
        setStatus('Deleted successfully');
        setNamesList(namesList.filter(item => item.id !== id));
        setTimeout(() => setStatus(''), 3000);
      } else {
        const data = await response.json();
        setStatus(`Error: ${data.error}`);
        if (response.status === 401) {
          alert('Invalid password');
        }
      }
    } catch (error) {
      setStatus('Network error');
    }
  };

  const handlePhotoFileChange = (event) => {
    const file = event.target.files?.[0];
    if (!file) {
      setPhotoFile(null);
      setPhotoPreview('');
      return;
    }

    if (!file.type.startsWith('image/')) {
      setStatus('Please select an image file.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setPhotoFile(file);
      setPhotoPreview(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleUploadPhoto = async () => {
    if (!photoPreview) {
      setStatus('Choose an image to upload first.');
      return;
    }

    try {
      setPhotoUploading(true);
      const payload = buildPhotoPayload({
        title: photoTitle,
        caption: photoCaption,
        imageData: photoPreview,
        mimeType: photoFile?.type || 'image/jpeg',
      });

      const response = await fetch('/api/photography', {
        method: 'POST',
        headers: getAuthHeaders(password, { 'Content-Type': 'application/json' }),
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error || 'Upload failed');
      }

      setStatus('Photo uploaded successfully.');
      setPhotoTitle('');
      setPhotoCaption('');
      setPhotoFile(null);
      setPhotoPreview('');
      setTimeout(() => setStatus(''), 3000);
    } catch (error) {
      setStatus(error.message || 'Network error uploading photo');
    } finally {
      setPhotoUploading(false);
    }
  };

  const handleDeleteAllNames = async () => {
    if (!confirm('Delete ALL guestbook entries? This cannot be undone.')) return;

    try {
      const response = await fetch('/api/delete-all-names', {
        method: 'POST',
        headers: getAuthHeaders(password, { 'Content-Type': 'application/json' }),
      });

      const data = await response.json();
      if (response.ok) {
        setNamesList([]);
        setStatus(data.message || 'All entries deleted.');
        setTimeout(() => setStatus(''), 3000);
      } else {
        setStatus(`Error: ${data.error}`);
      }
    } catch (error) {
      setStatus('Network error deleting all entries');
    }
  };

  const handleDeleteNamesByIp = async () => {
    const ip = deleteIpInput.trim();
    if (!ip) {
      setStatus('Type an IP address to delete names by IP.');
      return;
    }

    if (!confirm(`Delete all names from IP ${ip}?`)) return;

    try {
      const response = await fetch('/api/delete-names-by-ip', {
        method: 'POST',
        headers: getAuthHeaders(password, { 'Content-Type': 'application/json' }),
        body: JSON.stringify({ ip }),
      });

      const data = await response.json();
      if (response.ok) {
        setStatus(`${data.deleted || 0} entries deleted for ${ip}`);
        setDeleteIpInput('');
        fetchNames(password);
        setTimeout(() => setStatus(''), 3000);
      } else {
        setStatus(`Error: ${data.error}`);
      }
    } catch (error) {
      setStatus('Network error deleting names by IP');
    }
  };

  const handleSaveWebsiteSettings = async () => {
    try {
      const response = await fetch('/api/admin-settings', {
        method: 'POST',
        headers: getAuthHeaders(password, { 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          guestbookLocked,
          guestbookLockMessage,
          cooldownEnabled,
          cooldownMinutes: Number(cooldownMinutes),
          subnetProtectionEnabled,
          autoBanEnabled,
          underConstructionEnabled,
          underConstructionTitle,
          underConstructionMessage,
          announcementEnabled,
          announcementMessage,
          hideNavigationEnabled,
          arcadeLinkEnabled,
          arcadeDemoPin,
        })
      });

      const data = await response.json();
      if (response.ok) {
        setGuestbookLocked(Boolean(data.guestbook_locked));
        setGuestbookLockMessage(data.guestbook_lock_message || guestbookLockMessage);
        setCooldownEnabled(data.cooldown_enabled !== false);
        setCooldownMinutes(Number(data.cooldown_minutes || 5));
        setSubnetProtectionEnabled(data.subnet_protection_enabled !== false);
        setAutoBanEnabled(data.auto_ban_enabled !== false);
        setUnderConstructionEnabled(Boolean(data.under_construction_enabled));
        setUnderConstructionTitle(data.under_construction_title || 'Under Construction');
        setUnderConstructionMessage(data.under_construction_message || 'This website is currently under construction. Please check back soon.');
        setAnnouncementEnabled(Boolean(data.announcement_enabled));
        setAnnouncementMessage(data.announcement_message || '');
        setHideNavigationEnabled(Boolean(data.hide_navigation_enabled));
        setArcadeLinkEnabled(Boolean(data.arcade_link_enabled));
        setArcadeDemoPin(data.arcade_demo_pin || '5643');
        setStatus('Website settings saved.');
        setTimeout(() => setStatus(''), 3000);
      } else {
        setStatus(`Error: ${data.error}`);
      }
    } catch (error) {
      setStatus('Network error saving website settings');
    }
  };

  const handleSaveArcadeCatalog = async () => {
    try {
      const response = await fetch('/api/arcade-catalog', {
        method: 'POST',
        headers: getAuthHeaders(password, { 'Content-Type': 'application/json' }),
        body: JSON.stringify({ catalog: arcadeCatalog }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not save the Arcade catalog.');
      setArcadeCatalog(normalizeArcadeCatalog(data.catalog));
      setStatus(data.warning || 'Arcade catalog saved.');
    } catch (error) {
      setStatus(error.message || 'Could not save the Arcade catalog.');
    }
  };

  const updateArcadeGame = (gameId, changes) => {
    setArcadeCatalog((current) => current.map((game) => (
      game.id === gameId ? { ...game, ...changes } : game
    )));
  };

  const moveArcadeGame = (gameId, direction) => {
    setArcadeCatalog((current) => {
      const from = current.findIndex((game) => game.id === gameId);
      const to = from + direction;
      if (from < 0 || to < 0 || to >= current.length) return current;
      const next = [...current];
      [next[from], next[to]] = [next[to], next[from]];
      return next;
    });
  };

  const addArcadeGame = () => {
    if (arcadeCatalog.filter((game) => game.custom).length >= MAX_CUSTOM_ARCADE_GAMES) {
      setStatus(`The Arcade catalog supports up to ${MAX_CUSTOM_ARCADE_GAMES} custom embedded games.`);
      return;
    }
    setArcadeCatalog((current) => [...current, {
      id: `custom-${crypto.randomUUID()}`,
      title: 'New external game',
      description: 'An external game added by an Arcade administrator.',
      icon: '🎮',
      type: 'embed',
      source: '',
      enabled: false,
      custom: true,
      color: '#60a5fa',
    }]);
  };

  const removeArcadeGame = (gameId) => {
    setArcadeCatalog((current) => current.filter((game) => game.id !== gameId));
  };

  const submitArcadeAdminAction = async (action, details = {}) => {
    setArcadeAdminBusy(true);
    setStatus('');
    try {
      const response = await fetch('/api/arcade-chat-admin', {
        method: 'POST',
        headers: getAuthHeaders(password, { 'Content-Type': 'application/json' }),
        body: JSON.stringify({ action, ...details }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not update Arcade administrator access.');
      if (action.endsWith('invite')) setArcadeAdminInvite(data);
      await fetchArcadeAdminStatus(password);
      setStatus(action.endsWith('invite') ? 'Arcade administrator invitation created.' : 'Arcade administrator access updated.');
    } catch (error) {
      setStatus(error.message || 'Could not update Arcade administrator access.');
    } finally {
      setArcadeAdminBusy(false);
    }
  };

  const inviteArcadeAdmin = () => {
    const action = authMethod === 'password' ? 'site-invite' : 'invite';
    return submitArcadeAdminAction(action);
  };

  const revokeArcadeAdmin = (targetProfileId) => {
    const action = authMethod === 'password' ? 'site-revoke' : 'revoke';
    return submitArcadeAdminAction(action, { targetProfileId });
  };

  const handleEmergencyLockdown = async () => {
    if (!confirm('Enable emergency lockdown now? This will lock submissions and show an emergency announcement.')) return;

    setGuestbookLocked(true);
    setGuestbookLockMessage('Guestbook is temporarily locked due to high traffic. Please try again later.');
    setUnderConstructionEnabled(true);
    setUnderConstructionTitle('Maintenance in progress');
    setUnderConstructionMessage('The website is temporarily restricted while we handle high traffic/security activity.');
    setAnnouncementEnabled(true);
    setAnnouncementMessage('⚠️ Temporary lockdown is active while we stabilize the website.');

    try {
      const response = await fetch('/api/admin-settings', {
        method: 'POST',
        headers: getAuthHeaders(password, { 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          guestbookLocked: true,
          guestbookLockMessage: 'Guestbook is temporarily locked due to high traffic. Please try again later.',
          cooldownEnabled,
          cooldownMinutes: Number(cooldownMinutes),
          subnetProtectionEnabled,
          autoBanEnabled,
          underConstructionEnabled: true,
          underConstructionTitle: 'Maintenance in progress',
          underConstructionMessage: 'The website is temporarily restricted while we handle high traffic/security activity.',
          announcementEnabled: true,
          announcementMessage: '⚠️ Temporary lockdown is active while we stabilize the website.',
          hideNavigationEnabled,
        })
      });

      const data = await response.json();
      if (response.ok) {
        setStatus('Emergency lockdown enabled.');
        setTimeout(() => setStatus(''), 3000);
      } else {
        setStatus(`Error: ${data.error}`);
      }
    } catch {
      setStatus('Network error while enabling emergency lockdown');
    }
  };

  const filteredNames = useMemo(() => {
    const term = nameSearch.trim().toLowerCase();

    const filtered = namesList.filter((entry) => {
      if (!term) return true;
      const searchText = [
        entry.name,
        entry.ip_address,
        entry.country,
        entry.city,
        entry.asn,
        entry.user_agent,
      ].join(' ').toLowerCase();

      return searchText.includes(term);
    });

    filtered.sort((a, b) => {
      const aTs = new Date(a.created_at).getTime();
      const bTs = new Date(b.created_at).getTime();
      return sortDirection === 'desc' ? bTs - aTs : aTs - bTs;
    });

    return filtered;
  }, [namesList, nameSearch, sortDirection]);

  const stats = useMemo(() => {
    const uniqueIps = new Set(namesList.map((n) => n.ip_address).filter(Boolean));
    return {
      totalNames: namesList.length,
      uniqueIps: uniqueIps.size,
      activeBans: bannedIps.length,
      activeAsnBans: bannedAsns.length,
      guestbookStatus: guestbookLocked ? 'Locked' : 'Open',
    };
  }, [namesList, bannedIps, bannedAsns, guestbookLocked]);

  const formatBanExpiry = (expiresAt) => {
    if (!expiresAt) return 'Permanent';
    const parsed = new Date(expiresAt.replace(' ', 'T') + 'Z');
    if (Number.isNaN(parsed.getTime())) return expiresAt;
    return parsed.toLocaleString();
  };

  if (!isAuthenticated) {
    return (
      <div style={styles.container}>
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          style={styles.card}
        >
          <h2 style={styles.heading}>Admin Access 🔒</h2>
          <form onSubmit={handleLogin} style={styles.form}>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter Admin Password"
              style={styles.input}
              disabled={isChecking}
            />
            <button type="submit" style={styles.button} disabled={isChecking}>
              {isChecking ? 'Checking...' : 'Unlock'}
            </button>
            {loginError && <p style={{ color: '#ff4b4b', margin: 0 }}>{loginError}</p>}
          </form>
          <div style={{ marginTop: '1.25rem' }}>
            <h3 style={styles.sectionHeading}>Arcade administrator sign-in</h3>
            <p style={{ color: '#aaa', lineHeight: 1.5 }}>
              Designated chat admins can use their Arcade profile here. Sign in with the profile that was granted admin access.
            </p>
            {profileLoading || isChecking
              ? <p style={{ color: '#aaa' }}>Checking access…</p>
              : <ArcadeProfilePanel />}
            {profileAdminError && <p style={{ color: '#ff4b4b' }} role="alert">{profileAdminError}</p>}
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div style={styles.container}>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        style={{ ...styles.card, maxWidth: '900px' }}
      >
        <div style={styles.header}>
          <h2 style={styles.heading}>Admin Panel 🛡️</h2>
          <button onClick={handleLogout} style={styles.logoutBtn}>Logout</button>
        </div>
        {authMethod === 'arcade-profile' && <ArcadeProfilePanel />}

        {status && <p style={styles.status}>{status}</p>}

        <div style={styles.tabBar}>
          <button onClick={() => setActiveTab('overview')} style={activeTab === 'overview' ? styles.activeTabBtn : styles.tabBtn}>Overview</button>
          <button onClick={() => setActiveTab('names')} style={activeTab === 'names' ? styles.activeTabBtn : styles.tabBtn}>Names</button>
          <button onClick={() => setActiveTab('bans')} style={activeTab === 'bans' ? styles.activeTabBtn : styles.tabBtn}>Bans</button>
          <button onClick={() => setActiveTab('website')} style={activeTab === 'website' ? styles.activeTabBtn : styles.tabBtn}>Website</button>
          <button onClick={() => setActiveTab('arcade')} style={activeTab === 'arcade' ? styles.activeTabBtn : styles.tabBtn}>Arcade control</button>
          <button onClick={() => refreshAll(password)} style={styles.secondaryBtn}>Refresh</button>
        </div>

        {activeTab === 'overview' && (
          <div style={styles.sectionCard}>
            <h3 style={styles.sectionHeading}>Overview</h3>
            <div style={styles.statsGrid}>
              <div style={styles.statCard}><strong>Total names:</strong><br />{stats.totalNames}</div>
              <div style={styles.statCard}><strong>Unique IPs:</strong><br />{stats.uniqueIps}</div>
              <div style={styles.statCard}><strong>Active bans:</strong><br />{stats.activeBans}</div>
              <div style={styles.statCard}><strong>ASN bans:</strong><br />{stats.activeAsnBans}</div>
              <div style={styles.statCard}><strong>Guestbook:</strong><br />{stats.guestbookStatus}</div>
            </div>
          </div>
        )}

        {activeTab === 'names' && (
          <>
            <div style={styles.sectionCard}>
              <h3 style={styles.sectionHeading}>Name Controls</h3>
              <div style={styles.banConfigRow}>
                <input
                  type="text"
                  value={banReason}
                  onChange={(e) => setBanReason(e.target.value)}
                  placeholder="Ban reason shown to user"
                  style={styles.configInput}
                />

                <input
                  type="number"
                  min="1"
                  value={banDurationUnit === 'permanent' ? '' : banDurationValue}
                  onChange={(e) => setBanDurationValue(e.target.value)}
                  placeholder="Duration"
                  style={{ ...styles.configInput, maxWidth: '120px' }}
                  disabled={banDurationUnit === 'permanent'}
                />

                <select
                  value={banDurationUnit}
                  onChange={(e) => setBanDurationUnit(e.target.value)}
                  style={styles.configSelect}
                >
                  <option value="minutes">Minutes</option>
                  <option value="hours">Hours</option>
                  <option value="days">Days</option>
                  <option value="weeks">Weeks</option>
                  <option value="permanent">Permanent</option>
                </select>

                <select
                  value={banType}
                  onChange={(e) => setBanType(e.target.value)}
                  style={styles.configSelect}
                >
                  <option value="full">Full ban (no access)</option>
                  <option value="shadow">Shadow ban (no posting)</option>
                </select>
              </div>

              <div style={styles.controlRow}>
                <button onClick={() => { setBanDurationValue('1'); setBanDurationUnit('hours'); }} style={styles.secondaryBtn}>1h</button>
                <button onClick={() => { setBanDurationValue('24'); setBanDurationUnit('hours'); }} style={styles.secondaryBtn}>24h</button>
                <button onClick={() => { setBanDurationValue('7'); setBanDurationUnit('days'); }} style={styles.secondaryBtn}>7d</button>
                <button onClick={() => { setBanDurationValue('30'); setBanDurationUnit('days'); }} style={styles.secondaryBtn}>30d</button>
                <button onClick={() => { setBanDurationValue(''); setBanDurationUnit('permanent'); }} style={styles.secondaryBtn}>Permanent</button>
              </div>

              <div style={styles.controlRow}>
                <input
                  type="text"
                  value={nameSearch}
                  onChange={(e) => setNameSearch(e.target.value)}
                  placeholder="Search by name/IP/country/city/device"
                  style={styles.configInput}
                />
                <select
                  value={sortDirection}
                  onChange={(e) => setSortDirection(e.target.value)}
                  style={styles.configSelect}
                >
                  <option value="desc">Newest first</option>
                  <option value="asc">Oldest first</option>
                </select>
              </div>
              <div style={styles.controlRow}>
                <input
                  type="text"
                  value={deleteIpInput}
                  onChange={(e) => setDeleteIpInput(e.target.value)}
                  placeholder="Delete all names by IP"
                  style={styles.configInput}
                />
                <button onClick={handleDeleteNamesByIp} style={styles.deleteBtn}>Delete by IP</button>
                <button onClick={handleDeleteAllNames} style={styles.deleteBtn}>Delete ALL names</button>
              </div>
            </div>

            <h3 style={styles.sectionHeading}>Guestbook Entries</h3>
            <ul style={styles.list}>
              <AnimatePresence>
                {filteredNames.map((entry) => (
                  <motion.li
                    key={entry.id}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0, height: 0, marginBottom: 0 }}
                    style={styles.listItem}
                  >
                    <div>
                      <span style={styles.listName}>{entry.name}</span>
                      <br />
                      <span style={styles.listDate}>
                        {new Date(entry.created_at).toLocaleString()} (ID: {entry.id})
                      </span>
                      {entry.ip_address && (
                        <div style={styles.detailsContainer}>
                          <span style={styles.detailItem}><strong>IP:</strong> {entry.ip_address}</span>
                          <span style={styles.detailItem}><strong>Location:</strong> {entry.city ? `${entry.city}, ` : ''}{entry.country}</span>
                          <span style={styles.detailItem}><strong>ASN:</strong> {entry.asn}</span>
                          <span style={styles.detailItem}><strong>Device:</strong> {entry.user_agent}</span>
                        </div>
                      )}
                    </div>
                    <div style={styles.actionGroup}>
                      {entry.ip_address && (
                        <button
                          onClick={() => handleBan(entry.ip_address)}
                          style={styles.banBtn}
                        >
                          Ban IP
                        </button>
                      )}
                      {entry.asn && entry.asn !== 'Unknown ASN' && (
                        <button
                          onClick={() => handleBanAsn(entry.asn)}
                          style={styles.banBtn}
                        >
                          Ban ASN
                        </button>
                      )}
                      <button
                        onClick={() => handleDelete(entry.id)}
                        style={styles.deleteBtn}
                      >
                        Delete
                      </button>
                    </div>
                  </motion.li>
                ))}
              </AnimatePresence>
              {filteredNames.length === 0 && <p>No signatures found.</p>}
            </ul>
          </>
        )}

        {activeTab === 'bans' && (
          <>
            <div style={styles.configCard}>
              <h3 style={styles.sectionHeading}>Ban Configuration</h3>
              <div style={styles.banConfigRow}>
                <input
                  type="text"
                  value={banReason}
                  onChange={(e) => setBanReason(e.target.value)}
                  placeholder="Ban reason shown to user"
                  style={styles.configInput}
                />

                <input
                  type="number"
                  min="1"
                  value={banDurationUnit === 'permanent' ? '' : banDurationValue}
                  onChange={(e) => setBanDurationValue(e.target.value)}
                  placeholder="Duration"
                  style={{ ...styles.configInput, maxWidth: '120px' }}
                  disabled={banDurationUnit === 'permanent'}
                />

                <select
                  value={banDurationUnit}
                  onChange={(e) => setBanDurationUnit(e.target.value)}
                  style={styles.configSelect}
                >
                  <option value="minutes">Minutes</option>
                  <option value="hours">Hours</option>
                  <option value="days">Days</option>
                  <option value="weeks">Weeks</option>
                  <option value="permanent">Permanent</option>
                </select>

                <select
                  value={banType}
                  onChange={(e) => setBanType(e.target.value)}
                  style={styles.configSelect}
                >
                  <option value="full">Full ban (no access)</option>
                  <option value="shadow">Shadow ban (no posting)</option>
                </select>
              </div>

              <div style={styles.controlRow}>
                <button onClick={() => { setBanDurationValue('1'); setBanDurationUnit('hours'); }} style={styles.secondaryBtn}>1h</button>
                <button onClick={() => { setBanDurationValue('24'); setBanDurationUnit('hours'); }} style={styles.secondaryBtn}>24h</button>
                <button onClick={() => { setBanDurationValue('7'); setBanDurationUnit('days'); }} style={styles.secondaryBtn}>7d</button>
                <button onClick={() => { setBanDurationValue('30'); setBanDurationUnit('days'); }} style={styles.secondaryBtn}>30d</button>
                <button onClick={() => { setBanDurationValue(''); setBanDurationUnit('permanent'); }} style={styles.secondaryBtn}>Permanent</button>
              </div>

              <div style={styles.manualActionRow}>
                <input
                  type="text"
                  value={manualIp}
                  onChange={(e) => setManualIp(e.target.value)}
                  placeholder="Type IP manually (e.g. 1.2.3.4)"
                  style={styles.configInput}
                />
                <button onClick={handleManualBanOrExtend} style={styles.banBtn}>
                  Ban / Extend IP
                </button>
              </div>

              <div style={styles.manualActionRow}>
                <input
                  type="text"
                  value={manualAsn}
                  onChange={(e) => setManualAsn(e.target.value)}
                  placeholder="Type ASN manually (e.g. AS13335)"
                  style={styles.configInput}
                />
                <button onClick={handleManualAsnBan} style={styles.banBtn}>
                  Ban / Extend ASN
                </button>
              </div>
            </div>

            <div style={{ marginTop: '1rem' }}>
              <h3 style={styles.sectionHeading}>Active Bans</h3>
              {bannedIps.length === 0 ? (
                <p style={{ color: '#aaa', margin: 0 }}>No active bans.</p>
              ) : (
                <ul style={styles.list}>
                  {bannedIps.map((ban) => (
                    <li key={ban.id} style={styles.listItem}>
                      <div>
                        <span style={styles.listName}>{ban.ip_address}</span>
                        <div style={styles.detailsContainer}>
                          <span style={styles.detailItem}><strong>Type:</strong> {ban.ban_type === 'shadow' ? 'Shadow (no posting)' : 'Full (no access)'}</span>
                          <span style={styles.detailItem}><strong>Reason:</strong> {ban.reason || 'No reason provided'}</span>
                          <span style={styles.detailItem}><strong>Expires:</strong> {formatBanExpiry(ban.expires_at)}</span>
                          <span style={styles.detailItem}><strong>Banned at:</strong> {new Date(ban.created_at).toLocaleString()}</span>
                        </div>
                      </div>
                      <div style={styles.actionGroup}>
                        <button onClick={() => handleBan(ban.ip_address)} style={styles.banBtn}>Extend</button>
                        <button onClick={() => handleUnban(ban.ip_address)} style={styles.unbanBtn}>Unban</button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div style={{ marginTop: '1rem' }}>
              <h3 style={styles.sectionHeading}>Active ASN Bans</h3>
              {bannedAsns.length === 0 ? (
                <p style={{ color: '#aaa', margin: 0 }}>No active ASN bans.</p>
              ) : (
                <ul style={styles.list}>
                  {bannedAsns.map((ban) => (
                    <li key={ban.id} style={styles.listItem}>
                      <div>
                        <span style={styles.listName}>{ban.asn}</span>
                        <div style={styles.detailsContainer}>
                          <span style={styles.detailItem}><strong>Type:</strong> {ban.ban_type === 'shadow' ? 'Shadow (no posting)' : 'Full (no access)'}</span>
                          <span style={styles.detailItem}><strong>Reason:</strong> {ban.reason || 'No reason provided'}</span>
                          <span style={styles.detailItem}><strong>Expires:</strong> {formatBanExpiry(ban.expires_at)}</span>
                          <span style={styles.detailItem}><strong>Banned at:</strong> {new Date(ban.created_at).toLocaleString()}</span>
                        </div>
                      </div>
                      <div style={styles.actionGroup}>
                        <button onClick={() => handleBanAsn(ban.asn)} style={styles.banBtn}>Extend</button>
                        <button onClick={() => handleUnbanAsn(ban.asn)} style={styles.unbanBtn}>Unban</button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </>
        )}

        {activeTab === 'website' && (
          <div style={styles.sectionCard}>
            <h3 style={styles.sectionHeading}>Photography Upload</h3>
            <div style={styles.controlRow}>
              <input
                type="text"
                value={photoTitle}
                onChange={(e) => setPhotoTitle(e.target.value)}
                placeholder="Photo title"
                style={styles.configInput}
              />
            </div>
            <textarea
              value={photoCaption}
              onChange={(e) => setPhotoCaption(e.target.value)}
              placeholder="Short caption"
              style={styles.textArea}
            />
            <input
              type="file"
              accept="image/*"
              onChange={handlePhotoFileChange}
              style={{ marginBottom: '0.8rem' }}
            />
            {photoPreview && (
              <img src={photoPreview} alt="Preview" style={styles.photoPreview} />
            )}
            <button onClick={handleUploadPhoto} style={styles.button} disabled={photoUploading}>
              {photoUploading ? 'Uploading…' : 'Upload to Photography Page'}
            </button>

            <h3 style={{ ...styles.sectionHeading, marginTop: '1.5rem' }}>Website Controls</h3>
            <label style={styles.checkboxRow}>
              <input
                type="checkbox"
                checked={guestbookLocked}
                onChange={(e) => setGuestbookLocked(e.target.checked)}
              />
              Lock guestbook submissions
            </label>
            <textarea
              value={guestbookLockMessage}
              onChange={(e) => setGuestbookLockMessage(e.target.value)}
              placeholder="Message shown while guestbook is locked"
              style={styles.textArea}
            />
            <label style={styles.checkboxRow}>
              <input
                type="checkbox"
                checked={cooldownEnabled}
                onChange={(e) => setCooldownEnabled(e.target.checked)}
              />
              Enable posting cooldown
            </label>
            <div style={styles.controlRow}>
              <input
                type="number"
                min="1"
                value={cooldownMinutes}
                onChange={(e) => setCooldownMinutes(e.target.value)}
                style={{ ...styles.configInput, maxWidth: '180px' }}
                disabled={!cooldownEnabled}
              />
              <span style={{ color: '#bbb', alignSelf: 'center' }}>minutes between posts</span>
            </div>

            <label style={styles.checkboxRow}>
              <input
                type="checkbox"
                checked={subnetProtectionEnabled}
                onChange={(e) => setSubnetProtectionEnabled(e.target.checked)}
              />
              Enable subnet flood protection
            </label>

            <label style={styles.checkboxRow}>
              <input
                type="checkbox"
                checked={autoBanEnabled}
                onChange={(e) => setAutoBanEnabled(e.target.checked)}
              />
              Enable auto-ban from abuse scoring
            </label>

            <label style={styles.checkboxRow}>
              <input
                type="checkbox"
                checked={underConstructionEnabled}
                onChange={(e) => setUnderConstructionEnabled(e.target.checked)}
              />
              Enable Under Construction mode (all pages except /admin)
            </label>

            <div style={styles.controlRow}>
              <input
                type="text"
                value={underConstructionTitle}
                onChange={(e) => setUnderConstructionTitle(e.target.value)}
                placeholder="Under construction title"
                style={styles.configInput}
                disabled={!underConstructionEnabled}
              />
            </div>

            <textarea
              value={underConstructionMessage}
              onChange={(e) => setUnderConstructionMessage(e.target.value)}
              placeholder="Under construction message"
              style={styles.textArea}
              disabled={!underConstructionEnabled}
            />

            <label style={styles.checkboxRow}>
              <input
                type="checkbox"
                checked={announcementEnabled}
                onChange={(e) => setAnnouncementEnabled(e.target.checked)}
              />
              Enable global announcement banner
            </label>

            <textarea
              value={announcementMessage}
              onChange={(e) => setAnnouncementMessage(e.target.value)}
              placeholder="Announcement message"
              style={styles.textArea}
              disabled={!announcementEnabled}
            />

            <label style={styles.checkboxRow}>
              <input
                type="checkbox"
                checked={hideNavigationEnabled}
                onChange={(e) => setHideNavigationEnabled(e.target.checked)}
              />
              Hide top navigation globally
            </label>

            <label style={styles.checkboxRow}>
              <input
                type="checkbox"
                checked={arcadeLinkEnabled}
                onChange={(e) => setArcadeLinkEnabled(e.target.checked)}
              />
              Show an Arcade link on the homepage
            </label>

            <div style={styles.controlRow}>
              <label htmlFor="arcade-demo-pin" style={{ color: '#bbb', alignSelf: 'center' }}>
                Arcade demo PIN
              </label>
              <input
                id="arcade-demo-pin"
                type="text"
                inputMode="numeric"
                pattern="[0-9]{4}"
                maxLength={4}
                value={arcadeDemoPin}
                onChange={(e) => setArcadeDemoPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                style={{ ...styles.configInput, maxWidth: '180px' }}
              />
            </div>
            <p style={{ color: '#aaa', marginTop: 0 }}>
              This is a light gate for the Arcade demo, not protection for private content.
            </p>

            <button onClick={handleSaveWebsiteSettings} style={styles.button}>Save Website Settings</button>
            <button onClick={handleEmergencyLockdown} style={{ ...styles.button, marginTop: '0.6rem', background: '#cf3e3e' }}>Emergency Lockdown</button>

            <div style={{ marginTop: '1rem' }}>
              <h3 style={styles.sectionHeading}>Server Diagnostics</h3>
              <div style={styles.controlRow}>
                <button onClick={() => fetchDiagnostics(password)} style={styles.secondaryBtn}>Refresh Diagnostics</button>
                <button onClick={() => fetchOperations(password)} style={styles.secondaryBtn}>Refresh Operations</button>
              </div>
              {diagnostics ? (
                <>
                  <div style={styles.detailsContainer}>
                    <span style={styles.detailItem}><strong>Server time:</strong> {diagnostics.serverTime}</span>
                    <span style={styles.detailItem}><strong>Platform:</strong> {diagnostics.runtime?.platform}</span>
                    <span style={styles.detailItem}><strong>D1 connected:</strong> {String(diagnostics.runtime?.hasD1)}</span>
                    <span style={styles.detailItem}><strong>IP:</strong> {diagnostics.requestContext?.ip || 'n/a'}</span>
                    <span style={styles.detailItem}><strong>Country/City:</strong> {diagnostics.requestContext?.country || 'n/a'} / {diagnostics.requestContext?.city || 'n/a'}</span>
                    <span style={styles.detailItem}><strong>ASN:</strong> {diagnostics.requestContext?.asn || 'n/a'}</span>
                    <span style={styles.detailItem}><strong>Colo:</strong> {diagnostics.requestContext?.colo || 'n/a'}</span>
                    <span style={styles.detailItem}><strong>TLS/HTTP:</strong> {diagnostics.requestContext?.tlsVersion || 'n/a'} / {diagnostics.requestContext?.httpProtocol || 'n/a'}</span>
                    <span style={styles.detailItem}><strong>Total names:</strong> {diagnostics.securityStats?.namesCount ?? 0}</span>
                    <span style={styles.detailItem}><strong>Active IP bans:</strong> {diagnostics.securityStats?.activeIpBans ?? 0}</span>
                    <span style={styles.detailItem}><strong>Active ASN bans:</strong> {diagnostics.securityStats?.activeAsnBans ?? 0}</span>
                    <span style={styles.detailItem}><strong>High-risk IPs:</strong> {diagnostics.securityStats?.highRiskIps ?? 0}</span>
                    <span style={styles.detailItem}><strong>Live users (5m):</strong> {diagnostics.traffic?.window?.liveUsers5m ?? 0}</span>
                    <span style={styles.detailItem}><strong>Live users (15m):</strong> {diagnostics.traffic?.window?.liveUsers15m ?? 0}</span>
                    <span style={styles.detailItem}><strong>Page views (5m):</strong> {diagnostics.traffic?.window?.pageViews5m ?? 0}</span>
                    <span style={styles.detailItem}><strong>API requests (5m):</strong> {diagnostics.traffic?.window?.apiRequests5m ?? 0}</span>
                    <span style={styles.detailItem}><strong>Has ADMIN_PASSWORD:</strong> {String(diagnostics.environmentFlags?.hasAdminPassword)}</span>
                    <span style={styles.detailItem}><strong>Has TURNSTILE key:</strong> {String(diagnostics.environmentFlags?.hasTurnstileSecret)}</span>
                    <span style={styles.detailItem}><strong>Has Discord webhook:</strong> {String(diagnostics.environmentFlags?.hasDiscordWebhook)}</span>
                  </div>

                  <div style={{ marginTop: '0.8rem' }}>
                    <h4 style={{ margin: '0 0 0.4rem 0', color: '#ddd' }}>Top Paths (last 5 minutes)</h4>
                    <div style={styles.detailsContainer}>
                      {(diagnostics.traffic?.topPaths5m || []).map((item) => (
                        <span key={item.path} style={styles.detailItem}>
                          <strong>{item.path}:</strong> {item.hits}
                        </span>
                      ))}
                      {(diagnostics.traffic?.topPaths5m || []).length === 0 && (
                        <span style={styles.detailItem}>No traffic yet in the last 5 minutes.</span>
                      )}
                    </div>
                  </div>

                  <div style={{ marginTop: '0.8rem' }}>
                    <h4 style={{ margin: '0 0 0.4rem 0', color: '#ddd' }}>Recent Visitors (last 15 minutes)</h4>
                    <div style={{ maxHeight: '220px', overflowY: 'auto' }}>
                      <ul style={styles.list}>
                        {(diagnostics.traffic?.recentVisitors15m || []).map((row, index) => (
                          <li key={`${row.ip_address}-${row.last_seen}-${index}`} style={styles.listItem}>
                            <div>
                              <span style={styles.listName}>{row.ip_address || 'unknown'}</span>
                              <div style={styles.detailsContainer}>
                                <span style={styles.detailItem}><strong>Location:</strong> {row.city || 'n/a'}, {row.country || 'n/a'}</span>
                                <span style={styles.detailItem}><strong>Hits (15m):</strong> {row.hits_15m}</span>
                                <span style={styles.detailItem}><strong>Last seen:</strong> {new Date(row.last_seen).toLocaleString()}</span>
                              </div>
                            </div>
                          </li>
                        ))}
                        {(diagnostics.traffic?.recentVisitors15m || []).length === 0 && <p>No recent visitors detected.</p>}
                      </ul>
                    </div>
                  </div>

                  <div style={{ marginTop: '0.8rem' }}>
                    <h4 style={{ margin: '0 0 0.4rem 0', color: '#ddd' }}>Countries (last 15 minutes)</h4>
                    <div style={styles.detailsContainer}>
                      {(diagnostics.traffic?.countries15m || []).map((row) => (
                        <span key={row.country} style={styles.detailItem}>
                          <strong>{row.country}:</strong> {row.hits}
                        </span>
                      ))}
                      {(diagnostics.traffic?.countries15m || []).length === 0 && (
                        <span style={styles.detailItem}>No country data yet.</span>
                      )}
                    </div>
                  </div>
                </>
              ) : (
                <p style={{ color: '#aaa', marginTop: '0.6rem' }}>No diagnostics loaded yet.</p>
              )}
            </div>

            <div style={{ marginTop: '1rem' }}>
              <h3 style={styles.sectionHeading}>Server Operations</h3>
              {operationsData ? (
                <>
                  <div style={styles.detailsContainer}>
                    {(operationsData.activeOperations || []).map((op) => (
                      <span key={op.op_name} style={styles.detailItem}>
                        <strong>{op.op_name}:</strong> {op.count} in last 5 min
                      </span>
                    ))}
                    {(operationsData.activeOperations || []).length === 0 && (
                      <span style={styles.detailItem}>No high activity in the last 5 minutes.</span>
                    )}
                  </div>

                  <div style={{ marginTop: '0.8rem', maxHeight: '280px', overflowY: 'auto' }}>
                    <ul style={styles.list}>
                      {(operationsData.recentOperations || []).slice(0, 40).map((op) => (
                        <li key={op.id} style={styles.listItem}>
                          <div>
                            <span style={styles.listName}>{op.op_name}</span>
                            <div style={styles.detailsContainer}>
                              <span style={styles.detailItem}><strong>When:</strong> {new Date(op.created_at).toLocaleString()}</span>
                              <span style={styles.detailItem}><strong>Status:</strong> {op.status || 'unknown'}</span>
                              <span style={styles.detailItem}><strong>Actor:</strong> {op.actor_type || 'n/a'} / {op.actor || 'n/a'}</span>
                              <span style={styles.detailItem}><strong>Target:</strong> {op.target || 'n/a'}</span>
                              <span style={styles.detailItem}><strong>Details:</strong> {op.details || 'n/a'}</span>
                            </div>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                </>
              ) : (
                <p style={{ color: '#aaa', marginTop: '0.6rem' }}>No operations loaded yet.</p>
              )}
            </div>
          </div>
        )}

        {activeTab === 'arcade' && (
          <div style={styles.sectionCard}>
            <h3 style={styles.sectionHeading}>Arcade Control Center</h3>
            <p style={{ color: '#aaa', lineHeight: 1.5 }}>
              Every site admin and designated Arcade admin can change the catalog, add HTTPS game embeds, and manage Arcade settings and moderation.
              PIN and homepage controls are in Website; room and chat administration is also available at <a href="/arcade/admin" style={{ color: '#bef264' }}>/arcade/admin</a>.
            </p>
            <section style={styles.configCard} aria-label="Arcade administrator access">
              <h4 style={styles.sectionHeading}>Administrator access</h4>
              <p style={{ color: '#aaa' }}>
                Site admins and every Arcade admin can issue invitations or remove another admin. At least one admin must remain; the current limit is {arcadeAdminStatus?.maxAdmins || 2}.
              </p>
              {arcadeAdminStatus?.admins?.length ? (
                <ul style={styles.list}>
                  {arcadeAdminStatus.admins.map((admin) => (
                    <li key={admin.profileId} style={styles.listItem}>
                      <div>
                        <strong>{admin.username}</strong>
                        <span style={{ display: 'block', color: '#aaa', marginTop: '0.25rem' }}>
                          {admin.role} · {admin.profileId}
                        </span>
                      </div>
                      {(authMethod === 'password' || admin.profileId !== user?.id) && (
                        <button
                          type="button"
                          style={styles.deleteBtn}
                          onClick={() => revokeArcadeAdmin(admin.profileId)}
                          disabled={arcadeAdminBusy || arcadeAdminStatus.admins.length <= 1}
                        >
                          Remove admin
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <p style={{ color: '#aaa' }}>No Arcade administrators are configured yet.</p>
              )}
              {(arcadeAdminStatus?.admins?.length || 0) < (arcadeAdminStatus?.maxAdmins || 2) && (
                <button
                  type="button"
                  style={styles.secondaryBtn}
                  onClick={inviteArcadeAdmin}
                  disabled={arcadeAdminBusy}
                >
                  {arcadeAdminBusy ? 'Working…' : 'Create one-use admin invite'}
                </button>
              )}
              {arcadeAdminInvite && (
                <p style={{ color: '#bef264', overflowWrap: 'anywhere' }}>
                  Share this one-use code before it expires: <strong>{arcadeAdminInvite.code}</strong>
                </p>
              )}
            </section>
            <ArcadeGameBuilder
              getAuthHeaders={() => getAuthHeaders(password)}
              onCatalogSaved={setArcadeCatalog}
            />
            {arcadeCatalog.map((game, index) => (
              <div key={game.id} style={{ ...styles.configCard, marginBottom: '0.8rem' }}>
                <div style={styles.controlRow}>
                  <label style={styles.checkboxRow}>
                    <input
                      type="checkbox"
                      checked={game.enabled}
                      onChange={(event) => updateArcadeGame(game.id, { enabled: event.target.checked })}
                    />
                    Show this game
                  </label>
                  <div style={styles.controlRow}>
                    <button
                      type="button"
                      style={styles.secondaryBtn}
                      disabled={index === 0}
                      onClick={() => moveArcadeGame(game.id, -1)}
                    >
                      Move up
                    </button>
                    <button
                      type="button"
                      style={styles.secondaryBtn}
                      disabled={index === arcadeCatalog.length - 1}
                      onClick={() => moveArcadeGame(game.id, 1)}
                    >
                      Move down
                    </button>
                    {game.custom && (
                      <button type="button" style={styles.deleteBtn} onClick={() => removeArcadeGame(game.id)}>
                        Remove
                      </button>
                    )}
                  </div>
                  {game.custom && (
                    <label style={{ ...styles.controlRow, justifyContent: 'flex-start' }}>
                      Tile color
                      <input
                        type="color"
                        aria-label={`${game.title} tile color`}
                        value={game.color || '#60a5fa'}
                        onChange={(event) => updateArcadeGame(game.id, { color: event.target.value })}
                      />
                    </label>
                  )}
                </div>
                <div style={styles.controlRow}>
                  <input
                    type="text"
                    aria-label={`${game.title} title`}
                    value={game.title}
                    maxLength={60}
                    onChange={(event) => updateArcadeGame(game.id, { title: event.target.value })}
                    placeholder="Game title"
                    style={styles.configInput}
                  />
                  <input
                    type="text"
                    aria-label={`${game.title} icon`}
                    value={game.icon}
                    maxLength={12}
                    onChange={(event) => updateArcadeGame(game.id, { icon: event.target.value })}
                    placeholder="Icon"
                    style={{ ...styles.configInput, maxWidth: '100px' }}
                  />
                </div>
                <textarea
                  aria-label={`${game.title} description`}
                  value={game.description}
                  maxLength={240}
                  onChange={(event) => updateArcadeGame(game.id, { description: event.target.value })}
                  placeholder="Game description"
                  style={styles.textArea}
                />
                {game.type === 'embed' && (
                  <input
                    type="url"
                    aria-label={`${game.title} HTTPS game URL`}
                    value={game.source || ''}
                    onChange={(event) => updateArcadeGame(game.id, { source: event.target.value })}
                    placeholder="https://game-provider.example/game"
                    style={styles.configInput}
                  />
                )}
              </div>
            ))}
            <div style={styles.controlRow}>
              <button type="button" style={styles.secondaryBtn} onClick={addArcadeGame}>
                Add external game
              </button>
              <button
                type="button"
                style={styles.secondaryBtn}
                onClick={() => setArcadeCatalog(DEFAULT_ARCADE_CATALOG)}
              >
                Restore default catalog
              </button>
              <button type="button" style={styles.button} onClick={handleSaveArcadeCatalog}>
                Save Arcade catalog
              </button>
            </div>
            <p style={{ color: '#aaa' }}>
              Custom embeds require HTTPS, are sandboxed, and can be removed or disabled here. Up to {MAX_CUSTOM_ARCADE_GAMES} custom games are supported.
            </p>
          </div>
        )}
      </motion.div>
    </div>
  );
}

const styles = {
  container: {
    minHeight: '100vh',
    padding: '6rem 1rem',
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'flex-start',
  },
  card: {
    background: 'rgba(255, 255, 255, 0.04)',
    backdropFilter: 'blur(20px)',
    WebkitBackdropFilter: 'blur(20px)',
    borderRadius: '20px',
    padding: '2rem',
    width: '100%',
    maxWidth: '400px',
    border: '1px solid rgba(124,58,237,0.15)',
    boxShadow: '0 24px 64px rgba(0,0,0,0.4), 0 0 0 1px rgba(255,255,255,0.04)',
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '2rem'
  },
  heading: {
    margin: 0,
    fontSize: '1.5rem',
    fontWeight: 800,
    letterSpacing: '-0.02em',
    background: 'linear-gradient(135deg, #c4b5fd 0%, #818cf8 100%)',
    WebkitBackgroundClip: 'text',
    WebkitTextFillColor: 'transparent',
    backgroundClip: 'text',
  },
  sectionHeading: {
    margin: '0 0 0.8rem 0',
    color: 'rgba(255,255,255,0.75)',
    fontWeight: 600,
    fontSize: '0.72rem',
    textTransform: 'uppercase',
    letterSpacing: '0.08em',
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: '1rem',
    marginTop: '2rem',
  },
  input: {
    padding: '12px 16px',
    borderRadius: '8px',
    border: '1px solid rgba(255, 255, 255, 0.2)',
    background: 'rgba(0, 0, 0, 0.2)',
    color: 'white',
    fontSize: '1rem',
    outline: 'none',
  },
  button: {
    padding: '12px',
    borderRadius: '10px',
    border: 'none',
    background: 'linear-gradient(135deg, #7c3aed 0%, #4f46e5 100%)',
    color: 'white',
    fontWeight: '700',
    cursor: 'pointer',
    boxShadow: '0 4px 16px rgba(124,58,237,0.35)',
  },
  secondaryBtn: {
    padding: '8px 14px',
    borderRadius: '8px',
    border: '1px solid rgba(124,58,237,0.3)',
    background: 'rgba(124,58,237,0.08)',
    color: '#c4b5fd',
    cursor: 'pointer',
    fontSize: '0.88rem',
    fontWeight: 500,
  },
  tabBar: {
    display: 'flex',
    gap: '0.4rem',
    flexWrap: 'wrap',
    marginBottom: '1.25rem',
  },
  tabBtn: {
    padding: '8px 14px',
    borderRadius: '10px',
    border: '1px solid rgba(255,255,255,0.08)',
    background: 'rgba(255,255,255,0.03)',
    color: 'rgba(255,255,255,0.5)',
    cursor: 'pointer',
    fontSize: '0.88rem',
    fontWeight: 500,
  },
  activeTabBtn: {
    padding: '8px 14px',
    borderRadius: '10px',
    border: '1px solid rgba(124,58,237,0.45)',
    background: 'linear-gradient(135deg, rgba(124,58,237,0.25) 0%, rgba(79,70,229,0.25) 100%)',
    color: '#c4b5fd',
    cursor: 'pointer',
    fontSize: '0.88rem',
    fontWeight: 700,
  },
  sectionCard: {
    background: 'rgba(255,255,255,0.03)',
    borderRadius: '12px',
    border: '1px solid rgba(124,58,237,0.12)',
    padding: '1.2rem',
    marginBottom: '1rem',
  },
  controlRow: {
    display: 'flex',
    gap: '0.6rem',
    flexWrap: 'wrap',
    marginBottom: '0.8rem',
  },
  statsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
    gap: '0.7rem',
  },
  statCard: {
    padding: '0.85rem',
    borderRadius: '10px',
    border: '1px solid rgba(124,58,237,0.15)',
    borderTop: '3px solid rgba(124,58,237,0.45)',
    background: 'rgba(124,58,237,0.06)',
    color: '#ddd',
    fontSize: '0.9rem',
  },
  checkboxRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
    marginBottom: '0.8rem',
    color: '#fff',
  },
  photoPreview: {
    width: '100%',
    maxHeight: '280px',
    objectFit: 'cover',
    borderRadius: '12px',
    border: '1px solid rgba(255,255,255,0.12)',
    marginBottom: '0.8rem',
  },
  textArea: {
    width: '100%',
    minHeight: '90px',
    borderRadius: '8px',
    border: '1px solid rgba(255,255,255,0.2)',
    background: 'rgba(0,0,0,0.2)',
    color: 'white',
    padding: '10px 12px',
    resize: 'vertical',
    marginBottom: '0.8rem',
  },
  configCard: {
    background: 'rgba(255,255,255,0.03)',
    borderRadius: '12px',
    border: '1px solid rgba(124,58,237,0.12)',
    padding: '1.2rem',
    marginBottom: '1rem',
  },
  banConfigRow: {
    display: 'flex',
    gap: '0.6rem',
    flexWrap: 'wrap',
  },
  manualActionRow: {
    display: 'flex',
    gap: '0.6rem',
    marginTop: '0.8rem',
    flexWrap: 'wrap',
  },
  configInput: {
    flex: 1,
    minWidth: '220px',
    padding: '10px 12px',
    borderRadius: '8px',
    border: '1px solid rgba(255,255,255,0.2)',
    background: 'rgba(0,0,0,0.2)',
    color: 'white',
  },
  configSelect: {
    minWidth: '140px',
    padding: '10px 12px',
    borderRadius: '8px',
    border: '1px solid rgba(255,255,255,0.2)',
    background: 'rgba(0,0,0,0.2)',
    color: 'white',
  },
  logoutBtn: {
    padding: '8px 18px',
    borderRadius: '8px',
    background: 'rgba(239,68,68,0.1)',
    color: '#fca5a5',
    border: '1px solid rgba(239,68,68,0.25)',
    cursor: 'pointer',
    fontSize: '0.88rem',
    fontWeight: 500,
  },
  deleteBtn: {
    padding: '8px 14px',
    borderRadius: '8px',
    background: 'rgba(239,68,68,0.12)',
    color: '#fca5a5',
    border: '1px solid rgba(239,68,68,0.28)',
    cursor: 'pointer',
    fontSize: '0.88rem',
    fontWeight: 500,
  },
  actionGroup: {
    display: 'flex',
    gap: '0.5rem',
  },
  banBtn: {
    padding: '8px 14px',
    borderRadius: '8px',
    background: 'rgba(245,158,11,0.12)',
    color: '#fcd34d',
    border: '1px solid rgba(245,158,11,0.28)',
    cursor: 'pointer',
    fontSize: '0.88rem',
    fontWeight: 500,
  },
  unbanBtn: {
    padding: '8px 14px',
    borderRadius: '8px',
    background: 'rgba(16,185,129,0.1)',
    color: '#6ee7b7',
    border: '1px solid rgba(16,185,129,0.25)',
    cursor: 'pointer',
    fontSize: '0.88rem',
    fontWeight: 500,
  },
  list: {
    listStyle: 'none',
    padding: 0,
    margin: 0,
  },
  listItem: {
    padding: '0.9rem 1rem',
    borderBottom: '1px solid rgba(255, 255, 255, 0.05)',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: '1rem',
    background: 'rgba(124,58,237,0.03)',
    marginBottom: '0.4rem',
    borderRadius: '10px',
    border: '1px solid rgba(124,58,237,0.08)',
  },
  listName: {
    fontWeight: 'bold',
    color: 'white',
    fontSize: '1.05rem',
    wordBreak: 'break-all',
  },
  listDate: {
    fontSize: '0.8rem',
    color: '#aaa',
    display: 'inline-block',
    marginBottom: '0.5rem',
  },
  detailsContainer: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.2rem',
    marginTop: '0.5rem',
    padding: '0.5rem 0.75rem',
    background: 'rgba(0,0,0,0.25)',
    borderRadius: '8px',
    border: '1px solid rgba(255,255,255,0.05)',
    fontSize: '0.82rem',
    color: '#bbb',
  },
  detailItem: {
    wordBreak: 'break-all',
  },
  status: {
    color: '#c4b5fd',
    marginBottom: '1rem',
    padding: '0.6rem 0.9rem',
    background: 'rgba(124,58,237,0.08)',
    border: '1px solid rgba(124,58,237,0.2)',
    borderRadius: '8px',
    fontSize: '0.88rem',
  }
};

export default function Admin() {
  return (
    <ArcadeProfileProvider>
      <AdminContent />
    </ArcadeProfileProvider>
  );
}
