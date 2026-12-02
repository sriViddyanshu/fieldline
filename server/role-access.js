function tollAgentApiRoute(path) {
  return path === "/api/summary"
    || /^\/api\/(sites|vehicles)(?:\/|$)/.test(path)
    || /^\/api\/options\/(sites|assets)$/.test(path)
    || path === "/api/fleet/activity"
    || /^\/api\/fleet\/(customers|contracts|drivers|toll-accounts|transactions|violations|toll-account-balances)(?:\/|$)/.test(path)
    || /^\/api\/fleet-options\/(customers|contracts|drivers|sites|toll-accounts|transactions|violations|vehicles)$/.test(path)
    || /^\/api\/violation-notices(?:\/|$)/.test(path)
    || path === "/api/toll-violations/verify"
    || path === "/api/automation/notice-verification"
    || path === "/api/geotab"
    || path === "/api/geotab/sync";
}

export function apiAccessError(role, path) {
  if (role === "administrator") {
    return "Administrators can access user management and settings only.";
  }
  if (role === "asset_manager") return null;
  if (role === "toll_account_agent" && tollAgentApiRoute(path)) return null;
  return "Your account does not have access to this area.";
}
