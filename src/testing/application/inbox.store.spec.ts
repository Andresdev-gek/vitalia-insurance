import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiProblem } from '../../app/domain/api-problem';
import { FakeRequestsRepository, aPage } from '../fakes';
import { InboxStore, SEARCH_DEBOUNCE_MS } from '../../app/application/inbox.store';
import { RequestsRepository } from '../../app/application/ports/requests.repository';

describe('Inbox of open requests', () => {
  let repository: FakeRequestsRepository;
  let store: InboxStore;

  const settle = (ms = 0) => {
    TestBed.tick();
    vi.advanceTimersByTime(ms);
    TestBed.tick();
  };
  const typeAndWait = (text: string) => {
    store.setText(text);
    settle(SEARCH_DEBOUNCE_MS);
  };

  beforeEach(() => {
    vi.useFakeTimers();
    repository = new FakeRequestsRepository();
    TestBed.configureTestingModule({ providers: [InboxStore, { provide: RequestsRepository, useValue: repository }] });
    store = TestBed.inject(InboxStore);
    settle();
  });
  afterEach(() => vi.useRealTimers());

  it('requests the first page ordered by deadline as soon as it is created', () => {
    // Assert
    expect(repository.calls).toHaveLength(1);
    expect(repository.calls[0].query).toEqual({ page: 1, pageSize: 100, text: '' });
    expect(store.state().status).toBe('loading');
  });

  it('reserves one slot per request of the result and fills the first page', () => {
    // Act
    repository.answer(0, aPage(1, 50_000, 'ALL'));

    // Assert
    const state = store.state();
    expect(state.status).toBe('ready');
    expect(state.total).toBe(50_000);
    expect(state.rows).toHaveLength(50_000);
    expect(state.rows[0]?.id).toBe('ALL-0');
    expect(state.rows[100]).toBeUndefined();
  });

  it('reports an empty result when nothing matches', () => {
    // Act
    repository.answer(0, aPage(1, 0, 'NONE'));

    // Assert
    expect(store.isEmpty()).toBe(true);
  });

  it('does not search with fewer than three characters', () => {
    // Arrange
    repository.answer(0, aPage(1, 100, 'ALL'));

    // Act
    typeAndWait('ra');

    // Assert
    expect(repository.calls).toHaveLength(1);
  });

  it('waits for the user to stop typing before searching (one request per burst)', () => {
    // Arrange
    repository.answer(0, aPage(1, 100, 'ALL'));

    // Act
    for (const text of ['ram', 'rami', 'ramir', 'ramire', 'ramirez']) {
      store.setText(text);
      settle(100);
    }
    settle(SEARCH_DEBOUNCE_MS);

    // Assert
    expect(repository.calls.map((c) => c.query.text)).toEqual(['', 'ramirez']);
  });

  // INC-2291: the response of an older query arrived last and replaced the rows of the newest one.
  it('ignores the late response of an older query (INC-2291)', () => {
    // Arrange
    repository.answer(0, aPage(1, 100, 'ALL'));
    typeAndWait('ram');
    typeAndWait('ramirez');
    const [ram, ramirez] = [repository.calls[1], repository.calls[2]];

    // Act: the newest answers first, the oldest arrives afterwards
    ramirez.response.next(aPage(1, 37, 'RAMIREZ'));
    ram.response.next(aPage(1, 1932, 'RAM'));

    // Assert
    const state = store.state();
    expect(state.query).toBe('ramirez');
    expect(state.total).toBe(37);
    expect(state.rows[0]?.id).toBe('RAMIREZ-0');
  });

  it('cancels the pending request of the previous query', () => {
    // Arrange
    repository.answer(0, aPage(1, 100, 'ALL'));
    typeAndWait('ram');

    // Act
    typeAndWait('ramirez');

    // Assert
    expect(repository.calls[1].response.observed).toBe(false);
  });

  it('hides the rows of the previous query while the new one loads', () => {
    // Arrange
    repository.answer(0, aPage(1, 100, 'ALL'));

    // Act
    typeAndWait('ramirez');

    // Assert
    expect(store.state().status).toBe('loading');
    expect(store.state().rows).toHaveLength(0);
  });

  it('fetches the pages the viewport needs and never the same page twice', () => {
    // Arrange
    repository.answer(0, aPage(1, 1000, 'ALL'));

    // Act
    store.loadRange(250, 270);
    settle(200);
    store.loadRange(250, 270);
    settle(200);

    // Assert
    expect(repository.calls.map((c) => c.query.page)).toEqual([1, 3]);
  });

  it('keeps the loaded rows and reports a non-blocking error when a later page fails', () => {
    // Arrange
    repository.answer(0, aPage(1, 1000, 'ALL'));
    store.loadRange(250, 270);
    settle(200);

    // Act
    repository.calls[1].response.error(new ApiProblem('RATE_LIMITED', 429, 'x', [], 20));

    // Assert
    const state = store.state();
    expect(state.status).toBe('ready');
    expect(state.pageError?.type).toBe('RATE_LIMITED');
    expect(state.rows[0]?.id).toBe('ALL-0');
  });

  it('shows a blocking error when the first page fails and recovers on retry', () => {
    // Arrange
    repository.calls[0].response.error(new ApiProblem('UNAVAILABLE', 503, 'x'));
    expect(store.state().status).toBe('error');

    // Act
    store.retry();
    settle();
    repository.answer(1, aPage(1, 10, 'ALL'));

    // Assert
    expect(store.state().status).toBe('ready');
    expect(store.state().error).toBeNull();
  });

  it('flags a partial result and names the sites that did not answer', () => {
    // Act
    repository.answer(0, aPage(1, 40_000, 'ALL', { complete: false, sitesWithoutResponse: ['SEDE_SUR'] }));

    // Assert
    expect(store.state().complete).toBe(false);
    expect(store.state().sitesWithoutResponse).toEqual(['SEDE_SUR']);
  });
});
