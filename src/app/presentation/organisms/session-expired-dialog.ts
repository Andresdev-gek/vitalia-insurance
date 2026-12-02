import { Component, effect, input, output, viewChild, ElementRef } from '@angular/core';

/** Modal notice for an expired session. The form behind it keeps everything the analyst typed. */
@Component({
  selector: 'app-session-expired-dialog',
  template: `
    <dialog #dialog class="modal" aria-labelledby="session-dialog-title" aria-describedby="session-dialog-text" (close)="dismissed.emit()">
      <div class="modal-box">
        <h2 id="session-dialog-title" class="text-xl font-bold">Tu sesión expiró</h2>
        <p id="session-dialog-text" class="py-3">
          No perdiste nada: lo que digitaste sigue en el formulario. Inicia sesión en una pestaña nueva y vuelve aquí para radicar.
        </p>
        <div class="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
          <a class="btn btn-outline" href="/ingresar" target="_blank" rel="noopener">Iniciar sesión (pestaña nueva)</a>
          <button type="button" class="btn btn-primary" (click)="retry.emit()">Ya inicié sesión, radicar</button>
          <button type="button" class="btn btn-ghost" (click)="dialog.close()">Cerrar</button>
        </div>
      </div>
    </dialog>
  `,
})
export class SessionExpiredDialog {
  readonly open = input.required<boolean>();
  readonly retry = output();
  readonly dismissed = output();
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  constructor() {
    effect(() => {
      const dialog = this.dialog().nativeElement;
      if (this.open() && !dialog.open) dialog.showModal();
      else if (!this.open() && dialog.open) dialog.close();
    });
  }
}
