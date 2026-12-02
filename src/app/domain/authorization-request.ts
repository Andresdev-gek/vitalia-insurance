export const PRIORITIES = ['URGENT', 'PRIORITY', 'SCHEDULED'] as const;
export type Priority = (typeof PRIORITIES)[number];

export type RequestStatus = 'REGISTERED' | 'IN_REVIEW' | 'PENDING_DOCUMENTS';

export type DocumentType = 'CC' | 'TI' | 'RC' | 'CE' | 'PA';

export interface AuthorizationRequest {
  readonly id: string;
  readonly filedAt: string;
  readonly deadline: string;
  readonly priority: Priority;
  readonly status: RequestStatus;
  readonly site: string;
  readonly member: { readonly documentType: DocumentType; readonly documentNumber: string; readonly name: string };
  readonly service: { readonly code: string; readonly name: string };
  readonly analyst: string;
}

const HOUR_MS = 3_600_000;

/** Response time allowed per priority (glossary). SCHEDULED = 5 calendar days. */
export const RESPONSE_TIME_MS: Record<Priority, number> = {
  URGENT: 6 * HOUR_MS,
  PRIORITY: 48 * HOUR_MS,
  SCHEDULED: 5 * 24 * HOUR_MS,
};

/** Assumption S-01: a request is "due soon" when 25 % or less of its response time is left. */
export const DUE_SOON_FRACTION = 0.25;

export type Expiry = 'OVERDUE' | 'DUE_SOON' | 'ON_TIME';

export function calculateDeadline(filedAt: Date, priority: Priority): Date {
  return new Date(filedAt.getTime() + RESPONSE_TIME_MS[priority]);
}

export function expiryOf(request: Pick<AuthorizationRequest, 'deadline' | 'priority'>, now: Date): Expiry {
  const remaining = Date.parse(request.deadline) - now.getTime();
  if (remaining <= 0) return 'OVERDUE';
  return remaining <= RESPONSE_TIME_MS[request.priority] * DUE_SOON_FRACTION ? 'DUE_SOON' : 'ON_TIME';
}
