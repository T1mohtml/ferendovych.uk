import { onRequestGet as __api_admin_diagnostics_js_onRequestGet } from "/Users/timofiiferendovych/ferendovych.uk/frontend/functions/api/admin-diagnostics.js"
import { onRequestGet as __api_admin_operations_js_onRequestGet } from "/Users/timofiiferendovych/ferendovych.uk/frontend/functions/api/admin-operations.js"
import { onRequestGet as __api_admin_settings_js_onRequestGet } from "/Users/timofiiferendovych/ferendovych.uk/frontend/functions/api/admin-settings.js"
import { onRequestPost as __api_admin_settings_js_onRequestPost } from "/Users/timofiiferendovych/ferendovych.uk/frontend/functions/api/admin-settings.js"
import { onRequestGet as __api_arcade_catalog_js_onRequestGet } from "/Users/timofiiferendovych/ferendovych.uk/frontend/functions/api/arcade-catalog.js"
import { onRequestPost as __api_arcade_catalog_js_onRequestPost } from "/Users/timofiiferendovych/ferendovych.uk/frontend/functions/api/arcade-catalog.js"
import { onRequestGet as __api_arcade_chat_admin_js_onRequestGet } from "/Users/timofiiferendovych/ferendovych.uk/frontend/functions/api/arcade-chat-admin.js"
import { onRequestPost as __api_arcade_chat_admin_js_onRequestPost } from "/Users/timofiiferendovych/ferendovych.uk/frontend/functions/api/arcade-chat-admin.js"
import { onRequestGet as __api_arcade_pin_bypass_js_onRequestGet } from "/Users/timofiiferendovych/ferendovych.uk/frontend/functions/api/arcade-pin-bypass.js"
import { onRequestPost as __api_arcade_pin_bypass_js_onRequestPost } from "/Users/timofiiferendovych/ferendovych.uk/frontend/functions/api/arcade-pin-bypass.js"
import { onRequestPost as __api_ban_asn_js_onRequestPost } from "/Users/timofiiferendovych/ferendovych.uk/frontend/functions/api/ban-asn.js"
import { onRequestPost as __api_ban_ip_js_onRequestPost } from "/Users/timofiiferendovych/ferendovych.uk/frontend/functions/api/ban-ip.js"
import { onRequestGet as __api_chat_js_onRequestGet } from "/Users/timofiiferendovych/ferendovych.uk/frontend/functions/api/chat.js"
import { onRequestPost as __api_chat_js_onRequestPost } from "/Users/timofiiferendovych/ferendovych.uk/frontend/functions/api/chat.js"
import { onRequestGet as __api_check_ban_js_onRequestGet } from "/Users/timofiiferendovych/ferendovych.uk/frontend/functions/api/check-ban.js"
import { onRequestPost as __api_delete_all_names_js_onRequestPost } from "/Users/timofiiferendovych/ferendovych.uk/frontend/functions/api/delete-all-names.js"
import { onRequestDelete as __api_delete_name_js_onRequestDelete } from "/Users/timofiiferendovych/ferendovych.uk/frontend/functions/api/delete-name.js"
import { onRequestPost as __api_delete_names_by_ip_js_onRequestPost } from "/Users/timofiiferendovych/ferendovych.uk/frontend/functions/api/delete-names-by-ip.js"
import { onRequestGet as __api_get_banned_asns_js_onRequestGet } from "/Users/timofiiferendovych/ferendovych.uk/frontend/functions/api/get-banned-asns.js"
import { onRequestGet as __api_get_banned_ips_js_onRequestGet } from "/Users/timofiiferendovych/ferendovych.uk/frontend/functions/api/get-banned-ips.js"
import { onRequestGet as __api_get_names_js_onRequestGet } from "/Users/timofiiferendovych/ferendovych.uk/frontend/functions/api/get-names.js"
import { onRequestGet as __api_leaderboard_js_onRequestGet } from "/Users/timofiiferendovych/ferendovych.uk/frontend/functions/api/leaderboard.js"
import { onRequestGet as __api_multiplayer_js_onRequestGet } from "/Users/timofiiferendovych/ferendovych.uk/frontend/functions/api/multiplayer.js"
import { onRequestPost as __api_multiplayer_js_onRequestPost } from "/Users/timofiiferendovych/ferendovych.uk/frontend/functions/api/multiplayer.js"
import { onRequestGet as __api_photography_js_onRequestGet } from "/Users/timofiiferendovych/ferendovych.uk/frontend/functions/api/photography.js"
import { onRequestPost as __api_photography_js_onRequestPost } from "/Users/timofiiferendovych/ferendovych.uk/frontend/functions/api/photography.js"
import { onRequestPost as __api_profile_js_onRequestPost } from "/Users/timofiiferendovych/ferendovych.uk/frontend/functions/api/profile.js"
import { onRequestGet as __api_rooms_js_onRequestGet } from "/Users/timofiiferendovych/ferendovych.uk/frontend/functions/api/rooms.js"
import { onRequestPost as __api_score_js_onRequestPost } from "/Users/timofiiferendovych/ferendovych.uk/frontend/functions/api/score.js"
import { onRequestGet as __api_site_status_js_onRequestGet } from "/Users/timofiiferendovych/ferendovych.uk/frontend/functions/api/site-status.js"
import { onRequestPost as __api_submit_name_js_onRequestPost } from "/Users/timofiiferendovych/ferendovych.uk/frontend/functions/api/submit-name.js"
import { onRequestPost as __api_unban_asn_js_onRequestPost } from "/Users/timofiiferendovych/ferendovych.uk/frontend/functions/api/unban-asn.js"
import { onRequestPost as __api_unban_ip_js_onRequestPost } from "/Users/timofiiferendovych/ferendovych.uk/frontend/functions/api/unban-ip.js"
import { onRequestPost as __api_verify_admin_js_onRequestPost } from "/Users/timofiiferendovych/ferendovych.uk/frontend/functions/api/verify-admin.js"
import { onRequestPost as __api_verify_arcade_pin_js_onRequestPost } from "/Users/timofiiferendovych/ferendovych.uk/frontend/functions/api/verify-arcade-pin.js"
import { onRequest as ___middleware_js_onRequest } from "/Users/timofiiferendovych/ferendovych.uk/frontend/functions/_middleware.js"

