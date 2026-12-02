import { HttpInterceptorFn } from '@angular/common/http';

/** The gateway requires the XSRF-TOKEN cookie value in X-CSRF-Token on every non-GET request. */
export const csrfInterceptor: HttpInterceptorFn = (req, next) => {
  if (req.method === 'GET') return next(req);
  // Read at request time: a re-login in another tab rotates the cookie and this tab must pick it up.
  const token = document.cookie.split('; ').find((c) => c.startsWith('XSRF-TOKEN='))?.slice('XSRF-TOKEN='.length);
  return next(token ? req.clone({ setHeaders: { 'X-CSRF-Token': decodeURIComponent(token) } }) : req);
};
