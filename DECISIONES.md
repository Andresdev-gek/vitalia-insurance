# Registro de decisiones — DS-FE-20261119-32hp

Fecha y hora de inicio: 02/12/2026 14:39:03  
Fecha y hora límite: 02/12/2026 16:38:00  
Fin de la Parte 1: 15:48 aproximadamente (según el historial de commits)

## Supuestos

| # | Supuesto | Qué cambiaría si es falso |
|---|---|---|
| S-01 | «Por vencer» es cuando queda el 25 % o menos del plazo de la prioridad. El enunciado no da el umbral y una fracción trata igual a las tres prioridades. | Se cambia la constante `DUE_SOON_FRACTION` del dominio. |
| S-02 | Una solicitud con la fecha límite pasada sigue abierta y se marca «Vencida». Los datos piden radicados de los últimos 6 días con plazos de 6 horas a 5 días, así que muchas ya vencieron. | Sin la etiqueta, si la API las excluyera. |
| S-03 | La búsqueda exige 3 caracteres. Las consultas cortas fueron las más lentas del incidente. | Se cambia `MIN_SEARCH_LENGTH`. |
| S-04 | La bandeja ordena siempre por fecha límite ascendente, porque las coordinadoras quieren ver primero lo más urgente. | Se agrega un selector de orden. |
| S-05 | No hay filtro por prioridad ni reasignación, porque el enunciado no los pide. | Se agrega el parámetro `prioridad` al puerto. |
| S-06 | La búsqueda ignora tildes y mayúsculas, porque «ramirez» encontró 37 filas en el incidente. | Nada en el front-end: busca el servidor. |
| S-07 | El detalle de una solicitud no lleva el id en la URL, porque el enunciado prohíbe datos de la solicitud ahí. | Si negocio acepta un identificador opaco, se usa una ruta con parámetro. |

## Decisiones

### Stack y dependencias

Se eligió Angular 22 con componentes standalone y signals. El equipo que lo mantendrá incluye personas que se inician, y Angular impone una estructura (inyección de dependencias, rutas, cliente HTTP) que reduce las decisiones que cada quien debe tomar. React y Vue eran opciones válidas, pero exigían escoger más piezas por cuenta propia. El costo es más código de arranque, aunque el JavaScript inicial quedó en 81,55 kB comprimidos, lejos del límite de 250 KB.

Para los estilos se usó Tailwind 4 con daisyUI 5. daisyUI da componentes con buen contraste y tamaño táctil, y permite definir temas, lo que sirvió para crear un tema de alto contraste que el usuario activa con un botón. Angular Material se descartó por peso y por traer un estilo propio; escribir el CSS a mano se descartó por el tiempo.

El virtual scroll viene de Angular CDK, que ya es parte del ecosistema y evita escribir y mantener una lista virtualizada propia. RxJS se usa solo donde hace falta (debounce, cancelación y concurrencia limitada de la búsqueda). Todo lo demás es signals.

Para las pruebas se usan Vitest (el ejecutor de Angular), Playwright y `@axe-core/playwright`. Playwright cubre los tres navegadores exigidos y permite medir interacciones y memoria, así que un solo marco sirve para flujos, accesibilidad y rendimiento. Cypress se descartó por su soporte de Firefox y Edge.

No se instaló Dexie ni se usó IndexedDB. El enunciado prohíbe guardar datos del afiliado en el navegador y nada de lo pedido lo necesita. Ponytail (reglas de estilo para el asistente que escribió el código) está instalado como guía en `.kiro/steering` y no es dependencia del proyecto.

### API simulada

La API es un servidor Node (`mock-api/`) sin dependencias, y la aplicación lo ve a través del proxy de desarrollo, con el mismo dominio que el contrato. Se prefirió a un interceptor dentro de la aplicación porque así el código simulado no viaja en el bundle y se pueden probar comportamientos reales: cookie XSRF, verificación del encabezado CSRF, sesión que vence a los 10 minutos sin peticiones y límite de 30 peticiones por minuto con `Retry-After`. MSW habría servido, pero agregaba una dependencia.

