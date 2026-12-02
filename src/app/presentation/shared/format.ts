import { DestroyRef, inject, signal } from '@angular/core';
import type { Priority, RequestStatus } from '../../domain/authorization-request';

const dateTime = new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Bogota' });

const integer = new Intl.NumberFormat('es-CO');

export const formatNumber = (n: number) => integer.format(n);

export const formatDateTime = (iso: string) => dateTime.format(new Date(iso));

export const PRIORITY_LABEL: Record<Priority, string> = { URGENT: 'Urgente', PRIORITY: 'Prioritaria', SCHEDULED: 'Programada' };

export const STATUS_LABEL: Record<RequestStatus, string> = { REGISTERED: 'Radicada', IN_REVIEW: 'En estudio', PENDING_DOCUMENTS: 'Pendiente de soportes' };

/** SEDE_NORTE -> Sede Norte */
export const siteLabel = (site: string) => site.toLowerCase().split('_').map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');

/** A signal with the current time, refreshed every minute so "due soon" tags stay accurate. */
export function injectNow() {
  const now = signal(new Date());
  const timer = setInterval(() => now.set(new Date()), 60_000);
  inject(DestroyRef).onDestroy(() => clearInterval(timer));
  return now.asReadonly();
}
