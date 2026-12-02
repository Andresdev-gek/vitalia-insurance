# Registro de decisiones — DS-FE-20261119-32hp

Inicio: 15:19 · Fin de la Parte 1: 15:48 · Fin: 16:20 (horas aproximadas, tomadas del historial de commits)

## Supuestos

| # | Supuesto | Por qué lo asumí | Qué cambiaría si es falso |
|---|---|---|---|
| S-01 | «Por vencer» significa que queda el 25 % o menos del plazo de la prioridad (1,5 h para urgente, 12 h para prioritaria, 30 h para programada). | El enunciado no da el umbral. Una fracción del plazo trata igual a las tres prioridades. | Cambiar `DUE_SOON_FRACTION` en `domain/authorization-request.ts`. Es una constante con pruebas. |
| S-02 | Las solicitudes con fecha límite pasada siguen abiertas y se marcan «Vencida». | Los datos piden `radicado_en` en los últimos 6 días y plazos de 6 h a 5 días, así que muchas ya vencieron. «Abierta» es solo el estado. | Si la API las excluyera, no habría etiqueta «Vencida». |
| S-03 | La búsqueda exige 3 caracteres como mínimo. | Las consultas cortas recorren más filas en las 5 sedes y fueron las más lentas del incidente (3,8 s). | Cambiar `MIN_SEARCH_LENGTH`. |
| S-04 | La bandeja ordena siempre por `fecha_limite` ascendente. | Las coordinadoras piden ver primero lo más urgente. | Agregar un selector de orden (el contrato ya admite `orden`). |
| S-05 | No se muestra el filtro por prioridad ni la reasignación. | El enunciado pide ver, buscar y distinguir las por vencer. No pide filtrar ni reasignar. | Agregar parámetro `prioridad` al puerto y un control en la bandeja. |
| S-06 | La búsqueda ignora tildes y mayúsculas en la API simulada. | En el incidente «ramirez» encontró 37 filas, así que debe coincidir con «Ramírez». | Ninguno en el front-end: la búsqueda la hace el servidor. |
| S-07 | El detalle de la solicitud no lleva el id en la URL. | El enunciado prohíbe datos de la solicitud en la URL de la aplicación. | Si negocio acepta un identificador opaco, se puede usar una ruta con parámetro. |
| S-08 | Un solo usuario simulado y una sesión. | Es una API simulada para una prueba. | Ninguno para la entrega. |

## Decisiones

### D-01 Angular 22 con signals y componentes standalone
- **Tema:** stack
- **Contexto:** El enunciado admite Angular, React o Vue. El equipo lo mantendrán personas que se inician.
- **Alternativas consideradas:** React (ecosistema enorme, pero exige elegir muchas librerías y convenciones). Vue (curva suave, menos estructura impuesta). Angular (opinionado: DI, rutas, HTTP y pruebas vienen incluidos).
- **Decisión:** Angular 22, sin NgModules, con signals para el estado y `OnPush` por defecto.
- **Por qué:** Una estructura impuesta reduce las decisiones que un desarrollador junior debe tomar y hace que las capas del diseño hexagonal tengan un sitio natural (DI para enlazar puertos con adaptadores).
- **Consecuencias y trade-offs:** Más código de arranque que Vue. Angular pesa más, pero el JS inicial queda en 81,55 kB comprimido, lejos del tope de 250 KB.
- **Dónde se ve:** `package.json`, `src/app/app.config.ts`.

### D-02 Arquitectura hexagonal en cuatro carpetas
- **Tema:** arquitectura
- **Contexto:** El back-end real reemplazará a la API simulada. Las reglas del negocio no deben depender de HTTP ni de Angular.
- **Alternativas consideradas:** Carpetas por función (`features/inbox`, `features/filing`) con todo adentro: simple, pero mezcla reglas y HTTP. Arquitectura por capas sin puertos: se acopla al `HttpClient`.
- **Decisión:** `domain` (puro), `application` (stores y puertos), `infrastructure` (adaptadores HTTP), `presentation` (componentes). Los puertos son clases abstractas y se enlazan en `app.config.ts`.
- **Por qué:** Cambiar la API simulada por la real, o el contrato, toca solo `infrastructure`. Las pruebas de las reglas y de los stores no necesitan Angular HTTP ni DOM.
- **Consecuencias y trade-offs:** Más archivos y un mapeo entre el formato del contrato (español, `snake_case`) y el dominio (inglés). Se acepta por el aislamiento.
- **Dónde se ve:** `src/app/domain`, `application`, `infrastructure`, `presentation`.

