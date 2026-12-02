import { HttpClient, provideHttpClient } from "@angular/common/http";
import { inject } from "@angular/core";
import { bootstrapApplication } from "@angular/platform-browser";
import { CanActivateFn, provideRouter, Router, Routes, withInMemoryScrolling } from "@angular/router";
import { catchError, firstValueFrom, of } from "rxjs";
import { AuthComponent } from "./app/auth.component";
import { AppComponent } from "./app/app.component";
import { AssetsPageComponent } from "./app/pages/assets/assets-page.component";
import { FleetModulePageComponent } from "./app/pages/fleet/fleet-module-page.component";
import { GeotabPageComponent } from "./app/pages/geotab/geotab-page.component";
import { IncidentsPageComponent } from "./app/pages/incidents/incidents-page.component";
import { OverviewComponent } from "./app/pages/overview/overview.component";
import { SettingsComponent } from "./app/pages/settings/settings.component";
import { SitesPageComponent } from "./app/pages/sites/sites-page.component";
import { WorkOrdersPageComponent } from "./app/pages/work-orders/work-orders-page.component";
import { AdministrationPageComponent } from "./app/pages/administration/administration-page.component";
import { TOLL_AGENT_SECTION_IDS } from "./app/navigation";

const authGuard: CanActivateFn = async (_route, state) => {
  const http = inject(HttpClient);
  const router = inject(Router);
  const session = await firstValueFrom(http.get<{ user: { role: string; mustChangePassword: boolean } }>("/api/auth/me").pipe(catchError(() => of(null))));
  if (!session) {
    const status = await firstValueFrom(http.get<{ setupRequired: boolean }>("/api/auth/status").pipe(catchError(() => of(null))));
    return router.parseUrl(status?.setupRequired ? "/setup" : "/login");
  }

  const page = state.url.split("?")[0].split("/")[1];
  if (!["administrator", "asset_manager", "toll_account_agent"].includes(session.user.role)) {
    return router.parseUrl("/login");
  }
  if (session.user.mustChangePassword && page !== "change-password") return router.parseUrl("/change-password");
  if (!session.user.mustChangePassword && page === "change-password") {
    return router.parseUrl(session.user.role === "administrator" ? "/administration" : "/overview");
  }
  if (session.user.role === "administrator" && !["administration", "settings"].includes(page)) {
    return router.parseUrl("/administration");
  }
  if (session.user.role === "toll_account_agent" && page !== "change-password" && !TOLL_AGENT_SECTION_IDS.has(page)) {
    return router.parseUrl("/overview");
  }
  if (page === "administration" && session.user.role !== "administrator") {
    return router.parseUrl("/overview");
  }
  return true;
};

const routes: Routes = [
  { path: "", pathMatch: "full", redirectTo: "overview" },
  { path: "login", component: AuthComponent, data: { mode: "login" } },
  { path: "setup", component: AuthComponent, data: { mode: "setup" } },
  { path: "change-password", component: AuthComponent, data: { mode: "change-password" }, canActivate: [authGuard] },
  { path: "administration", component: AdministrationPageComponent, canActivate: [authGuard] },
  { path: "overview", component: OverviewComponent, canActivate: [authGuard] },
  { path: "assets", pathMatch: "full", redirectTo: "vehicles" },
  { path: "vehicles", component: AssetsPageComponent, canActivate: [authGuard] },
  { path: "customers", component: FleetModulePageComponent, data: { fleetModule: "customers" }, canActivate: [authGuard] },
  { path: "contracts", component: FleetModulePageComponent, data: { fleetModule: "contracts" }, canActivate: [authGuard] },
  { path: "drivers", component: FleetModulePageComponent, data: { fleetModule: "drivers" }, canActivate: [authGuard] },
  { path: "driver-assignments", component: FleetModulePageComponent, data: { fleetModule: "driver-assignments" }, canActivate: [authGuard] },
  { path: "toll-accounts", component: FleetModulePageComponent, data: { fleetModule: "toll-accounts" }, canActivate: [authGuard] },
  { path: "toll-payment-history", component: FleetModulePageComponent, data: { fleetModule: "toll-payment-history" }, canActivate: [authGuard] },
  { path: "toll-account-ledger", component: FleetModulePageComponent, data: { fleetModule: "toll-account-ledger" }, canActivate: [authGuard] },
  { path: "toll-account-balances", component: FleetModulePageComponent, data: { fleetModule: "toll-account-balances" }, canActivate: [authGuard] },
  { path: "transponders", component: FleetModulePageComponent, data: { fleetModule: "transponders" }, canActivate: [authGuard] },
  { path: "transactions", component: FleetModulePageComponent, data: { fleetModule: "transactions" }, canActivate: [authGuard] },
  { path: "violations", component: FleetModulePageComponent, data: { fleetModule: "violations" }, canActivate: [authGuard] },
  { path: "payments", component: FleetModulePageComponent, data: { fleetModule: "payments" }, canActivate: [authGuard] },
  { path: "sites", component: SitesPageComponent, canActivate: [authGuard] },
  { path: "work-orders", component: WorkOrdersPageComponent, canActivate: [authGuard] },
  { path: "maintenance", component: FleetModulePageComponent, data: { fleetModule: "maintenance" }, canActivate: [authGuard] },
  { path: "trips", component: FleetModulePageComponent, data: { fleetModule: "trips" }, canActivate: [authGuard] },
  { path: "tasks", component: FleetModulePageComponent, data: { fleetModule: "tasks" }, canActivate: [authGuard] },
  { path: "approvals", component: FleetModulePageComponent, data: { fleetModule: "approvals" }, canActivate: [authGuard] },
  { path: "incidents", component: IncidentsPageComponent, canActivate: [authGuard] },
  { path: "geotab", component: GeotabPageComponent, canActivate: [authGuard] },
  { path: "activity", component: FleetModulePageComponent, data: { fleetModule: "activity" }, canActivate: [authGuard] },
  { path: "settings", component: SettingsComponent, canActivate: [authGuard] },
  { path: "**", redirectTo: "overview" },
];

bootstrapApplication(AppComponent, {
  providers: [provideHttpClient(), provideRouter(routes, withInMemoryScrolling({ anchorScrolling: "enabled" }))],
}).catch((error: unknown) => {
  console.error("Could not start Fieldline.", error);
});
