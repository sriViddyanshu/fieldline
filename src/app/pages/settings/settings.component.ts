import { CommonModule } from "@angular/common";
import { HttpClient } from "@angular/common/http";
import { Component, inject } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { ThemeService, ThemeMode } from "../../theme.service";

@Component({
  selector: "fieldline-settings-page",
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <section class="page">
      <header class="settings-hero">
        <div class="settings-hero-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24"><path d="M12 3 19 6v5c0 4.7-2.9 8.3-7 10-4.1-1.7-7-5.3-7-10V6l7-3Z"></path><path d="m9 12 2 2 4-4"></path></svg>
        </div>
        <div><p class="eyebrow">YOUR WORKSPACE</p><h1>Settings</h1><p>Make Fieldline feel like yours. Manage account security and choose your preferred appearance.</p></div>
        <span class="settings-local-badge"><span></span> Personal preferences</span>
      </header>

      <div class="settings-grid">
        <section class="panel settings-account-panel">
          <div class="settings-card-heading">
            <span class="settings-card-icon settings-card-icon--security" aria-hidden="true">
              <svg viewBox="0 0 24 24"><rect x="5" y="10" width="14" height="11" rx="2"></rect><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"></path></svg>
            </span>
            <div><p class="eyebrow">ACCOUNT SECURITY</p><h2>Change password</h2><p>Choose a strong password you don't use elsewhere.</p></div>
          </div>
          <form class="settings-password-form" (ngSubmit)="changePassword()">
            <label class="settings-password-field settings-password-field--wide">Current password<input type="password" name="currentPassword" [(ngModel)]="currentPassword" autocomplete="current-password" maxlength="128" placeholder="Enter your current password" required></label>
            <label class="settings-password-field">New password<input type="password" name="newPassword" [(ngModel)]="newPassword" autocomplete="new-password" minlength="8" maxlength="128" placeholder="At least 8 characters" required><small>Use at least 8 characters.</small></label>
            <label class="settings-password-field">Confirm new password<input type="password" name="confirmPassword" [(ngModel)]="confirmPassword" autocomplete="new-password" minlength="8" maxlength="128" placeholder="Enter your new password again" required><small *ngIf="confirmPassword && newPassword === confirmPassword" class="settings-match">Passwords match</small><small *ngIf="confirmPassword && newPassword !== confirmPassword" class="settings-mismatch">Passwords don't match yet</small></label>
            <p *ngIf="passwordError" class="notice error" role="alert">{{ passwordError }}</p>
            <p *ngIf="passwordSuccess" class="notice success" role="status">{{ passwordSuccess }}</p>
            <div class="settings-form-footer"><span>Your password is encrypted and never displayed.</span><button type="submit" class="primary" [disabled]="savingPassword || !currentPassword || newPassword.length < 8 || newPassword !== confirmPassword"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"></path></svg>{{ savingPassword ? "Updating…" : "Update password" }}</button></div>
          </form>
        </section>

        <section class="panel settings-appearance-panel">
          <div class="settings-card-heading">
            <span class="settings-card-icon settings-card-icon--appearance" aria-hidden="true">
              <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"></circle><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"></path></svg>
            </span>
            <div><p class="eyebrow">PREFERENCES</p><h2>Appearance</h2><p>Choose how Fieldline looks on this device.</p></div>
          </div>
          <div class="theme-options" role="group" aria-label="Color theme">
            <button type="button" class="theme-option" [class.selected]="theme.preference === 'system'" [attr.aria-pressed]="theme.preference === 'system'" (click)="setTheme('system')">
              <span class="theme-preview theme-preview--system" aria-hidden="true"><span></span><i></i><i></i><i></i></span>
              <span class="theme-choice-copy"><strong>System</strong><small>Match your device</small></span>
              <span class="theme-choice-check" aria-hidden="true">✓</span>
            </button>
            <button type="button" class="theme-option" [class.selected]="theme.preference === 'light'" [attr.aria-pressed]="theme.preference === 'light'" (click)="setTheme('light')">
              <span class="theme-preview theme-preview--light" aria-hidden="true"><span></span><i></i><i></i><i></i></span>
              <span class="theme-choice-copy"><strong>Light</strong><small>Bright and clear</small></span>
              <span class="theme-choice-check" aria-hidden="true">✓</span>
            </button>
            <button type="button" class="theme-option" [class.selected]="theme.preference === 'dark'" [attr.aria-pressed]="theme.preference === 'dark'" (click)="setTheme('dark')">
              <span class="theme-preview theme-preview--dark" aria-hidden="true"><span></span><i></i><i></i><i></i></span>
              <span class="theme-choice-copy"><strong>Dark</strong><small>Easy on the eyes</small></span>
              <span class="theme-choice-check" aria-hidden="true">✓</span>
            </button>
          </div>
          <div class="settings-saved-note"><span class="settings-saved-dot"></span><span><strong>{{ theme.preference === "system" ? "Following system" : "Saved automatically" }}</strong><small>{{ theme.preference === "system" ? "Fieldline will follow your device's light or dark setting." : "Your theme preference is stored in this browser." }}</small></span></div>
        </section>
      </div>

    </section>
  `,
})
export class SettingsComponent {
  private readonly http = inject(HttpClient);
  readonly theme = inject(ThemeService);
  currentPassword = "";
  newPassword = "";
  confirmPassword = "";
  passwordError = "";
  passwordSuccess = "";
  savingPassword = false;

  setTheme(mode: ThemeMode): void {
    this.theme.setMode(mode);
  }

  changePassword(): void {
    if (this.newPassword !== this.confirmPassword) {
      this.passwordError = "The new password and confirmation do not match.";
      this.passwordSuccess = "";
      return;
    }
    this.savingPassword = true;
    this.passwordError = "";
    this.passwordSuccess = "";
    this.http.post("/api/auth/change-password", {
      currentPassword: this.currentPassword,
      newPassword: this.newPassword,
    }).subscribe({
      next: () => {
        this.currentPassword = "";
        this.newPassword = "";
        this.confirmPassword = "";
        this.passwordSuccess = "Your password has been updated.";
        this.savingPassword = false;
      },
      error: (error: { error?: { error?: string } }) => {
        this.passwordError = error.error?.error ?? "Could not update your password. Please try again.";
        this.savingPassword = false;
      },
    });
  }
}
