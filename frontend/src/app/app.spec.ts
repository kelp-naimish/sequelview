import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter([])],
    })
      .compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('should render the application header', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.brand')?.textContent).toContain('SequelView');
  });

  it('should apply theme changes globally', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const wasDark = fixture.componentInstance.theme.isDark();

    fixture.nativeElement.querySelector('.icon-button').click();

    expect(fixture.componentInstance.theme.isDark()).toBe(!wasDark);
    expect(document.documentElement.classList.contains('light-theme')).toBe(wasDark);
  });
});
