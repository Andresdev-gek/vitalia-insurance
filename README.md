# Vitalia Seguros de Salud: solicitudes de autorización

Primera versión web que reemplaza la aplicación de escritorio. Dos pantallas:

- **Bandeja** (`/bandeja`): solicitudes abiertas de la regional Centro (50.000), ordenadas por fecha límite, con búsqueda por afiliado.
- **Radicación** (`/radicar`): formulario para registrar una solicitud, con validación, errores 422 por campo y sesión resistente a expiración.

Stack: Angular 22 (signals, componentes standalone), Tailwind 4 + daisyUI 5, Angular CDK (virtual scroll), Vitest (unitarias) y Playwright (e2e).

## Requisitos

- Node.js 22.18 o superior (la API simulada se ejecuta en TypeScript nativo, sin compilar).
- npm 10 o superior.

## Instalar

```bash
npm install
npx playwright install chromium firefox   # solo si vas a correr las pruebas e2e
```

## Ejecutar

```bash
npm start
```

Levanta dos procesos: la API simulada en `http://localhost:3000` y la aplicación en `http://localhost:4200`. La aplicación redirige `/api`, `/ingresar` y `/__mock` a la API simulada mediante `proxy.conf.json`, así que ambas comparten dominio como en el contrato.

Por separado: `npm run mock-api` (solo la API).

### Sesión y usuario

No hay pantalla de login. Como en el contrato, el gateway autentica antes de cargar la aplicación y la aplicación nunca maneja credenciales. La API simulada arranca con una sesión activa de la coordinadora **Marcela Torres** (`coord.centro2`, regional Centro), cuyo nombre se ve en el encabezado. Con ella funcionan las dos pantallas: `/bandeja` y `/radicar`.

La sesión vence a los 10 minutos sin peticiones, o al forzar el error 401. Para reactivarla, abre `http://localhost:4200/ingresar`, que simula el ingreso del gateway y no pide usuario ni contraseña. El rol solo cambia lo que dice el encabezado (ver «Rol analista» más abajo).

## Probar

| Comando | Qué ejecuta |
|---|---|
| `npm test` | Pruebas unitarias y de componentes (Vitest), un solo comando. Viven en `src/testing/`. |
| `npm run e2e` | Pruebas Playwright en Chromium, Firefox y Edge: flujos principales, revisión de accesibilidad con axe (WCAG 2.2 AA) y medición de rendimiento con 50.000 filas. Arranca la aplicación si no está corriendo. |
| `npm run build` | Compilación de producción con presupuesto de tamaño. |

Estado de las e2e: ver «Verificación» en `DECISIONES.md`.

## Provocar cada respuesta simulada

La API simulada guarda un escenario en memoria. Se cambia con `POST /__mock/scenario` (JSON) y se restablece con `POST /__mock/reset`. Estos dos endpoints son solo de desarrollo y no forman parte del contrato.

Con `npm start` en marcha, desde PowerShell (usa `curl.exe`):

```powershell
curl.exe -X POST http://localhost:4200/__mock/scenario -H "Content-Type: application/json" -d '{"latencyMs":1500}'
```

| Para provocar | Cuerpo del escenario o acción |
|---|---|
| Respuesta normal | Estado por defecto (`/__mock/reset`) |
| Latencia | `{"latencyMs":1500}`. También al arrancar: `$env:MOCK_LATENCY_MS=1500; npm start` (por defecto 300 ms) |
| Respuesta fuera de orden (INC-2291) | `{"raceByQueryLength":true}`. Las consultas cortas tardan más que las largas |
| Resultado incompleto (`completo=false`) | `{"sitesWithoutResponse":["SEDE_SUR"]}` |
| 401 `SESION_EXPIRADA` | `{"forceError":{"type":"SESION_EXPIRADA","times":1}}`. Se recupera abriendo `http://localhost:4200/ingresar` |
| 403 `CSRF_INVALIDO` | `{"forceError":{"type":"CSRF_INVALIDO","times":1}}` |
| 422 `VALIDACION` | `{"forceError":{"type":"VALIDACION","times":1}}` (errores en documento y servicio) |
| 429 `LIMITE_PETICIONES` | `{"forceError":{"type":"LIMITE_PETICIONES","times":1}}` (`Retry-After: 20`). También ocurre solo al pasar de 30 peticiones por minuto |
| 503 `NO_DISPONIBLE` | `{"forceError":{"type":"NO_DISPONIBLE","times":1}}` |
| Sin resultados | Buscar `zzzzzz` en la bandeja |
| Rol analista | `{"role":"ANALISTA"}` |
| Sin límite de peticiones (mediciones) | `{"rateLimitPerMinute":100000}` |

Notas:

- Los errores forzados (`forceError`) se aplican a `/solicitudes` (el listado y la radicación) y se consumen: `times` indica cuántas peticiones fallan.
- La API valida de verdad: CSRF (`X-CSRF-Token` igual a la cookie `XSRF-TOKEN`), expiración de sesión a los 10 minutos sin peticiones, límite de 30 peticiones por minuto y las reglas del cuerpo del POST.
- Los datos son deterministas (semilla fija): 50.000 solicitudes, 5 sedes por igual, 10 % urgente, 30 % prioritaria, 60 % programada.

## Arquitectura

Hexagonal, con las dependencias apuntando hacia el dominio:

```
src/app/
  domain/           reglas de negocio puras (plazos, validación de radicación, errores). Sin Angular.
  application/      casos de uso con signals (InboxStore, FilingStore) y puertos (clases abstractas).
  infrastructure/   adaptadores HTTP de los puertos, traducción del contrato, interceptor CSRF.
  presentation/     Atomic Design: atoms, molecules, organisms, pages.
  app.config.ts     único lugar donde un puerto se une a su adaptador.
src/testing/        pruebas unitarias por capa y dobles en memoria (fakes).
mock-api/           API simulada (Node, sin dependencias).
e2e/                pruebas Playwright.
```

Para agregar una pantalla: `GUIA-EXTENSION.md`. Decisiones y alternativas: `DECISIONES.md`. Incidente INC-2291: `INCIDENTE.md`. Riesgos: `RIESGOS.md`.

## Convenciones

- Código, nombres de archivo y comentarios en inglés. Los textos que ve el usuario, en español.
- Commits según Conventional Commits, trabajo en la rama `feature/technical-test`.
- Los datos del afiliado viven solo en memoria: no se escriben en `localStorage`, `sessionStorage`, IndexedDB, la URL ni la consola.
