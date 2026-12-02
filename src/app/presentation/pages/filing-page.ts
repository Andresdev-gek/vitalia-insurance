import { Component } from '@angular/core';
import { FilingForm } from '../organisms/filing-form';

@Component({
  selector: 'app-filing-page',
  imports: [FilingForm],
  template: `
    <section aria-labelledby="filing-title" class="flex flex-col gap-4 max-w-4xl">
      <div>
        <h1 id="filing-title" class="text-2xl font-bold">Radicar solicitud de autorización</h1>
        <p>Registra la solicitud que llegó por ventanilla, teléfono o correo. Desde que se radica corre el plazo de respuesta.</p>
      </div>
      <app-filing-form />
    </section>
  `,
})
export class FilingPage {}
