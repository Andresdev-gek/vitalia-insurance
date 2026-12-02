import { Component, computed, input, model, output } from '@angular/core';

export interface FieldOption {
  readonly value: string;
  readonly label: string;
}

let nextId = 0;

/**
 * Label + control + hint + error, wired with aria-describedby / aria-invalid in one place.
 * Sensitive by default: browser autofill, spellcheck and autocorrect are off (shared computers, clinical text).
 */
@Component({
  selector: 'app-form-field',
  template: `
    <div class="flex flex-col gap-1">
      <label [for]="id" class="font-semibold">
        {{ label() }}
        @if (required()) { <span aria-hidden="true" class="text-error">*</span><span class="sr-only"> (obligatorio)</span> }
      </label>
      @if (hint()) { <p [id]="hintId" class="text-sm opacity-80">{{ hint() }}</p> }
      @switch (kind()) {
        @case ('select') {
          <select class="select select-bordered w-full" [class.select-error]="!!error()" [id]="id" [required]="required()" [value]="value()"
                  [attr.aria-invalid]="error() ? 'true' : null" [attr.aria-describedby]="describedBy()" autocomplete="off"
                  (change)="value.set($any($event.target).value)" (blur)="blurred.emit()">
            <option value="">Selecciona una opción</option>
            @for (o of options(); track o.value) { <option [value]="o.value" [selected]="o.value === value()">{{ o.label }}</option> }
          </select>
        }
        @case ('textarea') {
          <textarea class="textarea textarea-bordered w-full min-h-40" [class.textarea-error]="!!error()" [id]="id" [required]="required()" [value]="value()"
                    [attr.aria-invalid]="error() ? 'true' : null" [attr.aria-describedby]="describedBy()" [attr.maxlength]="maxLength()"
                    autocomplete="off" spellcheck="false" autocapitalize="off"
                    (input)="value.set($any($event.target).value)" (blur)="blurred.emit()"></textarea>
        }
        @default {
          <input class="input input-bordered w-full" [class.input-error]="!!error()" [id]="id" [type]="kind()" [required]="required()" [value]="value()"
                 [attr.inputmode]="inputMode()" [attr.aria-invalid]="error() ? 'true' : null" [attr.aria-describedby]="describedBy()"
                 [attr.maxlength]="maxLength()" autocomplete="off" spellcheck="false" autocapitalize="off"
                 (input)="value.set($any($event.target).value)" (blur)="blurred.emit()" />
        }
      }
      @if (error()) { <p [id]="errorId" class="text-error font-medium"><span class="font-bold">Error:</span> {{ error() }}</p> }
    </div>
  `,
})
export class FormField {
  readonly label = input.required<string>();
  readonly kind = input<'text' | 'tel' | 'select' | 'textarea'>('text');
  readonly options = input<readonly FieldOption[]>([]);
  readonly hint = input('');
  readonly error = input<string | undefined>();
  readonly required = input(true);
  readonly inputMode = input<string | null>(null);
  readonly maxLength = input<number | null>(null);
  readonly value = model('');
  readonly blurred = output();

  protected readonly id = `field-${nextId++}`;
  protected readonly hintId = `${this.id}-hint`;
  protected readonly errorId = `${this.id}-error`;
  protected readonly describedBy = computed(() => [this.hint() ? this.hintId : '', this.error() ? this.errorId : ''].filter(Boolean).join(' ') || null);

  /** Lets the error summary move keyboard focus to this field. */
  focus() {
    document.getElementById(this.id)?.focus();
  }
}
