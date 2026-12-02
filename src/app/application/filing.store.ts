import { Injectable, computed, inject, signal } from '@angular/core';
import { ApiProblem, userMessage } from '../domain/api-problem';
import { EMPTY_DRAFT, toFilingCommand, validateFiling, type FilingDraft, type FilingErrors, type FilingField, type FilingReceipt } from '../domain/filing';
import { RequestsRepository } from './ports/requests.repository';

export type FilingStatus = 'editing' | 'submitting' | 'session-expired' | 'filed';

/**
 * Filing form state. The draft lives only in this signal (memory): it is never written to
 * storage or the URL, and it survives a session expiry so the analyst can log in again and resubmit.
 */
@Injectable()
export class FilingStore {
  private readonly repository = inject(RequestsRepository);
  private readonly touched = signal<ReadonlySet<FilingField>>(new Set());
  private readonly submitAttempted = signal(false);
  private readonly serverErrors = signal<FilingErrors>({});

  readonly draft = signal<FilingDraft>({ ...EMPTY_DRAFT });
  readonly status = signal<FilingStatus>('editing');
  readonly receipt = signal<FilingReceipt | null>(null);
  /** General failure that is not tied to a field (rate limit, outage...). */
  readonly failure = signal<string | null>(null);

  private readonly clientErrors = computed(() => validateFiling(this.draft()));

  /** Errors to show: server errors win; client errors appear after blur or after a submit attempt. */
  readonly errors = computed<FilingErrors>(() => {
    const client = this.clientErrors();
    const visible: FilingErrors = {};
    for (const field of Object.keys(client) as FilingField[]) {
      if (this.submitAttempted() || this.touched().has(field)) visible[field] = client[field];
    }
    return { ...visible, ...this.serverErrors() };
  });

  setField<K extends FilingField>(field: K, value: FilingDraft[K]) {
    this.draft.update((d) => ({ ...d, [field]: value }));
    this.serverErrors.update(({ [field]: _removed, ...rest }) => rest);
  }

  markTouched(field: FilingField) {
    this.touched.update((t) => new Set(t).add(field));
  }

  submit() {
    if (this.status() === 'submitting') return;
    this.submitAttempted.set(true);
    this.failure.set(null);
    if (Object.keys(this.clientErrors()).length > 0) return;

    this.status.set('submitting');
    this.repository.file(toFilingCommand(this.draft())).subscribe({
      next: (receipt) => {
        this.receipt.set(receipt);
        this.reset();
        this.status.set('filed');
      },
      error: (error) => this.fail(error),
    });
  }

  /** The analyst closed the session notice without retrying; the draft stays editable. */
  dismissSessionNotice() {
    if (this.status() === 'session-expired') this.status.set('editing');
  }

  /** Starts a new filing after a success. */
  startOver() {
    this.receipt.set(null);
    this.status.set('editing');
  }

  private fail(error: unknown) {
    if (error instanceof ApiProblem && error.type === 'SESSION_EXPIRED') {
      this.status.set('session-expired'); // the draft stays untouched
      return;
    }
    this.status.set('editing');
    if (error instanceof ApiProblem && error.type === 'VALIDATION' && error.fieldErrors.length > 0) {
      this.serverErrors.set(Object.fromEntries(error.fieldErrors.map((e) => [e.field, e.message])));
    }
    this.failure.set(userMessage(error));
  }

  private reset() {
    this.draft.set({ ...EMPTY_DRAFT });
    this.touched.set(new Set());
    this.submitAttempted.set(false);
    this.serverErrors.set({});
  }
}
