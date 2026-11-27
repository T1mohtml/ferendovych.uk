var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// api/_admin-auth.js
var textEncoder = new TextEncoder();
var toBase64Url = /* @__PURE__ */ __name((bytes) => {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}, "toBase64Url");
var fromBase64Url = /* @__PURE__ */ __name((value) => {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64 + "=".repeat((4 - (base64.length % 4 || 4)) % 4);
  const binary = atob(padded);
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}, "fromBase64Url");
var timingSafeEqual = /* @__PURE__ */ __name((a, b) => {
  if (a.length !== b.length) return false;
  let out = 0;
  for (let i = 0; i < a.length; i += 1) {
    out |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return out === 0;
}, "timingSafeEqual");
var getAuthSecret = /* @__PURE__ */ __name((env) => String(env.ADMIN_SESSION_SECRET || env.ADMIN_PASSWORD || ""), "getAuthSecret");
var signPayload = /* @__PURE__ */ __name(async (payloadB64, secret) => {
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    textEncoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const signature = await crypto.subtle.sign("HMAC", cryptoKey, textEncoder.encode(payloadB64));
  return toBase64Url(new Uint8Array(signature));
}, "signPayload");
var issueAdminToken = /* @__PURE__ */ __name(async (env, ttlSeconds = 2 * 60 * 60) => {
  const secret = getAuthSecret(env);
  if (!secret) throw new Error("Admin auth secret is not configured");
  const now = Math.floor(Date.now() / 1e3);
  const payload = {
    scope: "admin",
    iat: now,
    exp: now + ttlSeconds
  };
  const payloadB64 = toBase64Url(textEncoder.encode(JSON.stringify(payload)));
  const signatureB64 = await signPayload(payloadB64, secret);
  return `${payloadB64}.${signatureB64}`;
}, "issueAdminToken");
var verifyAdminToken = /* @__PURE__ */ __name(async (token, env) => {
  const secret = getAuthSecret(env);
  if (!secret || !token || !token.includes(".")) return false;
  const [payloadB64, providedSig] = token.split(".");
  if (!payloadB64 || !providedSig) return false;
  const expectedSig = await signPayload(payloadB64, secret);
  if (!timingSafeEqual(expectedSig, providedSig)) return false;
  try {
    const payloadJson = new TextDecoder().decode(fromBase64Url(payloadB64));
    const payload = JSON.parse(payloadJson);
    const now = Math.floor(Date.now() / 1e3);
    return payload?.scope === "admin" && Number(payload?.exp) > now;
  } catch {
    return false;
  }
}, "verifyAdminToken");
var isAdminAuthorized = /* @__PURE__ */ __name(async (request, env) => {
  const authHeader = request.headers.get("Authorization") || "";
  if (authHeader.startsWith("Bearer ")) {
    const token = authHeader.slice("Bearer ".length).trim();
    if (await verifyAdminToken(token, env)) return true;
  }
  const adminKey = request.headers.get("Admin-Key");
  return Boolean(env.ADMIN_PASSWORD) && adminKey === env.ADMIN_PASSWORD;
}, "isAdminAuthorized");
var requireAdminAuth = /* @__PURE__ */ __name(async (request, env) => {
  const ok = await isAdminAuthorized(request, env);
  if (ok) return null;
  return new Response(JSON.stringify({ error: "Unauthorized" }), {
    status: 401,
    headers: { "Content-Type": "application/json" }
  });
}, "requireAdminAuth");

// api/admin-diagnostics.js
var ensureBaseTables = /* @__PURE__ */ __name(async (env) => {
  await env.DB.prepare(
    `CREATE TABLE IF NOT EXISTS names (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      ip_address TEXT,
      country TEXT,
      city TEXT,
      user_agent TEXT,
      asn TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )`
  ).run();
  await env.DB.prepare(
    `CREATE TABLE IF NOT EXISTS banned_ips (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ip_address TEXT NOT NULL UNIQUE,
      reason TEXT,
      expires_at TIMESTAMP,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )`
  ).run();
  await env.DB.prepare(
    `CREATE TABLE IF NOT EXISTS banned_asns (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      asn TEXT NOT NULL UNIQUE,
      reason TEXT,
      expires_at TIMESTAMP,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )`
  ).run();
  await env.DB.prepare(
    `CREATE TABLE IF NOT EXISTS abuse_scores (
      ip_address TEXT PRIMARY KEY,
      score INTEGER NOT NULL DEFAULT 0,
      last_event TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )`
  ).run();
  await env.DB.prepare(
    `CREATE TABLE IF NOT EXISTS subnet_rate_limits (
      subnet_key TEXT PRIMARY KEY,
      hit_count INTEGER NOT NULL DEFAULT 0,
      window_start TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )`
  ).run();
  await env.DB.prepare(
    `CREATE TABLE IF NOT EXISTS site_settings (
      key TEXT PRIMARY KEY,
      value TEXT,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )`
  ).run();
  await env.DB.prepare(
    `CREATE TABLE IF NOT EXISTS request_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ip_address TEXT,
      path TEXT,
      method TEXT,
      user_agent TEXT,
      country TEXT,
      city TEXT,
      asn TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )`
  ).run();
}, "ensureBaseTables");
var fetchSingleNumber = /* @__PURE__ */ __name(async (env, query) => {
  const { results } = await env.DB.prepare(query).run();
  const row = results?.[0] || {};
  const value = Object.values(row)[0];
  return Number(value || 0);
}, "fetchSingleNumber");
var onRequestGet = /* @__PURE__ */ __name(async ({ request, env }) => {
  try {
    const unauthorizedResponse = await requireAdminAuth(request, env);
    if (unauthorizedResponse) return unauthorizedResponse;
    await ensureBaseTables(env);
    const [
      namesCount,
      bannedIpsCount,
      bannedAsnsCount,
      highRiskCount,
      subnetRows,
      settingsRows,
      liveUniqueVisitors5m,
      liveUniqueVisitors15m,
      pageViews5m,
      apiRequests5m,
      topPathsRows,
      recentVisitorsRows,
      trafficByCountryRows
    ] = await Promise.all([
      fetchSingleNumber(env, "SELECT COUNT(*) AS c FROM names"),
      fetchSingleNumber(env, "SELECT COUNT(*) AS c FROM banned_ips WHERE expires_at IS NULL OR datetime(expires_at) > datetime('now')"),
      fetchSingleNumber(env, "SELECT COUNT(*) AS c FROM banned_asns WHERE expires_at IS NULL OR datetime(expires_at) > datetime('now')"),
      fetchSingleNumber(env, "SELECT COUNT(*) AS c FROM abuse_scores WHERE score >= 5"),
      env.DB.prepare("SELECT subnet_key, hit_count, window_start FROM subnet_rate_limits ORDER BY hit_count DESC LIMIT 8").run(),
      env.DB.prepare("SELECT key, value FROM site_settings WHERE key IN ('guestbook_locked','guestbook_lock_message','cooldown_enabled','cooldown_minutes','subnet_protection_enabled','auto_ban_enabled','under_construction_enabled','under_construction_title','under_construction_message','announcement_enabled','announcement_message','hide_navigation_enabled')").run(),
      fetchSingleNumber(env, "SELECT COUNT(DISTINCT ip_address) AS c FROM request_events WHERE datetime(created_at) >= datetime('now', '-5 minutes') AND path NOT LIKE '/api/%'"),
      fetchSingleNumber(env, "SELECT COUNT(DISTINCT ip_address) AS c FROM request_events WHERE datetime(created_at) >= datetime('now', '-15 minutes') AND path NOT LIKE '/api/%'"),
      fetchSingleNumber(env, "SELECT COUNT(*) AS c FROM request_events WHERE datetime(created_at) >= datetime('now', '-5 minutes') AND path NOT LIKE '/api/%'"),
      fetchSingleNumber(env, "SELECT COUNT(*) AS c FROM request_events WHERE datetime(created_at) >= datetime('now', '-5 minutes') AND path LIKE '/api/%'"),
      env.DB.prepare(
        `SELECT path, COUNT(*) AS hits
         FROM request_events
         WHERE datetime(created_at) >= datetime('now', '-5 minutes')
         GROUP BY path
         ORDER BY hits DESC
         LIMIT 12`
      ).run(),
      env.DB.prepare(
        `SELECT ip_address, country, city, MAX(created_at) AS last_seen, COUNT(*) AS hits_15m
         FROM request_events
         WHERE datetime(created_at) >= datetime('now', '-15 minutes')
           AND path NOT LIKE '/api/%'
         GROUP BY ip_address, country, city
         ORDER BY last_seen DESC
         LIMIT 15`
      ).run(),
      env.DB.prepare(
        `SELECT COALESCE(country, 'Unknown') AS country, COUNT(*) AS hits
         FROM request_events
         WHERE datetime(created_at) >= datetime('now', '-15 minutes')
           AND path NOT LIKE '/api/%'
         GROUP BY country
         ORDER BY hits DESC
         LIMIT 10`
      ).run()
    ]);
    const settingsMap = new Map((settingsRows.results || []).map((row) => [row.key, row.value]));
    const diagnostics = {
      serverTime: (/* @__PURE__ */ new Date()).toISOString(),
      runtime: {
        platform: "Cloudflare Workers / Pages Functions",
        hasD1: Boolean(env.DB)
      },
      requestContext: {
        ip: request.headers.get("CF-Connecting-IP") || null,
        country: request.headers.get("CF-IPCountry") || request.cf?.country || null,
        city: request.cf?.city || null,
        asn: request.cf?.asn || null,
        colo: request.cf?.colo || null,
        tlsVersion: request.cf?.tlsVersion || null,
        httpProtocol: request.cf?.httpProtocol || null
      },
      securityStats: {
        namesCount,
        activeIpBans: bannedIpsCount,
        activeAsnBans: bannedAsnsCount,
        highRiskIps: highRiskCount,
        busiestSubnets: subnetRows.results || []
      },
      traffic: {
        window: {
          liveUsers5m: liveUniqueVisitors5m,
          liveUsers15m: liveUniqueVisitors15m,
          pageViews5m,
          apiRequests5m
        },
        topPaths5m: topPathsRows.results || [],
        recentVisitors15m: recentVisitorsRows.results || [],
        countries15m: trafficByCountryRows.results || []
      },
      settings: {
        guestbookLocked: settingsMap.get("guestbook_locked") === "1",
        guestbookLockMessage: settingsMap.get("guestbook_lock_message") || "Guestbook is temporarily locked by admin.",
        cooldownEnabled: settingsMap.get("cooldown_enabled") !== "0",
        cooldownMinutes: Number(settingsMap.get("cooldown_minutes") || 5),
        subnetProtectionEnabled: settingsMap.get("subnet_protection_enabled") !== "0",
        autoBanEnabled: settingsMap.get("auto_ban_enabled") !== "0",
        underConstructionEnabled: settingsMap.get("under_construction_enabled") === "1",
        underConstructionTitle: settingsMap.get("under_construction_title") || "Under Construction",
        announcementEnabled: settingsMap.get("announcement_enabled") === "1",
        hideNavigationEnabled: settingsMap.get("hide_navigation_enabled") === "1"
      },
      environmentFlags: {
        hasAdminPassword: Boolean(env.ADMIN_PASSWORD),
        hasTurnstileSecret: Boolean(env.TURNSTILE_SECRET_KEY),
        hasDiscordWebhook: Boolean(env.DISCORD_WEBHOOK_URL)
      }
    };
    return new Response(JSON.stringify(diagnostics), {
      status: 200,
      headers: { "Content-Type": "application/json" }
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { "Content-Type": "application/json" }
    });
  }
}, "onRequestGet");

// api/admin-operations.js
var ensureOperationsTable = /* @__PURE__ */ __name(async (env) => {
  await env.DB.prepare(
    `CREATE TABLE IF NOT EXISTS operations_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      op_name TEXT NOT NULL,
      actor_type TEXT,
      actor TEXT,
      target TEXT,
      details TEXT,
      status TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )`
  ).run();
}, "ensureOperationsTable");
var onRequestGet2 = /* @__PURE__ */ __name(async ({ request, env }) => {
  try {
    const unauthorizedResponse = await requireAdminAuth(request, env);
    if (unauthorizedResponse) return unauthorizedResponse;
    await ensureOperationsTable(env);
    const { results: recent } = await env.DB.prepare(
      `SELECT id, op_name, actor_type, actor, target, details, status, created_at
       FROM operations_log
       ORDER BY id DESC
       LIMIT 120`
    ).run();
    const { results: activeWindow } = await env.DB.prepare(
      `SELECT op_name, COUNT(*) AS count
       FROM operations_log
       WHERE datetime(created_at) >= datetime('now', '-5 minutes')
       GROUP BY op_name
       ORDER BY count DESC
       LIMIT 12`
    ).run();
    return new Response(JSON.stringify({
      window: "last_5_minutes",
      activeOperations: activeWindow || [],
      recentOperations: recent || []
    }), {
      status: 200,
      headers: { "Content-Type": "application/json" }
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { "Content-Type": "application/json" }
    });
  }
}, "onRequestGet");

// api/admin-settings.js
var ensureSettingsTable = /* @__PURE__ */ __name(async (env) => {
  await env.DB.prepare(
    `CREATE TABLE IF NOT EXISTS site_settings (
      key TEXT PRIMARY KEY,
      value TEXT,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )`
  ).run();
  await env.DB.prepare(
    `CREATE TABLE IF NOT EXISTS operations_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      op_name TEXT NOT NULL,
      actor_type TEXT,
      actor TEXT,
      target TEXT,
      details TEXT,
      status TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )`
  ).run();
}, "ensureSettingsTable");
var upsertSetting = /* @__PURE__ */ __name(async (env, key, value) => {
  await env.DB.prepare(
    `INSERT INTO site_settings (key, value, updated_at)
     VALUES (?, ?, CURRENT_TIMESTAMP)
     ON CONFLICT(key) DO UPDATE SET
       value = excluded.value,
       updated_at = CURRENT_TIMESTAMP`
  ).bind(key, value).run();
}, "upsertSetting");
var getSettings = /* @__PURE__ */ __name(async (env) => {
  const { results } = await env.DB.prepare(
    `SELECT key, value FROM site_settings WHERE key IN (
      'guestbook_locked',
      'guestbook_lock_message',
      'cooldown_enabled',
      'cooldown_minutes',
      'subnet_protection_enabled',
      'auto_ban_enabled',
      'under_construction_enabled',
      'under_construction_title',
      'under_construction_message',
      'announcement_enabled',
      'announcement_message',
      'hide_navigation_enabled'
    )`
  ).run();
  const map = new Map((results || []).map((row) => [row.key, row.value]));
  const cooldownMinutesRaw = Number(map.get("cooldown_minutes"));
  const cooldownMinutes = Number.isFinite(cooldownMinutesRaw) && cooldownMinutesRaw > 0 ? cooldownMinutesRaw : 5;
  return {
    guestbook_locked: map.get("guestbook_locked") === "1",
    guestbook_lock_message: map.get("guestbook_lock_message") || "Guestbook is temporarily locked by admin.",
    cooldown_enabled: map.get("cooldown_enabled") !== "0",
    cooldown_minutes: cooldownMinutes,
    subnet_protection_enabled: map.get("subnet_protection_enabled") !== "0",
    auto_ban_enabled: map.get("auto_ban_enabled") !== "0",
    under_construction_enabled: map.get("under_construction_enabled") === "1",
    under_construction_title: map.get("under_construction_title") || "Under Construction",
    under_construction_message: map.get("under_construction_message") || "This website is currently under construction. Please check back soon.",
    announcement_enabled: map.get("announcement_enabled") === "1",
    announcement_message: map.get("announcement_message") || "",
    hide_navigation_enabled: map.get("hide_navigation_enabled") === "1"
  };
}, "getSettings");
var onRequestGet3 = /* @__PURE__ */ __name(async ({ request, env }) => {
  try {
    const unauthorizedResponse = await requireAdminAuth(request, env);
    if (unauthorizedResponse) return unauthorizedResponse;
    await ensureSettingsTable(env);
    const settings = await getSettings(env);
    return new Response(JSON.stringify(settings), {
      status: 200,
      headers: { "Content-Type": "application/json" }
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { "Content-Type": "application/json" }
    });
  }
}, "onRequestGet");
var onRequestPost = /* @__PURE__ */ __name(async ({ request, env }) => {
  try {
    const unauthorizedResponse = await requireAdminAuth(request, env);
    if (unauthorizedResponse) return unauthorizedResponse;
    await ensureSettingsTable(env);
    const body = await request.json();
    const guestbookLocked = Boolean(body?.guestbookLocked);
    const guestbookLockMessage = String(body?.guestbookLockMessage || "Guestbook is temporarily locked by admin.").trim();
    const cooldownEnabled = body?.cooldownEnabled !== false;
    const cooldownMinutesRaw = Number(body?.cooldownMinutes);
    const cooldownMinutes = Number.isFinite(cooldownMinutesRaw) && cooldownMinutesRaw > 0 ? cooldownMinutesRaw : 5;
    const subnetProtectionEnabled = body?.subnetProtectionEnabled !== false;
    const autoBanEnabled = body?.autoBanEnabled !== false;
    const underConstructionEnabled = body?.underConstructionEnabled === true;
    const underConstructionTitle = String(body?.underConstructionTitle || "Under Construction").trim() || "Under Construction";
    const underConstructionMessage = String(body?.underConstructionMessage || "This website is currently under construction. Please check back soon.").trim() || "This website is currently under construction. Please check back soon.";
    const announcementEnabled = body?.announcementEnabled === true;
    const announcementMessage = String(body?.announcementMessage || "").trim();
    const hideNavigationEnabled = body?.hideNavigationEnabled === true;
    await upsertSetting(env, "guestbook_locked", guestbookLocked ? "1" : "0");
    await upsertSetting(env, "guestbook_lock_message", guestbookLockMessage);
    await upsertSetting(env, "cooldown_enabled", cooldownEnabled ? "1" : "0");
    await upsertSetting(env, "cooldown_minutes", String(cooldownMinutes));
    await upsertSetting(env, "subnet_protection_enabled", subnetProtectionEnabled ? "1" : "0");
    await upsertSetting(env, "auto_ban_enabled", autoBanEnabled ? "1" : "0");
    await upsertSetting(env, "under_construction_enabled", underConstructionEnabled ? "1" : "0");
    await upsertSetting(env, "under_construction_title", underConstructionTitle);
    await upsertSetting(env, "under_construction_message", underConstructionMessage);
    await upsertSetting(env, "announcement_enabled", announcementEnabled ? "1" : "0");
    await upsertSetting(env, "announcement_message", announcementMessage);
    await upsertSetting(env, "hide_navigation_enabled", hideNavigationEnabled ? "1" : "0");
    await env.DB.prepare(
      `INSERT INTO operations_log (op_name, actor_type, actor, target, details, status)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).bind(
      "admin_save_settings",
      "admin",
      "panel",
      "site_settings",
      `locked=${guestbookLocked};cooldown=${cooldownEnabled}:${cooldownMinutes};subnet=${subnetProtectionEnabled};autoban=${autoBanEnabled}`,
      "ok"
    ).run();
    return new Response(JSON.stringify({
      message: "Settings saved.",
      guestbook_locked: guestbookLocked,
      guestbook_lock_message: guestbookLockMessage,
      cooldown_enabled: cooldownEnabled,
      cooldown_minutes: cooldownMinutes,
      subnet_protection_enabled: subnetProtectionEnabled,
      auto_ban_enabled: autoBanEnabled,
      under_construction_enabled: underConstructionEnabled,
      under_construction_title: underConstructionTitle,
      under_construction_message: underConstructionMessage,
      announcement_enabled: announcementEnabled,
      announcement_message: announcementMessage,
      hide_navigation_enabled: hideNavigationEnabled
    }), {
      status: 200,
      headers: { "Content-Type": "application/json" }
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { "Content-Type": "application/json" }
    });
  }
}, "onRequestPost");

// api/ban-asn.js
var normalizeAsn = /* @__PURE__ */ __name((input) => {
  const cleaned = String(input || "").trim().toUpperCase().replace(/^AS/, "");
  if (!cleaned) return null;
  const decimalMatch = cleaned.match(/^(\d+)\.0+$/);
  const normalizedDigits = decimalMatch ? decimalMatch[1] : cleaned;
  if (!/^\d{1,10}$/.test(normalizedDigits)) return null;
  return `AS${normalizedDigits}`;
}, "normalizeAsn");
var onRequestPost2 = /* @__PURE__ */ __name(async ({ request, env }) => {
  try {
    await env.DB.prepare(
      `CREATE TABLE IF NOT EXISTS banned_asns (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        asn TEXT NOT NULL UNIQUE,
        reason TEXT,
        expires_at TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )`
    ).run();
    await env.DB.prepare(
      `CREATE TABLE IF NOT EXISTS operations_log (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        op_name TEXT NOT NULL,
        actor_type TEXT,
        actor TEXT,
        target TEXT,
        details TEXT,
        status TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )`
    ).run();
    const { results: cols } = await env.DB.prepare("PRAGMA table_info(banned_asns)").run();
    const colNames = new Set((cols || []).map((col) => col.name));
    if (!colNames.has("expires_at")) {
      await env.DB.prepare("ALTER TABLE banned_asns ADD COLUMN expires_at TIMESTAMP").run();
    }
    if (!colNames.has("ban_type")) {
      await env.DB.prepare("ALTER TABLE banned_asns ADD COLUMN ban_type TEXT").run();
      await env.DB.prepare("UPDATE banned_asns SET ban_type = 'full' WHERE ban_type IS NULL OR trim(ban_type) = ''").run();
    }
    const unauthorizedResponse = await requireAdminAuth(request, env);
    if (unauthorizedResponse) return unauthorizedResponse;
    const payload = await request.json();
    const { asn, reason, durationValue, durationUnit, banType } = payload || {};
    const normalizedAsn = normalizeAsn(asn);
    const finalBanType = banType === "shadow" ? "shadow" : "full";
    if (!normalizedAsn) {
      return new Response(JSON.stringify({ error: "Valid ASN is required (example: AS13335)" }), { status: 400 });
    }
    const parsedDurationValue = Number(durationValue);
    const validUnits = ["minutes", "hours", "days", "weeks", "permanent"];
    const unit = validUnits.includes(durationUnit) ? durationUnit : "days";
    if (unit !== "permanent" && (!Number.isFinite(parsedDurationValue) || parsedDurationValue <= 0)) {
      return new Response(JSON.stringify({ error: "A valid duration is required" }), { status: 400 });
    }
    let expiresAt = null;
    if (unit !== "permanent") {
      const multipliers = {
        minutes: 60 * 1e3,
        hours: 60 * 60 * 1e3,
        days: 24 * 60 * 60 * 1e3,
        weeks: 7 * 24 * 60 * 60 * 1e3
      };
      const expires = new Date(Date.now() + parsedDurationValue * multipliers[unit]);
      expiresAt = expires.toISOString().slice(0, 19).replace("T", " ");
    }
    const finalReason = (String(reason || "Banned ASN from Admin panel").trim() || "Banned ASN from Admin panel").slice(0, 220);
    const { success } = await env.DB.prepare(
      `INSERT INTO banned_asns (asn, reason, expires_at, ban_type)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(asn) DO UPDATE SET
         reason = excluded.reason,
         expires_at = excluded.expires_at,
         ban_type = excluded.ban_type,
         created_at = CURRENT_TIMESTAMP`
    ).bind(normalizedAsn, finalReason, expiresAt, finalBanType).run();
    if (!success) {
      throw new Error("Failed to ban ASN");
    }
    await env.DB.prepare(
      `INSERT INTO operations_log (op_name, actor_type, actor, target, details, status)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).bind("admin_ban_asn", "admin", "panel", normalizedAsn, `${finalReason};type=${finalBanType}`, "ok").run();
    return new Response(JSON.stringify({
      message: `ASN ${normalizedAsn} ${finalBanType === "shadow" ? "shadow banned" : "fully banned"} successfully`,
      ban: {
        asn: normalizedAsn,
        reason: finalReason,
        expires_at: expiresAt,
        ban_type: finalBanType
      }
    }), {
      status: 200,
      headers: { "Content-Type": "application/json" }
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), { status: 500 });
  }
}, "onRequestPost");

// api/ban-ip.js
var isValidIPv4 = /* @__PURE__ */ __name((ip) => {
  const parts = String(ip || "").trim().split(".");
  if (parts.length !== 4) return false;
  return parts.every((part) => /^\d{1,3}$/.test(part) && Number(part) >= 0 && Number(part) <= 255);
}, "isValidIPv4");
var isValidIPv6 = /* @__PURE__ */ __name((ip) => {
  const value = String(ip || "").trim();
  if (!value.includes(":")) return false;
  if (!/^[0-9a-fA-F:]+$/.test(value)) return false;
  const pieces = value.split(":");
  if (pieces.length < 3 || pieces.length > 8) return false;
  return true;
}, "isValidIPv6");
var isValidIpAddress = /* @__PURE__ */ __name((ip) => isValidIPv4(ip) || isValidIPv6(ip), "isValidIpAddress");
var onRequestPost3 = /* @__PURE__ */ __name(async ({ request, env }) => {
  try {
    await env.DB.prepare(
      `CREATE TABLE IF NOT EXISTS banned_ips (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        ip_address TEXT NOT NULL UNIQUE,
        reason TEXT,
        expires_at TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )`
    ).run();
    await env.DB.prepare(
      `CREATE TABLE IF NOT EXISTS operations_log (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        op_name TEXT NOT NULL,
        actor_type TEXT,
        actor TEXT,
        target TEXT,
        details TEXT,
        status TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )`
    ).run();
    const { results: bannedColumns } = await env.DB.prepare("PRAGMA table_info(banned_ips)").run();
    const bannedColumnNames = new Set((bannedColumns || []).map((col) => col.name));
    if (!bannedColumnNames.has("expires_at")) {
      await env.DB.prepare("ALTER TABLE banned_ips ADD COLUMN expires_at TIMESTAMP").run();
    }
    if (!bannedColumnNames.has("ban_type")) {
      await env.DB.prepare("ALTER TABLE banned_ips ADD COLUMN ban_type TEXT").run();
      await env.DB.prepare("UPDATE banned_ips SET ban_type = 'full' WHERE ban_type IS NULL OR trim(ban_type) = ''").run();
    }
    const unauthorizedResponse = await requireAdminAuth(request, env);
    if (unauthorizedResponse) return unauthorizedResponse;
    const payload = await request.json();
    const { ip, reason, durationValue, durationUnit, banType } = payload || {};
    if (!ip) {
      return new Response(JSON.stringify({ error: "IP address is required" }), { status: 400 });
    }
    const normalizedIp = String(ip).trim();
    if (!normalizedIp) {
      return new Response(JSON.stringify({ error: "IP address is required" }), { status: 400 });
    }
    if (!isValidIpAddress(normalizedIp)) {
      return new Response(JSON.stringify({ error: "Invalid IP address format" }), { status: 400 });
    }
    const parsedDurationValue = Number(durationValue);
    const validUnits = ["minutes", "hours", "days", "weeks", "permanent"];
    const unit = validUnits.includes(durationUnit) ? durationUnit : "days";
    const finalBanType = banType === "shadow" ? "shadow" : "full";
    if (unit !== "permanent" && (!Number.isFinite(parsedDurationValue) || parsedDurationValue <= 0)) {
      return new Response(JSON.stringify({ error: "A valid duration is required" }), { status: 400 });
    }
    const now = /* @__PURE__ */ new Date();
    let expiresAt = null;
    if (unit !== "permanent") {
      const multipliers = {
        minutes: 60 * 1e3,
        hours: 60 * 60 * 1e3,
        days: 24 * 60 * 60 * 1e3,
        weeks: 7 * 24 * 60 * 60 * 1e3
      };
      const expires = new Date(now.getTime() + parsedDurationValue * multipliers[unit]);
      expiresAt = expires.toISOString().slice(0, 19).replace("T", " ");
    }
    const finalReason = (String(reason || "Banned from Admin panel").trim() || "Banned from Admin panel").slice(0, 220);
    const { success } = await env.DB.prepare(
      `INSERT INTO banned_ips (ip_address, reason, expires_at, ban_type)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(ip_address) DO UPDATE SET
         reason = excluded.reason,
         expires_at = excluded.expires_at,
         ban_type = excluded.ban_type,
         created_at = CURRENT_TIMESTAMP`
    ).bind(normalizedIp, finalReason, expiresAt, finalBanType).run();
    if (success) {
      await env.DB.prepare(
        `INSERT INTO operations_log (op_name, actor_type, actor, target, details, status)
         VALUES (?, ?, ?, ?, ?, ?)`
      ).bind("admin_ban_ip", "admin", "panel", normalizedIp, `${finalReason};type=${finalBanType}`, "ok").run();
      return new Response(JSON.stringify({
        message: `IP ${normalizedIp} ${finalBanType === "shadow" ? "shadow banned" : "fully banned"} successfully`,
        ban: {
          ip: normalizedIp,
          reason: finalReason,
          expires_at: expiresAt,
          ban_type: finalBanType
        }
      }), { status: 200 });
    } else {
      throw new Error("Failed to ban IP");
    }
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), { status: 500 });
  }
}, "onRequestPost");