Los 50.000 registros se generan como función de una semilla y un índice. En memoria solo hay arreglos compactos con prioridad y fechas, y el objeto JSON se arma por página. Así el reparto es exacto (10, 30 y 60 % de prioridad, 5 sedes por igual), el resultado es determinista y la simulación no gasta decenas de megabytes.

Cada respuesta del contrato se puede provocar con un escenario (`POST /__mock/scenario`), que el README documenta. Esos endpoints `/__mock/*` son solo de desarrollo y no pertenecen al contrato.

### Arquitectura

La aplicación es hexagonal, con cuatro capas. `domain` contiene las reglas puras (plazos, validación de la radicación, errores). `application` contiene los casos de uso con signals y los puertos. `infrastructure` contiene los adaptadores HTTP y traduce el contrato, que está en español y `snake_case`, a un modelo de dominio en inglés. `presentation` contiene los componentes. Un puerto se enlaza con su adaptador en un solo lugar, `app.config.ts`, de modo que cambiar la API simulada por la real solo toca `infrastructure`, y las pruebas sustituyen el adaptador por un doble en memoria.

La presentación sigue Atomic Design (átomos, moléculas, organismos y páginas) para que cada pieza repetida tenga un sitio claro. El código y los nombres de archivo están en inglés y los textos visibles en español. El costo de todo esto es más archivos y un mapeo entre el contrato y el dominio, que se acepta por el aislamiento.

### Requerimientos de negocio

**Bandeja.** La coordinadora debe recorrer 50.000 solicitudes en la misma vista, y el piloto descartado tardó 612 ms de INP con solo 200 filas. Se descartaron la paginación clásica (el enunciado pide una sola vista), cargar todo (30 MB y un límite de 30 peticiones por minuto) y el scroll infinito sin virtualización (el DOM crece sin límite). Se usó un virtual scroll con un arreglo de 50.000 posiciones que se llenan a medida que se piden páginas de 100 filas. Las filas todavía sin datos se ven como esqueletos. El DOM siempre tiene unas pocas filas y la barra de desplazamiento permite saltar a cualquier punto. La solicitud «por vencer» y la «vencida» se distinguen con una etiqueta de texto, no solo con color.

**Búsqueda concurrente.** La causa del incidente INC-2291 (ver `INCIDENTE.md`) fue pintar las respuestas en el orden en que llegaban. Por eso cada cambio de consulta inicia una nueva «generación» con `switchMap`, que cancela la petición anterior. Las filas y la consulta a la que pertenecen viven en un único objeto de estado, así que no pueden quedar de consultas distintas, y al buscar se ocultan las filas viejas. Además se espera 300 ms a que la persona deje de escribir y se exigen 3 caracteres, lo que baja las peticiones y la presión sobre el límite de 30 por minuto. La alternativa de comparar un contador de peticiones ignoraba la respuesta vieja, pero dejaba viva la petición.

**Resultados incompletos.** Cuando la API informa `completo=false`, la pantalla muestra un aviso con las sedes que no respondieron y un botón para consultar de nuevo, porque una coordinadora podría creer que una sede no tiene solicitudes por vencer.

**Formulario.** Las reglas de validación (formato de documento por tipo, CIE-10, teléfono, longitud de la justificación) están en una función pura del dominio, que se prueba sin DOM. Se descartaron Reactive Forms (más código para los errores del servidor y sin signals) y los formularios de señales de Angular (aún experimentales). El store del formulario muestra los errores locales tras salir del campo o tras intentar enviar, y los errores 422 del servidor junto a cada campo hasta que la persona lo edita.

**Sesión que expira.** Los analistas perdían lo digitado en las llamadas largas. El borrador vive solo en un signal y no se toca ante un 401. Un diálogo modal explica cómo ingresar en otra pestaña (la cookie nueva sirve a las pestañas abiertas) y reintentar con el mismo borrador. El token CSRF se lee de la cookie en cada envío, para tomar el valor nuevo. Se descartó guardar el borrador en `sessionStorage`, porque el enunciado lo prohíbe. También se descartó un «keep-alive» que renueve la sesión cada pocos minutos, porque dejaría autenticados los equipos compartidos sin nadie delante.

