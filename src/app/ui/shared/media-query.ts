import { DestroyRef, inject, signal } from '@angular/core';

/** A signal that follows a CSS media query (e.g. the breakpoint where the table layout starts). */
export function injectMediaQuery(query: string) {
  const list = window.matchMedia(query);
  const matches = signal(list.matches);
  const listener = (e: MediaQueryListEvent) => matches.set(e.matches);
  list.addEventListener('change', listener);
  inject(DestroyRef).onDestroy(() => list.removeEventListener('change', listener));
  return matches.asReadonly();
}
