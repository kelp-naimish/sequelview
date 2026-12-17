import {Injectable, PLATFORM_ID, inject, signal} from '@angular/core';
import {isPlatformBrowser} from '@angular/common';

const THEME_STORAGE_KEY = 'sequelview_theme_v1';

@Injectable({providedIn: 'root'})
export class ThemeService {
  private readonly platformId = inject(PLATFORM_ID);
  readonly isDark = signal<boolean>(false);

  constructor() {
    if (isPlatformBrowser(this.platformId)) {
      const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
      const dark = saved === 'dark';
      this.isDark.set(dark);
      this.applyClass(dark);
    }
  }

  toggle(): void {
    const next = !this.isDark();
    this.isDark.set(next);
    if (isPlatformBrowser(this.platformId)) {
      window.localStorage.setItem(THEME_STORAGE_KEY, next ? 'dark' : 'light');
      this.applyClass(next);
    }
  }

  setDark(dark: boolean): void {
    this.isDark.set(dark);
    if (isPlatformBrowser(this.platformId)) {
      window.localStorage.setItem(THEME_STORAGE_KEY, dark ? 'dark' : 'light');
      this.applyClass(dark);
    }
  }

  private applyClass(dark: boolean): void {
    document.documentElement.classList.toggle('dark', dark);
  }
}