### D-03 Atomic Design en la presentación
- **Tema:** diseño
- **Contexto:** Dos pantallas hoy, más mañana. Hay piezas repetidas (insignias, campos, alertas).
- **Alternativas consideradas:** Componentes por pantalla sin jerarquía (rápido, se duplica). Biblioteca de diseño propia (excesiva para dos pantallas).
- **Decisión:** `atoms` (insignias, alerta), `molecules` (campo de formulario, buscador, celda de fecha límite), `organisms` (tabla, formulario, diálogo) y `pages`.
- **Por qué:** Cada nivel tiene una responsabilidad clara y una persona nueva sabe dónde poner un componente.
- **Consecuencias y trade-offs:** Hay que decidir el nivel de cada pieza. Es poco costoso con pocos componentes.
- **Dónde se ve:** `src/app/presentation`.

### D-04 Estilos con Tailwind 4 y daisyUI 5
- **Tema:** diseño
- **Contexto:** No se espera diseño de alta fidelidad. Se pide accesibilidad y diseño adaptable.
- **Alternativas consideradas:** Angular Material (accesible, pero pesado y con estilo propio). CSS propio (control total, mucho trabajo). daisyUI (clases semánticas sobre Tailwind, temas).
- **Decisión:** daisyUI con el tema `light` y un tema propio `contraste` (alto contraste) que el usuario activa con un botón.
- **Por qué:** Componentes listos con buen contraste y tamaño táctil, y un tema alterno barato para baja visión.
- **Consecuencias y trade-offs:** CSS de 9,67 kB comprimido. Dependencia de una biblioteca de clases.
- **Dónde se ve:** `src/styles.css`.

### D-05 La API simulada es un servidor Node real, no un interceptor dentro de la aplicación
- **Tema:** pruebas
- **Contexto:** El enunciado exige simular 3 endpoints, errores del contrato, latencia configurable y 50.000 registros deterministas.
- **Alternativas consideradas:** Interceptor HTTP que responde en el navegador (más simple, pero el código simulado viaja en el bundle y no prueba cookies, 429 reales ni cancelación de red). MSW (buena herramienta, dependencia extra). Servidor Node propio (sin dependencias, mismo dominio con proxy).
- **Decisión:** `mock-api/server.ts` con `node:http`, ejecutado con el soporte nativo de TypeScript de Node 22.18 o superior. La aplicación lo ve a través de `proxy.conf.json`.
- **Por qué:** Se comporta como el gateway: cookie XSRF, verificación CSRF, sesión que vence a los 10 minutos, límite de 30 por minuto con `Retry-After`. El código simulado no entra al bundle.
- **Consecuencias y trade-offs:** Hay dos procesos (`concurrently`). Requiere Node reciente. Los endpoints `/__mock/*` son solo de desarrollo.
- **Dónde se ve:** `mock-api/`, `proxy.conf.json`, README.

### D-06 Datos generados como función de (semilla, índice)
- **Tema:** datos
- **Contexto:** 50.000 solicitudes de unos 600 bytes son 30 MB en JSON, y la simulada vive junto a una pestaña con tope de memoria.
- **Alternativas consideradas:** Generar 50.000 objetos al arrancar (simple, ocupa decenas de MB). Archivo JSON pregenerado en el repositorio (pesado).
- **Decisión:** Cada solicitud es una función pura de la semilla y su índice. En memoria solo hay arreglos tipados con prioridad y fecha, y el orden precalculado. El objeto JSON se arma por página.
- **Por qué:** Reparto exacto (10/30/60 % de prioridad, 5 sedes por igual) y determinista, con poca memoria.
- **Consecuencias y trade-offs:** El generador es menos obvio que un bucle simple.
- **Dónde se ve:** `mock-api/dataset.ts`.