// api/check-ban.js
var onRequestGet4 = /* @__PURE__ */ __name(async ({ request, env }) => {
  try {
    await env.DB.prepare(
      `CREATE TABLE IF NOT EXISTS banned_ips (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        ip_address TEXT NOT NULL UNIQUE,
        reason TEXT,
        expires_at TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )`
    ).run();
    const { results: bannedColumns } = await env.DB.prepare("PRAGMA table_info(banned_ips)").run();
    const bannedColumnNames = new Set((bannedColumns || []).map((col) => col.name));
    if (!bannedColumnNames.has("expires_at")) {
      await env.DB.prepare("ALTER TABLE banned_ips ADD COLUMN expires_at TIMESTAMP").run();
    }
    if (!bannedColumnNames.has("ban_type")) {
      await env.DB.prepare("ALTER TABLE banned_ips ADD COLUMN ban_type TEXT").run();
      await env.DB.prepare("UPDATE banned_ips SET ban_type = 'full' WHERE ban_type IS NULL OR trim(ban_type) = ''").run();
    }
    await env.DB.prepare(
      `CREATE TABLE IF NOT EXISTS banned_asns (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        asn TEXT NOT NULL UNIQUE,
        reason TEXT,
        expires_at TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )`
    ).run();
    const { results: asnCols } = await env.DB.prepare("PRAGMA table_info(banned_asns)").run();
    const asnColumnNames = new Set((asnCols || []).map((col) => col.name));
    if (!asnColumnNames.has("expires_at")) {
      await env.DB.prepare("ALTER TABLE banned_asns ADD COLUMN expires_at TIMESTAMP").run();
    }
    if (!asnColumnNames.has("ban_type")) {
      await env.DB.prepare("ALTER TABLE banned_asns ADD COLUMN ban_type TEXT").run();
      await env.DB.prepare("UPDATE banned_asns SET ban_type = 'full' WHERE ban_type IS NULL OR trim(ban_type) = ''").run();
    }
    const ip = request.headers.get("CF-Connecting-IP") || "127.0.0.1";
    const rawAsn = String(request.cf?.asn || "").trim().toUpperCase().replace(/^AS/, "");
    const decimalMatch = rawAsn.match(/^(\d+)\.0+$/);
    const normalizedDigits = decimalMatch ? decimalMatch[1] : rawAsn;
    const asn = /^\d{1,10}$/.test(normalizedDigits) ? `AS${normalizedDigits}` : "";
    await env.DB.prepare(
      "DELETE FROM banned_ips WHERE expires_at IS NOT NULL AND datetime(expires_at) <= datetime('now')"
    ).run();
    await env.DB.prepare(
      "DELETE FROM banned_asns WHERE expires_at IS NOT NULL AND datetime(expires_at) <= datetime('now')"
    ).run();
    const { results } = await env.DB.prepare(
      `SELECT ip_address, reason, expires_at, created_at, COALESCE(ban_type, 'full') AS ban_type
       FROM banned_ips
       WHERE ip_address = ?
       AND COALESCE(ban_type, 'full') = 'full'
       AND (expires_at IS NULL OR datetime(expires_at) > datetime('now'))
       LIMIT 1`
    ).bind(ip).run();
    if (results && results.length > 0) {
      const ban = results[0];
      return new Response(JSON.stringify({
        banned: true,
        ip: ban.ip_address,
        reason: ban.reason || "You are banned.",
        expires_at: ban.expires_at,
        created_at: ban.created_at,
        ban_type: ban.ban_type || "full"
      }), {
        status: 403,
        headers: { "Content-Type": "application/json" }
      });
    }
    if (asn) {
      const asnDigitsOnly = asn.slice(2);
      const { results: asnResults } = await env.DB.prepare(
        `SELECT asn, reason, expires_at, created_at, COALESCE(ban_type, 'full') AS ban_type
         FROM banned_asns
         WHERE asn IN (?, ?)
         AND COALESCE(ban_type, 'full') = 'full'
         AND (expires_at IS NULL OR datetime(expires_at) > datetime('now'))
         LIMIT 1`
      ).bind(asn, asnDigitsOnly).run();
      if (asnResults && asnResults.length > 0) {
        const ban = asnResults[0];
        return new Response(JSON.stringify({
          banned: true,
          asn: ban.asn,
          reason: ban.reason || "Your network provider is banned.",
          expires_at: ban.expires_at,
          created_at: ban.created_at,
          ban_type: ban.ban_type || "full"
        }), {
          status: 403,
          headers: { "Content-Type": "application/json" }
        });
      }
    }
    return new Response(JSON.stringify({ banned: false }), {
      status: 200,
      headers: { "Content-Type": "application/json" }
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { "Content-Type": "application/json" }
    });
  }
}, "onRequestGet");

