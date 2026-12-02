import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { map } from 'rxjs';
import type { AuthorizationRequest, DocumentType, Priority, RequestStatus } from '../domain/authorization-request';
import type { FilingCommand, FilingReceipt } from '../domain/filing';
import { RequestsRepository, type RequestsPage, type RequestsQuery } from '../application/ports/requests.repository';
import { mapProblem } from './problem-mapper';

/** Wire format of the contract (CONTEXT.md §4.2). Kept private to this adapter. */
interface RequestDto {
  id: string;
  radicado_en: string;
  fecha_limite: string;
  prioridad: 'URGENTE' | 'PRIORITARIA' | 'PROGRAMADA';
  estado: 'RADICADA' | 'EN_ESTUDIO' | 'PENDIENTE_SOPORTES';
  sede: string;
  afiliado: { tipo_documento: DocumentType; numero_documento: string; nombre: string };
  servicio: { codigo: string; nombre: string };
  analista: string;
}

const PRIORITY: Record<RequestDto['prioridad'], Priority> = { URGENTE: 'URGENT', PRIORITARIA: 'PRIORITY', PROGRAMADA: 'SCHEDULED' };
const PRIORITY_TO_DTO: Record<Priority, RequestDto['prioridad']> = { URGENT: 'URGENTE', PRIORITY: 'PRIORITARIA', SCHEDULED: 'PROGRAMADA' };
const STATUS: Record<RequestDto['estado'], RequestStatus> = { RADICADA: 'REGISTERED', EN_ESTUDIO: 'IN_REVIEW', PENDIENTE_SOPORTES: 'PENDING_DOCUMENTS' };

const toRequest = (d: RequestDto): AuthorizationRequest => ({
  id: d.id,
  filedAt: d.radicado_en,
  deadline: d.fecha_limite,
  priority: PRIORITY[d.prioridad],
  status: STATUS[d.estado],
  site: d.sede,
  member: { documentType: d.afiliado.tipo_documento, documentNumber: d.afiliado.numero_documento, name: d.afiliado.nombre },
  service: { code: d.servicio.codigo, name: d.servicio.nombre },
  analyst: d.analista,
});

@Injectable()
export class HttpRequestsRepository extends RequestsRepository {
  private readonly http = inject(HttpClient);

  list(query: RequestsQuery) {
    let params = new HttpParams().set('pagina', query.page).set('tamano', query.pageSize).set('orden', 'fecha_limite');
    if (query.text) params = params.set('q', query.text);
    return this.http
      .get<{ pagina: number; total: number; completo: boolean; sedes_sin_respuesta: string[]; elementos: RequestDto[] }>('/api/v1/solicitudes', { params })
      .pipe(
        map((r): RequestsPage => ({ page: r.pagina, total: r.total, complete: r.completo, sitesWithoutResponse: r.sedes_sin_respuesta, items: r.elementos.map(toRequest) })),
        mapProblem(),
      );
  }

  file(c: FilingCommand) {
    const body = {
      afiliado: { tipo_documento: c.member.documentType, numero_documento: c.member.documentNumber },
      servicio_codigo: c.serviceCode,
      prioridad: PRIORITY_TO_DTO[c.priority],
      diagnostico_cie10: c.diagnosisCie10,
      justificacion_clinica: c.clinicalJustification,
      telefono_contacto: c.contactPhone,
    };
    return this.http.post<{ id: string; radicado_en: string; fecha_limite: string }>('/api/v1/solicitudes', body).pipe(
      map((r): FilingReceipt => ({ id: r.id, filedAt: r.radicado_en, deadline: r.fecha_limite })),
      mapProblem(),
    );
  }
}
