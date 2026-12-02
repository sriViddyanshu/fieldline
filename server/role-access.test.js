import test from "node:test";
import assert from "node:assert/strict";
import { apiAccessError } from "./role-access.js";

test("toll agent can access requested fleet and toll API sections", () => {
  const allowedPaths = [
    "/api/summary",
    "/api/vehicles",
    "/api/vehicles/asset-1/registrations",
    "/api/options/sites",
    "/api/sites",
    "/api/fleet/activity",
    "/api/fleet/customers",
    "/api/fleet/contracts",
    "/api/fleet/drivers",
    "/api/fleet/toll-accounts",
    "/api/fleet/toll-account-balances",
    "/api/fleet/transactions",
    "/api/fleet/violations",
    "/api/fleet-options/toll-accounts",
    "/api/fleet-options/transactions",
    "/api/fleet-options/violations",
    "/api/fleet-options/sites",
    "/api/violation-notices/summary",
    "/api/toll-violations/verify",
    "/api/geotab",
    "/api/geotab/sync",
  ];

  for (const path of allowedPaths) {
    assert.equal(apiAccessError("toll_account_agent", path), null, path);
  }
});

test("toll agent remains restricted from unrelated sections and account administration", () => {
  for (const path of [
    "/api/work-orders",
    "/api/incidents",
    "/api/auth/users",
    "/api/settings",
    "/api/fleet/transponders",
    "/api/fleet/payments",
    "/api/fleet/toll-payment-history",
    "/api/fleet/toll-account-ledger",
    "/api/fleet-options/work-orders",
  ]) {
    assert.notEqual(apiAccessError("toll_account_agent", path), null, path);
  }
});

test("asset manager and administrator access boundaries remain unchanged", () => {
  assert.equal(apiAccessError("asset_manager", "/api/work-orders"), null);
  assert.notEqual(apiAccessError("administrator", "/api/vehicles"), null);
  assert.notEqual(apiAccessError("unknown", "/api/vehicles"), null);
});
