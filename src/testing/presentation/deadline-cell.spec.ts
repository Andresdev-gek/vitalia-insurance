import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { DeadlineCell } from '../../app/presentation/molecules/deadline-cell';

describe('Deadline cell', () => {
  const urgent = { priority: 'URGENT', deadline: '2026-11-18T14:00:00-05:00' } as const;

  function render(now: string) {
    const fixture = TestBed.createComponent(DeadlineCell);
    fixture.componentRef.setInput('request', urgent);
    fixture.componentRef.setInput('now', new Date(now));
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('tags an overdue request with the text "Vencida"', () => {
    // Act
    const element = render('2026-11-18T14:30:00-05:00');

    // Assert
    expect(element.textContent).toContain('Vencida');
  });

  it('tags a request close to its deadline with the text "Por vencer"', () => {
    // Act
    const element = render('2026-11-18T13:00:00-05:00');

    // Assert
    expect(element.textContent).toContain('Por vencer');
  });

  it('shows no tag while the request has plenty of time', () => {
    // Act
    const element = render('2026-11-18T09:00:00-05:00');

    // Assert
    expect(element.querySelector('.badge')).toBeNull();
    expect(element.querySelector('time')?.getAttribute('datetime')).toBe(urgent.deadline);
  });
});
