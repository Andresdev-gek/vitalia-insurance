import { Component, effect, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { SessionStore } from './application/session.store';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './app.html',
})
export class App {
  protected readonly session = inject(SessionStore).session;
  protected readonly highContrast = signal(false);

  constructor() {
    effect(() => document.documentElement.setAttribute('data-theme', this.highContrast() ? 'contraste' : 'light'));
    // SPA navigation does not move focus by itself: send it to the page content (WCAG 2.4.3).
    inject(Router).events.pipe(filter((e) => e instanceof NavigationEnd)).subscribe(() => document.getElementById('main')?.focus());
  }
}
