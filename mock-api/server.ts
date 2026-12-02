// Simulated Vitalia back-end (contract: CONTEXT.md §4.2). Run with `npm run mock-api`.
// Zero dependencies: Node >= 22.18 runs TypeScript natively.
import { randomBytes, randomUUID } from 'node:crypto';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { CATALOG, Dataset, SITES, toBogotaIso } from './dataset.ts';

const PORT = Number(process.env['MOCK_PORT'] ?? 3000);
const SESSION_IDLE_MS = 10 * 60_000;
const PLAZO_MS: Record<string, number> = { URGENTE: 6 * 3_600_000, PRIORITARIA: 48 * 3_600_000, PROGRAMADA: 5 * 86_400_000 };

type ProblemType = 'SESION_EXPIRADA' | 'CSRF_INVALIDO' | 'VALIDACION' | 'LIMITE_PETICIONES' | 'NO_DISPONIBLE';
const STATUS: Record<ProblemType, number> = { SESION_EXPIRADA: 401, CSRF_INVALIDO: 403, VALIDACION: 422, LIMITE_PETICIONES: 429, NO_DISPONIBLE: 503 };

interface Scenario {
  latencyMs: number;
  /** Short queries answer slower, like the INC-2291 trace (forces out-of-order responses). */
  raceByQueryLength: boolean;
  sitesWithoutResponse: string[];
  forceError: { type: ProblemType; times: number } | null;
  role: 'COORDINADOR' | 'ANALISTA';
  /** The real gateway allows 30 per user per minute (CONTEXT.md §4.2). */
  rateLimitPerMinute: number;
}

const defaults = (): Scenario => ({
  latencyMs: Number(process.env['MOCK_LATENCY_MS'] ?? 300),
  raceByQueryLength: false,
  sitesWithoutResponse: [],
  forceError: null,
  role: 'COORDINADOR',
  rateLimitPerMinute: 30,
});

let scenario = defaults();
let sessionValid = true;
let lastActivity = Date.now();
let xsrfToken = randomBytes(16).toString('hex');
let requestTimes: number[] = [];
let sequence = 48_000;
const dataset = new Dataset();

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function send(res: ServerResponse, status: number, body: unknown, headers: Record<string, string> = {}) {
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'Set-Cookie': `XSRF-TOKEN=${xsrfToken}; Path=/; SameSite=Strict`, ...headers });
  res.end(JSON.stringify(body));
}

function problem(res: ServerResponse, type: ProblemType, detail: string, errors?: { campo: string; mensaje: string }[], headers: Record<string, string> = {}) {
  const body = { tipo: type, titulo: type, estado: STATUS[type], detalle: detail, ...(errors && { errores: errors }) };
  send(res, STATUS[type], body, { 'Content-Type': 'application/problem+json', ...headers });
}

async function readJson(req: IncomingMessage): Promise<any> {
  let raw = '';
  for await (const chunk of req) raw += chunk;
  try {
    return raw ? JSON.parse(raw) : {};
  } catch {
    return null;
  }
}

const cookieOf = (req: IncomingMessage, name: string) => req.headers.cookie?.split(/;\s*/).find((c) => c.startsWith(`${name}=`))?.slice(name.length + 1);

/** Gateway behavior shared by every /api/v1 route. Returns false when it already answered. */
function gateway(req: IncomingMessage, res: ServerResponse, forceable: boolean): boolean {
  const now = Date.now();
  if (forceable && scenario.forceError && scenario.forceError.times > 0) {
    const { type } = scenario.forceError;
    scenario.forceError.times--;
    if (type === 'SESION_EXPIRADA') sessionValid = false;
    const retry = type === 'LIMITE_PETICIONES' ? { 'Retry-After': '20' } : {};
    const errors = type === 'VALIDACION' ? [
      { campo: 'afiliado.numero_documento', mensaje: 'No existe un afiliado con ese documento.' },
      { campo: 'servicio_codigo', mensaje: 'El servicio no está cubierto por la póliza del afiliado.' },
    ] : undefined;
    problem(res, type, `Error simulado: ${type}`, errors, retry);
    return false;
  }
  if (!sessionValid || now - lastActivity > SESSION_IDLE_MS) {
    sessionValid = false;
    problem(res, 'SESION_EXPIRADA', 'La sesión expiró.');
    return false;
  }
  if (req.method !== 'GET' && (!cookieOf(req, 'XSRF-TOKEN') || req.headers['x-csrf-token'] !== xsrfToken)) {
    problem(res, 'CSRF_INVALIDO', 'Token CSRF ausente o inválido.');
    return false;
  }
  requestTimes = requestTimes.filter((t) => now - t < 60_000);
  if (requestTimes.length >= scenario.rateLimitPerMinute) {
    problem(res, 'LIMITE_PETICIONES', 'Más de 30 peticiones por minuto.', undefined, { 'Retry-After': String(Math.ceil((60_000 - (now - requestTimes[0])) / 1000)) });
    return false;
  }
  requestTimes.push(now);
  lastActivity = now;
  return true;
}

