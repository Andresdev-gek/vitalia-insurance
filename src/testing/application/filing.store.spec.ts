import { TestBed } from '@angular/core/testing';
import { Subject, of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it } from 'vitest';
import { ApiProblem } from '../../app/domain/api-problem';
import type { FilingDraft, FilingReceipt } from '../../app/domain/filing';
import { FakeRequestsRepository } from '../fakes';
import { FilingStore } from '../../app/application/filing.store';
import { RequestsRepository } from '../../app/application/ports/requests.repository';

const validDraft: FilingDraft = {
  documentType: 'CC',
  documentNumber: '52814377',
  serviceCode: 'SRV-0412',
  priority: 'URGENT',
  diagnosisCie10: 'M17.1',
  clinicalJustification: 'Dolor persistente de rodilla, requiere resonancia.',
  contactPhone: '3001234567',
};

describe('Filing a request', () => {
  let repository: FakeRequestsRepository;
  let store: FilingStore;

  const fill = (draft: FilingDraft) => (Object.keys(draft) as (keyof FilingDraft)[]).forEach((k) => store.setField(k, draft[k] as never));

  beforeEach(() => {
    repository = new FakeRequestsRepository();
    TestBed.configureTestingModule({ providers: [FilingStore, { provide: RequestsRepository, useValue: repository }] });
    store = TestBed.inject(FilingStore);
  });

  it('shows no errors before the analyst interacts', () => {
    // Assert
    expect(store.errors()).toEqual({});
  });

  it('shows the error of a field once it loses focus', () => {
    // Act
    store.markTouched('contactPhone');

    // Assert
    expect(Object.keys(store.errors())).toEqual(['contactPhone']);
  });

  it('shows every error and does not call the API when submitting an invalid draft', () => {
    // Act
    store.submit();

    // Assert
    expect(Object.keys(store.errors())).toHaveLength(7);
    expect(repository.filed).toHaveLength(0);
  });

  it('files a valid draft and keeps only the receipt, clearing the sensitive draft', () => {
    // Arrange
    fill(validDraft);

    // Act
    store.submit();

    // Assert
    expect(repository.filed[0].member.documentNumber).toBe('52814377');
    expect(store.status()).toBe('filed');
    expect(store.receipt()?.id).toBe('AUT-2026-0050001');
    expect(store.draft().documentNumber).toBe('');
    expect(store.draft().clinicalJustification).toBe('');
  });

  it('ignores a second submit while the first one is in flight', () => {
    // Arrange
    const pending = new Subject<FilingReceipt>();
    repository.fileImpl = () => pending;
    fill(validDraft);

    // Act
    store.submit();
    store.submit();

    // Assert
    expect(repository.filed).toHaveLength(1);
    expect(store.status()).toBe('submitting');
  });

  it('places 422 errors next to their field and clears one when that field is edited', () => {
    // Arrange
    repository.fileImpl = () => throwError(() => new ApiProblem('VALIDATION', 422, 'x', [{ field: 'documentNumber', message: 'No existe un afiliado con ese documento.' }]));
    fill(validDraft);

    // Act
    store.submit();
    const shown = store.errors().documentNumber;
    store.setField('documentNumber', '52814378');

    // Assert
    expect(shown).toBe('No existe un afiliado con ese documento.');
    expect(store.errors().documentNumber).toBeUndefined();
    expect(store.status()).toBe('editing');
  });

  it('keeps everything typed when the session expires and files it after a retry', () => {
    // Arrange
    repository.fileImpl = () => throwError(() => new ApiProblem('SESSION_EXPIRED', 401, 'x'));
    fill(validDraft);
    store.submit();
    const draftAfterExpiry = store.draft();
    repository.fileImpl = () => of({ id: 'AUT-2026-0050002', filedAt: 'a', deadline: 'b' });

    // Act
    store.submit();

    // Assert
    expect(draftAfterExpiry).toEqual(validDraft);
    expect(repository.filed).toHaveLength(2);
    expect(repository.filed[1]).toEqual(repository.filed[0]);
    expect(store.receipt()?.id).toBe('AUT-2026-0050002');
  });

  it('flags a session expiry so the form can offer to sign in again', () => {
    // Arrange
    repository.fileImpl = () => throwError(() => new ApiProblem('SESSION_EXPIRED', 401, 'x'));
    fill(validDraft);

    // Act
    store.submit();

    // Assert
    expect(store.status()).toBe('session-expired');
  });

  it('reports a general failure without losing the draft', () => {
    // Arrange
    repository.fileImpl = () => throwError(() => new ApiProblem('UNAVAILABLE', 503, 'x'));
    fill(validDraft);

    // Act
    store.submit();

    // Assert
    expect(store.failure()).toContain('no está disponible');
    expect(store.draft()).toEqual(validDraft);
  });
});
