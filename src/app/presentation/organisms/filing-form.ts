import { Component, Injector, afterNextRender, computed, effect, inject, viewChildren } from '@angular/core';
import { FilingStore } from '../../application/filing.store';
import { RESPONSE_TIME_MS, PRIORITIES } from '../../domain/authorization-request';
import { DOCUMENT_TYPES, JUSTIFICATION_MAX, JUSTIFICATION_MIN, SERVICE_CATALOG, type FilingField } from '../../domain/filing';
import { Alert } from '../atoms/alert';
import { FormField, type FieldOption } from '../molecules/form-field';
import { PRIORITY_LABEL, formatDateTime } from '../shared/format';
import { SessionExpiredDialog } from './session-expired-dialog';

const DOCUMENT_LABEL: Record<string, string> = {
  CC: 'Cédula de ciudadanía (CC)',
  TI: 'Tarjeta de identidad (TI)',
  RC: 'Registro civil (RC)',
  CE: 'Cédula de extranjería (CE)',
  PA: 'Pasaporte (PA)',
};

const FIELD_ORDER: readonly { field: FilingField; label: string }[] = [
  { field: 'documentType', label: 'Tipo de documento' },
  { field: 'documentNumber', label: 'Número de documento' },
  { field: 'serviceCode', label: 'Servicio' },
  { field: 'priority', label: 'Prioridad' },
  { field: 'diagnosisCie10', label: 'Diagnóstico CIE-10' },
  { field: 'clinicalJustification', label: 'Justificación clínica' },
  { field: 'contactPhone', label: 'Teléfono de contacto' },
];

@Component({
  selector: 'app-filing-form',
  imports: [Alert, FormField, SessionExpiredDialog],
  templateUrl: './filing-form.html',
  providers: [FilingStore],
})
export class FilingForm {
  protected readonly store = inject(FilingStore);
  protected readonly fields = viewChildren(FormField);

  protected readonly documentTypes: FieldOption[] = DOCUMENT_TYPES.map((value) => ({ value, label: DOCUMENT_LABEL[value] }));
  protected readonly services: FieldOption[] = SERVICE_CATALOG.map((s) => ({ value: s.code, label: `${s.name} (${s.code})` }));
  protected readonly priorities: FieldOption[] = PRIORITIES.map((value) => ({ value, label: `${PRIORITY_LABEL[value]} (${RESPONSE_TIME_MS[value] / 3_600_000} horas)` }));
  protected readonly justificationHint = `De ${JUSTIFICATION_MIN} a ${JUSTIFICATION_MAX} caracteres. Es parte de la historia clínica: no la copies fuera de este formulario.`;
  protected readonly justificationLength = computed(() => this.store.draft().clinicalJustification.trim().length);
  protected readonly formatDateTime = formatDateTime;

  /** Summary entries follow the visual order of the form. */
  protected readonly summary = computed(() => FIELD_ORDER.filter((f) => this.store.errors()[f.field]).map((f) => ({ ...f, message: this.store.errors()[f.field]! })));

  private readonly injector = inject(Injector);
  private focusPending = false;

  constructor() {
    // Focus follows the outcome of a submit (WCAG 2.4.3, 3.3.1): the error summary, or the success message.
    effect(() => {
      const status = this.store.status();
      this.summary();
      if (this.focusPending && status !== 'submitting') {
        this.focusPending = false;
        this.moveFocusToOutcome(status === 'filed');
      }
    });
  }

  protected submit(event: Event) {
    event.preventDefault();
    this.store.submit();
    if (this.store.status() === 'submitting') this.focusPending = true;
    else this.moveFocusToOutcome(false);
  }

  private moveFocusToOutcome(filed: boolean) {
    afterNextRender(() => document.getElementById(filed ? 'filing-success' : 'error-summary')?.focus(), { injector: this.injector });
  }

  protected focusField(field: FilingField) {
    this.fields()[FIELD_ORDER.findIndex((f) => f.field === field)]?.focus();
  }
}
