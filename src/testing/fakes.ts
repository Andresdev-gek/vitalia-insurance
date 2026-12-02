import { Observable, Subject, of } from 'rxjs';
import { RequestsRepository, type RequestsPage, type RequestsQuery } from '../app/application/ports/requests.repository';
import { SessionRepository } from '../app/application/ports/session.repository';
import type { AuthorizationRequest } from '../app/domain/authorization-request';
import type { FilingCommand, FilingReceipt } from '../app/domain/filing';
import type { Session } from '../app/domain/session';

export function aRequest(overrides: Partial<AuthorizationRequest> = {}): AuthorizationRequest {
  return {
    id: 'AUT-2026-0000001',
    filedAt: '2026-11-18T08:41:10-05:00',
    deadline: '2026-11-18T14:41:10-05:00',
    priority: 'URGENT',
    status: 'IN_REVIEW',
    site: 'SEDE_NORTE',
    member: { documentType: 'CC', documentNumber: '52814377', name: 'Luz Marina Ramírez Ortiz' },
    service: { code: 'SRV-0412', name: 'Resonancia magnética de rodilla' },
    analyst: 'an.norte3',
    ...overrides,
  };
}

/** Builds a page of `count` requests with ids `${prefix}-<index>` placed at the right position of the result. */
export function aPage(page: number, total: number, prefix: string, extra: Partial<RequestsPage> = {}): RequestsPage {
  const first = (page - 1) * 100;
  const count = Math.max(0, Math.min(100, total - first));
  return {
    page,
    total,
    complete: true,
    sitesWithoutResponse: [],
    items: Array.from({ length: count }, (_, i) => aRequest({ id: `${prefix}-${first + i}` })),
    ...extra,
  };
}

/** In-memory adapter: each `list` call stays pending until the test answers it through `response`. */
export class FakeRequestsRepository extends RequestsRepository {
  readonly calls: { query: RequestsQuery; response: Subject<RequestsPage> }[] = [];
  fileImpl: (command: FilingCommand) => Observable<FilingReceipt> = () => of({ id: 'AUT-2026-0050001', filedAt: '2026-11-18T08:41:10-05:00', deadline: '2026-11-18T14:41:10-05:00' });
  readonly filed: FilingCommand[] = [];

  list(query: RequestsQuery) {
    const response = new Subject<RequestsPage>();
    this.calls.push({ query, response });
    return response.asObservable();
  }

  file(command: FilingCommand) {
    this.filed.push(command);
    return this.fileImpl(command);
  }

  /** Answers the call and completes it, like a finished HTTP request. */
  answer(callIndex: number, page: RequestsPage) {
    this.calls[callIndex].response.next(page);
    this.calls[callIndex].response.complete();
  }
}

export class FakeSessionRepository extends SessionRepository {
  session: Session = { username: 'coord.centro2', name: 'Marcela Torres', role: 'COORDINATOR', site: 'SEDE_NORTE', region: 'CENTRO', expiresAt: '2026-11-18T09:24:02-05:00' };
  current() {
    return of(this.session);
  }
}
