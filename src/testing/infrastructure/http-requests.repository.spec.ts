import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ApiProblem } from '../../app/domain/api-problem';
import { toFilingCommand } from '../../app/domain/filing';
import { csrfInterceptor } from '../../app/infrastructure/csrf.interceptor';
import { HttpRequestsRepository } from '../../app/infrastructure/http-requests.repository';

const dto = {
  id: 'AUT-2026-0004812',
  radicado_en: '2026-11-18T08:41:10-05:00',
  fecha_limite: '2026-11-18T14:41:10-05:00',
  prioridad: 'URGENTE',
  estado: 'EN_ESTUDIO',
  sede: 'SEDE_NORTE',
  afiliado: { tipo_documento: 'CC', numero_documento: '52814377', nombre: 'Luz Marina Ramírez Ortiz' },
  servicio: { codigo: 'SRV-0412', nombre: 'Resonancia magnética de rodilla' },
  analista: 'an.norte3',
};

describe('HTTP requests adapter', () => {
  let http: HttpTestingController;
  let repository: HttpRequestsRepository;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [HttpRequestsRepository, provideHttpClient(withInterceptors([csrfInterceptor])), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    repository = TestBed.inject(HttpRequestsRepository);
  });
  afterEach(() => {
    http.verify();
    document.cookie = 'XSRF-TOKEN=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
  });

  it('translates the contract response into domain terms', () => {
    // Arrange
    let page: unknown;
    repository.list({ page: 1, pageSize: 100, text: 'ramirez' }).subscribe((p) => (page = p));

    // Act
    const req = http.expectOne((r) => r.url === '/api/v1/solicitudes');
    req.flush({ pagina: 1, tamano: 100, total: 1, completo: false, sedes_sin_respuesta: ['SEDE_SUR'], elementos: [dto] });

    // Assert
    expect(req.request.params.get('q')).toBe('ramirez');
    expect(req.request.params.get('orden')).toBe('fecha_limite');
    expect(page).toMatchObject({ total: 1, complete: false, sitesWithoutResponse: ['SEDE_SUR'], items: [{ priority: 'URGENT', status: 'IN_REVIEW', member: { name: 'Luz Marina Ramírez Ortiz' } }] });
  });

  it('does not send the q parameter when there is no search text', () => {
    // Act
    repository.list({ page: 2, pageSize: 100, text: '' }).subscribe();

    // Assert
    const req = http.expectOne((r) => r.url === '/api/v1/solicitudes');
    expect(req.request.params.has('q')).toBe(false);
    req.flush({ pagina: 2, tamano: 100, total: 0, completo: true, sedes_sin_respuesta: [], elementos: [] });
  });

  it('turns a 429 problem+json into an ApiProblem with the Retry-After seconds', () => {
    // Arrange
    let error: unknown;
    repository.list({ page: 1, pageSize: 100, text: '' }).subscribe({ error: (e) => (error = e) });

    // Act
    http.expectOne((r) => r.url === '/api/v1/solicitudes').flush({ tipo: 'LIMITE_PETICIONES', estado: 429 }, { status: 429, statusText: 'Too Many', headers: { 'Retry-After': '20' } });

    // Assert
    expect(error).toBeInstanceOf(ApiProblem);
    expect(error).toMatchObject({ type: 'RATE_LIMITED', retryAfterSeconds: 20 });
  });

  it('turns a network failure into an UNAVAILABLE problem', () => {
    // Arrange
    let error: unknown;
    repository.list({ page: 1, pageSize: 100, text: '' }).subscribe({ error: (e) => (error = e) });

    // Act
    http.expectOne((r) => r.url === '/api/v1/solicitudes').error(new ProgressEvent('error'));

    // Assert
    expect(error).toMatchObject({ type: 'UNAVAILABLE' });
  });

  it('sends the filing in contract format with the CSRF header read from the cookie', () => {
    // Arrange
    document.cookie = 'XSRF-TOKEN=abc123; path=/';
    repository
      .file(toFilingCommand({ documentType: 'CC', documentNumber: '52814377', serviceCode: 'SRV-0412', priority: 'URGENT', diagnosisCie10: 'm17.1', clinicalJustification: 'Dolor persistente de rodilla.', contactPhone: '3001234567' }))
      .subscribe();

    // Act
    const req = http.expectOne('/api/v1/solicitudes');
    req.flush({ id: 'AUT-2026-0050001', radicado_en: 'a', fecha_limite: 'b' }, { status: 201, statusText: 'Created' });

    // Assert
    expect(req.request.headers.get('X-CSRF-Token')).toBe('abc123');
    expect(req.request.body).toMatchObject({ afiliado: { tipo_documento: 'CC', numero_documento: '52814377' }, prioridad: 'URGENTE', diagnostico_cie10: 'M17.1' });
  });

  it('maps 422 field names from the contract to draft field names', () => {
    // Arrange
    let error: unknown;
    repository
      .file(toFilingCommand({ documentType: 'CC', documentNumber: '52814377', serviceCode: 'SRV-0412', priority: 'URGENT', diagnosisCie10: 'M17.1', clinicalJustification: 'Dolor persistente de rodilla.', contactPhone: '3001234567' }))
      .subscribe({ error: (e) => (error = e) });

    // Act
    http.expectOne('/api/v1/solicitudes').flush({ tipo: 'VALIDACION', errores: [{ campo: 'afiliado.numero_documento', mensaje: 'Inválido' }] }, { status: 422, statusText: 'Unprocessable' });

    // Assert
    expect(error).toMatchObject({ type: 'VALIDATION', fieldErrors: [{ field: 'documentNumber', message: 'Inválido' }] });
  });
});