### D-07 Bandeja con virtual scroll y páginas bajo demanda
- **Tema:** rendimiento
- **Contexto:** Recorrer 50.000 solicitudes sin degradar la interfaz, 200 ms de INP y 300 MB de memoria. El piloto tardó 612 ms de INP con 200 filas.
- **Alternativas consideradas:** Paginación clásica (el enunciado pide recorrerlas «desde la misma vista»). Cargar todo (30 MB por la red, 3 a 4 s por página y límite de 30 peticiones por minuto). Scroll infinito sin virtualización (el DOM crece sin límite).
- **Decisión:** `CdkVirtualScrollViewport` con un arreglo de 50.000 posiciones, vacías hasta que llega su página. Se piden páginas de 100 filas según la zona visible, con espera de 120 ms y dos peticiones simultáneas. Las filas pendientes se ven como esqueleto.
- **Por qué:** El DOM tiene siempre unas pocas filas. La barra de desplazamiento representa los 50.000 elementos y se puede saltar a cualquier punto.
- **Consecuencias y trade-offs:** Alto de fila fijo (R-04). Las páginas cargadas no se descartan (R-09). Dependo de que el total sea estable entre páginas (R-02).
- **Dónde se ve:** `application/inbox.store.ts`, `presentation/organisms/requests-table.*`.

### D-08 Búsqueda: la última petición gana
- **Tema:** patrón
- **Contexto:** INC-2291 (ver `INCIDENTE.md`).
- **Alternativas consideradas:** Ignorar respuestas viejas comparando un contador (funciona, pero la petición sigue viva). Solo debounce (reduce, no elimina el desorden). `switchMap` con estado único (cancela y liga filas con consulta).
- **Decisión:** `switchMap` por «generación», espera de 300 ms, mínimo de 3 caracteres, y un solo objeto de estado con la consulta y sus filas.
- **Por qué:** Elimina la causa raíz (orden de llegada) y reduce las peticiones.
- **Consecuencias y trade-offs:** Hay un parpadeo corto al buscar: las filas viejas se ocultan para que no se pueda actuar sobre ellas.
- **Dónde se ve:** `InboxStore`, prueba «ignores the late response of an older query».

### D-09 Estado con signals y RxJS solo para el flujo asíncrono
- **Tema:** patrón
- **Contexto:** «Signals first». La búsqueda necesita debounce, cancelación y concurrencia limitada.
- **Alternativas consideradas:** NgRx (potente, pesado para dos pantallas). Solo signals con `effect` y `fetch` (cancelación manual y más frágil). Signals para el estado y RxJS para el flujo.
- **Decisión:** `signal` y `computed` para todo lo que se lee en la plantilla. RxJS (`switchMap`, `debounceTime`, `mergeMap`) solo dentro de `InboxStore`.
- **Por qué:** Cada herramienta donde es mejor. La plantilla no sabe de RxJS.
- **Consecuencias y trade-offs:** Quien mantenga el store debe conocer ambos modelos.
- **Dónde se ve:** `application/inbox.store.ts`, `application/filing.store.ts`.

### D-10 Formulario propio con signals, validación en el dominio
- **Tema:** patrón
- **Contexto:** Reglas por tipo de documento, CIE-10, teléfono y longitud de la justificación. Los errores 422 van junto a cada campo.
- **Alternativas consideradas:** Reactive Forms (conocido, más código para errores del servidor y sin signals). Formularios de señales de Angular (aún experimentales). Signals propios con una función pura de validación.
- **Decisión:** `validateFiling` en el dominio devuelve un mensaje por campo. `FilingStore` combina errores locales (tras `blur` o tras intentar enviar) con los del servidor (que ganan hasta que se edita el campo).
- **Por qué:** Las reglas se prueban sin DOM y se reutilizan si cambia la tecnología de formularios.
- **Consecuencias y trade-offs:** Se pierden utilidades de Angular Forms (estado `dirty`, `pristine`). Se acepta por simplicidad.
- **Dónde se ve:** `domain/filing.ts`, `application/filing.store.ts`.