// api/delete-all-names.js
var ensureNamesTableSchema = /* @__PURE__ */ __name(async (env) => {
  await env.DB.prepare(
    `CREATE TABLE IF NOT EXISTS names (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      ip_address TEXT,
      country TEXT,
      city TEXT,
      user_agent TEXT,
      asn TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )`
  ).run();
  await env.DB.prepare(
    `CREATE TABLE IF NOT EXISTS operations_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      op_name TEXT NOT NULL,
      actor_type TEXT,
      actor TEXT,
      target TEXT,
      details TEXT,
      status TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )`
  ).run();
}, "ensureNamesTableSchema");
var onRequestPost4 = /* @__PURE__ */ __name(async ({ request, env }) => {
  try {
    const unauthorizedResponse = await requireAdminAuth(request, env);
    if (unauthorizedResponse) return unauthorizedResponse;
    await ensureNamesTableSchema(env);
    const { success } = await env.DB.prepare("DELETE FROM names").run();
    if (!success) {
      throw new Error("Failed to delete all names");
    }
    await env.DB.prepare(
      `INSERT INTO operations_log (op_name, actor_type, actor, target, details, status)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).bind("admin_delete_all_names", "admin", "panel", "names", "truncate_names_table", "ok").run();
    return new Response(JSON.stringify({ message: "All guestbook names deleted." }), {
      status: 200,
      headers: { "Content-Type": "application/json" }
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { "Content-Type": "application/json" }
    });
  }
}, "onRequestPost");

// api/delete-name.js
var onRequestDelete = /* @__PURE__ */ __name(async ({ request, env }) => {
  try {
    await env.DB.prepare(
      `CREATE TABLE IF NOT EXISTS operations_log (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        op_name TEXT NOT NULL,
        actor_type TEXT,
        actor TEXT,
        target TEXT,
        details TEXT,
        status TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )`
    ).run();
    const url = new URL(request.url);
    const id = url.searchParams.get("id");
    const unauthorizedResponse = await requireAdminAuth(request, env);
    if (unauthorizedResponse) return unauthorizedResponse;
    if (!id) {
      return new Response(JSON.stringify({ error: "ID is required" }), {
        status: 400,
        headers: { "Content-Type": "application/json" }
      });
    }
    const { success } = await env.DB.prepare(
      "DELETE FROM names WHERE id = ?"
    ).bind(id).run();
    if (success) {
      await env.DB.prepare(
        `INSERT INTO operations_log (op_name, actor_type, actor, target, details, status)
         VALUES (?, ?, ?, ?, ?, ?)`
      ).bind("admin_delete_name", "admin", "panel", String(id), "delete_single_entry", "ok").run();
      return new Response(JSON.stringify({ message: "Name deleted successfully" }), {
        status: 200,
        headers: { "Content-Type": "application/json" }
      });
    } else {
      throw new Error("Failed to delete");
    }
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { "Content-Type": "application/json" }
    });
  }
}, "onRequestDelete");

// api/delete-names-by-ip.js
var ensureNamesTableSchema2 = /* @__PURE__ */ __name(async (env) => {
  await env.DB.prepare(
    `CREATE TABLE IF NOT EXISTS names (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      ip_address TEXT,
      country TEXT,
      city TEXT,
      user_agent TEXT,
      asn TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )`
  ).run();
  const { results } = await env.DB.prepare("PRAGMA table_info(names)").run();
  const existingColumns = new Set((results || []).map((col) => col.name));
  if (!existingColumns.has("ip_address")) {
    await env.DB.prepare("ALTER TABLE names ADD COLUMN ip_address TEXT").run();
  }
  await env.DB.prepare(
    `CREATE TABLE IF NOT EXISTS operations_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      op_name TEXT NOT NULL,
      actor_type TEXT,
      actor TEXT,
      target TEXT,
      details TEXT,
      status TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )`
  ).run();
}, "ensureNamesTableSchema");
var onRequestPost5 = /* @__PURE__ */ __name(async ({ request, env }) => {
  try {
    const unauthorizedResponse = await requireAdminAuth(request, env);
    if (unauthorizedResponse) return unauthorizedResponse;
    await ensureNamesTableSchema2(env);
    const { ip } = await request.json();
    const normalizedIp = String(ip || "").trim();
    if (!normalizedIp) {
      return new Response(JSON.stringify({ error: "IP address is required" }), {
        status: 400,
        headers: { "Content-Type": "application/json" }
      });
    }
    const { success, meta } = await env.DB.prepare("DELETE FROM names WHERE ip_address = ?").bind(normalizedIp).run();
    if (!success) {
      throw new Error("Failed to delete names for this IP");
    }
    await env.DB.prepare(
      `INSERT INTO operations_log (op_name, actor_type, actor, target, details, status)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).bind("admin_delete_names_by_ip", "admin", "panel", normalizedIp, `deleted=${meta?.changes ?? 0}`, "ok").run();
    return new Response(JSON.stringify({
      message: `Deleted entries for ${normalizedIp}`,
      deleted: meta?.changes ?? 0
    }), {
      status: 200,
      headers: { "Content-Type": "application/json" }
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { "Content-Type": "application/json" }
    });
  }
}, "onRequestPost");

// api/get-banned-asns.js
var onRequestGet5 = /* @__PURE__ */ __name(async ({ request, env }) => {
  try {
    await env.DB.prepare(
      `CREATE TABLE IF NOT EXISTS banned_asns (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        asn TEXT NOT NULL UNIQUE,
        reason TEXT,
        expires_at TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )`
    ).run();
    const { results: cols } = await env.DB.prepare("PRAGMA table_info(banned_asns)").run();
    const colNames = new Set((cols || []).map((col) => col.name));
    if (!colNames.has("expires_at")) {
      await env.DB.prepare("ALTER TABLE banned_asns ADD COLUMN expires_at TIMESTAMP").run();
    }
    if (!colNames.has("ban_type")) {
      await env.DB.prepare("ALTER TABLE banned_asns ADD COLUMN ban_type TEXT").run();
      await env.DB.prepare("UPDATE banned_asns SET ban_type = 'full' WHERE ban_type IS NULL OR trim(ban_type) = ''").run();
    }
    const unauthorizedResponse = await requireAdminAuth(request, env);
    if (unauthorizedResponse) return unauthorizedResponse;
    await env.DB.prepare(
      "DELETE FROM banned_asns WHERE expires_at IS NOT NULL AND datetime(expires_at) <= datetime('now')"
    ).run();
    const { results } = await env.DB.prepare(
      `SELECT id, asn, reason, expires_at, created_at, COALESCE(ban_type, 'full') AS ban_type
       FROM banned_asns
       WHERE expires_at IS NULL OR datetime(expires_at) > datetime('now')
       ORDER BY created_at DESC`
    ).run();
    return new Response(JSON.stringify(results || []), {
      status: 200,
      headers: { "Content-Type": "application/json" }
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { "Content-Type": "application/json" }
    });
  }
}, "onRequestGet");

// api/get-banned-ips.js
var onRequestGet6 = /* @__PURE__ */ __name(async ({ request, env }) => {
  try {
    await env.DB.prepare(
      `CREATE TABLE IF NOT EXISTS banned_ips (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        ip_address TEXT NOT NULL UNIQUE,
        reason TEXT,
        expires_at TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )`
    ).run();
    const { results: bannedColumns } = await env.DB.prepare("PRAGMA table_info(banned_ips)").run();
    const bannedColumnNames = new Set((bannedColumns || []).map((col) => col.name));
    if (!bannedColumnNames.has("expires_at")) {
      await env.DB.prepare("ALTER TABLE banned_ips ADD COLUMN expires_at TIMESTAMP").run();
    }
    if (!bannedColumnNames.has("ban_type")) {
      await env.DB.prepare("ALTER TABLE banned_ips ADD COLUMN ban_type TEXT").run();
      await env.DB.prepare("UPDATE banned_ips SET ban_type = 'full' WHERE ban_type IS NULL OR trim(ban_type) = ''").run();
    }
    const unauthorizedResponse = await requireAdminAuth(request, env);
    if (unauthorizedResponse) return unauthorizedResponse;
    await env.DB.prepare(
      "DELETE FROM banned_ips WHERE expires_at IS NOT NULL AND datetime(expires_at) <= datetime('now')"
    ).run();
    const { results } = await env.DB.prepare(
      `SELECT id, ip_address, reason, expires_at, created_at, COALESCE(ban_type, 'full') AS ban_type
       FROM banned_ips
       WHERE expires_at IS NULL OR datetime(expires_at) > datetime('now')
       ORDER BY created_at DESC`
    ).run();
    return new Response(JSON.stringify(results || []), {
      status: 200,
      headers: { "Content-Type": "application/json" }
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { "Content-Type": "application/json" }
    });
  }
}, "onRequestGet");

// api/get-names.js
var onRequestGet7 = /* @__PURE__ */ __name(async ({ request, env }) => {
  try {
    await env.DB.prepare(
      `CREATE TABLE IF NOT EXISTS names (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        ip_address TEXT,
        country TEXT,
        city TEXT,
        user_agent TEXT,
        asn TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )`
    ).run();
    const { results: nameColumns } = await env.DB.prepare("PRAGMA table_info(names)").run();
    const existingColumns = new Set((nameColumns || []).map((col) => col.name));
    const missingColumns = [
      ["ip_address", "TEXT"],
      ["country", "TEXT"],
      ["city", "TEXT"],
      ["user_agent", "TEXT"],
      ["asn", "TEXT"]
    ].filter(([columnName]) => !existingColumns.has(columnName));
    for (const [columnName, columnType] of missingColumns) {
      await env.DB.prepare(`ALTER TABLE names ADD COLUMN ${columnName} ${columnType}`).run();
    }
    const isAdmin = await isAdminAuthorized(request, env);
    const query = isAdmin ? "SELECT id, name, ip_address, country, city, user_agent, asn, created_at FROM names ORDER BY created_at DESC" : "SELECT id, name, created_at FROM names ORDER BY created_at DESC";
    const { results } = await env.DB.prepare(query).run();
    return new Response(JSON.stringify(results), {
      status: 200,
      headers: { "Content-Type": "application/json" }
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { "Content-Type": "application/json" }
    });
  }
}, "onRequestGet");

// api/leaderboard.js
function jsonResponse(body, status = 200) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store" }
  });
}
__name(jsonResponse, "jsonResponse");
async function onRequestGet8({ request, env }) {
  const game = new URL(request.url).searchParams.get("game") || "";
  if (!env.ARCADE_DIRECTORY) {
    return jsonResponse({ error: "The leaderboard service is not configured." }, 503);
  }
  const response = await env.ARCADE_DIRECTORY.get(env.ARCADE_DIRECTORY.idFromName("arcade-directory")).fetch(new Request(`https://directory/leaderboard?game=${encodeURIComponent(game)}`));
  const body = await response.json();
  return jsonResponse(body, response.status);
}
__name(onRequestGet8, "onRequestGet");

// api/multiplayer.js
var ROOM_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
var ROOM_CODE_PATTERN = /^[A-HJ-NP-Z2-9]{7}$/;
var ARCADE_GAMES = /* @__PURE__ */ new Set(["territory", "snake", "tetris", "space", "runner", "pulse", "voxel-shooter", "coinflip"]);
function jsonResponse2(body, status = 200) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store" }
  });
}
__name(jsonResponse2, "jsonResponse");
function generateRoomCode() {
  const randomBytes = crypto.getRandomValues(new Uint8Array(7));
  return Array.from(randomBytes, (byte) => ROOM_CODE_ALPHABET[byte % ROOM_CODE_ALPHABET.length]).join("");
}
__name(generateRoomCode, "generateRoomCode");
function getRoomStub(env, code, game) {
  const binding = game === "tictactoe" ? env.TICTACTOE_ROOMS : env.ARCADE_ROOMS;
  return binding.get(binding.idFromName(code));
}
__name(getRoomStub, "getRoomStub");
async function getProfile(request, env) {
  if (!env.ARCADE_DIRECTORY) {
    return { error: jsonResponse2({ error: "The arcade profile service is not configured." }, 503) };
  }
  const cookie = request.headers.get("Cookie") || "";
  const session = cookie.match(/(?:^|;\s*)arcade_session=([0-9a-f-]{36})(?:;|$)/i)?.[1];
  if (!session) return { error: jsonResponse2({ error: "Choose a nickname or sign in before playing online." }, 401) };
  const directory = env.ARCADE_DIRECTORY.get(
    env.ARCADE_DIRECTORY.idFromName("arcade-directory")
  );
  const response = await directory.fetch(new Request("https://directory/resolve", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sessionToken: session })
  }));
  const result = await response.json();
  if (!response.ok) return { error: jsonResponse2(result, response.status) };
  return { profile: result.user };
}
__name(getProfile, "getProfile");
async function onRequestPost6({ request, env }) {
  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse2({ error: "Send a valid JSON request." }, 400);
  }
  const game = body?.game || "tictactoe";
  if (game !== "tictactoe" && !ARCADE_GAMES.has(game)) {
    return jsonResponse2({ error: "Choose a supported multiplayer game." }, 400);
  }
  if (body?.action === "create") {
    const { error, profile } = await getProfile(request, env);
    if (error) return error;
    const roomName = typeof body.roomName === "string" ? body.roomName.trim() : "";
    const visibility = body.visibility || "public";
    if (roomName.length < 2 || roomName.length > 32) {
      return jsonResponse2({ error: "Room names must be between 2 and 32 characters." }, 400);
    }
    if (!["public", "private"].includes(visibility)) {
      return jsonResponse2({ error: "Choose a public or private room." }, 400);
    }
    body.username = profile.username;
    body.profileId = profile.id;
    body.roomName = roomName;
    body.visibility = visibility;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const code = generateRoomCode();
      const roomBody = JSON.stringify({
        game,
        botCount: body.botCount,
        mapWidth: body.mapWidth,
        mapHeight: body.mapHeight,
        targetScore: body.targetScore,
        mode: body.mode,
        teamCount: body.teamCount,
        code,
        roomName: body.roomName,
        visibility: body.visibility,
        username: body.username,
        profileId: body.profileId
      });
      const roomResponse = await getRoomStub(env, code, game).fetch(new Request("https://room/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: roomBody
      }));
      if (roomResponse.status === 409) continue;
      const room = await roomResponse.json();
      if (!roomResponse.ok) return jsonResponse2(room, roomResponse.status);
      return jsonResponse2({ ...room, code, game }, 201);
    }
    return jsonResponse2({ error: "Could not create an invite code. Please try again." }, 503);
  }
  if (body?.action === "join") {
    const result = await getProfile(request, env);
    if (result.error) return result.error;
    const profile = result.profile;
    const code = typeof body.code === "string" ? body.code.trim().toUpperCase() : "";
    if (!ROOM_CODE_PATTERN.test(code)) {
      return jsonResponse2({ error: "Enter the seven-character invite code." }, 400);
    }
    const roomResponse = await getRoomStub(env, code, game).fetch(new Request("https://room/join", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        game,
        username: profile?.username,
        profileId: profile?.id
      })
    }));
    const room = await roomResponse.json();
    return jsonResponse2({ ...room, code }, roomResponse.status);
  }
  return jsonResponse2({ error: "Choose create or join to continue." }, 400);
}
__name(onRequestPost6, "onRequestPost");
async function onRequestGet9({ request, env }) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code")?.trim().toUpperCase() || "";
  const token = url.searchParams.get("token") || "";
  const game = url.searchParams.get("game") || "tictactoe";
  if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket") {
    return jsonResponse2({ error: "A WebSocket connection is required." }, 426);
  }
  if (!ROOM_CODE_PATTERN.test(code) || !/^[0-9a-f-]{36}$/i.test(token) || game !== "tictactoe" && !ARCADE_GAMES.has(game)) {
    return jsonResponse2({ error: "The room code or player session is invalid." }, 400);
  }
  const roomRequest = new Request(`https://room/ws?token=${encodeURIComponent(token)}`, {
    headers: { Upgrade: "websocket" }
  });
  return getRoomStub(env, code, game).fetch(roomRequest);
}
__name(onRequestGet9, "onRequestGet");