function validate(body: any) {
  const errors: { campo: string; mensaje: string }[] = [];
  const doc = String(body?.afiliado?.numero_documento ?? '');
  const formats: Record<string, RegExp> = { CC: /^\d{6,10}$/, TI: /^\d{10,11}$/, RC: /^\d{10,11}$/, CE: /^\d{6,7}$/, PA: /^[A-Za-z0-9]{5,12}$/ };
  if (!formats[body?.afiliado?.tipo_documento]?.test(doc)) errors.push({ campo: 'afiliado.numero_documento', mensaje: 'Documento inválido para el tipo indicado.' });
  if (!CATALOG.some(([code]) => code === body?.servicio_codigo)) errors.push({ campo: 'servicio_codigo', mensaje: 'Servicio desconocido.' });
  if (!(body?.prioridad in PLAZO_MS)) errors.push({ campo: 'prioridad', mensaje: 'Prioridad inválida.' });
  if (!/^[A-Za-z]\d{2}(\.\d)?$/.test(String(body?.diagnostico_cie10 ?? ''))) errors.push({ campo: 'diagnostico_cie10', mensaje: 'Código CIE-10 inválido.' });
  const length = String(body?.justificacion_clinica ?? '').length;
  if (length < 20 || length > 2000) errors.push({ campo: 'justificacion_clinica', mensaje: 'Debe tener entre 20 y 2000 caracteres.' });
  if (!/^\d{10}$/.test(String(body?.telefono_contacto ?? ''))) errors.push({ campo: 'telefono_contacto', mensaje: 'Debe tener 10 dígitos.' });
  return errors;
}

async function handleApi(req: IncomingMessage, res: ServerResponse, url: URL) {
  if (!gateway(req, res, url.pathname.endsWith('/solicitudes'))) return;
  const q = url.searchParams.get('q') ?? '';
  await sleep(scenario.latencyMs + (scenario.raceByQueryLength ? Math.max(0, 8 - q.length) * 500 : 0));
  const path = url.pathname.replace('/api/v1', '');

  if (req.method === 'GET' && path === '/sesion') {
    return send(res, 200, { usuario: 'coord.centro2', nombre: 'Marcela Torres', rol: scenario.role, sede: 'SEDE_NORTE', regional: 'CENTRO', expira_en: toBogotaIso(lastActivity + SESSION_IDLE_MS) });
  }
  if (req.method === 'GET' && path === '/solicitudes') {
    const page = Math.max(1, Number(url.searchParams.get('pagina') ?? 1) || 1);
    const size = Math.min(200, Math.max(1, Number(url.searchParams.get('tamano') ?? 50) || 50));
    const order = url.searchParams.get('orden') === 'radicado_en' ? 'radicado_en' : 'fecha_limite';
    const sites = new Set(SITES.filter((s) => !scenario.sitesWithoutResponse.includes(s)));
    const matches = dataset.search(q, url.searchParams.get('prioridad') ?? undefined, order, sites);
    return send(res, 200, {
      pagina: page,
      tamano: size,
      total: matches.length,
      completo: scenario.sitesWithoutResponse.length === 0,
      sedes_sin_respuesta: scenario.sitesWithoutResponse,
      elementos: matches.slice((page - 1) * size, page * size).map((i) => dataset.record(i)),
    });
  }
  if (req.method === 'POST' && path === '/solicitudes') {
    const body = await readJson(req);
    const errors = body ? validate(body) : [{ campo: '', mensaje: 'Cuerpo inválido.' }];
    if (errors.length) return problem(res, 'VALIDACION', 'Hay campos inválidos.', errors);
    const filed = Date.now();
    return send(res, 201, { id: `AUT-2026-${String(++sequence).padStart(7, '0')}`, radicado_en: toBogotaIso(filed), fecha_limite: toBogotaIso(filed + PLAZO_MS[body.prioridad]) });
  }
  send(res, 404, { detalle: 'No encontrado' });
}

/** Dev-only controls to provoke every simulated response (see README). */
async function handleControl(req: IncomingMessage, res: ServerResponse, url: URL) {
  if (url.pathname === '/__mock/reset') {
    scenario = defaults();
    sessionValid = true;
    lastActivity = Date.now();
    requestTimes = [];
  } else if (url.pathname === '/__mock/scenario') {
    const patch = await readJson(req);
    if (patch) scenario = { ...scenario, ...patch };
  }
  send(res, 200, { scenario, sessionValid });
}

createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', 'http://localhost');
  try {
    if (url.pathname.startsWith('/api/v1/')) return await handleApi(req, res, url);
    if (url.pathname.startsWith('/__mock/')) return await handleControl(req, res, url);
    if (url.pathname === '/ingresar') {
      // Out of scope in the test: a fake login that renews the session and rotates the CSRF token.
      sessionValid = true;
      lastActivity = Date.now();
      xsrfToken = randomBytes(16).toString('hex');
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Set-Cookie': [`XSRF-TOKEN=${xsrfToken}; Path=/; SameSite=Strict`, `__Host-sid=${randomUUID()}; Path=/; HttpOnly; SameSite=Strict`] });
      return res.end('<!doctype html><html lang="es"><meta charset="utf-8"><title>Ingreso</title><h1>Sesión iniciada</h1><p>Ya puedes cerrar esta pestaña y volver a Vitalia.</p></html>');
    }
    send(res, 404, { detalle: 'No encontrado' });
  } catch {
    problem(res, 'NO_DISPONIBLE', 'Error interno simulado.');
  }
}).listen(PORT, () => console.log(`Mock API on http://localhost:${PORT}`));