export const routes = [
    {
      routePath: "/api/admin-diagnostics",
      mountPath: "/api",
      method: "GET",
      middlewares: [],
      modules: [__api_admin_diagnostics_js_onRequestGet],
    },
  {
      routePath: "/api/admin-operations",
      mountPath: "/api",
      method: "GET",
      middlewares: [],
      modules: [__api_admin_operations_js_onRequestGet],
    },
  {
      routePath: "/api/admin-settings",
      mountPath: "/api",
      method: "GET",
      middlewares: [],
      modules: [__api_admin_settings_js_onRequestGet],
    },
  {
      routePath: "/api/admin-settings",
      mountPath: "/api",
      method: "POST",
      middlewares: [],
      modules: [__api_admin_settings_js_onRequestPost],
    },
  {
      routePath: "/api/arcade-catalog",
      mountPath: "/api",
      method: "GET",
      middlewares: [],
      modules: [__api_arcade_catalog_js_onRequestGet],
    },
  {
      routePath: "/api/arcade-catalog",
      mountPath: "/api",
      method: "POST",
      middlewares: [],
      modules: [__api_arcade_catalog_js_onRequestPost],
    },
  {
      routePath: "/api/arcade-chat-admin",
      mountPath: "/api",
      method: "GET",
      middlewares: [],
      modules: [__api_arcade_chat_admin_js_onRequestGet],
    },
  {
      routePath: "/api/arcade-chat-admin",
      mountPath: "/api",
      method: "POST",
      middlewares: [],
      modules: [__api_arcade_chat_admin_js_onRequestPost],
    },
  {
      routePath: "/api/arcade-pin-bypass",
      mountPath: "/api",
      method: "GET",
      middlewares: [],
      modules: [__api_arcade_pin_bypass_js_onRequestGet],
    },
  {
      routePath: "/api/arcade-pin-bypass",
      mountPath: "/api",
      method: "POST",
      middlewares: [],
      modules: [__api_arcade_pin_bypass_js_onRequestPost],
    },
  {
      routePath: "/api/ban-asn",
      mountPath: "/api",
      method: "POST",
      middlewares: [],
      modules: [__api_ban_asn_js_onRequestPost],
    },
  {
      routePath: "/api/ban-ip",
      mountPath: "/api",
      method: "POST",
      middlewares: [],
      modules: [__api_ban_ip_js_onRequestPost],
    },
  {
      routePath: "/api/chat",
      mountPath: "/api",
      method: "GET",
      middlewares: [],
      modules: [__api_chat_js_onRequestGet],
    },
  {
      routePath: "/api/chat",
      mountPath: "/api",
      method: "POST",
      middlewares: [],
      modules: [__api_chat_js_onRequestPost],
    },
  {
      routePath: "/api/check-ban",
      mountPath: "/api",
      method: "GET",
      middlewares: [],
      modules: [__api_check_ban_js_onRequestGet],
    },
  {
      routePath: "/api/delete-all-names",
      mountPath: "/api",
      method: "POST",
      middlewares: [],
      modules: [__api_delete_all_names_js_onRequestPost],
    },
  {
      routePath: "/api/delete-name",
      mountPath: "/api",
      method: "DELETE",
      middlewares: [],
      modules: [__api_delete_name_js_onRequestDelete],
    },
  {
      routePath: "/api/delete-names-by-ip",
      mountPath: "/api",
      method: "POST",
      middlewares: [],
      modules: [__api_delete_names_by_ip_js_onRequestPost],
    },
  {
      routePath: "/api/get-banned-asns",
      mountPath: "/api",
      method: "GET",
      middlewares: [],
      modules: [__api_get_banned_asns_js_onRequestGet],
    },
  {
      routePath: "/api/get-banned-ips",
      mountPath: "/api",
      method: "GET",
      middlewares: [],
      modules: [__api_get_banned_ips_js_onRequestGet],
    },
  {
      routePath: "/api/get-names",
      mountPath: "/api",
      method: "GET",
      middlewares: [],
      modules: [__api_get_names_js_onRequestGet],
    },
  {
      routePath: "/api/leaderboard",
      mountPath: "/api",
      method: "GET",
      middlewares: [],
      modules: [__api_leaderboard_js_onRequestGet],
    },
  {
      routePath: "/api/multiplayer",
      mountPath: "/api",
      method: "GET",
      middlewares: [],
      modules: [__api_multiplayer_js_onRequestGet],
    },
  {
      routePath: "/api/multiplayer",
      mountPath: "/api",
      method: "POST",
      middlewares: [],
      modules: [__api_multiplayer_js_onRequestPost],
    },
  {
      routePath: "/api/photography",
      mountPath: "/api",
      method: "GET",
      middlewares: [],
      modules: [__api_photography_js_onRequestGet],
    },
  {
      routePath: "/api/photography",
      mountPath: "/api",
      method: "POST",
      middlewares: [],
      modules: [__api_photography_js_onRequestPost],
    },
  {
      routePath: "/api/profile",
      mountPath: "/api",
      method: "POST",
      middlewares: [],
      modules: [__api_profile_js_onRequestPost],
    },
  {
      routePath: "/api/rooms",
      mountPath: "/api",
      method: "GET",
      middlewares: [],
      modules: [__api_rooms_js_onRequestGet],
    },
  {
      routePath: "/api/score",
      mountPath: "/api",
      method: "POST",
      middlewares: [],
      modules: [__api_score_js_onRequestPost],
    },
  {
      routePath: "/api/site-status",
      mountPath: "/api",
      method: "GET",
      middlewares: [],
      modules: [__api_site_status_js_onRequestGet],
    },
  {
      routePath: "/api/submit-name",
      mountPath: "/api",
      method: "POST",
      middlewares: [],
      modules: [__api_submit_name_js_onRequestPost],
    },
  {
      routePath: "/api/unban-asn",
      mountPath: "/api",
      method: "POST",
      middlewares: [],
      modules: [__api_unban_asn_js_onRequestPost],
    },
  {
      routePath: "/api/unban-ip",
      mountPath: "/api",
      method: "POST",
      middlewares: [],
      modules: [__api_unban_ip_js_onRequestPost],
    },
  {
      routePath: "/api/verify-admin",
      mountPath: "/api",
      method: "POST",
      middlewares: [],
      modules: [__api_verify_admin_js_onRequestPost],
    },
  {
      routePath: "/api/verify-arcade-pin",
      mountPath: "/api",
      method: "POST",
      middlewares: [],
      modules: [__api_verify_arcade_pin_js_onRequestPost],
    },
  {
      routePath: "/",
      mountPath: "/",
      method: "",
      middlewares: [___middleware_js_onRequest],
      modules: [],
    },
  ]