// api/photography.js
var ensurePhotographyTable = /* @__PURE__ */ __name(async (env) => {
  await env.DB.prepare(`
    CREATE TABLE IF NOT EXISTS photography (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      caption TEXT,
      image_data TEXT NOT NULL,
      mime_type TEXT NOT NULL DEFAULT 'image/jpeg',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `).run();
}, "ensurePhotographyTable");
var onRequestGet10 = /* @__PURE__ */ __name(async ({ env }) => {
  await ensurePhotographyTable(env);
  const { results } = await env.DB.prepare(
    "SELECT id, title, caption, image_data AS imageData, mime_type AS mimeType, created_at AS createdAt FROM photography ORDER BY created_at DESC"
  ).run();
  return Response.json(results || []);
}, "onRequestGet");
var onRequestPost7 = /* @__PURE__ */ __name(async ({ request, env }) => {
  const unauthorizedResponse = await requireAdminAuth(request, env);
  if (unauthorizedResponse) return unauthorizedResponse;
  await ensurePhotographyTable(env);
  const body = await request.json().catch(() => null);
  if (!body?.imageData) {
    return Response.json({ error: "Image is required" }, { status: 400 });
  }
  const title = String(body.title || "").trim();
  const caption = String(body.caption || "").trim();
  const imageData = String(body.imageData);
  const mimeType = String(body.mimeType || "image/jpeg").trim() || "image/jpeg";
  if (!imageData.startsWith("data:image/")) {
    return Response.json({ error: "Image must be a data URL" }, { status: 400 });
  }
  await env.DB.prepare(
    "INSERT INTO photography (title, caption, image_data, mime_type) VALUES (?, ?, ?, ?)"
  ).bind(title || "Untitled photo", caption, imageData, mimeType).run();
  return Response.json({ ok: true });
}, "onRequestPost");

// api/profile.js
function jsonResponse3(body, status = 200, headers = {}) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store", ...headers }
  });
}
__name(jsonResponse3, "jsonResponse");
function getSessionToken(request) {
  const cookie = request.headers.get("Cookie") || "";
  const match2 = cookie.match(/(?:^|;\s*)arcade_session=([0-9a-f-]{36})(?:;|$)/i);
  return match2?.[1] || "";
}
__name(getSessionToken, "getSessionToken");
function getDirectory(env) {
  if (!env.ARCADE_DIRECTORY) throw new Error("The arcade profile service is not configured.");
  return env.ARCADE_DIRECTORY.get(env.ARCADE_DIRECTORY.idFromName("arcade-directory"));
}
__name(getDirectory, "getDirectory");
function sessionCookie(token, request) {
  const secure = new URL(request.url).protocol === "https:" ? "; Secure" : "";
  return `arcade_session=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${30 * 24 * 60 * 60}${secure}`;
}
__name(sessionCookie, "sessionCookie");
async function onRequestPost8({ request, env }) {
  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse3({ error: "Send a valid profile request." }, 400);
  }
  const action = body?.action;
  const routeByAction = {
    guest: "/guest",
    register: "/register",
    login: "/login",
    me: "/resolve",
    logout: "/logout"
  };
  const path = routeByAction[action];
  if (!path) return jsonResponse3({ error: "Choose guest, register, login, me, or logout." }, 400);
  const sessionToken = getSessionToken(request);
  const requestBody = action === "me" || action === "logout" ? { sessionToken } : body;
  let directoryResponse;
  try {
    directoryResponse = await getDirectory(env).fetch(new Request(`https://directory${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(requestBody)
    }));
  } catch {
    return jsonResponse3({ error: "The profile service is temporarily unavailable." }, 503);
  }
  const result = await directoryResponse.json();
  if (action === "me" && directoryResponse.status === 401) {
    return jsonResponse3({ user: null }, 200, {
      "Set-Cookie": "arcade_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0"
    });
  }
  if (!directoryResponse.ok) return jsonResponse3(result, directoryResponse.status);
  const headers = {};
  if (typeof result.sessionToken === "string") {
    headers["Set-Cookie"] = sessionCookie(result.sessionToken, request);
    delete result.sessionToken;
  } else if (action === "logout") {
    headers["Set-Cookie"] = "arcade_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0";
  }
  return jsonResponse3(result, 200, headers);
}
__name(onRequestPost8, "onRequestPost");

// api/rooms.js
function jsonResponse4(body, status = 200) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store" }
  });
}
__name(jsonResponse4, "jsonResponse");
async function onRequestGet11({ request, env }) {
  const game = new URL(request.url).searchParams.get("game");
  if (!env.ARCADE_DIRECTORY) {
    return jsonResponse4({ error: "The arcade room directory is not configured." }, 503);
  }
  const query = game ? `?game=${encodeURIComponent(game)}` : "";
  const response = await env.ARCADE_DIRECTORY.get(env.ARCADE_DIRECTORY.idFromName("arcade-directory")).fetch(new Request(`https://directory/rooms${query}`));
  const body = await response.json();
  return jsonResponse4(body, response.status);
}
__name(onRequestGet11, "onRequestGet");

// api/score.js
function jsonResponse5(body, status = 200) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store" }
  });
}
__name(jsonResponse5, "jsonResponse");
async function onRequestPost9({ request, env }) {
  const cookie = request.headers.get("Cookie") || "";
  const session = cookie.match(/(?:^|;\s*)arcade_session=([0-9a-f-]{36})(?:;|$)/i)?.[1];
  if (!session) return jsonResponse5({ error: "Choose a nickname or sign in to save scores." }, 401);
  if (!env.ARCADE_DIRECTORY) {
    return jsonResponse5({ error: "The leaderboard service is not configured." }, 503);
  }
  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse5({ error: "Send a valid score report." }, 400);
  }
  const directory = env.ARCADE_DIRECTORY.get(
    env.ARCADE_DIRECTORY.idFromName("arcade-directory")
  );
  const profileResponse = await directory.fetch(new Request("https://directory/resolve", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sessionToken: session })
  }));
  const profileResult = await profileResponse.json();
  if (!profileResponse.ok) return jsonResponse5(profileResult, profileResponse.status);
  const response = await directory.fetch(new Request("https://directory/score", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      game: body?.game,
      score: body?.score,
      profileId: profileResult.user.id,
      username: profileResult.user.username
    })
  }));
  return jsonResponse5(await response.json(), response.status);
}
__name(onRequestPost9, "onRequestPost");

// api/site-status.js
var ensureSettingsTable2 = /* @__PURE__ */ __name(async (env) => {
  await env.DB.prepare(
    `CREATE TABLE IF NOT EXISTS site_settings (
      key TEXT PRIMARY KEY,
      value TEXT,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )`
  ).run();
}, "ensureSettingsTable");
var onRequestGet12 = /* @__PURE__ */ __name(async ({ env }) => {
  try {
    await ensureSettingsTable2(env);
    const { results } = await env.DB.prepare(
      `SELECT key, value FROM site_settings WHERE key IN (
        'guestbook_locked',
        'guestbook_lock_message',
        'cooldown_enabled',
        'cooldown_minutes',
        'subnet_protection_enabled',
        'auto_ban_enabled',
        'under_construction_enabled',
        'under_construction_title',
        'under_construction_message',
        'announcement_enabled',
        'announcement_message',
        'hide_navigation_enabled'
      )`
    ).run();
    const map = new Map((results || []).map((row) => [row.key, row.value]));
    const cooldownMinutesRaw = Number(map.get("cooldown_minutes"));
    const cooldownMinutes = Number.isFinite(cooldownMinutesRaw) && cooldownMinutesRaw > 0 ? cooldownMinutesRaw : 5;
    return new Response(JSON.stringify({
      guestbookLocked: map.get("guestbook_locked") === "1",
      guestbookLockMessage: map.get("guestbook_lock_message") || "Guestbook is temporarily locked by admin.",
      cooldownEnabled: map.get("cooldown_enabled") !== "0",
      cooldownMinutes,
      subnetProtectionEnabled: map.get("subnet_protection_enabled") !== "0",
      autoBanEnabled: map.get("auto_ban_enabled") !== "0",
      underConstructionEnabled: map.get("under_construction_enabled") === "1",
      underConstructionTitle: map.get("under_construction_title") || "Under Construction",
      underConstructionMessage: map.get("under_construction_message") || "This website is currently under construction. Please check back soon.",
      announcementEnabled: map.get("announcement_enabled") === "1",
      announcementMessage: map.get("announcement_message") || "",
      hideNavigationEnabled: map.get("hide_navigation_enabled") === "1"
    }), {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0"
      }
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { "Content-Type": "application/json" }
    });
  }
}, "onRequestGet");

