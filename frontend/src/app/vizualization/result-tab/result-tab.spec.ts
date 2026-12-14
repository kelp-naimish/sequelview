import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHighcharts } from 'highcharts-angular';
import { ResultTab } from './result-tab';

describe('ResultTab', () => {
  let component: ResultTab;
  let fixture: ComponentFixture<ResultTab>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ResultTab],
      providers: [provideHighcharts()],
    }).compileComponents();

    fixture = TestBed.createComponent(ResultTab);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
