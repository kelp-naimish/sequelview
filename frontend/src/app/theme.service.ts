import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { Injectable, PLATFORM_ID, inject, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly document = inject(DOCUMENT);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  readonly isDark = signal(true);

  constructor() {
    if (this.isBrowser) {
      this.isDark.set(localStorage.getItem('sequelview-theme') !== 'light');
    }

    this.applyTheme();
  }

  toggle(): void {
    this.isDark.update((isDark) => !isDark);
    this.applyTheme();
  }

  private applyTheme(): void {
    const isDark = this.isDark();
    this.document.documentElement.classList.toggle('light-theme', !isDark);
    this.document.documentElement.style.colorScheme = isDark ? 'dark' : 'light';

    if (this.isBrowser) {
      localStorage.setItem('sequelview-theme', isDark ? 'dark' : 'light');
    }
  }
}
