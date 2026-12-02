import { Injectable } from "@angular/core";

export type ThemeMode = "light" | "dark" | "system";
type ResolvedTheme = Exclude<ThemeMode, "system">;

const THEME_STORAGE_KEY = "fieldline-theme";

@Injectable({ providedIn: "root" })
export class ThemeService {
  preference: ThemeMode = "system";
  mode: ResolvedTheme = "light";
  private systemTheme!: MediaQueryList;

  constructor() {
    this.preference = this.readSavedMode();
    this.systemTheme = window.matchMedia("(prefers-color-scheme: dark)");
    this.systemTheme.addEventListener("change", () => {
      if (this.preference === "system") this.apply();
    });
    this.apply();
  }

  setMode(mode: ThemeMode): void {
    this.preference = mode;
    localStorage.setItem(THEME_STORAGE_KEY, mode);
    this.apply();
  }

  private readSavedMode(): ThemeMode {
    const savedMode = localStorage.getItem(THEME_STORAGE_KEY);
    return savedMode === "light" || savedMode === "dark" || savedMode === "system" ? savedMode : "system";
  }

  private apply(): void {
    this.mode = this.preference === "system"
      ? this.systemTheme.matches ? "dark" : "light"
      : this.preference;
    document.documentElement.dataset["theme"] = this.mode;
    document.documentElement.style.colorScheme = this.mode;
  }
}
