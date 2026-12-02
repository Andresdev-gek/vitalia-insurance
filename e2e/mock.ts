import type { APIRequestContext } from '@playwright/test';

/** Controls of the simulated back-end (see README, "Provocar cada respuesta simulada"). */
export const mock = {
  reset: (request: APIRequestContext) => request.post('/__mock/reset'),
  scenario: (request: APIRequestContext, patch: Record<string, unknown>) => request.post('/__mock/scenario', { data: patch }),
};
