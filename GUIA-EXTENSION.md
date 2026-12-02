# Guía: agregar una pantalla nueva (ejemplo: detalle de una solicitud)

Esta guía te lleva paso a paso. Al terminar tendrás la pantalla `/detalle`, que muestra todos los datos de la solicitud que elegiste en la bandeja. No necesitas pedir ayuda: cada paso dice qué archivo crear y qué escribir.

## Antes de empezar: cómo está organizado el código

El código está en capas. Una capa solo puede usar las que están por debajo en esta lista:

| Capa | Carpeta | Qué contiene | Puede importar |
|---|---|---|---|
| Dominio | `src/app/domain` | Reglas del negocio en TypeScript puro. | Nada de Angular. |
| Aplicación | `src/app/application` | Stores con signals y puertos (contratos con el exterior). | Dominio. |
| Infraestructura | `src/app/infrastructure` | Adaptadores que hablan HTTP con la API. | Aplicación y dominio. |
| Presentación | `src/app/presentation` | Componentes y páginas. | Aplicación y dominio. Nunca infraestructura. |

La presentación sigue Atomic Design: `atoms` (pieza mínima, como una etiqueta), `molecules` (varios átomos con un propósito), `organisms` (bloques completos) y `pages` (una pantalla).

Regla de privacidad del proyecto: los datos del afiliado y de la solicitud no pueden ir en la URL, en `localStorage`, `sessionStorage`, IndexedDB ni en la consola. Por eso el detalle **no** lleva el id en la ruta (`/detalle/AUT-...` está prohibido): la solicitud elegida viaja por memoria.

## Paso 1. Guardar la solicitud elegida (capa de aplicación)

Crea `src/app/application/selection.store.ts`:

```ts
import { Injectable, signal } from '@angular/core';
import type { AuthorizationRequest } from '../domain/authorization-request';

/** The request the coordinator opened. Memory only: a page reload clears it on purpose. */
@Injectable({ providedIn: 'root' })
export class SelectionStore {
  readonly selected = signal<AuthorizationRequest | null>(null);
}
```

## Paso 2. Crear el organismo que muestra los datos (presentación)

Crea `src/app/presentation/organisms/request-detail.ts`. Reutiliza los átomos que ya existen (`PriorityBadge`, `StatusBadge`) y la molécula `DeadlineCell`:

```ts
import { Component, input } from '@angular/core';
import type { AuthorizationRequest } from '../../domain/authorization-request';
import { PriorityBadge } from '../atoms/priority-badge';
import { StatusBadge } from '../atoms/status-badge';
import { DeadlineCell } from '../molecules/deadline-cell';
import { siteLabel } from '../shared/format';

@Component({
  selector: 'app-request-detail',
  imports: [PriorityBadge, StatusBadge, DeadlineCell],
  template: `
    <dl class="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2">
      <dt class="font-semibold">Número de radicado</dt><dd class="font-mono">{{ request().id }}</dd>
      <dt class="font-semibold">Afiliado</dt><dd>{{ request().member.name }}, {{ request().member.documentType }} {{ request().member.documentNumber }}</dd>
      <dt class="font-semibold">Servicio</dt><dd>{{ request().service.name }}</dd>
      <dt class="font-semibold">Prioridad</dt><dd><app-priority-badge [priority]="request().priority" /></dd>
      <dt class="font-semibold">Estado</dt><dd><app-status-badge [status]="request().status" /></dd>
      <dt class="font-semibold">Sede</dt><dd>{{ site(request().site) }}</dd>
      <dt class="font-semibold">Analista</dt><dd>{{ request().analyst }}</dd>
      <dt class="font-semibold">Fecha límite</dt><dd><app-deadline-cell [request]="request()" [now]="now" /></dd>
    </dl>
  `,
})
export class RequestDetail {
  readonly request = input.required<AuthorizationRequest>();
  protected readonly now = new Date();
  protected readonly site = siteLabel;
}
```

## Paso 3. Crear la página

Crea `src/app/presentation/pages/detail-page.ts`. Una página reúne organismos y habla con los stores. Debe tener un único `h1`:

