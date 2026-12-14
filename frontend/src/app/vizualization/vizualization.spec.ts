import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHighcharts } from 'highcharts-angular';
import { Vizualization } from './vizualization';

describe('Vizualization', () => {
  let component: Vizualization;
  let fixture: ComponentFixture<Vizualization>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Vizualization],
      providers: [provideHighcharts()],
    }).compileComponents();

    fixture = TestBed.createComponent(Vizualization);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
