import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TableChartComponent } from './table-chart';

describe('TableChartComponent', () => {
  let component: TableChartComponent;
  let fixture: ComponentFixture<TableChartComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TableChartComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(TableChartComponent);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