### D-11 Sesión: conservar el borrador y no renovar la sesión a escondidas
- **Tema:** seguridad
- **Contexto:** Los analistas pierden lo digitado cuando expira la sesión durante llamadas largas. Los equipos son compartidos.
- **Alternativas consideradas:** Guardar el borrador en `sessionStorage` (prohibido por el enunciado para datos del afiliado). Hacer `GET /sesion` cada pocos minutos para mantener la sesión viva (resuelve el síntoma, pero deja equipos compartidos autenticados sin nadie delante). Mantener el borrador en memoria y manejar el 401.
- **Decisión:** El borrador vive solo en un signal. Ante `SESION_EXPIRADA` se abre un diálogo modal que indica ingresar en otra pestaña (la cookie nueva sirve a las pestañas abiertas) y reintentar con el mismo borrador. El token CSRF se lee de la cookie en cada envío.
- **Por qué:** Cumple «nada en almacenamiento» y no debilita la política de sesión de diez minutos.
- **Consecuencias y trade-offs:** Si la pestaña se cierra o se recarga, el borrador se pierde. No hay aviso previo a la expiración (R-08).
- **Dónde se ve:** `FilingStore.fail`, `session-expired-dialog.ts`, `csrf.interceptor.ts`.

### D-12 Privacidad de datos clínicos en el navegador
- **Tema:** seguridad
- **Contexto:** La justificación clínica tiene reserva legal. Los equipos son compartidos.
- **Alternativas consideradas:** Dejar los valores por defecto del navegador (autocompletado y corrector pueden recordar o enviar texto).
- **Decisión:** Los campos usan `autocomplete="off"`, `spellcheck="false"` y `autocapitalize="off"`. Tras radicar, el borrador se vacía y solo se conserva el comprobante. Los mensajes de error no incluyen datos del afiliado. La aplicación no usa `console.*`.
- **Por qué:** Reduce lo que queda en el navegador de un equipo que usan varias personas.
- **Consecuencias y trade-offs:** Se pierde la comodidad del corrector ortográfico. Algunos navegadores ignoran `autocomplete="off"` en ciertos campos.
- **Dónde se ve:** `molecules/form-field.ts`, `FilingStore.submit`, `domain/api-problem.ts` (`userMessage`).

### D-13 Errores del contrato traducidos en un solo lugar
- **Tema:** arquitectura
- **Contexto:** `application/problem+json` con cinco tipos. Las pantallas deben reaccionar distinto (reintentar, mostrar por campo, pedir ingreso).
- **Alternativas consideradas:** Interceptor global que muestra avisos (acopla la UI al transporte). Cada llamada interpreta el HttpErrorResponse (se repite).
- **Decisión:** `toApiProblem` convierte el error HTTP en un `ApiProblem` del dominio, con tipo, errores por campo y segundos de `Retry-After`. Los stores deciden qué hacer.
- **Por qué:** Un solo punto de traducción, con pruebas, y el dominio no conoce HTTP.
- **Consecuencias y trade-offs:** El cuerpo original no se conserva (a propósito, para no filtrar datos).
- **Dónde se ve:** `infrastructure/problem-mapper.ts`, `domain/api-problem.ts`.

