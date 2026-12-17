import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { AppBar } from '../components/app-bar';
import { WorkspaceService } from '../services/workspace.service';

@Component({
  selector: 'app-dashboards-home',
  imports: [RouterLink, ReactiveFormsModule, MatIconModule, AppBar],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="min-h-screen flex flex-col bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface">
      <app-bar />

      <main class="flex-1 max-w-7xl w-full mx-auto px-page-margin py-section flex flex-col gap-gutter-xl">
        <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-gutter-lg">
          <div class="flex flex-col gap-gutter-xs">
            <h1 class="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">Dashboards</h1>
          </div>

          <div class="flex items-center gap-gutter-md flex-wrap">
            <label class="relative flex items-center w-full sm:w-64">
              <mat-icon
                class="text-[18px] text-light-on-surface-variant dark:text-dark-on-surface-variant absolute left-gutter-md pointer-events-none"
                aria-hidden="true"
              >
                search
              </mat-icon>
              <input
                type="search"
                [formControl]="searchControl"
                placeholder="Filter dashboards..."
                aria-label="Filter dashboards"
                class="w-full rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low pl-10 pr-gutter-md py-gutter-sm text-body-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant/60 focus:border-light-primary dark:focus:border-dark-primary focus:ring-1 focus:ring-light-primary dark:focus:ring-dark-primary focus:outline-none"
              />
            </label>

            <button
              type="button"
              (click)="openCreateModal()"
              [disabled]="workspace.availableDatasets().length === 0"
              class="inline-flex items-center justify-center gap-gutter-xs px-gutter-lg py-gutter-sm rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary mui-elevation-2 hover:bg-light-primary-container disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary transition-all duration-100 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <mat-icon class="text-[18px]" aria-hidden="true">add</mat-icon>
              <span class="text-label-md uppercase tracking-wider">Create New</span>
            </button>
          </div>
        </div>

        @if (workspace.error()) {
          <div class="p-gutter-lg rounded bg-light-error-container text-light-on-error-container flex flex-wrap items-center justify-between gap-gutter-md">
            <span class="text-body-sm font-mono">{{ workspace.error() }}</span>
            <button
              type="button"
              (click)="workspace.syncWithBackend()"
              class="px-gutter-md py-1 rounded bg-light-on-error-container text-light-error-container text-label-sm uppercase tracking-wider cursor-pointer"
            >
              Retry
            </button>
          </div>
        }

        @if (workspace.loading() && workspace.dashboards().length === 0) {
          <div class="bg-light-surface-container-lowest dark:bg-dark-surface-container-low rounded mui-elevation-2 p-section text-center py-16 text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Loading dashboards from backend…
          </div>
        } @else if (filteredDashboards().length === 0) {
          <div class="bg-light-surface-container-lowest dark:bg-dark-surface-container-low rounded mui-elevation-2 p-section flex flex-col items-center justify-center text-center gap-gutter-md py-16">
            <mat-icon class="text-[36px] text-light-on-surface-variant dark:text-dark-on-surface-variant" aria-hidden="true">
              dashboard_customize
            </mat-icon>
            <div class="flex flex-col gap-gutter-xs">
              <h2 class="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
                {{ searchQuery().trim() ? 'No matching dashboards' : 'No dashboards yet' }}
              </h2>
              <p class="text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {{
                  searchQuery().trim()
                    ? 'Adjust your search filter or create a new workspace connected to a dataset.'
                    : 'Create your first dashboard connected to a live PostgreSQL dataset.'
                }}
              </p>
            </div>
            <div class="flex items-center gap-gutter-sm">
              @if (searchQuery().trim()) {
                <button
                  type="button"
                  (click)="searchControl.setValue('')"
                  class="px-gutter-lg py-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container text-label-md uppercase tracking-wider cursor-pointer"
                >
                  Clear Filter
                </button>
              }
              <button
                type="button"
                (click)="openCreateModal()"
                [disabled]="workspace.availableDatasets().length === 0"
                class="px-gutter-lg py-gutter-sm rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary disabled:opacity-50 text-label-md uppercase tracking-wider cursor-pointer"
              >
                Create New
              </button>
            </div>
          </div>
        } @else {
          <section
            aria-label="Saved dashboards"
            class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-gutter-xl items-stretch"
          >
            @for (dash of filteredDashboards(); track dash.id) {
              <a
                [routerLink]="['/dashboard', dash.id]"
                class="h-full bg-light-surface-container-lowest dark:bg-dark-surface-container-low rounded mui-elevation-2 p-gutter-xl flex flex-col justify-between gap-gutter-lg hover:mui-elevation-4 transition-shadow duration-100 group"
              >
                <div class="flex flex-col gap-gutter-md">
                  <header class="flex items-start justify-between gap-gutter-md">
                    <div class="flex flex-col gap-gutter-xs min-w-0">
                      <h2 class="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface truncate">
                        {{ dash.title }}
                      </h2>
                    </div>
                    <mat-icon
                      class="text-light-on-surface-variant dark:text-dark-on-surface-variant group-hover:text-light-primary dark:group-hover:text-dark-primary text-[20px] shrink-0 transition-transform duration-100 group-hover:translate-x-0.5"
                      aria-hidden="true"
                    >
                      arrow_forward
                    </mat-icon>
                  </header>
                  <p class="text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {{ dash.description }}
                  </p>
                </div>

                <footer class="pt-gutter-md border-t border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                  <span>{{ dash.charts.length }} visualizations</span>
                  <span>{{ dash.updatedAt }}</span>
                </footer>
              </a>
            }
          </section>
        }
      </main>

      <!-- Create New Dashboard Modal -->
      @if (createModalOpen()) {
        <div
          class="fixed inset-0 z-50 flex items-center justify-center p-page-margin"
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-modal-title"
          aria-describedby="create-modal-desc"
          (keydown.escape)="closeCreateModal()"
        >
          <button
            type="button"
            tabindex="-1"
            aria-label="Close create dashboard dialog"
            (click)="closeCreateModal()"
            class="absolute inset-0 bg-light-on-surface/40 dark:bg-black/60 backdrop-blur-[1px] cursor-default"
          ></button>
          <div
            class="relative z-10 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-low mui-elevation-8 w-full max-w-md text-light-on-surface dark:text-dark-on-surface overflow-hidden"
          >
            <header class="flex items-start justify-between gap-gutter-md px-gutter-xl pt-gutter-xl pb-gutter-md">
              <div>
                <h2 id="create-modal-title" class="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
                  Create New Dashboard
                </h2>
                <p id="create-modal-desc" class="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Name your workspace and pick a live database.
                </p>
              </div>
              <button
                type="button"
                (click)="closeCreateModal()"
                aria-label="Close dialog"
                class="inline-flex items-center justify-center w-8 h-8 rounded-full text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container cursor-pointer"
              >
                <mat-icon class="text-[18px]" aria-hidden="true">close</mat-icon>
              </button>
            </header>

            <form [formGroup]="createForm" (ngSubmit)="submitCreateDashboard()" class="flex flex-col">
              <div class="px-gutter-xl py-gutter-md flex flex-col gap-gutter-lg">
                @if (createError()) {
                  <div class="p-gutter-sm rounded bg-light-error-container text-light-on-error-container text-body-sm font-mono">
                    {{ createError() }}
                  </div>
                }

                <fieldset class="rounded border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md pb-gutter-sm pt-0 focus-within:border-light-primary dark:focus-within:border-dark-primary">
                  <legend class="text-label-sm px-gutter-xs text-light-primary dark:text-dark-primary">Name</legend>
                  <input
                    type="text"
                    formControlName="name"
                    placeholder="e.g. Netflix Content Breakdown"
                    required
                    class="w-full border-0 bg-transparent p-0 text-body-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant/60 focus:ring-0 focus:outline-none"
                  />
                </fieldset>

                <fieldset class="rounded border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md pb-gutter-sm pt-0 focus-within:border-light-primary dark:focus-within:border-dark-primary">
                  <legend class="text-label-sm px-gutter-xs text-light-primary dark:text-dark-primary">Data Set</legend>
                  <select
                    formControlName="datasetId"
                    class="w-full border-0 bg-transparent p-0 text-body-md text-light-on-surface dark:text-dark-on-surface focus:ring-0 focus:outline-none"
                  >
                    @for (ds of workspace.availableDatasets(); track ds.id) {
                      <option [value]="ds.id" class="bg-light-surface-container-lowest dark:bg-dark-surface-container-low">
                        {{ ds.label }}
                      </option>
                    }
                  </select>
                </fieldset>
              </div>

              <footer class="flex items-center justify-end gap-gutter-sm px-gutter-xl py-gutter-lg">
                <button
                  type="button"
                  (click)="closeCreateModal()"
                  class="px-gutter-lg py-gutter-sm rounded text-light-primary dark:text-dark-primary hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container cursor-pointer"
                >
                  <span class="text-label-md uppercase tracking-wider">Cancel</span>
                </button>
                <button
                  type="submit"
                  [disabled]="createForm.invalid || creating()"
                  class="px-gutter-lg py-gutter-sm rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary mui-elevation-2 hover:bg-light-primary-container disabled:opacity-50 cursor-pointer"
                >
                  <span class="text-label-md uppercase tracking-wider">
                    {{ creating() ? 'Creating...' : 'Create Dashboard' }}
                  </span>
                </button>
              </footer>
            </form>
          </div>
        </div>
      }
    </div>
  `,
})
export class DashboardsHome {
  readonly workspace = inject(WorkspaceService);
  private readonly router = inject(Router);

  readonly searchControl = new FormControl<string>('', { nonNullable: true });
  readonly searchQuery = signal<string>('');
  readonly createModalOpen = signal<boolean>(false);
  readonly creating = signal<boolean>(false);
  readonly createError = signal<string | null>(null);

  readonly createForm = new FormGroup({
    name: new FormControl<string>('', { nonNullable: true, validators: [Validators.required] }),
    datasetId: new FormControl<string>('', {
      nonNullable: true,
      validators: [Validators.required],
    }),
  });

  readonly filteredDashboards = computed(() => {
    const query = this.searchQuery().trim().toLowerCase();
    const list = this.workspace.dashboards();
    if (!query) return list;
    return list.filter(
      (d) =>
        d.title.toLowerCase().includes(query) ||
        d.datasetId.toLowerCase().includes(query) ||
        d.description.toLowerCase().includes(query),
    );
  });

  constructor() {
    this.searchControl.valueChanges.subscribe((val) => {
      this.searchQuery.set(val);
    });
  }

  openCreateModal(): void {
    const defaultDataset = this.workspace.availableDatasets()[0]?.id ?? '';
    this.createError.set(null);
    this.createForm.reset({ name: '', datasetId: defaultDataset });
    this.createModalOpen.set(true);
  }

  closeCreateModal(): void {
    this.createModalOpen.set(false);
  }

  async submitCreateDashboard(): Promise<void> {
    if (this.createForm.invalid || this.creating()) return;
    this.creating.set(true);
    this.createError.set(null);
    try {
      const { name, datasetId } = this.createForm.getRawValue();
      const created = await this.workspace.createDashboardAsync(name, datasetId);
      this.createModalOpen.set(false);
      void this.router.navigate(['/dashboard', created.id]);
    } catch (err) {
      this.createError.set(
        err instanceof Error ? err.message : 'Failed to create dashboard.',
      );
    } finally {
      this.creating.set(false);
    }
  }
}
