import { PRIORITIES, type DocumentType, type Priority } from './authorization-request';

export const DOCUMENT_TYPES: readonly DocumentType[] = ['CC', 'TI', 'RC', 'CE', 'PA'];

export interface Service {
  readonly code: string;
  readonly name: string;
}

/** Vitalia service catalog (CONTEXT.md §4.1). Names are user-facing Spanish. */
export const SERVICE_CATALOG: readonly Service[] = [
  { code: 'SRV-0108', name: 'Colecistectomía por laparoscopia' },
  { code: 'SRV-0215', name: 'Ecografía abdominal total' },
  { code: 'SRV-0301', name: 'Tomografía de tórax' },
  { code: 'SRV-0412', name: 'Resonancia magnética de rodilla' },
  { code: 'SRV-0419', name: 'Resonancia magnética de columna lumbar' },
  { code: 'SRV-0520', name: 'Terapia física (10 sesiones)' },
  { code: 'SRV-0604', name: 'Endoscopia de vías digestivas altas' },
  { code: 'SRV-0733', name: 'Consulta de ortopedia pediátrica' },
  { code: 'SRV-0810', name: 'Holter de 24 horas' },
  { code: 'SRV-0902', name: 'Reemplazo total de rodilla' },
  { code: 'SRV-0955', name: 'Quimioterapia ambulatoria (ciclo)' },
  { code: 'SRV-1001', name: 'Polisomnografía' },
];

/** Form draft: everything is text, exactly as the analyst typed it. */
export interface FilingDraft {
  documentType: DocumentType | '';
  documentNumber: string;
  serviceCode: string;
  priority: Priority | '';
  diagnosisCie10: string;
  clinicalJustification: string;
  contactPhone: string;
}

export type FilingField = keyof FilingDraft;
export type FilingErrors = Partial<Record<FilingField, string>>;

export const EMPTY_DRAFT: FilingDraft = {
  documentType: '',
  documentNumber: '',
  serviceCode: '',
  priority: '',
  diagnosisCie10: '',
  clinicalJustification: '',
  contactPhone: '',
};

export const JUSTIFICATION_MIN = 20;
export const JUSTIFICATION_MAX = 2000;

const DOCUMENT_FORMAT: Record<DocumentType, { regex: RegExp; message: string }> = {
  CC: { regex: /^\d{6,10}$/, message: 'La cédula de ciudadanía debe tener de 6 a 10 dígitos.' },
  TI: { regex: /^\d{10,11}$/, message: 'La tarjeta de identidad debe tener 10 u 11 dígitos.' },
  RC: { regex: /^\d{10,11}$/, message: 'El registro civil debe tener 10 u 11 dígitos.' },
  CE: { regex: /^\d{6,7}$/, message: 'La cédula de extranjería debe tener 6 o 7 dígitos.' },
  PA: { regex: /^[A-Za-z0-9]{5,12}$/, message: 'El pasaporte debe tener de 5 a 12 letras o dígitos.' },
};

const CIE10 = /^[A-Za-z]\d{2}(\.\d)?$/;
const PHONE = /^\d{10}$/;

/** Filing validation rules. Returns one user-facing message per invalid field. */
export function validateFiling(draft: FilingDraft): FilingErrors {
  const errors: FilingErrors = {};
  const documentNumber = draft.documentNumber.trim();

  if (!draft.documentType) errors.documentType = 'Selecciona el tipo de documento.';
  if (!documentNumber) errors.documentNumber = 'Escribe el número de documento.';
  else if (draft.documentType && !DOCUMENT_FORMAT[draft.documentType].regex.test(documentNumber)) {
    errors.documentNumber = DOCUMENT_FORMAT[draft.documentType].message;
  }
  if (!SERVICE_CATALOG.some((s) => s.code === draft.serviceCode)) errors.serviceCode = 'Selecciona un servicio del catálogo.';
  if (!PRIORITIES.includes(draft.priority as Priority)) errors.priority = 'Selecciona la prioridad.';
  if (!CIE10.test(draft.diagnosisCie10.trim())) {
    errors.diagnosisCie10 = 'Usa el formato CIE-10: una letra, dos dígitos y opcionalmente punto y un dígito (ejemplo K80.2).';
  }
  const length = draft.clinicalJustification.trim().length;
  if (length < JUSTIFICATION_MIN || length > JUSTIFICATION_MAX) {
    errors.clinicalJustification = `La justificación debe tener entre ${JUSTIFICATION_MIN} y ${JUSTIFICATION_MAX} caracteres (tiene ${length}).`;
  }
  if (!PHONE.test(draft.contactPhone.trim())) errors.contactPhone = 'El teléfono debe tener 10 dígitos.';
  return errors;
}

export interface FilingCommand {
  readonly member: { readonly documentType: DocumentType; readonly documentNumber: string };
  readonly serviceCode: string;
  readonly priority: Priority;
  readonly diagnosisCie10: string;
  readonly clinicalJustification: string;
  readonly contactPhone: string;
}

export interface FilingReceipt {
  readonly id: string;
  readonly filedAt: string;
  readonly deadline: string;
}

/** Turns an already validated draft into the filing command (trims text, uppercases the CIE-10 code). */
export function toFilingCommand(draft: FilingDraft): FilingCommand {
  return {
    member: { documentType: draft.documentType as DocumentType, documentNumber: draft.documentNumber.trim() },
    serviceCode: draft.serviceCode,
    priority: draft.priority as Priority,
    diagnosisCie10: draft.diagnosisCie10.trim().toUpperCase(),
    clinicalJustification: draft.clinicalJustification.trim(),
    contactPhone: draft.contactPhone.trim(),
  };
}