### D-14 Accesibilidad como requisito de diseño
- **Tema:** diseño
- **Contexto:** WCAG 2.2 AA, usuarios con dificultades de visión, Chrome, Edge y Firefox.
- **Alternativas consideradas:** Corregir al final con axe (detecta solo una parte). Construirla desde el inicio.
- **Decisión:** Estructura semántica con un `h1` por página, enlace «Saltar al contenido», foco movido al contenido tras navegar, etiquetas y ayudas ligadas con `aria-describedby`, `aria-invalid`, resumen de errores con foco, `<dialog>` nativo, estado anunciado con `role="status"`, etiquetas de texto además del color, tabla con `role="table"` y `aria-rowcount`/`aria-rowindex` para la lista virtual, foco visible grueso, `prefers-reduced-motion`, tema de alto contraste, tamaños en `rem`.
- **Por qué:** Es más barato y más fiable que remendar. El `<dialog>` modal gestiona el foco sin código extra.
- **Consecuencias y trade-offs:** Más marcado en plantillas. La lista virtual con filas de alto fijo tiene límites con zoom alto (R-04).
- **Dónde se ve:** `presentation/`, `src/styles.css`, `app.html`.

### D-15 Pruebas: unitarias por capa en `src/testing`, con AAA y lenguaje del dominio
- **Tema:** pruebas
- **Contexto:** Pruebas de componentes, formulario y reglas, con un solo comando.
- **Alternativas consideradas:** Pruebas junto a cada archivo (convención de Angular, quedan dispersas). Carpeta aparte (decisión del equipo de la prueba).
- **Decisión:** Las pruebas viven en `src/testing/{domain,application,infrastructure}`, con dobles en memoria en `src/testing/fakes.ts`. Cada prueba separa Arrange, Act y Assert y nombra una regla del negocio («ignores the late response of an older query (INC-2291)»). Vitest corre con `npm test`.
- **Por qué:** Los dobles se enchufan en los puertos, así que los stores se prueban sin HTTP. El nombre de la prueba documenta la regla.
- **Consecuencias y trade-offs:** No hay pruebas de componentes de presentación con DOM; la presentación se cubre con las e2e (ver Verificación).
- **Dónde se ve:** `src/testing/`.

### D-16 Playwright para e2e, accesibilidad y rendimiento
- **Tema:** pruebas
- **Contexto:** El enunciado pide una revisión automática de accesibilidad y una medición de rendimiento con la vista de más registros.
- **Alternativas consideradas:** Cypress (sin Firefox y Edge en las mismas condiciones). Lighthouse CI (mide cargas, no interacciones).
- **Decisión:** Playwright con `@axe-core/playwright` (etiquetas WCAG 2.0 a 2.2 AA) y una prueba que recorre las 500 páginas, escribe en el buscador y mide la mayor duración de interacción y la memoria con CDP.
- **Por qué:** Un solo marco para flujos, accesibilidad y rendimiento en los tres navegadores.
- **Consecuencias y trade-offs:** Las e2e son lentas y comparten una API simulada, por eso corren en serie.
- **Dónde se ve:** `e2e/`, `playwright.config.ts`.

### D-17 Presupuesto de tamaño
- **Tema:** rendimiento
- **Contexto:** Máximo 250 KB de JavaScript inicial comprimido.
- **Alternativas consideradas:** Presupuesto de Angular de 250 kB (mide tamaño sin comprimir, rechazaría un bundle válido).
- **Decisión:** Presupuesto de Angular de aviso a 400 kB y error a 700 kB sin comprimir como red de seguridad. La cifra del requisito se verifica con el tamaño de transferencia que informa `ng build`: 81,55 kB. Las pantallas se cargan de forma perezosa.
- **Por qué:** Un margen holgado en bruto no sirve de garantía por sí solo. La medida comprimida sí.
- **Consecuencias y trade-offs:** El presupuesto no falla si el comprimido pasa de 250 kB. Falta automatizar esa comprobación.
- **Dónde se ve:** `angular.json`, salida de `npm run build`.

### D-18 Idioma: código en inglés, interfaz en español
- **Tema:** proceso
- **Contexto:** Instrucción del equipo.
- **Alternativas consideradas:** Todo en español (cerca del negocio, mezcla con la API de Angular). Todo en inglés (incluye la interfaz, no sirve a los usuarios).
- **Decisión:** Identificadores, archivos y comentarios en inglés. Textos visibles en español colombiano. Los nombres del contrato (español) quedan confinados al adaptador HTTP.
- **Por qué:** El código se lee con las palabras de Angular y de las bibliotecas. El adaptador traduce el contrato.
- **Consecuencias y trade-offs:** Hay que traducir al mapear (`prioridad` a `priority`, `URGENTE` a `URGENT`).
- **Dónde se ve:** `infrastructure/http-requests.repository.ts`.