// bad-words.js
var badWords = [
  "abbo",
  "abo",
  "abortion",
  "abuse",
  "addict",
  "addicts",
  "adult",
  "africa",
  "african",
  "alla",
  "allah",
  "alligatorbait",
  "amateur",
  "american",
  "anal",
  "analannie",
  "analsex",
  "angie",
  "angry",
  "anus",
  "arab",
  "arabs",
  "areola",
  "argie",
  "aroused",
  "arse",
  "arsehole",
  "asian",
  "ass",
  "assassin",
  "assassinate",
  "assassination",
  "assault",
  "assbagger",
  "assblaster",
  "assclown",
  "asscowboy",
  "asses",
  "assfuck",
  "assfucker",
  "asshat",
  "asshole",
  "assholes",
  "asshore",
  "assjockey",
  "asskiss",
  "asskisser",
  "assklown",
  "asslick",
  "asslicker",
  "asslover",
  "assman",
  "assmonkey",
  "assmunch",
  "assmuncher",
  "asspacker",
  "asspirate",
  "asspuppies",
  "assranger",
  "asswhore",
  "asswipe",
  "athletesfoot",
  "attack",
  "australian",
  "babe",
  "babies",
  "backdoor",
  "backdoorman",
  "backseat",
  "badfuck",
  "balllicker",
  "balls",
  "ballsack",
  "banging",
  "baptist",
  "barelylegal",
  "barf",
  "barface",
  "barfface",
  "bast",
  "bastard",
  "bazongas",
  "bazooms",
  "beaner",
  "beast",
  "beastality",
  "beastial",
  "beastiality",
  "beatoff",
  "beat-off",
  "beatyourmeat",
  "beaver",
  "bestial",
  "bestiality",
  "bi",
  "biatch",
  "bible",
  "bicurious",
  "bigass",
  "bigbastard",
  "bigbutt",
  "bigger",
  "bisexual",
  "bi-sexual",
  "bitch",
  "bitcher",
  "bitches",
  "bitchez",
  "bitchin",
  "bitching",
  "bitchslap",
  "bitchy",
  "biteme",
  "black",
  "blackman",
  "blackout",
  "blacks",
  "blind",
  "blow",
  "blowjob",
  "boang",
  "bogan",
  "bohunk",
  "bollick",
  "bollock",
  "bomb",
  "bombers",
  "bombing",
  "bombs",
  "bomd",
  "bondage",
  "boner",
  "bong",
  "boob",
  "boobies",
  "boobs",
  "booby",
  "boody",
  "boom",
  "boong",
  "boonga",
  "boonie",
  "booty",
  "bootycall",
  "bountybar",
  "bra",
  "brea5t",
  "breast",
  "breastjob",
  "breastlover",
  "breastman",
  "brothel",
  "bugger",
  "buggered",
  "buggery",
  "bullcrap",
  "bulldike",
  "bulldyke",
  "bullshit",
  "bumblefuck",
  "bumfuck",
  "bunga",
  "bunghole",
  "buried",
  "burn",
  "butchbabes",
  "butchdike",
  "butchdyke",
  "butt",
  "buttbang",
  "butt-bang",
  "buttface",
  "buttfuck",
  "butt-fuck",
  "buttfucker",
  "butt-fucker",
  "buttfuckers",
  "butt-fuckers",
  "butthead",
  "buttman",
  "buttmunch",
  "buttmuncher",
  "buttpirate",
  "buttplug",
  "buttstain",
  "byatch",
  "cacker",
  "cameljockey",
  "cameltoe",
  "canadian",
  "cancer",
  "carpetmuncher",
  "carruth",
  "catholic",
  "catholics",
  "cemetery",
  "chav",
  "cherrypopper",
  "chickslick",
  "children's",
  "chin",
  "chinaman",
  "chinamen",
  "chinese",
  "chink",
  "chinky",
  "choad",
  "chode",
  "christ",
  "christian",
  "church",
  "cigarette",
  "cigs",
  "clamdigger",
  "clamdiver",
  "clit",
  "clitoris",
  "clogwog",
  "cocaine",
  "cock",
  "cockblock",
  "cockblocker",
  "cockcowboy",
  "cockfight",
  "cockhead",
  "cockknob",
  "cocklicker",
  "cocklover",
  "cocknob",
  "cockqueen",
  "cockrider",
  "cocksman",
  "cocksmith",
  "cocksmoker",
  "cocksucer",
  "cocksuck",
  "cocksucked",
  "cocksucker",
  "cocksucking",
  "cocktail",
  "cocktease",
  "cocky",
  "cohee",
  "coitus",
  "color",
  "colored",
  "coloured",
  "commie",
  "communist",
  "condom",
  "conservative",
  "conspiracy",
  "coolie",
  "cooly",
  "coon",
  "coondog",
  "copulate",
  "cornhole",
  "corruption",
  "cra5h",
  "crabs",
  "crack",
  "crackpipe",
  "crackwhore",
  "crack-whore",
  "crap",
  "crapola",
  "crapper",
  "crappy",
  "crash",
  "creamy",
  "crime",
  "crimes",
  "criminal",
  "criminals",
  "crotch",
  "crotchjockey",
  "crotchmonkey",
  "crotchrot",
  "cum",
  "cumbubble",
  "cumfest",
  "cumjockey",
  "cumm",
  "cummer",
  "cumming",
  "cumquat",
  "cumqueen",
  "cumshot",
  "cunilingus",
  "cunillingus",
  "cunn",
  "cunnilingus",
  "cunntt",
  "cunt",
  "cunteyed",
  "cuntfuck",
  "cuntfucker",
  "cuntlick",
  "cuntlicker",
  "cuntlicking",
  "cuntsucker",
  "cybersex",
  "cyberslimer",
  "dago",
  "dahmer",
  "dammit",
  "damn",
  "damnation",
  "damnit",
  "darkie",
  "darky",
  "datnigga",
  "dead",
  "deapthroat",
  "death",
  "deepthroat",
  "defecate",
  "dego",
  "demon",
  "deposit",
  "desire",
  "destroy",
  "deth",
  "devil",
  "devilworshipper",
  "dick",
  "dickbrain",
  "dickforbrains",
  "dickhead",
  "dickless",
  "dicklick",
  "dicklicker",
  "dickman",
  "dickwad",
  "dickweed",
  "diddle",
  "die",
  "died",
  "dies",
  "dike",
  "dildo",
  "dingleberry",
  "dink",
  "dipshit",
  "dipstick",
  "dirty",
  "disease",
  "diseases",
  "disturbed",
  "dive",
  "dix",
  "dixiedike",
  "dixiedyke",
  "doggiestyle",
  "doggystyle",
  "dong",
  "doodoo",
  "doo-doo",
  "doom",
  "dope",
  "dragqueen",
  "dragqween",
  "dripdick",
  "drug",
  "drunk",
  "drunken",
  "dumb",
  "dumbass",
  "dumbbitch",
  "dumbfuck",
  "dyefly",
  "dyke",
  "easyslut",
  "eatballs",
  "eatme",
  "eatpussy",
  "ecstacy",
  "ejaculate",
  "ejaculated",
  "ejaculating",
  "ejaculation",
  "enema",
  "enemy",
  "erect",
  "erection",
  "ero",
  "escort",
  "ethiopian",
  "ethnic",
  "european",
  "evl",
  "excrement",
  "execute",
  "executed",
  "execution",
  "executioner",
  "explosion",
  "facefucker",
  "faeces",
  "fag",
  "fagging",
  "faggot",
  "fagot",
  "failed",
  "failure",
  "fairies",
  "fairy",
  "faith",
  "fannyfucker",
  "fart",
  "farted",
  "farting",
  "farty",
  "fastfuck",
  "fat",
  "fatah",
  "fatass",
  "fatfuck",
  "fatfucker",
  "fatso",
  "fckcum",
  "fear",
  "feces",
  "felatio",
  "felch",
  "felcher",
  "felching",
  "fellatio",
  "feltch",
  "feltcher",
  "feltching",
  "fetish",
  "fight",
  "filipina",
  "filipino",
  "fingerfood",
  "fingerfuck",
  "fingerfucked",
  "fingerfucker",
  "fingerfuckers",
  "fingerfucking",
  "fire",
  "firing",
  "fister",
  "fistfuck",
  "fistfucked",
  "fistfucker",
  "fistfucking",
  "fisting",
  "flange",
  "flasher",
  "flatulence",
  "floo",
  "flydie",
  "flydye",
  "fok",
  "fondle",
  "footaction",
  "footfuck",
  "footfucker",
  "footlicker",
  "footstar",
  "fore",
  "foreskin",
  "forni",
  "fornicate",
  "foursome",
  "fourtwenty",
  "fraud",
  "freakfuck",
  "freakyfucker",
  "freefuck",
  "fu",
  "fubar",
  "fuc",
  "fucck",
  "fuck",
  "fucka",
  "fuckable",
  "fuckbag",
  "fuckbuddy",
  "fucked",
  "fuckedup",
  "fucker",
  "fuckers",
  "fuckface",
  "fuckfest",
  "fuckfreak",
  "fuckfriend",
  "fuckhead",
  "fuckher",
  "fuckin",
  "fuckina",
  "fucking",
  "fuckingbitch",
  "fuckinnuts",
  "fuckinright",
  "fuckit",
  "fuckknob",
  "fuckme",
  "fuckmehard",
  "fuckmonkey",
  "fuckoff",
  "fuckpig",
  "fucks",
  "fucktard",
  "fuckwhore",
  "fuckyou",
  "fudgepacker",
  "fugly",
  "fuk",
  "fuks",
  "funeral",
  "funfuck",
  "fungus",
  "fuuck",
  "gangbang",
  "gangbanged",
  "gangbanger",
  "gangsta",
  "gatorbait",
  "gay",
  "gaymuthafuckinwhore",
  "gaysex",
  "geez",
  "geezer",
  "geni",
  "genital",
  "german",
  "getiton",
  "gin",
  "ginzo",
  "gipp",
  "girls",
  "givehead",
  "glazeddonut",
  "gob",
  "god",
  "godammit",
  "goddamit",
  "goddammit",
  "goddamn",
  "goddamned",
  "goddamnes",
  "goddamnit",
  "goddamnmuthafucker",
  "goldenshower",
  "gonorrehea",
  "gonzagas",
  "gook",
  "gotohell",
  "goy",
  "goyim",
  "greaseball",
  "gringo",
  "groe",
  "gross",
  "grostulation",
  "gubba",
  "gummer",
  "gun",
  "gyp",
  "gypo",
  "gypp",
  "gyppie",
  "gyppo",
  "gyppy",
  "hamas",
  "handjob",
  "hapa",
  "harder",
  "hardon",
  "harem",
  "headfuck",
  "headlights",
  "hebe",
  "heeb",
  "hell",
  "henhouse",
  "heroin",
  "herpes",
  "heterosexual",
  "hijack",
  "hijacker",
  "hijacking",
  "hillbillies",
  "hindoo",
  "hiscock",
  "hitler",
  "hitlerism",
  "hitlerist",
  "hiv",
  "ho",
  "hobo",
  "hodgie",
  "hoes",
  "hole",
  "holestuffer",
  "homicide",
  "homo",
  "homobangers",
  "homosexual",
  "honger",
  "honk",
  "honkers",
  "honkey",
  "honky",
  "hook",
  "hooker",
  "hookers",
  "hooters",
  "hore",
  "hork",
  "horn",
  "horney",
  "horniest",
  "horny",
  "horseshit",
  "hosejob",
  "hoser",
  "hostage",
  "hotdamn",
  "hotpussy",
  "hottotrot",
  "hummer",
  "husky",
  "hussy",
  "hustler",
  "hymen",
  "hymie",
  "iblowu",
  "idiot",
  "ikey",
  "illegal",
  "incest",
  "insest",
  "intercourse",
  "interracial",
  "intheass",
  "inthebuff",
  "israel",
  "israeli",
  "israel's",
  "italiano",
  "itch",
  "jackass",
  "jackoff",
  "jackshit",
  "jacktheripper",
  "jade",
  "jap",
  "japanese",
  "japcrap",
  "jebus",
  "jeez",
  "jerkoff",
  "jesus",
  "jesuschrist",
  "jew",
  "jewish",
  "jiga",
  "jigaboo",
  "jigg",
  "jigga",
  "jiggabo",
  "jigger",
  "jiggy",
  "jihad",
  "jijjiboo",
  "jimfish",
  "jism",
  "jiz",
  "jizim",
  "jizjuice",
  "jizm",
  "jizz",
  "jizzim",
  "jizzum",
  "joint",
  "juggalo",
  "jugs",
  "junglebunny",
  "kaffer",
  "kaffir",
  "kaffre",
  "kafir",
  "kanake",
  "kid",
  "kigger",
  "kike",
  "kill",
  "killed",
  "killer",
  "killing",
  "kills",
  "kink",
  "kinky",
  "kissass",
  "kkk",
  "knife",
  "knockers",
  "kock",
  "kondum",
  "koon",
  "kotex",
  "krap",
  "krappy",
  "kraut",
  "kum",
  "kumbubble",
  "kumbullbe",
  "kummer",
  "kumming",
  "kumquat",
  "kums",
  "kunilingus",
  "kunnilingus",
  "kunt",
  "ky",
  "kyke",
  "lactate",
  "laid",
  "lapdance",
  "latin",
  "lesbain",
  "lesbayn",
  "lesbian",
  "lesbin",
  "lesbo",
  "lez",
  "lezbe",
  "lezbefriends",
  "lezbo",
  "lezz",
  "lezzo",
  "liberal",
  "libido",
  "licker",
  "lickme",
  "lies",
  "limey",
  "limpdick",
  "limy",
  "lingerie",
  "liquor",
  "livesex",
  "loadedgun",
  "lolita",
  "looser",
  "loser",
  "lotion",
  "lovebone",
  "lovegoo",
  "lovegun",
  "lovejuice",
  "lovemuscle",
  "lovepistol",
  "loverocket",
  "lowlife",
  "lsd",
  "lubejob",
  "lucifer",
  "luckycammeltoe",
  "lugan",
  "lynch",
  "macaca",
  "mad",
  "mafia",
  "magicwand",
  "mams",
  "manhater",
  "manpaste",
  "marijuana",
  "mastabate",
  "mastabater",
  "masterbate",
  "masterblaster",
  "mastrabator",
  "masturbate",
  "masturbating",
  "mattressprincess",
  "meatbeatter",
  "meatrack",
  "meth",
  "mexican",
  "mgger",
  "mggor",
  "mickeyfinn",
  "mideast",
  "milf",
  "minority",
  "mockey",
  "mockie",
  "mocky",
  "mofo",
  "moky",
  "moles",
  "molest",
  "molestation",
  "molester",
  "molestor",
  "moneyshot",
  "mooncricket",
  "mormon",
  "moron",
  "moslem",
  "mosshead",
  "mothafuck",
  "mothafucka",
  "mothafuckaz",
  "mothafucked",
  "mothafucker",
  "mothafuckin",
  "mothafucking",
  "mothafuckings",
  "motherfuck",
  "motherfucked",
  "motherfucker",
  "motherfuckin",
  "motherfucking",
  "motherfuckings",
  "motherlovebone",
  "muff",
  "muffdive",
  "muffdiver",
  "muffindiver",
  "mufflikcer",
  "mulatto",
  "muncher",
  "munt",
  "murder",
  "murderer",
  "muslim",
  "naked",
  "narcotic",
  "nasty",
  "nastybitch",
  "nastyho",
  "nastyslut",
  "nastywhore",
  "nazi",
  "necro",
  "negro",
  "negroes",
  "negroid",
  "negro's",
  "nig",
  "niger",
  "nigerian",
  "nigerians",
  "nigg",
  "nigga",
  "niggah",
  "niggaracci",
  "niggard",
  "niggarded",
  "niggarding",
  "niggardliness",
  "niggardliness's",
  "niggardly",
  "niggards",
  "niggard's",
  "niggaz",
  "nigger",
  "niggerhead",
  "niggerhole",
  "niggers",
  "nigger's",
  "niggle",
  "niggled",
  "niggles",
  "niggling",
  "nigglings",
  "niggor",
  "niggur",
  "niglet",
  "nignog",
  "nigr",
  "nigra",
  "nigre",
  "nip",
  "nipple",
  "nipplering",
  "nittit",
  "nlgger",
  "nlggor",
  "nofuckingway",
  "nook",
  "nookey",
  "nookie",
  "noonan",
  "nooner",
  "nude",
  "nudger",
  "nuke",
  "nutfucker",
  "nymph",
  "ontherag",
  "oral",
  "orga",
  "orgasim",
  "orgasm",
  "orgies",
  "orgy",
  "osama",
  "paki",
  "palesimian",
  "palestinian",
  "pansies",
  "pansy",
  "panti",
  "panties",
  "payo",
  "pearlnecklace",
  "peck",
  "pecker",
  "peckerwood",
  "pee",
  "peehole",
  "pee-pee",
  "peepshow",
  "peepshpw",
  "pendy",
  "penetration",
  "peni5",
  "penile",
  "penis",
  "penises",
  "penthouse",
  "period",
  "perv",
  "phonesex",
  "phuk",
  "phuked",
  "phuking",
  "phukked",
  "phukking",
  "phungky",
  "phuq",
  "pi55",
  "picaninny",
  "piccaninny",
  "pickaninny",
  "piker",
  "pikey",
  "piky",
  "pimp",
  "pimped",
  "pimper",
  "pimpjuic",
  "pimpjuice",
  "pimpsimp",
  "pindick",
  "piss",
  "pissed",
  "pisser",
  "pisses",
  "pisshead",
  "pissin",
  "pissing",
  "pissoff",
  "pistol",
  "pixie",
  "pixy",
  "playboy",
  "playgirl",
  "pocha",
  "pocho",
  "pocketpool",
  "pohm",
  "polack",
  "pom",
  "pommie",
  "pommy",
  "poo",
  "poon",
  "poontang",
  "poop",
  "pooper",
  "pooperscooper",
  "pooping",
  "poorwhitetrash",
  "popimp",
  "porchmonkey",
  "porn",
  "pornflick",
  "pornking",
  "porno",
  "pornography",
  "pornprincess",
  "pot",
  "poverty",
  "premature",
  "pric",
  "prick",
  "prickhead",
  "primetime",
  "propaganda",
  "pros",
  "prostitute",
  "protestant",
  "pu55i",
  "pu55y",
  "pube",
  "pubic",
  "pubiclice",
  "pud",
  "pudboy",
  "pudd",
  "puddboy",
  "puke",
  "puntang",
  "purinapricness",
  "puss",
  "pussie",
  "pussies",
  "pussy",
  "pussycat",
  "pussyeater",
  "pussyfucker",
  "pussylicker",
  "pussylips",
  "pussylover",
  "pussypounder",
  "pusy",
  "quashie",
  "queef",
  "queer",
  "quickie",
  "quim",
  "ra8s",
  "rabbi",
  "racial",
  "racist",
  "radical",
  "radicals",
  "raghead",
  "randy",
  "rape",
  "raped",
  "raper",
  "rapist",
  "rearend",
  "rearentry",
  "rectum",
  "redlight",
  "redneck",
  "reefer",
  "reestie",
  "refugee",
  "reject",
  "remains",
  "rentafuck",
  "republican",
  "rere",
  "retard",
  "retarded",
  "ribbed",
  "rigger",
  "rimjob",
  "rimming",
  "roach",
  "robber",
  "roundeye",
  "rump",
  "russki",
  "russkie",
  "sadis",
  "sadom",
  "samckdaddy",
  "sandm",
  "sandnigger",
  "satan",
  "scag",
  "scallywag",
  "scat",
  "schlong",
  "screw",
  "screwyou",
  "scrotum",
  "scum",
  "semen",
  "seppo",
  "servant",
  "sex",
  "sexed",
  "sexfarm",
  "sexhound",
  "sexhouse",
  "sexing",
  "sexkitten",
  "sexpot",
  "sexslave",
  "sextogo",
  "sextoy",
  "sextoys",
  "sexual",
  "sexually",
  "sexwhore",
  "sexy",
  "sexymoma",
  "sexy-slim",
  "shag",
  "shaggin",
  "shagging",
  "shat",
  "shav",
  "shawtypimp",
  "sheeney",
  "shhit",
  "shinola",
  "shit",
  "shitcan",
  "shitdick",
  "shite",
  "shiteater",
  "shited",
  "shitface",
  "shitfaced",
  "shitfit",
  "shitforbrains",
  "shitfuck",
  "shitfucker",
  "shitfull",
  "shithapens",
  "shithappens",
  "shithead",
  "shithouse",
  "shiting",
  "shitlist",
  "shitola",
  "shitoutofluck",
  "shits",
  "shitstain",
  "shitted",
  "shitter",
  "shitting",
  "shitty",
  "shoot",
  "shooting",
  "shortfuck",
  "showtime",
  "sick",
  "sissy",
  "sixsixsix",
  "sixtynine",
  "sixtyniner",
  "skank",
  "skankbitch",
  "skankfuck",
  "skankwhore",
  "skanky",
  "skankybitch",
  "skankywhore",
  "skinflute",
  "skum",
  "skumbag",
  "slant",
  "slanteye",
  "slapper",
  "slaughter",
  "slav",
  "slave",
  "slavedriver",
  "sleezebag",
  "sleezeball",
  "slime",
  "slimeball",
  "slimebucket",
  "slopehead",
  "slopey",
  "slopy",
  "slut",
  "sluts",
  "slutt",
  "slutting",
  "slutty",
  "slutwear",
  "slutwhore",
  "smack",
  "smackthemonkey",
  "smut",
  "snatch",
  "snatchpatch",
  "snigger",
  "sniggered",
  "sniggering",
  "sniggers",
  "snigger's",
  "sniper",
  "snot",
  "snowback",
  "snownigger",
  "sob",
  "sodom",
  "sodomise",
  "sodomite",
  "sodomize",
  "sodomy",
  "sonofabitch",
  "sonofbitch",
  "sooty",
  "sos",
  "soviet",
  "spaghettibender",
  "spaghettinigger",
  "spank",
  "spankthemonkey",
  "sperm",
  "spermacide",
  "spermbag",
  "spermhearder",
  "spermherder",
  "spic",
  "spick",
  "spig",
  "spigotty",
  "spik",
  "spit",
  "spitter",
  "splittail",
  "spooge",
  "spreadeagle",
  "spunk",
  "spunky",
  "squaw",
  "stagg",
  "stiffy",
  "strapon",
  "stringer",
  "stripclub",
  "stroke",
  "stroking",
  "stupid",
  "stupidfuck",
  "stupidfucker",
  "suck",
  "suckdick",
  "sucker",
  "suckme",
  "suckmyass",
  "suckmydick",
  "suckmytit",
  "suckoff",
  "suicide",
  "swallow",
  "swallower",
  "swalow",
  "swastika",
  "sweetness",
  "syphilis",
  "taboo",
  "taff",
  "tampon",
  "tang",
  "tantra",
  "tarbaby",
  "tard",
  "teat",
  "terror",
  "terrorist",
  "teste",
  "testicle",
  "testicles",
  "thicklips",
  "thirdeye",
  "thirdleg",
  "threesome",
  "threeway",
  "timbernigger",
  "tinkle",
  "tit",
  "titbitnipply",
  "titfuck",
  "titfucker",
  "titfuckin",
  "titjob",
  "titlicker",
  "titlover",
  "tits",
  "tittie",
  "titties",
  "titty",
  "tnt",
  "toilet",
  "tongethruster",
  "tongue",
  "tonguethrust",
  "tonguetramp",
  "tortur",
  "torture",
  "tosser",
  "towelhead",
  "trailertrash",
  "tramp",
  "trannie",
  "tranny",
  "transexual",
  "transsexual",
  "transvestite",
  "triplex",
  "trisexual",
  "trojan",
  "trots",
  "tuckahoe",
  "tunneloflove",
  "turd",
  "turnon",
  "twat",
  "twink",
  "twinkie",
  "twobitwhore",
  "uck",
  "uk",
  "unfuckable",
  "upskirt",
  "uptheass",
  "upthebutt",
  "urinary",
  "urinate",
  "urine",
  "usama",
  "uterus",
  "vagina",
  "vaginal",
  "vatican",
  "vibr",
  "vibrater",
  "vibrator",
  "vietcong",
  "violence",
  "virgin",
  "virginbreaker",
  "vomit",
  "vulva",
  "wab",
  "wank",
  "wanker",
  "wanking",
  "waysted",
  "weapon",
  "weenie",
  "weewee",
  "welcher",
  "welfare",
  "wetb",
  "wetback",
  "wetspot",
  "whacker",
  "whash",
  "whigger",
  "whiskey",
  "whiskeydick",
  "whiskydick",
  "whit",
  "whitenigger",
  "whites",
  "whitetrash",
  "whitey",
  "whiz",
  "whop",
  "whore",
  "whorefucker",
  "whorehouse",
  "wigger",
  "willie",
  "williewanker",
  "willy",
  "wn",
  "wog",
  "women's",
  "wop",
  "wtf",
  "wuss",
  "wuzzie",
  "xtc",
  "xxx",
  "yankee",
  "yellowman",
  "zigabo",
  "zipperhead"
];

