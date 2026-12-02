// Deterministic data set for the simulated API (CONTEXT.md §4.1).
// Records are a pure function of (SEED, index): only compact typed arrays live in memory,
// full JSON objects are built per page.

export const SITES = ['SEDE_NORTE', 'SEDE_SUR', 'SEDE_CHAPINERO', 'SEDE_SOACHA', 'SEDE_ZIPAQUIRA'] as const;
export const TOTAL = 50_000;
const SEED = 20261119;
const PRIORITIES = ['URGENTE', 'PRIORITARIA', 'PROGRAMADA'] as const;
const PLAZO_MS = [6 * 3_600_000, 48 * 3_600_000, 5 * 86_400_000];
const STATUSES = ['RADICADA', 'EN_ESTUDIO', 'PENDIENTE_SOPORTES'] as const;
const DOCUMENT_TYPES = ['CC', 'CC', 'CC', 'TI'] as const;
const ANALYST_PREFIX = ['norte', 'sur', 'chapinero', 'soacha', 'zipaquira'];

const FIRST_NAMES = ['Luz Marina', 'Rosa', 'Mateo', 'Carlos', 'María', 'Juan', 'Ana', 'Pedro', 'Sofía', 'Andrés', 'Camila', 'Jorge', 'Laura', 'Diego', 'Paula', 'Luis', 'Valentina', 'Santiago', 'Daniela', 'Felipe', 'Gloria', 'Hernán', 'Isabel', 'Javier', 'Martha', 'Nicolás', 'Olga', 'Ricardo', 'Sandra', 'Tomás'];
const LAST_NAMES = ['Ramírez', 'Rueda', 'Muñoz', 'Gómez', 'Rodríguez', 'Martínez', 'López', 'García', 'Hernández', 'Díaz', 'Pérez', 'Sánchez', 'Torres', 'Vargas', 'Castro', 'Ortiz', 'Pinto', 'Rojas', 'Moreno', 'Jiménez', 'Acosta', 'Mora', 'Cárdenas', 'Quintero', 'Parra'];

export const CATALOG = [
  ['SRV-0108', 'Colecistectomía por laparoscopia'],
  ['SRV-0215', 'Ecografía abdominal total'],
  ['SRV-0301', 'Tomografía de tórax'],
  ['SRV-0412', 'Resonancia magnética de rodilla'],
  ['SRV-0419', 'Resonancia magnética de columna lumbar'],
  ['SRV-0520', 'Terapia física (10 sesiones)'],
  ['SRV-0604', 'Endoscopia de vías digestivas altas'],
  ['SRV-0733', 'Consulta de ortopedia pediátrica'],
  ['SRV-0810', 'Holter de 24 horas'],
  ['SRV-0902', 'Reemplazo total de rodilla'],
  ['SRV-0955', 'Quimioterapia ambulatoria (ciclo)'],
  ['SRV-1001', 'Polisomnografía'],
] as const;

function hash(index: number, salt: number): number {
  let h = Math.imul(index + 1, 0x9e3779b1) ^ Math.imul(salt + SEED, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return (h ^ (h >>> 15)) >>> 0;
}

export function normalize(text: string): string {
  return text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
}

/** Bogotá offset (-05:00) ISO string, like the contract examples. */
export function toBogotaIso(ms: number): string {
  return new Date(ms - 5 * 3_600_000).toISOString().slice(0, 19) + '-05:00';
}

const nameOf = (i: number) => `${FIRST_NAMES[hash(i, 1) % FIRST_NAMES.length]} ${LAST_NAMES[hash(i, 2) % LAST_NAMES.length]} ${LAST_NAMES[hash(i, 3) % LAST_NAMES.length]}`;
const documentTypeOf = (i: number) => DOCUMENT_TYPES[hash(i, 4) % DOCUMENT_TYPES.length];
const documentNumberOf = (i: number) => (documentTypeOf(i) === 'TI' ? String(1_000_000_000 + (hash(i, 5) % 90_000_000)) : String(10_000_000 + (hash(i, 5) % 90_000_000)));

export class Dataset {
  private readonly now = Math.floor(Date.now() / 60_000) * 60_000;
  private readonly priority = new Uint8Array(TOTAL);
  private readonly filedAt = new Float64Array(TOTAL);
  private readonly searchText: string[] = new Array(TOTAL);
  private readonly sorted: Record<'fecha_limite' | 'radicado_en', Uint32Array>;

  constructor() {
    // Exact 10 / 30 / 60 % split, shuffled deterministically (Fisher-Yates).
    this.priority.fill(1, TOTAL * 0.1, TOTAL * 0.4);
    this.priority.fill(2, TOTAL * 0.4);
    for (let i = TOTAL - 1; i > 0; i--) {
      const j = hash(i, 9) % (i + 1);
      [this.priority[i], this.priority[j]] = [this.priority[j], this.priority[i]];
    }
    const deadline = new Float64Array(TOTAL);
    for (let i = 0; i < TOTAL; i++) {
      this.filedAt[i] = this.now - (hash(i, 6) % (6 * 86_400)) * 1000;
      deadline[i] = this.filedAt[i] + PLAZO_MS[this.priority[i]];
      this.searchText[i] = normalize(`${nameOf(i)} ${documentNumberOf(i)}`);
    }
    const byKey = (key: Float64Array) => Uint32Array.from({ length: TOTAL }, (_, i) => i).sort((a, b) => key[a] - key[b] || a - b);
    this.sorted = { fecha_limite: byKey(deadline), radicado_en: byKey(this.filedAt) };
  }

  /** Indices (in the requested order) of requests whose member name or document contains `q`. */
  search(q: string, priority: string | undefined, order: 'fecha_limite' | 'radicado_en', sites: ReadonlySet<string>): number[] {
    const needle = normalize(q.trim());
    const result: number[] = [];
    for (const i of this.sorted[order]) {
      if (!sites.has(SITES[i % SITES.length])) continue;
      if (priority && PRIORITIES[this.priority[i]] !== priority) continue;
      if (needle && !this.searchText[i].includes(needle)) continue;
      result.push(i);
    }
    return result;
  }

  record(i: number) {
    const [serviceCode, serviceName] = CATALOG[hash(i, 7) % CATALOG.length];
    const site = i % SITES.length;
    return {
      id: `AUT-2026-${String(4000 + i * 7).padStart(7, '0')}`,
      radicado_en: toBogotaIso(this.filedAt[i]),
      fecha_limite: toBogotaIso(this.filedAt[i] + PLAZO_MS[this.priority[i]]),
      prioridad: PRIORITIES[this.priority[i]],
      estado: STATUSES[hash(i, 8) % STATUSES.length],
      sede: SITES[site],
      afiliado: { tipo_documento: documentTypeOf(i), numero_documento: documentNumberOf(i), nombre: nameOf(i) },
      servicio: { codigo: serviceCode, nombre: serviceName },
      analista: `an.${ANALYST_PREFIX[site]}${1 + (hash(i, 10) % 4)}`,
    };
  }
}
