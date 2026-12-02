import { HttpErrorResponse } from '@angular/common/http';
import { MonoTypeOperatorFunction, catchError, throwError } from 'rxjs';
import { ApiProblem, type ProblemType } from '../domain/api-problem';

const TYPES: Record<string, ProblemType> = {
  SESION_EXPIRADA: 'SESSION_EXPIRED',
  CSRF_INVALIDO: 'INVALID_CSRF',
  VALIDACION: 'VALIDATION',
  LIMITE_PETICIONES: 'RATE_LIMITED',
  NO_DISPONIBLE: 'UNAVAILABLE',
};

/** API field names (contract) to filing draft field names. */
const FIELDS: Record<string, string> = {
  'afiliado.tipo_documento': 'documentType',
  'afiliado.numero_documento': 'documentNumber',
  servicio_codigo: 'serviceCode',
  prioridad: 'priority',
  diagnostico_cie10: 'diagnosisCie10',
  justificacion_clinica: 'clinicalJustification',
  telefono_contacto: 'contactPhone',
};

/** Translates application/problem+json (or a network failure) into an ApiProblem. Never keeps the raw body. */
export function toApiProblem(error: unknown): ApiProblem {
  if (!(error instanceof HttpErrorResponse)) return new ApiProblem('UNKNOWN', 0, 'Unknown error');
  const body = error.error as { tipo?: string; detalle?: string; errores?: { campo: string; mensaje: string }[] } | null;
  const type = (body?.tipo && TYPES[body.tipo]) || (error.status === 0 ? 'UNAVAILABLE' : 'UNKNOWN');
  const retryAfter = Number(error.headers?.get('Retry-After')) || undefined;
  const fieldErrors = (body?.errores ?? []).map((e) => ({ field: FIELDS[e.campo] ?? e.campo, message: e.mensaje }));
  return new ApiProblem(type, error.status, type, fieldErrors, retryAfter);
}

export const mapProblem = <T>(): MonoTypeOperatorFunction<T> => catchError((e) => throwError(() => toApiProblem(e)));