// api/submit-name.js
var ensureNamesTableSchema3 = /* @__PURE__ */ __name(async (env) => {
  await env.DB.prepare(
    `CREATE TABLE IF NOT EXISTS names (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      ip_address TEXT,
      country TEXT,
      city TEXT,
      user_agent TEXT,
      asn TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )`
  ).run();
  const { results } = await env.DB.prepare("PRAGMA table_info(names)").run();
  const existingColumns = new Set((results || []).map((col) => col.name));
  const missingColumns = [
    ["ip_address", "TEXT"],
    ["country", "TEXT"],
    ["city", "TEXT"],
    ["user_agent", "TEXT"],
    ["asn", "TEXT"]
  ].filter(([columnName]) => !existingColumns.has(columnName));
  for (const [columnName, columnType] of missingColumns) {
    await env.DB.prepare(`ALTER TABLE names ADD COLUMN ${columnName} ${columnType}`).run();
  }
}, "ensureNamesTableSchema");
var ensureSettingsTableSchema = /* @__PURE__ */ __name(async (env) => {
  await env.DB.prepare(
    `CREATE TABLE IF NOT EXISTS site_settings (
      key TEXT PRIMARY KEY,
      value TEXT,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )`
  ).run();
}, "ensureSettingsTableSchema");
var ensureSecurityTables = /* @__PURE__ */ __name(async (env) => {
  await env.DB.prepare(
    `CREATE TABLE IF NOT EXISTS banned_asns (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      asn TEXT NOT NULL UNIQUE,
      reason TEXT,
      expires_at TIMESTAMP,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )`
  ).run();
  const { results: asnCols } = await env.DB.prepare("PRAGMA table_info(banned_asns)").run();
  const asnColumnNames = new Set((asnCols || []).map((col) => col.name));
  if (!asnColumnNames.has("expires_at")) {
    await env.DB.prepare("ALTER TABLE banned_asns ADD COLUMN expires_at TIMESTAMP").run();
  }
  if (!asnColumnNames.has("ban_type")) {
    await env.DB.prepare("ALTER TABLE banned_asns ADD COLUMN ban_type TEXT").run();
    await env.DB.prepare("UPDATE banned_asns SET ban_type = 'full' WHERE ban_type IS NULL OR trim(ban_type) = ''").run();
  }
  await env.DB.prepare(
    `CREATE TABLE IF NOT EXISTS abuse_scores (
      ip_address TEXT PRIMARY KEY,
      score INTEGER NOT NULL DEFAULT 0,
      last_event TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )`
  ).run();
  await env.DB.prepare(
    `CREATE TABLE IF NOT EXISTS subnet_rate_limits (
      subnet_key TEXT PRIMARY KEY,
      hit_count INTEGER NOT NULL DEFAULT 0,
      window_start TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )`
  ).run();
  await env.DB.prepare(
    `CREATE TABLE IF NOT EXISTS operations_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      op_name TEXT NOT NULL,
      actor_type TEXT,
      actor TEXT,
      target TEXT,
      details TEXT,
      status TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )`
  ).run();
}, "ensureSecurityTables");
var logOperation = /* @__PURE__ */ __name(async (env, { opName, actorType, actor, target, details, status }) => {
  try {
    await env.DB.prepare(
      `INSERT INTO operations_log (op_name, actor_type, actor, target, details, status)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).bind(opName, actorType || null, actor || null, target || null, details || null, status || "ok").run();
  } catch {
  }
}, "logOperation");
var getSubnetKey = /* @__PURE__ */ __name((ip) => {
  if (!ip) return "unknown";
  if (ip.includes(".")) {
    const parts = ip.split(".");
    if (parts.length === 4) {
      return `${parts[0]}.${parts[1]}.${parts[2]}.0/24`;
    }
  }
  if (ip.includes(":")) {
    const parts = ip.split(":").filter(Boolean).slice(0, 4);
    if (parts.length > 0) {
      return `${parts.join(":")}::/64`;
    }
  }
  return `raw:${ip}`;
}, "getSubnetKey");
var addOffenseScore = /* @__PURE__ */ __name(async (env, ip, delta, reason) => {
  const normalizedIp = String(ip || "").trim();
  if (!normalizedIp) return { score: 0, autoBanned: false };
  const { results } = await env.DB.prepare(
    "SELECT score, last_event FROM abuse_scores WHERE ip_address = ? LIMIT 1"
  ).bind(normalizedIp).run();
  const current = results?.[0];
  const currentScore = Number(current?.score || 0);
  const now = Date.now();
  const lastEventTs = current?.last_event ? new Date(current.last_event).getTime() : now;
  const decaySteps = Math.max(0, Math.floor((now - lastEventTs) / (6 * 60 * 60 * 1e3)));
  const decayedScore = Math.max(0, currentScore - decaySteps);
  const newScore = decayedScore + Math.max(0, Number(delta) || 0);
  await env.DB.prepare(
    `INSERT INTO abuse_scores (ip_address, score, last_event)
     VALUES (?, ?, CURRENT_TIMESTAMP)
     ON CONFLICT(ip_address) DO UPDATE SET
       score = excluded.score,
       last_event = CURRENT_TIMESTAMP`
  ).bind(normalizedIp, newScore).run();
  if (newScore >= 8) {
    const expiresAt = new Date(now + 3 * 24 * 60 * 60 * 1e3).toISOString().slice(0, 19).replace("T", " ");
    await env.DB.prepare(
      `INSERT INTO banned_ips (ip_address, reason, expires_at, ban_type)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(ip_address) DO UPDATE SET
         reason = excluded.reason,
         expires_at = excluded.expires_at,
         ban_type = excluded.ban_type,
         created_at = CURRENT_TIMESTAMP`
    ).bind(normalizedIp, `Auto-ban: ${reason} (abuse score ${newScore})`, expiresAt, "full").run();
    return { score: newScore, autoBanned: true, expiresAt };
  }
  return { score: newScore, autoBanned: false };
}, "addOffenseScore");
var normalizeAsn2 = /* @__PURE__ */ __name((rawAsn) => {
  const cleaned = String(rawAsn || "").trim().toUpperCase().replace(/^AS/, "");
  if (!cleaned) return null;
  const decimalMatch = cleaned.match(/^(\d+)\.0+$/);
  const normalizedDigits = decimalMatch ? decimalMatch[1] : cleaned;
  if (!/^\d{1,10}$/.test(normalizedDigits)) return null;
  return `AS${normalizedDigits}`;
}, "normalizeAsn");
var isPrivilegedCommandInput = /* @__PURE__ */ __name((rawName) => /^\/ban-(ip|asn)\b/i.test(String(rawName || "").trim()), "isPrivilegedCommandInput");
var onRequestPost10 = /* @__PURE__ */ __name(async ({ request, env, waitUntil }) => {
  try {
    await ensureNamesTableSchema3(env);
    await ensureSettingsTableSchema(env);
    await ensureSecurityTables(env);
    await env.DB.prepare(
      `CREATE TABLE IF NOT EXISTS banned_ips (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        ip_address TEXT NOT NULL UNIQUE,
        reason TEXT,
        expires_at TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )`
    ).run();
    const { results: bannedColumns } = await env.DB.prepare("PRAGMA table_info(banned_ips)").run();
    const bannedColumnNames = new Set((bannedColumns || []).map((col) => col.name));
    if (!bannedColumnNames.has("expires_at")) {
      await env.DB.prepare("ALTER TABLE banned_ips ADD COLUMN expires_at TIMESTAMP").run();
    }
    if (!bannedColumnNames.has("ban_type")) {
      await env.DB.prepare("ALTER TABLE banned_ips ADD COLUMN ban_type TEXT").run();
      await env.DB.prepare("UPDATE banned_ips SET ban_type = 'full' WHERE ban_type IS NULL OR trim(ban_type) = ''").run();
    }
    const { name, token, website } = await request.json();
    const ip = request.headers.get("CF-Connecting-IP") || "127.0.0.1";
    const country = request.headers.get("CF-IPCountry") || request.cf?.country || "Local";
    const city = request.cf?.city || "Unknown City";
    const asn = normalizeAsn2(request.cf?.asn) || "Unknown ASN";
    const userAgent = request.headers.get("User-Agent") || "Unknown Device";
    if (isPrivilegedCommandInput(name)) {
      await logOperation(env, {
        opName: "submit_name",
        actorType: "visitor",
        actor: ip,
        target: name,
        details: "blocked_privileged_command_pattern",
        status: "blocked"
      });
      return new Response(JSON.stringify({
        error: "Command-style input is not allowed here."
      }), { status: 403, headers: { "Content-Type": "application/json" } });
    }
    await env.DB.prepare(
      "DELETE FROM banned_ips WHERE expires_at IS NOT NULL AND datetime(expires_at) <= datetime('now')"
    ).run();
    await env.DB.prepare(
      "DELETE FROM banned_asns WHERE expires_at IS NOT NULL AND datetime(expires_at) <= datetime('now')"
    ).run();
    const { results: banned } = await env.DB.prepare(
      `SELECT ip_address, reason, expires_at, COALESCE(ban_type, 'full') AS ban_type
       FROM banned_ips
       WHERE ip_address = ?
       AND (expires_at IS NULL OR datetime(expires_at) > datetime('now'))
       LIMIT 1`
    ).bind(ip).run();
    if (banned && banned.length > 0) {
      const activeBan = banned[0];
      await logOperation(env, {
        opName: "submit_name",
        actorType: "visitor",
        actor: ip,
        target: name,
        details: `blocked_by_ip_ban;type=${activeBan.ban_type || "full"}`,
        status: "blocked"
      });
      return new Response(JSON.stringify({
        error: activeBan.ban_type === "shadow" ? "You are banned from submitting names." : "You are banned from this website.",
        reason: activeBan.reason || "No reason provided.",
        expires_at: activeBan.expires_at,
        ban_type: activeBan.ban_type || "full"
      }), { status: 403, headers: { "Content-Type": "application/json" } });
    }
    const asnDigitsOnly = asn.startsWith("AS") ? asn.slice(2) : asn;
    const { results: bannedAsns } = await env.DB.prepare(
      `SELECT asn, reason, expires_at, COALESCE(ban_type, 'full') AS ban_type
       FROM banned_asns
       WHERE asn IN (?, ?)
       AND (expires_at IS NULL OR datetime(expires_at) > datetime('now'))
       LIMIT 1`
    ).bind(asn, asnDigitsOnly).run();
    if (bannedAsns && bannedAsns.length > 0) {
      const activeBan = bannedAsns[0];
      await logOperation(env, {
        opName: "submit_name",
        actorType: "visitor",
        actor: ip,
        target: String(asn),
        details: `blocked_by_asn_ban;type=${activeBan.ban_type || "full"}`,
        status: "blocked"
      });
      return new Response(JSON.stringify({
        error: activeBan.ban_type === "shadow" ? "Your network is banned from submitting names." : "Your network provider is banned from this website.",
        reason: activeBan.reason || "No reason provided.",
        expires_at: activeBan.expires_at,
        ban_type: activeBan.ban_type || "full"
      }), { status: 403, headers: { "Content-Type": "application/json" } });
    }
    const { results: settings } = await env.DB.prepare(
      `SELECT key, value FROM site_settings WHERE key IN (
        'guestbook_locked',
        'guestbook_lock_message',
        'cooldown_enabled',
        'cooldown_minutes',
        'subnet_protection_enabled',
        'auto_ban_enabled'
      )`
    ).run();
    const settingsMap = new Map((settings || []).map((row) => [row.key, row.value]));
    const guestbookLocked = settingsMap.get("guestbook_locked") === "1";
    const cooldownEnabled = settingsMap.get("cooldown_enabled") !== "0";
    const cooldownMinutesRaw = Number(settingsMap.get("cooldown_minutes"));
    const cooldownMinutes = Number.isFinite(cooldownMinutesRaw) && cooldownMinutesRaw > 0 ? cooldownMinutesRaw : 5;
    const subnetProtectionEnabled = settingsMap.get("subnet_protection_enabled") !== "0";
    const autoBanEnabled = settingsMap.get("auto_ban_enabled") !== "0";
    if (String(website || "").trim()) {
      if (autoBanEnabled) {
        await addOffenseScore(env, ip, 3, "honeypot triggered");
      }
      await logOperation(env, {
        opName: "submit_name",
        actorType: "visitor",
        actor: ip,
        target: name,
        details: "blocked_honeypot_triggered",
        status: "blocked"
      });
      return new Response(JSON.stringify({ error: "Request blocked." }), {
        status: 400,
        headers: { "Content-Type": "application/json" }
      });
    }
    if (guestbookLocked) {
      await logOperation(env, {
        opName: "submit_name",
        actorType: "visitor",
        actor: ip,
        target: name,
        details: "blocked_guestbook_locked",
        status: "blocked"
      });
      return new Response(JSON.stringify({
        error: settingsMap.get("guestbook_lock_message") || "Guestbook is temporarily locked by admin.",
        code: "GUESTBOOK_LOCKED"
      }), {
        status: 403,
        headers: { "Content-Type": "application/json" }
      });
    }
    if (subnetProtectionEnabled) {
      const subnetKey = getSubnetKey(ip);
      const { results: subnetRows } = await env.DB.prepare(
        "SELECT hit_count, window_start FROM subnet_rate_limits WHERE subnet_key = ? LIMIT 1"
      ).bind(subnetKey).run();
      const subnetState = subnetRows?.[0];
      const nowMs = Date.now();
      const windowMs = 10 * 60 * 1e3;
      let subnetHits = 1;
      if (subnetState?.window_start) {
        const windowStartMs = new Date(subnetState.window_start).getTime();
        if (nowMs - windowStartMs <= windowMs) {
          subnetHits = Number(subnetState.hit_count || 0) + 1;
        }
      }
      await env.DB.prepare(
        `INSERT INTO subnet_rate_limits (subnet_key, hit_count, window_start)
         VALUES (?, ?, CURRENT_TIMESTAMP)
         ON CONFLICT(subnet_key) DO UPDATE SET
           hit_count = excluded.hit_count,
           window_start = CASE
             WHEN datetime(subnet_rate_limits.window_start, '+10 minutes') <= datetime('now')
               THEN CURRENT_TIMESTAMP
             ELSE subnet_rate_limits.window_start
           END`
      ).bind(subnetKey, subnetHits).run();
      if (subnetHits > 12) {
        const scoreResult = autoBanEnabled ? await addOffenseScore(env, ip, 2, "subnet flooding") : { autoBanned: false, score: 0 };
        if (scoreResult.autoBanned) {
          return new Response(JSON.stringify({
            error: "You are banned from this website.",
            reason: `Auto-ban triggered due to repeated abuse (score ${scoreResult.score}).`,
            expires_at: scoreResult.expiresAt
          }), { status: 403, headers: { "Content-Type": "application/json" } });
        }
        return new Response(JSON.stringify({ error: "Too many submissions from your network. Please wait and try again." }), {
          status: 429,
          headers: { "Content-Type": "application/json" }
        });
      }
    }
    if (!name || !name.trim()) {
      return new Response(JSON.stringify({ error: "Name is required" }), { status: 400 });
    }
    const lowerName = name.toLowerCase();
    const containsBadWord = badWords.some((word) => lowerName.includes(word.toLowerCase()));
    if (containsBadWord) {
      const scoreResult = autoBanEnabled ? await addOffenseScore(env, ip, 3, "inappropriate language") : { autoBanned: false, score: 0 };
      if (scoreResult.autoBanned) {
        return new Response(JSON.stringify({
          error: "You are banned from this website.",
          reason: `Auto-ban triggered due to repeated abuse (score ${scoreResult.score}).`,
          expires_at: scoreResult.expiresAt
        }), { status: 403, headers: { "Content-Type": "application/json" } });
      }
      return new Response(JSON.stringify({ error: "Please use appropriate language." }), { status: 400 });
    }
    if (env.TURNSTILE_SECRET_KEY && token) {
      const formData = new FormData();
      formData.append("secret", env.TURNSTILE_SECRET_KEY);
      formData.append("response", token);
      formData.append("remoteip", ip);
      const url = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
      const result = await fetch(url, { body: formData, method: "POST" });
      const outcome = await result.json();
      if (!outcome.success) {
        if (autoBanEnabled) {
          await addOffenseScore(env, ip, 1, "captcha validation failure");
        }
        return new Response(JSON.stringify({ error: "Captcha validation failed." }), { status: 400 });
      }
    } else if (env.TURNSTILE_SECRET_KEY && !token) {
      return new Response(JSON.stringify({ error: "Captcha required." }), { status: 400 });
    }
    if (cooldownEnabled) {
      const { results } = await env.DB.prepare(
        "SELECT created_at FROM names WHERE ip_address = ? ORDER BY created_at DESC LIMIT 1"
      ).bind(ip).run();
      if (results && results.length > 0) {
        const lastPostDate = new Date(results[0].created_at).getTime();
        const now = Date.now();
        const cooldownMs = cooldownMinutes * 60 * 1e3;
        if (now - lastPostDate < cooldownMs) {
          const scoreResult = autoBanEnabled ? await addOffenseScore(env, ip, 2, "rapid posting") : { autoBanned: false, score: 0 };
          if (scoreResult.autoBanned) {
            return new Response(JSON.stringify({
              error: "You are banned from this website.",
              reason: `Auto-ban triggered due to repeated abuse (score ${scoreResult.score}).`,
              expires_at: scoreResult.expiresAt
            }), { status: 403, headers: { "Content-Type": "application/json" } });
          }
          return new Response(JSON.stringify({ error: `You are posting too fast. Please wait ${cooldownMinutes} minute(s).` }), { status: 429 });
        }
      }
    }
    const { success } = await env.DB.prepare(
      "INSERT INTO names (name, ip_address, country, city, user_agent, asn) VALUES (?, ?, ?, ?, ?, ?)"
    ).bind(name, ip, country, city, userAgent, asn).run();
    if (success) {
      await logOperation(env, {
        opName: "submit_name",
        actorType: "visitor",
        actor: ip,
        target: name,
        details: `asn=${asn};country=${country}`,
        status: "ok"
      });
      if (env.DISCORD_WEBHOOK_URL) {
        waitUntil(
          fetch(env.DISCORD_WEBHOOK_URL, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              content: `\u{1F4D6} **New Guestbook Entry!**
**Name:** ${name}
**IP:** ||${ip}||`
            })
          })
        );
      }
      return new Response(JSON.stringify({ message: "Name saved successfully!" }), {
        status: 200,
        headers: { "Content-Type": "application/json" }
      });
    } else {
      throw new Error("Failed to insert");
    }
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { "Content-Type": "application/json" }
    });
  }
}, "onRequestPost");

// api/unban-asn.js
var normalizeAsn3 = /* @__PURE__ */ __name((input) => {
  const cleaned = String(input || "").trim().toUpperCase().replace(/^AS/, "");
  if (!cleaned) return null;
  const decimalMatch = cleaned.match(/^(\d+)\.0+$/);
  const normalizedDigits = decimalMatch ? decimalMatch[1] : cleaned;
  if (!/^\d{1,10}$/.test(normalizedDigits)) return null;
  return `AS${normalizedDigits}`;
}, "normalizeAsn");
var onRequestPost11 = /* @__PURE__ */ __name(async ({ request, env }) => {
  try {
    await env.DB.prepare(
      `CREATE TABLE IF NOT EXISTS banned_asns (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        asn TEXT NOT NULL UNIQUE,
        reason TEXT,
        expires_at TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )`
    ).run();
    await env.DB.prepare(
      `CREATE TABLE IF NOT EXISTS operations_log (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        op_name TEXT NOT NULL,
        actor_type TEXT,
        actor TEXT,
        target TEXT,
        details TEXT,
        status TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )`
    ).run();
    const unauthorizedResponse = await requireAdminAuth(request, env);
    if (unauthorizedResponse) return unauthorizedResponse;
    const { asn } = await request.json();
    const normalizedAsn = normalizeAsn3(asn);
    if (!normalizedAsn) {
      return new Response(JSON.stringify({ error: "Valid ASN is required (example: AS13335)" }), {
        status: 400,
        headers: { "Content-Type": "application/json" }
      });
    }
    const { success } = await env.DB.prepare("DELETE FROM banned_asns WHERE asn = ?").bind(normalizedAsn).run();
    if (!success) {
      throw new Error("Failed to unban ASN");
    }
    await env.DB.prepare(
      `INSERT INTO operations_log (op_name, actor_type, actor, target, details, status)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).bind("admin_unban_asn", "admin", "panel", normalizedAsn, "manual_unban", "ok").run();
    return new Response(JSON.stringify({ message: `ASN ${normalizedAsn} unbanned successfully` }), {
      status: 200,
      headers: { "Content-Type": "application/json" }
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { "Content-Type": "application/json" }
    });
  }
}, "onRequestPost");

