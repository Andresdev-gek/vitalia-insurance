export type ProblemType =
  | 'SESSION_EXPIRED'
  | 'INVALID_CSRF'
  | 'VALIDATION'
  | 'RATE_LIMITED'
  | 'UNAVAILABLE'
  | 'UNKNOWN';

export interface FieldError {
  readonly field: string;
  readonly message: string;
}

/** Back-end business or transport error, already translated into domain language. */
export class ApiProblem extends Error {
  constructor(
    readonly type: ProblemType,
    readonly status: number,
    message: string,
    readonly fieldErrors: readonly FieldError[] = [],
    readonly retryAfterSeconds?: number,
  ) {
    super(message);
  }
}

/** Safe user-facing message: never includes member data or technical detail. */
export function userMessage(error: unknown): string {
  if (!(error instanceof ApiProblem)) return 'Ocurrió un error inesperado. Intenta de nuevo.';
  switch (error.type) {
    case 'SESSION_EXPIRED':
      return 'Tu sesión expiró. Inicia sesión de nuevo para continuar.';
    case 'RATE_LIMITED':
      return `Hiciste demasiadas consultas seguidas. Espera ${error.retryAfterSeconds ?? 'unos'} segundos e intenta de nuevo.`;
    case 'UNAVAILABLE':
      return 'El servicio no está disponible en este momento. Intenta de nuevo en unos minutos.';
    case 'INVALID_CSRF':
      return 'No se pudo validar la solicitud. Recarga la página e intenta de nuevo.';
    case 'VALIDATION':
      return 'Revisa los datos marcados.';
    default:
      return 'Ocurrió un error inesperado. Intenta de nuevo.';
  }
}
