import { Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { BehaviorSubject, EMPTY, Subject, catchError, concat, debounceTime, distinctUntilChanged, filter, finalize, from, map, merge, mergeMap, of, switchMap, tap } from 'rxjs';
import { ApiProblem } from '../domain/api-problem';
import type { AuthorizationRequest } from '../domain/authorization-request';
import { RequestsRepository, type RequestsPage } from './ports/requests.repository';

export const PAGE_SIZE = 100;
export const SEARCH_DEBOUNCE_MS = 300;
/** Below this length a search scans most rows of the 5 sites (INC-2291) and returns noise. */
export const MIN_SEARCH_LENGTH = 3;
const RANGE_DEBOUNCE_MS = 120;
const MAX_CONCURRENT_PAGES = 2;

export interface InboxState {
  readonly status: 'loading' | 'ready' | 'error';
  /** The query the rows below belong to. Rows and query always change together. */
  readonly query: string;
  readonly total: number;
  /** One slot per request in the result; `undefined` until its page arrives. */
  readonly rows: readonly (AuthorizationRequest | undefined)[];
  readonly complete: boolean;
  readonly sitesWithoutResponse: readonly string[];
  /** Blocking: the first page of the query failed. */
  readonly error: ApiProblem | null;
  /** Non-blocking: a later page failed; loaded rows stay usable. */
  readonly pageError: ApiProblem | null;
}

const INITIAL: InboxState = { status: 'loading', query: '', total: 0, rows: [], complete: true, sitesWithoutResponse: [], error: null, pageError: null };

export const normalizeQuery = (text: string) => (text.trim().length >= MIN_SEARCH_LENGTH ? text.trim() : '');

/**
 * Inbox of open requests. Every query change starts a new "generation": switchMap unsubscribes the
 * previous one, so a late response of an old query can never overwrite the rows of the current one.
 */
@Injectable()
export class InboxStore {
  private readonly repository = inject(RequestsRepository);
  private readonly stateSignal = signal<InboxState>(INITIAL);
  private readonly range$ = new BehaviorSubject({ start: 0, end: 0 });
  private readonly retry$ = new Subject<void>();
  private readonly loadedPages = new Set<number>();
  private readonly inflightPages = new Set<number>();

  readonly text = signal('');
  readonly state = this.stateSignal.asReadonly();
  readonly isEmpty = computed(() => this.state().status === 'ready' && this.state().total === 0);

  constructor() {
    const typed$ = toObservable(this.text).pipe(
      map(normalizeQuery),
      debounceTime(SEARCH_DEBOUNCE_MS),
      distinctUntilChanged(),
      filter((query) => query !== this.state().query),
    );
    merge(of(''), typed$, this.retry$.pipe(map(() => normalizeQuery(this.text()))))
      .pipe(
        switchMap((query) => this.generation(query)),
        takeUntilDestroyed(),
      )
      .subscribe();
  }

  setText(text: string) {
    this.text.set(text);
  }

  /** Reloads the current query from page 1 after a blocking error. */
  retry() {
    this.retry$.next();
  }

  /** Retries pages that failed while scrolling. */
  retryPages() {
    this.stateSignal.update((s) => ({ ...s, pageError: null }));
    this.range$.next(this.range$.value);
  }

  /** The table reports the rows near the viewport; the store fetches the missing pages. */
  loadRange(start: number, end: number) {
    const { start: current, end: currentEnd } = this.range$.value;
    if (start !== current || end !== currentEnd) this.range$.next({ start, end });
  }

  private generation(query: string) {
    this.loadedPages.clear();
    this.inflightPages.clear();
    this.stateSignal.set({ ...INITIAL, query });
    return concat(
      this.fetchPage(query, 1),
      this.range$.pipe(
        debounceTime(RANGE_DEBOUNCE_MS),
        switchMap(({ start, end }) => from(this.pagesFor(start, end)).pipe(mergeMap((page) => this.fetchPage(query, page), MAX_CONCURRENT_PAGES))),
      ),
    );
  }

  private pagesFor(start: number, end: number): number[] {
    const last = Math.max(1, Math.ceil(this.state().total / PAGE_SIZE));
    const first = Math.floor(start / PAGE_SIZE) + 1;
    const pages: number[] = [];
    for (let page = first; page <= Math.min(Math.floor(end / PAGE_SIZE) + 1, last); page++) pages.push(page);
    return pages;
  }

  private fetchPage(query: string, page: number) {
    if (this.loadedPages.has(page) || this.inflightPages.has(page)) return EMPTY;
    this.inflightPages.add(page);
    return this.repository.list({ page, pageSize: PAGE_SIZE, text: query }).pipe(
      tap((result) => this.apply(result)),
      catchError((error) => {
        const problem = error instanceof ApiProblem ? error : new ApiProblem('UNKNOWN', 0, 'Unknown error');
        this.stateSignal.update((s) => (page === 1 ? { ...s, status: 'error', error: problem } : { ...s, pageError: problem }));
        return EMPTY;
      }),
      finalize(() => this.inflightPages.delete(page)),
    );
  }

  // shortcut: loaded pages are never evicted (50k rows are ~35 MB), add LRU eviction if memory budgets tighten.
  private apply(result: RequestsPage) {
    this.loadedPages.add(result.page);
    this.stateSignal.update((s) => {
      const rows = result.page === 1 || s.rows.length !== result.total ? new Array<AuthorizationRequest | undefined>(result.total) : s.rows.slice();
      if (rows !== s.rows) s.rows.forEach((row, i) => i < rows.length && (rows[i] = row));
      rows.splice((result.page - 1) * PAGE_SIZE, result.items.length, ...result.items);
      return { ...s, status: 'ready', total: result.total, rows, complete: result.complete, sitesWithoutResponse: result.sitesWithoutResponse };
    });
  }
}