### D-19 Proceso: commits agrupados y herramienta de apoyo
- **Tema:** proceso
- **Contexto:** El historial de commits se revisa.
- **Alternativas consideradas:** Un solo commit al final. Commits por archivo.
- **Decisión:** Rama `feature/technical-test`, Conventional Commits, un commit por unidad coherente (andamiaje, dominio, API simulada, infraestructura, aplicación, presentación, pruebas). Ponytail (reglas de estilo para el asistente) se instaló como guía de steering para escribir el código; no es dependencia del proyecto.
- **Por qué:** El historial cuenta la construcción por capas.
- **Consecuencias y trade-offs:** Algunos commits agrupan varios archivos.
- **Dónde se ve:** `git log`, `.kiro/steering/ponytail.md`.

### D-20 Lo que decidí no hacer: Dexie / IndexedDB
- **Tema:** datos
- **Contexto:** Se permitía un repositorio local en IndexedDB solo si fuera estrictamente necesario.
- **Alternativas consideradas:** Guardar borradores o páginas en IndexedDB.
- **Decisión:** No usarlo.
- **Por qué:** El enunciado prohíbe guardar datos del afiliado o de la solicitud en el almacenamiento del navegador. Nada de lo pedido lo requiere.
- **Consecuencias y trade-offs:** No hay recuperación de borradores tras cerrar la pestaña.
- **Dónde se ve:** ausencia de dependencia; una prueba e2e comprueba que no hay almacenamiento.

## Verificación: qué probé, qué no y por qué

Probado y pasando:

- `npm test`: 61 pruebas unitarias (dominio, stores y adaptador HTTP). Pasan.
- `npm run build`: compila. JavaScript inicial 299,59 kB sin comprimir, 81,55 kB comprimido.
- API simulada: comprobé a mano la respuesta de `GET /solicitudes` (50.000 en total, cookie `XSRF-TOKEN`) y la búsqueda «ramirez» (3.934 coincidencias).

Escrito pero no verificado por completo:

- Pruebas e2e (`e2e/`). Una primera ejecución en Chromium dejó 8 pruebas pasando y 3 fallando. Las causas eran un error de la API simulada (los errores forzados los consumía la petición de `/sesion`) y un error en una prueba (una promesa dentro de un objeto). Se corrigieron, pero no volví a ejecutar la suite por falta de tiempo.
- Revisión automática de accesibilidad con axe y medición de rendimiento (INP y memoria con 50.000 filas): escritas, no ejecutadas. No hay números medidos todavía.
- Firefox y Edge: configurados en Playwright, no ejecutados.

No probado:

- Lector de pantalla (NVDA, VoiceOver), zoom de texto al 200 % y 400 %, usuarios reales.
- Equipos de 4 GB de RAM con Edge y latencia de 300 ms.
- Pruebas de componentes de presentación con DOM (no hay; ver D-15).

## Lo que dejé fuera y por qué

- Reasignación de solicitudes y filtro por prioridad: no se piden.
- Aviso previo a la expiración de la sesión y reintento automático ante 429: ver R-03 y R-08.
- Pantalla de detalle: la deja documentada `GUIA-EXTENSION.md`, no implementada.
- Internacionalización, rutas protegidas por rol, almacenamiento local, observabilidad.

## Si tuviera más tiempo

1. Ejecutar y corregir la suite e2e en los tres navegadores, incluyendo axe y la medición de rendimiento, y registrar los números.
2. Automatizar la comprobación de 250 KB comprimidos en la compilación.
3. Pruebas de componentes con DOM para la tabla y el formulario.
4. Reintento automático con `Retry-After`, y recarga si cambia el total entre páginas.
5. Vaciar el borrador por inactividad y avisar antes de que expire la sesión.
6. Pruebas manuales de accesibilidad con lector de pantalla y zoom.
