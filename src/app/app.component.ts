import { CommonModule } from "@angular/common";
import { HttpClient } from "@angular/common/http";
import { Component, inject } from "@angular/core";
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from "@angular/router";
import { filter } from "rxjs";
import { SECTIONS, TOLL_AGENT_SECTION_IDS } from "./navigation";
import { ThemeService } from "./theme.service";

@Component({
  selector: "fieldline-root",
  standalone: true,
  imports: [CommonModule, RouterLink, RouterLinkActive, RouterOutlet],
  template: `
    <ng-container *ngIf="isAuthPage; else workspace">
      <router-outlet></router-outlet>
    </ng-container>
    <ng-template #workspace>
      <div class="shell">
        <aside class="sidebar">
          <a class="brand" [routerLink]="homeRoute">
            <img src="/assets/everlume-solutions.png" alt="Everlume Solutions — Illuminate Next">
            <span class="brand-caption">FIELDLINE · VEHICLE FLEET</span>
          </a>
          <nav aria-label="Main navigation">
            <ng-container *ngFor="let group of groups">
              <div class="nav-group">
                <span>{{ group }}</span>
                <button class="nav-group-toggle" type="button"
                  [attr.aria-label]="(isGroupCollapsed(group) ? 'Expand ' : 'Collapse ') + group + ' navigation'"
                  [attr.aria-expanded]="!isGroupCollapsed(group)"
                  [attr.aria-controls]="groupElementId(group)"
                  (click)="toggleGroup(group)">
                  <svg class="nav-toggle-icon" viewBox="0 0 24 24" aria-hidden="true">
                    <g class="nav-sections-expanded" [class.hidden]="isGroupCollapsed(group)">
                      <rect x="4" y="3" width="16" height="5" rx="1.5"></rect>
                      <rect x="4" y="9.5" width="16" height="5" rx="1.5"></rect>
                      <rect x="4" y="16" width="16" height="5" rx="1.5"></rect>
                    </g>
                    <g class="nav-sections-collapsed" [class.hidden]="!isGroupCollapsed(group)">
                      <rect x="4" y="5" width="16" height="14" rx="2"></rect>
                      <path d="M8 9h8M8 12h8M8 15h5"></path>
                    </g>
                  </svg>
                </button>
              </div>
              <div class="nav-group-links" [class.collapsed]="isGroupCollapsed(group)" [id]="groupElementId(group)">
                <a *ngFor="let item of sectionsFor(group)" [routerLink]="['/', item.id]" routerLinkActive="active">
                  <span class="nav-dot" aria-hidden="true"></span>{{ item.label }}
                </a>
              </div>
            </ng-container>
          </nav>
          <div class="sidebar-foot"><span class="status-dot"></span> Local workspace</div>
        </aside>
        <main class="main" [class.role-administrator]="userRole === 'administrator'">
          <header class="topbar">
            <div class="breadcrumbs">Workspace <span>/</span> {{ activeLabel }}</div>
            <div class="topbar-actions">
              <div class="user-chip"><span class="avatar">{{ userName.slice(0, 1).toUpperCase() }}</span><span>{{ userName }}<small>{{ userEmail || "Workspace user" }} · {{ roleLabel }}</small></span></div>
              <button class="logout-button" type="button" (click)="logout()">Sign out</button>
            </div>
          </header>
          <div class="role-access-banner" [class]="roleBannerClass" role="status">
            <strong>{{ roleLabel }}</strong>
          </div>
          <router-outlet></router-outlet>
          <footer>Fieldline · Vehicle fleet workspace</footer>
        </main>
      </div>
    </ng-template>
  `,
})
export class AppComponent {
  readonly theme = inject(ThemeService);
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  activeLabel = "Overview";
  userName = "Operator";
  userEmail = "";
  userRole = "administrator";
  private readonly collapsedGroups = new Set<string>();

  constructor() {
    const updatePage = () => {
      const current = SECTIONS.find((section) => section.id === this.router.url.split("/")[1]);
      this.activeLabel = current?.label ?? "Overview";
      if (!this.isAuthPage) this.loadCurrentUser();
    };
    updatePage();
    this.router.events.pipe(filter((event) => event instanceof NavigationEnd)).subscribe(updatePage);
  }

  get isAuthPage(): boolean {
    return ["/login", "/setup", "/change-password"].includes(this.router.url.split("?")[0]);
  }

  get roleLabel(): string {
    if (this.userRole === "asset_manager") return "Asset Manager";
    if (this.userRole === "toll_account_agent") return "Toll Agent";
    return "Admin";
  }

  get roleBannerClass(): string {
    return `role-access-banner role-${this.userRole.replace(/[^a-z0-9-]/g, "-")}`;
  }

  get homeRoute(): string {
    if (this.userRole === "administrator") return "/administration";
    return "/overview";
  }

  get groups(): string[] {
    return [...new Set(this.visibleSections.map((section) => section.group))];
  }

  sectionsFor(group: string) {
    return this.visibleSections.filter((section) => section.group === group);
  }

  isGroupCollapsed(group: string): boolean {
    return this.collapsedGroups.has(group);
  }

  toggleGroup(group: string): void {
    if (this.isGroupCollapsed(group)) this.collapsedGroups.delete(group);
    else this.collapsedGroups.add(group);
  }

  groupElementId(group: string): string {
    return `nav-group-${group.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
  }

  logout(): void {
    this.http.post("/api/auth/logout", {}).subscribe({
      next: () => { void this.router.navigateByUrl("/login"); },
      error: () => { void this.router.navigateByUrl("/login"); },
    });
  }

  private loadCurrentUser(): void {
    this.http.get<{ user: { name: string; email: string; role: string } }>("/api/auth/me").subscribe({
      next: ({ user }) => { this.userName = user.name; this.userEmail = user.email; this.userRole = user.role; },
      error: () => { this.userName = "Operator"; this.userEmail = ""; this.userRole = "administrator"; },
    });
  }

  private get visibleSections() {
    if (this.userRole === "toll_account_agent") {
      return SECTIONS.filter((section) => TOLL_AGENT_SECTION_IDS.has(section.id));
    }
    if (this.userRole === "administrator") {
      return SECTIONS.filter((section) => ["administration", "settings"].includes(section.id));
    }
    if (this.userRole === "asset_manager") {
      return SECTIONS.filter((section) => section.id !== "administration");
    }
    return SECTIONS.filter((section) => section.group === "Toll operations");
  }
}
