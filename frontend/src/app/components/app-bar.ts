import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { ThemeService } from '../services/theme.service';
import { WorkspaceService } from '../services/workspace.service';

@Component({
  selector: 'app-bar',
  imports: [RouterLink, MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="sticky top-0 z-20 h-16 bg-light-surface-container-lowest dark:bg-dark-surface-container-low mui-elevation-4 px-page-margin flex items-center justify-between gap-gutter-lg">
      <div class="flex items-center gap-gutter-xl">
        <a
          routerLink="/"
          class="inline-flex items-center gap-gutter-sm text-light-on-surface dark:text-dark-on-surface whitespace-nowrap shrink-0"
        >
          <span class="font-headline text-title-lg tracking-tight">SequelView</span>
        </a>
      </div>

      <div class="flex items-center gap-gutter-sm">

        <button
          type="button"
          (click)="theme.toggle()"
          [attr.aria-label]="theme.isDark() ? 'Toggle light mode' : 'Toggle dark mode'"
          [title]="theme.isDark() ? 'Toggle light mode' : 'Toggle dark mode'"
          class="inline-flex items-center justify-center w-10 h-10 rounded-full text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container transition-colors duration-100 cursor-pointer"
        >
          <mat-icon class="text-[20px]" aria-hidden="true">{{ theme.isDark() ? 'light_mode' : 'dark_mode' }}</mat-icon>
        </button>
      </div>
    </header>
  `,
})
export class AppBar {
  readonly theme = inject(ThemeService);
  readonly workspace = inject(WorkspaceService);
}