**Datos sensibles.** Los datos del afiliado y la justificación clínica solo existen en memoria. Los campos desactivan el autocompletado, el corrector ortográfico y la capitalización automática. Al radicar con éxito, el borrador se vacía y solo queda el comprobante con el id y la fecha límite. Los mensajes de error nunca incluyen datos del afiliado, y la aplicación no usa `console`.

**Accesibilidad.** Se trató como requisito de diseño y no como una revisión final. Hay un único `h1` por página, un enlace para saltar al contenido, y el foco se mueve al contenido tras navegar, al resumen de errores o al comprobante. Cada campo tiene etiqueta y ayuda ligadas con `aria-describedby`, y los errores se marcan con `aria-invalid` y con el texto «Error:». La tabla virtual usa `role="table"` con `aria-rowcount` y `aria-rowindex`, el aviso de sesión usa un `<dialog>` nativo, y hay un tema de alto contraste, foco grueso y respeto por `prefers-reduced-motion`. Las alturas están en `rem` para seguir el tamaño de letra del navegador. El diseño es adaptable: bajo 64 rem cada fila pasa a una tarjeta apilada.

### Pruebas y verificación

Las pruebas unitarias están en `src/testing/`, separadas por capa, con los dobles en memoria en `fakes.ts`. Cada una sigue el patrón Arrange, Act, Assert y su nombre describe una regla del negocio (por ejemplo, «ignores the late response of an older query (INC-2291)»). Hay pruebas del dominio, de los dos stores y del adaptador HTTP. Las e2e de Playwright cubren los flujos principales, la revisión de accesibilidad con axe y una medición de rendimiento que recorre las 500 páginas.

Qué se probó y pasa: las 61 pruebas unitarias con `npm test`; la compilación de producción; y a mano, la respuesta de la API simulada (50.000 en total, cookie XSRF y 3.934 coincidencias con «ramirez»).

Qué está escrito pero sin verificar: las e2e. Una primera ejecución en Chromium dio 8 pruebas pasando y 3 fallando. Se corrigieron las causas (la petición de `/sesion` consumía los errores forzados de la API simulada, y una prueba tenía una promesa dentro de un objeto), pero no se volvió a ejecutar. La revisión con axe y la medición de INP y memoria no se han ejecutado, así que no hay números. Firefox y Edge están configurados y no se ejecutaron.

Qué no se probó: lector de pantalla, zoom de texto al 200 y 400 %, equipos reales de 4 GB con Edge, ni pruebas de componentes con DOM (la presentación depende hoy de las e2e).

El presupuesto de tamaño de Angular mide el tamaño sin comprimir, así que se dejó holgado (aviso a 400 kB y error a 700 kB) y el límite de 250 KB comprimidos se verifica con el tamaño de transferencia que informa `ng build`. Falta automatizar esa comprobación.

### Proceso

El trabajo se hizo en la rama `feature/technical-test` con Conventional Commits, un commit por unidad coherente (andamiaje, dominio, API simulada, infraestructura, aplicación, presentación, pruebas y documentos).

## Lo que dejé fuera y por qué

La reasignación de solicitudes, el filtro por prioridad y la pantalla de detalle no se piden, y el detalle queda explicado en `GUIA-EXTENSION.md`. Tampoco hay aviso previo a la expiración de la sesión, reintento automático ante un 429, rutas protegidas por rol ni almacenamiento local. Los riesgos asociados están en `RIESGOS.md`.

## Si tuviera más tiempo

1. Ejecutar y corregir las e2e en los tres navegadores, incluidas axe y la medición de rendimiento, y registrar los números.
2. Automatizar la comprobación de los 250 KB comprimidos en la compilación.
3. Pruebas de componentes con DOM para la tabla y el formulario.
4. Reintento automático con `Retry-After` y recarga si el total cambia entre páginas.
5. Vaciar el borrador por inactividad y avisar antes de que expire la sesión.
6. Pruebas manuales con lector de pantalla y zoom.
