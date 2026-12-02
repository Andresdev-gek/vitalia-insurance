import { describe, expect, it } from 'vitest';
import { calculateDeadline, expiryOf } from '../../app/domain/authorization-request';

describe('Authorization request deadline', () => {
  const filedAt = new Date('2026-11-18T08:41:10-05:00');

  it.each([
    ['URGENT', '2026-11-18T14:41:10-05:00'],
    ['PRIORITY', '2026-11-20T08:41:10-05:00'],
    ['SCHEDULED', '2026-11-23T08:41:10-05:00'],
  ] as const)('gives a %s request its glossary response time', (priority, expected) => {
    // Act
    const deadline = calculateDeadline(filedAt, priority);

    // Assert
    expect(deadline.toISOString()).toBe(new Date(expected).toISOString());
  });
});

describe('Authorization request expiry', () => {
  // URGENT: 6 h, so "due soon" starts when 1.5 h are left.
  const request = { priority: 'URGENT', deadline: '2026-11-18T14:00:00-05:00' } as const;

  it('is OVERDUE once the deadline has passed', () => {
    // Arrange
    const now = new Date('2026-11-18T14:00:01-05:00');

    // Act
    const expiry = expiryOf(request, now);

    // Assert
    expect(expiry).toBe('OVERDUE');
  });

  it('is DUE_SOON when 25 % or less of the response time is left', () => {
    // Arrange
    const now = new Date('2026-11-18T12:30:00-05:00');

    // Act
    const expiry = expiryOf(request, now);

    // Assert
    expect(expiry).toBe('DUE_SOON');
  });

  it('is ON_TIME when more than 25 % of the response time is left', () => {
    // Arrange
    const now = new Date('2026-11-18T12:29:59-05:00');

    // Act
    const expiry = expiryOf(request, now);

    // Assert
    expect(expiry).toBe('ON_TIME');
  });
});