// api/unban-ip.js
var isValidIPv42 = /* @__PURE__ */ __name((ip) => {
  const parts = String(ip || "").trim().split(".");
  if (parts.length !== 4) return false;
  return parts.every((part) => /^\d{1,3}$/.test(part) && Number(part) >= 0 && Number(part) <= 255);
}, "isValidIPv4");
var isValidIPv62 = /* @__PURE__ */ __name((ip) => {
  const value = String(ip || "").trim();
  if (!value.includes(":")) return false;
  if (!/^[0-9a-fA-F:]+$/.test(value)) return false;
  const pieces = value.split(":");
  if (pieces.length < 3 || pieces.length > 8) return false;
  return true;
}, "isValidIPv6");
var isValidIpAddress2 = /* @__PURE__ */ __name((ip) => isValidIPv42(ip) || isValidIPv62(ip), "isValidIpAddress");
var onRequestPost12 = /* @__PURE__ */ __name(async ({ request, env }) => {
  try {
    await env.DB.prepare(
      `CREATE TABLE IF NOT EXISTS banned_ips (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        ip_address TEXT NOT NULL UNIQUE,
        reason TEXT,
        expires_at TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )`
    ).run();
    await env.DB.prepare(
      `CREATE TABLE IF NOT EXISTS operations_log (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        op_name TEXT NOT NULL,
        actor_type TEXT,
        actor TEXT,
        target TEXT,
        details TEXT,
        status TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )`
    ).run();
    const { results: bannedColumns } = await env.DB.prepare("PRAGMA table_info(banned_ips)").run();
    const bannedColumnNames = new Set((bannedColumns || []).map((col) => col.name));
    if (!bannedColumnNames.has("expires_at")) {
      await env.DB.prepare("ALTER TABLE banned_ips ADD COLUMN expires_at TIMESTAMP").run();
    }
    const unauthorizedResponse = await requireAdminAuth(request, env);
    if (unauthorizedResponse) return unauthorizedResponse;
    const { ip } = await request.json();
    if (!ip) {
      return new Response(JSON.stringify({ error: "IP address is required" }), {
        status: 400,
        headers: { "Content-Type": "application/json" }
      });
    }
    const normalizedIp = String(ip).trim();
    if (!isValidIpAddress2(normalizedIp)) {
      return new Response(JSON.stringify({ error: "Invalid IP address format" }), {
        status: 400,
        headers: { "Content-Type": "application/json" }
      });
    }
    const { success } = await env.DB.prepare("DELETE FROM banned_ips WHERE ip_address = ?").bind(normalizedIp).run();
    if (!success) {
      throw new Error("Failed to unban IP");
    }
    await env.DB.prepare(
      `INSERT INTO operations_log (op_name, actor_type, actor, target, details, status)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).bind("admin_unban_ip", "admin", "panel", normalizedIp, "manual_unban", "ok").run();
    return new Response(JSON.stringify({ message: `IP ${ip} unbanned successfully` }), {
      status: 200,
      headers: { "Content-Type": "application/json" }
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { "Content-Type": "application/json" }
    });
  }
}, "onRequestPost");

// api/verify-admin.js
var onRequestPost13 = /* @__PURE__ */ __name(async ({ request, env }) => {
  try {
    const { password } = await request.json();
    if (!env.ADMIN_PASSWORD) {
      return new Response(JSON.stringify({ error: "Server misconfiguration" }), {
        status: 500,
        headers: { "Content-Type": "application/json" }
      });
    }
    if (password === env.ADMIN_PASSWORD) {
      const token = await issueAdminToken(env);
      return new Response(JSON.stringify({ authenticated: true, token, expiresIn: 7200 }), {
        status: 200,
        headers: { "Content-Type": "application/json" }
      });
    }
    return new Response(JSON.stringify({ error: "Wrong password" }), {
      status: 401,
      headers: { "Content-Type": "application/json" }
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: "Internal Error" }), {
      status: 500,
      headers: { "Content-Type": "application/json" }
    });
  }
}, "onRequestPost");

// _middleware.js
var strikeTracker = /* @__PURE__ */ new Map();
var requestEventsTableInitPromise = null;
var ensureRequestEventsTable = /* @__PURE__ */ __name((env) => {
  if (!env?.DB) return Promise.resolve();
  if (!requestEventsTableInitPromise) {
    requestEventsTableInitPromise = (async () => {
      await env.DB.prepare(
        `CREATE TABLE IF NOT EXISTS request_events (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          ip_address TEXT,
          path TEXT,
          method TEXT,
          user_agent TEXT,
          country TEXT,
          city TEXT,
          asn TEXT,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )`
      ).run();
    })().catch(() => {
      requestEventsTableInitPromise = null;
    });
  }
  return requestEventsTableInitPromise;
}, "ensureRequestEventsTable");
var shouldTrackRequest = /* @__PURE__ */ __name((request) => {
  const url = new URL(request.url);
  const path = url.pathname.toLowerCase();
  const method = request.method.toUpperCase();
  if (!["GET", "POST"].includes(method)) return false;
  if (path.startsWith("/favicon") || path.startsWith("/robots.txt")) return false;
  if (/\.(css|js|map|png|jpg|jpeg|gif|svg|ico|webp|woff|woff2|ttf|eot|mp4|webm)$/i.test(path)) {
    return false;
  }
  return true;
}, "shouldTrackRequest");
var logRequestEvent = /* @__PURE__ */ __name(async (request, env) => {
  if (!env?.DB || !shouldTrackRequest(request)) return;
  await ensureRequestEventsTable(env);
  const url = new URL(request.url);
  const ip = request.headers.get("cf-connecting-ip") || "unknown";
  const userAgent = request.headers.get("user-agent") || "unknown";
  const country = request.headers.get("cf-ipcountry") || request.cf?.country || null;
  const city = request.cf?.city || null;
  const asn = String(request.cf?.asn || "");
  await env.DB.prepare(
    `INSERT INTO request_events (ip_address, path, method, user_agent, country, city, asn)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).bind(ip, url.pathname, request.method.toUpperCase(), userAgent, country, city, asn).run();
  await env.DB.prepare(
    "DELETE FROM request_events WHERE datetime(created_at) < datetime('now', '-24 hours')"
  ).run();
}, "logRequestEvent");
async function onRequest(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  const ip = request.headers.get("cf-connecting-ip") || "unknown";
  const path = url.pathname.toLowerCase();
  const forbiddenPaths = [".env", ".git", "/config", "/stripe", "/wp-admin", "/etc/"];
  const isForbidden = forbiddenPaths.some((p) => path.includes(p));
  context.waitUntil(logRequestEvent(request, env));
  if (isForbidden) {
    const now = Date.now();
    const visitorData = strikeTracker.get(ip) || { count: 0, lastHit: 0 };
    if (now - visitorData.lastHit > 1e4) {
      visitorData.count = 0;
    }
    visitorData.count += 1;
    visitorData.lastHit = now;
    strikeTracker.set(ip, visitorData);
    if (visitorData.count >= 3) {
      context.waitUntil(
        fetch(env.DISCORD_WEBHOOK_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            content: `\u{1F6A8} **SKID BANNED (3 STRIKES)** \u{1F6A8}
**IP:** \`${ip}\`
**Last Path:** \`${path}\`
**Action:** FBI Screen Deployed.`
          })
        })
      );
      return new Response(null, {
        status: 302,
        headers: {
          "Location": "/",
          "Set-Cookie": "visitor_type=skid; Path=/; Max-Age=86400; SameSite=Lax"
        }
      });
    }
    return new Response("Not Found", { status: 404 });
  }
  return context.next();
}
__name(onRequest, "onRequest");

// ../.wrangler/tmp/pages-Dggb1a/functionsRoutes-0.054376434619891945.mjs
var routes = [
  {
    routePath: "/api/admin-diagnostics",
    mountPath: "/api",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet]
  },
  {
    routePath: "/api/admin-operations",
    mountPath: "/api",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet2]
  },
  {
    routePath: "/api/admin-settings",
    mountPath: "/api",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet3]
  },
  {
    routePath: "/api/admin-settings",
    mountPath: "/api",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost]
  },
  {
    routePath: "/api/ban-asn",
    mountPath: "/api",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost2]
  },
  {
    routePath: "/api/ban-ip",
    mountPath: "/api",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost3]
  },
  {
    routePath: "/api/check-ban",
    mountPath: "/api",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet4]
  },
  {
    routePath: "/api/delete-all-names",
    mountPath: "/api",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost4]
  },
  {
    routePath: "/api/delete-name",
    mountPath: "/api",
    method: "DELETE",
    middlewares: [],
    modules: [onRequestDelete]
  },
  {
    routePath: "/api/delete-names-by-ip",
    mountPath: "/api",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost5]
  },
  {
    routePath: "/api/get-banned-asns",
    mountPath: "/api",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet5]
  },
  {
    routePath: "/api/get-banned-ips",
    mountPath: "/api",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet6]
  },
  {
    routePath: "/api/get-names",
    mountPath: "/api",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet7]
  },
  {
    routePath: "/api/leaderboard",
    mountPath: "/api",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet8]
  },
  {
    routePath: "/api/multiplayer",
    mountPath: "/api",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet9]
  },
  {
    routePath: "/api/multiplayer",
    mountPath: "/api",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost6]
  },
  {
    routePath: "/api/photography",
    mountPath: "/api",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet10]
  },
  {
    routePath: "/api/photography",
    mountPath: "/api",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost7]
  },
  {
    routePath: "/api/profile",
    mountPath: "/api",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost8]
  },
  {
    routePath: "/api/rooms",
    mountPath: "/api",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet11]
  },
  {
    routePath: "/api/score",
    mountPath: "/api",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost9]
  },
  {
    routePath: "/api/site-status",
    mountPath: "/api",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet12]
  },
  {
    routePath: "/api/submit-name",
    mountPath: "/api",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost10]
  },
  {
    routePath: "/api/unban-asn",
    mountPath: "/api",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost11]
  },
  {
    routePath: "/api/unban-ip",
    mountPath: "/api",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost12]
  },
  {
    routePath: "/api/verify-admin",
    mountPath: "/api",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost13]
  },
  {
    routePath: "/",
    mountPath: "/",
    method: "",
    middlewares: [onRequest],
    modules: []
  }
];

