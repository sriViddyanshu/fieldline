import { CommonModule } from "@angular/common";
import { HttpClient } from "@angular/common/http";
import { Component, OnInit, inject } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { TableScrollComponent } from "../../shared/table-scroll.component";
import { formatDateOnly } from "../../shared/date-display";

type UserRole = "administrator" | "asset_manager" | "toll_account_agent";

interface WorkspaceUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  created_at: string;
}

@Component({
  selector: "fieldline-administration-page",
  standalone: true,
  imports: [CommonModule, FormsModule, TableScrollComponent],
  template: `
    <section class="page admin-user-page">
      <header class="page-head">
        <div><p class="eyebrow">WORKSPACE ACCESS</p><h1>User management</h1><p class="lede">Create accounts and assign role-based access to Fieldline. New users receive a temporary password by email.</p></div>
      </header>

      <p *ngIf="errorMessage" class="notice error" role="alert">{{ errorMessage }}</p>
      <p *ngIf="successMessage" class="notice" role="status">{{ successMessage }}</p>

      <form class="panel user-create-form" (ngSubmit)="createUser()" #userForm="ngForm">
        <div class="modal-head"><div><p class="eyebrow">NEW ACCOUNT</p><h2>Create a user</h2></div></div>
        <div class="fleet-form-grid">
          <label>Full name<input name="name" [(ngModel)]="draft.name" maxlength="120" autocomplete="name" required></label>
          <label>Email address<input name="email" [(ngModel)]="draft.email" type="email" maxlength="254" autocomplete="email" required></label>
        </div>
        <fieldset class="role-picker">
          <legend>Choose a role</legend>
          <label *ngFor="let option of roleOptions"
            class="role-option"
            [class.selected]="draft.role === option.value"
            [class.role-option-admin]="option.value === 'administrator'"
            [class.role-option-toll]="option.value === 'toll_account_agent'">
            <input type="radio" name="role" [value]="option.value" [(ngModel)]="draft.role" required>
            <span class="role-option-copy"><strong>{{ option.label }}</strong></span>
          </label>
        </fieldset>
        <div class="modal-actions"><button class="primary" type="submit" [disabled]="saving || !userForm.valid">{{ saving ? "Creating…" : "Create account" }}</button></div>
      </form>

      <section *ngIf="createdAccount" class="panel user-credential" aria-live="polite">
        <p class="eyebrow">{{ createdAccount.emailSent ? "ACCOUNT INVITATION SENT" : "EMAIL NOT SENT — SHARE PASSWORD MANUALLY" }}</p>
        <h2>{{ createdAccount.name }}</h2>
        <p *ngIf="createdAccount.emailSent">A temporary password was emailed to <strong>{{ createdAccount.email }}</strong>. If they don’t receive it, share the password below through a secure channel.</p>
        <p *ngIf="!createdAccount.emailSent">{{ createdAccount.emailError }} The account was created; share the password below through a secure channel.</p>
        <p>The user must change this temporary password at first sign-in.</p>
        <code>{{ createdAccount.temporaryPassword }}</code>
      </section>

      <details class="panel table-panel collapsible-panel" open>
        <summary class="section-summary"><strong>Workspace accounts ({{ users.length }})</strong><span class="section-toggle-label"></span></summary>
        <fieldline-table-scroll>
          <table *ngIf="users.length; else noUsers">
            <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Created</th></tr></thead>
            <tbody><tr *ngFor="let user of users"><td>{{ user.name }}</td><td>{{ user.email }}</td><td>{{ roleLabel(user.role) }}</td><td class="table-nowrap">{{ createdDate(user.created_at) }}</td></tr></tbody>
          </table>
        </fieldline-table-scroll>
        <ng-template #noUsers><div class="empty-state"><h3>No accounts found</h3></div></ng-template>
      </details>
    </section>
  `,
})
export class AdministrationPageComponent implements OnInit {
  private readonly http = inject(HttpClient);
  createdDate(value: string): string { return formatDateOnly(value); }
  users: WorkspaceUser[] = [];
  readonly roleOptions: { value: UserRole; label: string }[] = [
    { value: "asset_manager", label: "Asset Manager" },
    { value: "administrator", label: "Admin" },
    { value: "toll_account_agent", label: "Toll Agent" },
  ];
  draft: { name: string; email: string; role: UserRole } = {
    name: "",
    email: "",
    role: "asset_manager",
  };
  createdAccount: {
    name: string;
    email: string;
    temporaryPassword: string;
    emailSent: boolean;
    emailError: string | null;
  } | null = null;
  errorMessage = "";
  successMessage = "";
  saving = false;

  ngOnInit(): void {
    this.loadUsers();
  }

  roleLabel(role: UserRole): string {
    if (role === "asset_manager") return "Asset Manager";
    if (role === "toll_account_agent") return "Toll Agent";
    return "Admin";
  }

  createUser(): void {
    this.saving = true;
    this.errorMessage = "";
    this.successMessage = "";
    this.createdAccount = null;
    this.http.post<{
      user: WorkspaceUser;
      temporaryPassword: string;
      emailSent: boolean;
      emailError: string | null;
    }>("/api/auth/users", this.draft).subscribe({
      next: ({ user, temporaryPassword, emailSent, emailError }) => {
        this.saving = false;
        this.createdAccount = {
          name: user.name,
          email: user.email,
          temporaryPassword,
          emailSent,
          emailError,
        };
        this.successMessage = emailSent
          ? `${user.name} was added as ${this.roleLabel(user.role)}. Invitation email sent.`
          : `${user.name} was added as ${this.roleLabel(user.role)}, but the invitation email could not be sent.`;
        this.draft = { name: "", email: "", role: "asset_manager" };
        this.loadUsers();
      },
      error: (error: { error?: { error?: string } }) => {
        this.saving = false;
        this.errorMessage = error.error?.error ?? "Could not create the account.";
      },
    });
  }

  private loadUsers(): void {
    this.http.get<WorkspaceUser[]>("/api/auth/users").subscribe({
      next: (users) => { this.users = users; },
      error: (error: { error?: { error?: string } }) => {
        this.errorMessage = error.error?.error ?? "Could not load workspace accounts.";
      },
    });
  }
}