```ts
import { Component, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { SelectionStore } from '../../application/selection.store';
import { RequestDetail } from '../organisms/request-detail';

@Component({
  selector: 'app-detail-page',
  imports: [RequestDetail, RouterLink],
  template: `
    <section aria-labelledby="detail-title" class="flex flex-col gap-4 max-w-3xl">
      <h1 id="detail-title" class="text-2xl font-bold">Detalle de la solicitud</h1>
      @if (selection.selected(); as request) {
        <app-request-detail [request]="request" />
      }
      <a routerLink="/bandeja" class="btn btn-outline w-fit">Volver a la bandeja</a>
    </section>
  `,
})
export class DetailPage {
  protected readonly selection = inject(SelectionStore);

  constructor() {
    // After a reload there is nothing selected (nothing is stored): go back to the inbox.
    if (!this.selection.selected()) inject(Router).navigateByUrl('/bandeja');
  }
}
```

## Paso 4. Registrar la ruta

En `src/app/app.routes.ts`, antes de la ruta `'**'`, agrega una línea con el mismo formato de las otras. El `title` es lo que lee un lector de pantalla al cambiar de página:

```ts
{ path: 'detalle', title: 'Detalle de la solicitud · Vitalia', loadComponent: () => import('./presentation/pages/detail-page').then((m) => m.DetailPage) },
```

## Paso 5. Abrir el detalle desde la bandeja

En `src/app/presentation/organisms/requests-table.html`, dentro de la celda del número de solicitud, cambia el texto por un botón. Un botón (no un enlace) porque la acción no cambia de dirección con datos:

```html
<button type="button" class="link font-mono font-semibold" (click)="open.emit(r)">{{ r.id }}</button>
```

En `requests-table.ts` agrega la salida `readonly open = output<AuthorizationRequest>();`. En `inbox-page.html`, agrega al componente `app-requests-table` el evento `(open)="show($event)"` y en `inbox-page.ts`:

```ts
private readonly selection = inject(SelectionStore);
private readonly router = inject(Router);

protected show(request: AuthorizationRequest) {
  this.selection.selected.set(request);
  this.router.navigateByUrl('/detalle');
}
```

## Paso 6. Escribir las pruebas

Todas las pruebas unitarias viven en `src/testing/`, en la carpeta de la capa que prueban, con el sufijo `.spec.ts`. Cada prueba sigue AAA (Arrange, Act, Assert) y su nombre describe una regla del negocio. Ejemplo para el store, en `src/testing/application/selection.store.spec.ts`:

```ts
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { SelectionStore } from '../../app/application/selection.store';
import { aRequest } from '../fakes';

describe('Selected request', () => {
  it('is empty until the coordinator opens a request', () => {
    // Arrange
    const store = TestBed.inject(SelectionStore);

    // Assert
    expect(store.selected()).toBeNull();
  });

  it('keeps the request the coordinator opened', () => {
    // Arrange
    const store = TestBed.inject(SelectionStore);
    const request = aRequest({ id: 'AUT-2026-0031907' });

    // Act
    store.selected.set(request);

    // Assert
    expect(store.selected()?.id).toBe('AUT-2026-0031907');
  });
});
```

`aRequest` (en `src/testing/fakes.ts`) crea una solicitud de ejemplo; pásale solo lo que cambia en tu prueba.

## Paso 7. Verificar

1. `npm test`: todas las pruebas deben pasar.
2. `npm run build`: no debe haber errores de compilación.
3. `npm start`, abre `http://localhost:4200/bandeja`, elige una solicitud y comprueba el detalle.
4. Recarga `/detalle`: debe devolverte a la bandeja (es lo esperado, no hay datos guardados).

## Lista de accesibilidad para cualquier pantalla nueva

- Un solo `h1`, y la sección apunta a él con `aria-labelledby`.
- Cada campo con `<label>`. Usa el componente `app-form-field` si hay formularios.
- El foco debe verse. Navega con Tab y comprueba que llegas a todo en orden lógico.
- Nada se comunica solo por color: acompaña con texto (como «Vencida»).
- Comprueba a 320 px de ancho: no debe aparecer desplazamiento horizontal.
- Prueba también con el botón «Alto contraste».

## Si algo falla

| Síntoma | Causa probable |
|---|---|
| `NG8001` o «no es un elemento conocido» | Falta agregar el componente al arreglo `imports` del componente que lo usa. |
| La pantalla queda en blanco y la consola dice `NG0...` | Error en una plantilla. Abre la consola del navegador y lee el primer error. |
| Quieres llamar a la API desde un componente | No lo hagas. Agrega un método al puerto (`application/ports`), implementa el adaptador en `infrastructure` y usa un store. |
| Un dato del afiliado aparece en la URL | Prohibido por el enunciado. Pásalo por un store en memoria. |
