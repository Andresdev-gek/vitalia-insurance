import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { map } from 'rxjs';
import { SessionRepository } from '../application/ports/session.repository';
import type { Session } from '../domain/session';
import { mapProblem } from './problem-mapper';

@Injectable()
export class HttpSessionRepository extends SessionRepository {
  private readonly http = inject(HttpClient);

  current() {
    return this.http.get<{ usuario: string; nombre: string; rol: 'COORDINADOR' | 'ANALISTA'; sede: string; regional: string; expira_en: string }>('/api/v1/sesion').pipe(
      map((s): Session => ({ username: s.usuario, name: s.nombre, role: s.rol === 'COORDINADOR' ? 'COORDINATOR' : 'ANALYST', site: s.sede, region: s.regional, expiresAt: s.expira_en })),
      mapProblem(),
    );
  }
}
