import type { Observable } from 'rxjs';
import type { AuthorizationRequest } from '../../domain/authorization-request';
import type { FilingCommand, FilingReceipt } from '../../domain/filing';

export interface RequestsQuery {
  readonly page: number;
  readonly pageSize: number;
  /** Text contained in the member name or document number. */
  readonly text: string;
}

export interface RequestsPage {
  readonly page: number;
  readonly total: number;
  /** False when some sites did not answer: total and items cover only the sites that did. */
  readonly complete: boolean;
  readonly sitesWithoutResponse: readonly string[];
  readonly items: readonly AuthorizationRequest[];
}

/** Port: open requests of the region (ordered by deadline) and filing of new ones. Errors arrive as ApiProblem. */
export abstract class RequestsRepository {
  abstract list(query: RequestsQuery): Observable<RequestsPage>;
  abstract file(command: FilingCommand): Observable<FilingReceipt>;
}
