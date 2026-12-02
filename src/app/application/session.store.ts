import { Injectable, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { catchError, of } from 'rxjs';
import { SessionRepository } from './ports/session.repository';

/** The signed-in user, for display. Authorization is enforced by the gateway, not here. */
@Injectable({ providedIn: 'root' })
export class SessionStore {
  readonly session = toSignal(inject(SessionRepository).current().pipe(catchError(() => of(null))), { initialValue: null });
}
