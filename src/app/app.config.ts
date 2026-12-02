import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter } from '@angular/router';
import { RequestsRepository } from './application/ports/requests.repository';
import { SessionRepository } from './application/ports/session.repository';
import { routes } from './app.routes';
import { csrfInterceptor } from './infrastructure/csrf.interceptor';
import { HttpRequestsRepository } from './infrastructure/http-requests.repository';
import { HttpSessionRepository } from './infrastructure/http-session.repository';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
    provideHttpClient(withInterceptors([csrfInterceptor])),
    // Hexagonal wiring: ports (application layer) are bound to their HTTP adapters here and nowhere else.
    { provide: RequestsRepository, useClass: HttpRequestsRepository },
    { provide: SessionRepository, useClass: HttpSessionRepository },
  ],
};
