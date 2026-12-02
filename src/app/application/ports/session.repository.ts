import type { Observable } from 'rxjs';
import type { Session } from '../../domain/session';

/** Port: the authenticated user. The gateway owns authentication; the app never sees tokens. */
export abstract class SessionRepository {
  abstract current(): Observable<Session>;
}
