import { ComponentFixture, TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { RequestsRepository } from '../../app/application/ports/requests.repository';
import { ApiProblem } from '../../app/domain/api-problem';
import { InboxPage } from '../../app/presentation/pages/inbox-page';
import { FakeRequestsRepository, aPage } from '../fakes';

describe('Inbox page states', () => {
  let repository: FakeRequestsRepository;
  let fixture: ComponentFixture<InboxPage>;
  const html = () => fixture.nativeElement as HTMLElement;
  const refresh = () => {
    TestBed.tick();
    fixture.detectChanges();
  };

  beforeEach(() => {
    repository = new FakeRequestsRepository();
    TestBed.configureTestingModule({ providers: [{ provide: RequestsRepository, useValue: repository }] });
    fixture = TestBed.createComponent(InboxPage);
    refresh();
  });

  it('announces that it is searching while the first page loads', () => {
    // Assert
    expect(html().querySelector('[role="status"]')?.textContent).toContain('Buscando solicitudes');
  });

  it('shows the empty state with the searched text when nothing matches', () => {
    // Act
    repository.answer(0, aPage(1, 0, 'NONE'));
    refresh();

    // Assert
    expect(html().textContent).toContain('No hay solicitudes para mostrar');
    expect(html().textContent).toContain('La regional no tiene solicitudes abiertas');
  });

  it('shows a blocking error with a retry button when the first page fails', () => {
    // Act
    repository.calls[0].response.error(new ApiProblem('UNAVAILABLE', 503, 'x'));
    refresh();

    // Assert
    expect(html().querySelector('[role="alert"]')?.textContent).toContain('no está disponible');
    expect([...html().querySelectorAll('button')].some((b) => b.textContent?.includes('Reintentar'))).toBe(true);
  });

  it('offers the sign-in link when the session expired', () => {
    // Act
    repository.calls[0].response.error(new ApiProblem('SESSION_EXPIRED', 401, 'x'));
    refresh();

    // Assert
    expect(html().querySelector('a[href="/ingresar"]')).not.toBeNull();
  });

  it('warns which sites did not answer when the result is partial', () => {
    // Act
    repository.answer(0, aPage(1, 0, 'X', { complete: false, sitesWithoutResponse: ['SEDE_SUR'] }));
    refresh();

    // Assert
    expect(html().textContent).toContain('Resultados parciales');
    expect(html().textContent).toContain('Sede Sur');
  });

  it('labels the search field and links its help text', () => {
    // Assert
    const input = html().querySelector('input[type="search"]')!;
    expect(input.closest('label')?.textContent).toContain('Buscar por afiliado');
    expect(html().querySelector(`#${input.getAttribute('aria-describedby')}`)).not.toBeNull();
  });
});