// ../../../.npm/_npx/32026684e21afda6/node_modules/path-to-regexp/dist.es2015/index.js
function lexer(str) {
  var tokens = [];
  var i = 0;
  while (i < str.length) {
    var char = str[i];
    if (char === "*" || char === "+" || char === "?") {
      tokens.push({ type: "MODIFIER", index: i, value: str[i++] });
      continue;
    }
    if (char === "\\") {
      tokens.push({ type: "ESCAPED_CHAR", index: i++, value: str[i++] });
      continue;
    }
    if (char === "{") {
      tokens.push({ type: "OPEN", index: i, value: str[i++] });
      continue;
    }
    if (char === "}") {
      tokens.push({ type: "CLOSE", index: i, value: str[i++] });
      continue;
    }
    if (char === ":") {
      var name = "";
      var j = i + 1;
      while (j < str.length) {
        var code = str.charCodeAt(j);
        if (
          // `0-9`
          code >= 48 && code <= 57 || // `A-Z`
          code >= 65 && code <= 90 || // `a-z`
          code >= 97 && code <= 122 || // `_`
          code === 95
        ) {
          name += str[j++];
          continue;
        }
        break;
      }
      if (!name)
        throw new TypeError("Missing parameter name at ".concat(i));
      tokens.push({ type: "NAME", index: i, value: name });
      i = j;
      continue;
    }
    if (char === "(") {
      var count = 1;
      var pattern = "";
      var j = i + 1;
      if (str[j] === "?") {
        throw new TypeError('Pattern cannot start with "?" at '.concat(j));
      }
      while (j < str.length) {
        if (str[j] === "\\") {
          pattern += str[j++] + str[j++];
          continue;
        }
        if (str[j] === ")") {
          count--;
          if (count === 0) {
            j++;
            break;
          }
        } else if (str[j] === "(") {
          count++;
          if (str[j + 1] !== "?") {
            throw new TypeError("Capturing groups are not allowed at ".concat(j));
          }
        }
        pattern += str[j++];
      }
      if (count)
        throw new TypeError("Unbalanced pattern at ".concat(i));
      if (!pattern)
        throw new TypeError("Missing pattern at ".concat(i));
      tokens.push({ type: "PATTERN", index: i, value: pattern });
      i = j;
      continue;
    }
    tokens.push({ type: "CHAR", index: i, value: str[i++] });
  }
  tokens.push({ type: "END", index: i, value: "" });
  return tokens;
}
__name(lexer, "lexer");
function parse(str, options) {
  if (options === void 0) {
    options = {};
  }
  var tokens = lexer(str);
  var _a = options.prefixes, prefixes = _a === void 0 ? "./" : _a, _b = options.delimiter, delimiter = _b === void 0 ? "/#?" : _b;
  var result = [];
  var key = 0;
  var i = 0;
  var path = "";
  var tryConsume = /* @__PURE__ */ __name(function(type) {
    if (i < tokens.length && tokens[i].type === type)
      return tokens[i++].value;
  }, "tryConsume");
  var mustConsume = /* @__PURE__ */ __name(function(type) {
    var value2 = tryConsume(type);
    if (value2 !== void 0)
      return value2;
    var _a2 = tokens[i], nextType = _a2.type, index = _a2.index;
    throw new TypeError("Unexpected ".concat(nextType, " at ").concat(index, ", expected ").concat(type));
  }, "mustConsume");
  var consumeText = /* @__PURE__ */ __name(function() {
    var result2 = "";
    var value2;
    while (value2 = tryConsume("CHAR") || tryConsume("ESCAPED_CHAR")) {
      result2 += value2;
    }
    return result2;
  }, "consumeText");
  var isSafe = /* @__PURE__ */ __name(function(value2) {
    for (var _i = 0, delimiter_1 = delimiter; _i < delimiter_1.length; _i++) {
      var char2 = delimiter_1[_i];
      if (value2.indexOf(char2) > -1)
        return true;
    }
    return false;
  }, "isSafe");
  var safePattern = /* @__PURE__ */ __name(function(prefix2) {
    var prev = result[result.length - 1];
    var prevText = prefix2 || (prev && typeof prev === "string" ? prev : "");
    if (prev && !prevText) {
      throw new TypeError('Must have text between two parameters, missing text after "'.concat(prev.name, '"'));
    }
    if (!prevText || isSafe(prevText))
      return "[^".concat(escapeString(delimiter), "]+?");
    return "(?:(?!".concat(escapeString(prevText), ")[^").concat(escapeString(delimiter), "])+?");
  }, "safePattern");
  while (i < tokens.length) {
    var char = tryConsume("CHAR");
    var name = tryConsume("NAME");
    var pattern = tryConsume("PATTERN");
    if (name || pattern) {
      var prefix = char || "";
      if (prefixes.indexOf(prefix) === -1) {
        path += prefix;
        prefix = "";
      }
      if (path) {
        result.push(path);
        path = "";
      }
      result.push({
        name: name || key++,
        prefix,
        suffix: "",
        pattern: pattern || safePattern(prefix),
        modifier: tryConsume("MODIFIER") || ""
      });
      continue;
    }
    var value = char || tryConsume("ESCAPED_CHAR");
    if (value) {
      path += value;
      continue;
    }
    if (path) {
      result.push(path);
      path = "";
    }
    var open = tryConsume("OPEN");
    if (open) {
      var prefix = consumeText();
      var name_1 = tryConsume("NAME") || "";
      var pattern_1 = tryConsume("PATTERN") || "";
      var suffix = consumeText();
      mustConsume("CLOSE");
      result.push({
        name: name_1 || (pattern_1 ? key++ : ""),
        pattern: name_1 && !pattern_1 ? safePattern(prefix) : pattern_1,
        prefix,
        suffix,
        modifier: tryConsume("MODIFIER") || ""
      });
      continue;
    }
    mustConsume("END");
  }
  return result;
}
__name(parse, "parse");
function match(str, options) {
  var keys = [];
  var re = pathToRegexp(str, keys, options);
  return regexpToFunction(re, keys, options);
}
__name(match, "match");
function regexpToFunction(re, keys, options) {
  if (options === void 0) {
    options = {};
  }
  var _a = options.decode, decode = _a === void 0 ? function(x) {
    return x;
  } : _a;
  return function(pathname) {
    var m = re.exec(pathname);
    if (!m)
      return false;
    var path = m[0], index = m.index;
    var params = /* @__PURE__ */ Object.create(null);
    var _loop_1 = /* @__PURE__ */ __name(function(i2) {
      if (m[i2] === void 0)
        return "continue";
      var key = keys[i2 - 1];
      if (key.modifier === "*" || key.modifier === "+") {
        params[key.name] = m[i2].split(key.prefix + key.suffix).map(function(value) {
          return decode(value, key);
        });
      } else {
        params[key.name] = decode(m[i2], key);
      }
    }, "_loop_1");
    for (var i = 1; i < m.length; i++) {
      _loop_1(i);
    }
    return { path, index, params };
  };
}
__name(regexpToFunction, "regexpToFunction");
function escapeString(str) {
  return str.replace(/([.+*?=^!:${}()[\]|/\\])/g, "\\$1");
}
__name(escapeString, "escapeString");
function flags(options) {
  return options && options.sensitive ? "" : "i";
}
__name(flags, "flags");
function regexpToRegexp(path, keys) {
  if (!keys)
    return path;
  var groupsRegex = /\((?:\?<(.*?)>)?(?!\?)/g;
  var index = 0;
  var execResult = groupsRegex.exec(path.source);
  while (execResult) {
    keys.push({
      // Use parenthesized substring match if available, index otherwise
      name: execResult[1] || index++,
      prefix: "",
      suffix: "",
      modifier: "",
      pattern: ""
    });
    execResult = groupsRegex.exec(path.source);
  }
  return path;
}
__name(regexpToRegexp, "regexpToRegexp");
function arrayToRegexp(paths, keys, options) {
  var parts = paths.map(function(path) {
    return pathToRegexp(path, keys, options).source;
  });
  return new RegExp("(?:".concat(parts.join("|"), ")"), flags(options));
}
__name(arrayToRegexp, "arrayToRegexp");
function stringToRegexp(path, keys, options) {
  return tokensToRegexp(parse(path, options), keys, options);
}
__name(stringToRegexp, "stringToRegexp");
function tokensToRegexp(tokens, keys, options) {
  if (options === void 0) {
    options = {};
  }
  var _a = options.strict, strict = _a === void 0 ? false : _a, _b = options.start, start = _b === void 0 ? true : _b, _c = options.end, end = _c === void 0 ? true : _c, _d = options.encode, encode = _d === void 0 ? function(x) {
    return x;
  } : _d, _e = options.delimiter, delimiter = _e === void 0 ? "/#?" : _e, _f = options.endsWith, endsWith = _f === void 0 ? "" : _f;
  var endsWithRe = "[".concat(escapeString(endsWith), "]|$");
  var delimiterRe = "[".concat(escapeString(delimiter), "]");
  var route = start ? "^" : "";
  for (var _i = 0, tokens_1 = tokens; _i < tokens_1.length; _i++) {
    var token = tokens_1[_i];
    if (typeof token === "string") {
      route += escapeString(encode(token));
    } else {
      var prefix = escapeString(encode(token.prefix));
      var suffix = escapeString(encode(token.suffix));
      if (token.pattern) {
        if (keys)
          keys.push(token);
        if (prefix || suffix) {
          if (token.modifier === "+" || token.modifier === "*") {
            var mod = token.modifier === "*" ? "?" : "";
            route += "(?:".concat(prefix, "((?:").concat(token.pattern, ")(?:").concat(suffix).concat(prefix, "(?:").concat(token.pattern, "))*)").concat(suffix, ")").concat(mod);
          } else {
            route += "(?:".concat(prefix, "(").concat(token.pattern, ")").concat(suffix, ")").concat(token.modifier);
          }
        } else {
          if (token.modifier === "+" || token.modifier === "*") {
            throw new TypeError('Can not repeat "'.concat(token.name, '" without a prefix and suffix'));
          }
          route += "(".concat(token.pattern, ")").concat(token.modifier);
        }
      } else {
        route += "(?:".concat(prefix).concat(suffix, ")").concat(token.modifier);
      }
    }
  }
  if (end) {
    if (!strict)
      route += "".concat(delimiterRe, "?");
    route += !options.endsWith ? "$" : "(?=".concat(endsWithRe, ")");
  } else {
    var endToken = tokens[tokens.length - 1];
    var isEndDelimited = typeof endToken === "string" ? delimiterRe.indexOf(endToken[endToken.length - 1]) > -1 : endToken === void 0;
    if (!strict) {
      route += "(?:".concat(delimiterRe, "(?=").concat(endsWithRe, "))?");
    }
    if (!isEndDelimited) {
      route += "(?=".concat(delimiterRe, "|").concat(endsWithRe, ")");
    }
  }
  return new RegExp(route, flags(options));
}
__name(tokensToRegexp, "tokensToRegexp");
function pathToRegexp(path, keys, options) {
  if (path instanceof RegExp)
    return regexpToRegexp(path, keys);
  if (Array.isArray(path))
    return arrayToRegexp(path, keys, options);
  return stringToRegexp(path, keys, options);
}
__name(pathToRegexp, "pathToRegexp");

// ../../../.npm/_npx/32026684e21afda6/node_modules/wrangler/templates/pages-template-worker.ts
var escapeRegex = /[.+?^${}()|[\]\\]/g;
function getOriginalPathPrefix(requestPath, normalizedPrefix) {
  let end = 0;
  for (let index = 0; index < normalizedPrefix.length; index++) {
    end++;
    if (normalizedPrefix[index] === "/") {
      while (requestPath[end] === "/") {
        end++;
      }
    }
  }
  return requestPath.slice(0, end);
}
__name(getOriginalPathPrefix, "getOriginalPathPrefix");
function* executeRequest(request) {
  const requestPath = new URL(request.url).pathname;
  const normalizedRequestPath = requestPath.replace(/\/+/g, "/");
  for (const route of [...routes].reverse()) {
    if (route.method && route.method !== request.method) {
      continue;
    }
    const routeMatcher = match(route.routePath.replace(escapeRegex, "\\$&"), {
      end: false
    });
    const mountMatcher = match(route.mountPath.replace(escapeRegex, "\\$&"), {
      end: false
    });
    const matchResult = routeMatcher(requestPath) || routeMatcher(normalizedRequestPath);
    const originalMountMatch = mountMatcher(requestPath);
    const mountMatchResult = originalMountMatch || mountMatcher(normalizedRequestPath);
    if (matchResult && mountMatchResult) {
      const path = originalMountMatch ? originalMountMatch.path : getOriginalPathPrefix(requestPath, mountMatchResult.path);
      for (const handler of route.middlewares.flat()) {
        yield {
          handler,
          params: matchResult.params,
          path
        };
      }
    }
  }
  for (const route of routes) {
    if (route.method && route.method !== request.method) {
      continue;
    }
    const routeMatcher = match(route.routePath.replace(escapeRegex, "\\$&"), {
      end: true
    });
    const mountMatcher = match(route.mountPath.replace(escapeRegex, "\\$&"), {
      end: false
    });
    const matchResult = routeMatcher(requestPath);
    const mountMatchResult = mountMatcher(requestPath);
    if (matchResult && mountMatchResult && route.modules.length) {
      for (const handler of route.modules.flat()) {
        yield {
          handler,
          params: matchResult.params,
          path: matchResult.path
        };
      }
      break;
    }
  }
}
__name(executeRequest, "executeRequest");
var pages_template_worker_default = {
  async fetch(originalRequest, env, workerContext) {
    let request = originalRequest;
    const handlerIterator = executeRequest(request);
    let data = {};
    let isFailOpen = false;
    const next = /* @__PURE__ */ __name(async (input, init) => {
      if (input !== void 0) {
        let url = input;
        if (typeof input === "string") {
          url = new URL(input, request.url).toString();
        }
        request = new Request(url, init);
      }
      const result = handlerIterator.next();
      if (result.done === false) {
        const { handler, params, path } = result.value;
        const context = {
          request: new Request(request.clone()),
          functionPath: path,
          next,
          params,
          get data() {
            return data;
          },
          set data(value) {
            if (typeof value !== "object" || value === null) {
              throw new Error("context.data must be an object");
            }
            data = value;
          },
          env,
          waitUntil: workerContext.waitUntil.bind(workerContext),
          passThroughOnException: /* @__PURE__ */ __name(() => {
            isFailOpen = true;
          }, "passThroughOnException")
        };
        const response = await handler(context);
        if (!(response instanceof Response)) {
          throw new Error("Your Pages function should return a Response");
        }
        return cloneResponse(response);
      } else if ("ASSETS") {
        const response = await env["ASSETS"].fetch(request);
        return cloneResponse(response);
      } else {
        const response = await fetch(request);
        return cloneResponse(response);
      }
    }, "next");
    try {
      return await next();
    } catch (error) {
      if (isFailOpen) {
        const response = await env["ASSETS"].fetch(request);
        return cloneResponse(response);
      }
      throw error;
    }
  }
};
var cloneResponse = /* @__PURE__ */ __name((response) => (
  // https://fetch.spec.whatwg.org/#null-body-status
  new Response(
    [101, 204, 205, 304].includes(response.status) ? null : response.body,
    response
  )
), "cloneResponse");
export {
  pages_template_worker_default as default
};
