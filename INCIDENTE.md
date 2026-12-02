# INC-2291: la coordinadora reasignó la solicitud de otra afiliada

## Qué pasó

Una coordinadora buscó «ramirez» y reasignó la solicitud AUT-2026-0031907 de Rosa Rueda Pinto, que no corresponde a esa búsqueda. El registro de la sesión `c-77` (CONTEXT.md §4.1) permite reconstruir la secuencia. Las líneas se citan por su número.

## Cronología relevante

| Línea | Hora | Hecho |
|---|---|---|
| 08 a 21 | 09:14:11.400 a 09:14:12.303 | Escribe «ramirez» letra por letra. La aplicación lanza una petición por tecla: r2 («r») a r8 («ramirez»). |
| 24 | 09:14:12.721 | Llega r8 («ramirez»): 37 filas, 418 ms. Se muestra correctamente. |
| 26, 28 | 09:14:12.980, 09:14:13.402 | Llegan r7 y r6 (37 y 41 filas). Se muestran en orden inverso al de envío. |
| 30, 32 | 09:14:14.511, 09:14:14.866 | Llegan r4 («ram», 1.932) y r3 («ra», 9.120). Cada una reemplaza la lista. |
| 35, 36 | 09:14:15.240, 09:14:15.281 | Llega r2 («r», 31.877 resultados, 200 filas, 3.838 ms). La lista queda con las 200 primeras filas de «r» y el campo sigue diciendo «ramirez». |
| 37, 38 | 09:14:21.630, 09:14:22.007 | Hace clic en una fila y reasigna. La fila era de la lista de «r», no de «ramirez». |

## Hipótesis descartadas

| Hipótesis | Evidencia en contra |
|---|---|
| El servidor devolvió datos equivocados para una consulta. | Línea 39: la traza de la API confirma que cada respuesta corresponde a su parámetro `q`. Los totales son coherentes (r8 = 37, r2 = 31.877). |
| Una respuesta vieja salió de una caché. | Línea 40: todas las respuestas llevan `Cache-Control: no-store`. Los tiempos de respuesta (418 a 3.838 ms) son de servidor, no de caché. |
| El límite de peticiones (429) causó la lista equivocada. | Líneas 22 y 23: el 429 afectó solo a r5 («rami»), que nunca se pintó. r5 no está entre las respuestas que se renderizan (líneas 25 a 36). Agravó el desorden, pero no lo causó. |
| La sesión expiró o la cookie falló. | Todas las respuestas son 200, ninguna 401. |
| Carga lenta de fuentes o de la página (LCP). | Líneas 6 y 7: LCP 2,31 s y un aviso de fuente que ocurre 2 segundos antes de que se escriba nada. No toca la lista. |
| Error de la coordinadora. | Ella eligió una fila de lo que se veía. Lo que se veía era incoherente con el campo de búsqueda. |

## Causa raíz

La pantalla pintaba cada respuesta en el orden en que llegaba, no en el orden en que se pidió («la última respuesta gana», no «la última petición gana»). Las consultas cortas recorren más filas en las 5 sedes y tardan más (3.838 ms para «r», 418 ms para «ramirez»), así que las respuestas llegan al revés. La respuesta de la consulta más vieja («r») llegó última y reemplazó los resultados de la consulta actual. La pantalla quedó con filas de una consulta y el texto de otra.

Factores que la agravaron:

- Una petición por tecla (7 en 0,9 s), sin esperar a que la persona termine de escribir. Una de ellas recibió 429.
- Las peticiones anteriores no se cancelaban.
- El texto del campo y las filas no estaban ligados: nada impedía que mostraran consultas distintas.
- Las filas viejas seguían visibles y activas mientras cargaba la consulta nueva.
- La interfaz se bloqueó (INP 612 ms, línea 34) al repintar 200 filas varias veces seguidas.

## Cómo lo previene esta solución

| Medida | Dónde |
|---|---|
| Cada cambio de consulta inicia una «generación» con `switchMap`: al llegar la siguiente, la petición anterior se cancela (se desuscribe, el navegador aborta la petición) y su respuesta ya no puede entrar. | `InboxStore.generation` en `src/app/application/inbox.store.ts` |
| Las filas y la consulta a la que pertenecen viven en un solo objeto de estado (`InboxState.query` y `rows`): no pueden quedar de consultas distintas. La pantalla escribe «para «ramirez»» a partir de ese mismo estado, no del campo. | `InboxState`, `inbox-page.html` |
| Al cambiar la consulta, las filas viejas se descartan de inmediato y la pantalla muestra «Buscando solicitudes…». No hay filas viejas sobre las que actuar. | `generation()` reinicia el estado a `loading` |
| Se espera 300 ms a que la persona deje de escribir y se exigen 3 caracteres: una ráfaga de teclas produce una sola petición y se evitan las consultas cortas, que son las más caras y menos útiles. Esto reduce la presión sobre el límite de 30 por minuto. | `SEARCH_DEBOUNCE_MS`, `MIN_SEARCH_LENGTH`, `normalizeQuery` |
| El renderizado usa virtual scroll: solo existen en el DOM las filas visibles, así que repintar no cuesta 200 filas. | `requests-table.html` |
| Hay una prueba que reproduce el incidente: la respuesta de «ramirez» llega primero y la de «ram» después, y el estado final debe seguir siendo el de «ramirez». | `src/testing/application/inbox.store.spec.ts`, prueba «ignores the late response of an older query (INC-2291)» |
| La API simulada reproduce el desorden a voluntad (`raceByQueryLength`). | `mock-api/server.ts`, README |

## Lo que queda para cuando exista la reasignación

Esta versión no incluye la acción de reasignar. Cuando se agregue, debe sumar dos defensas que no dependen de la bandeja:

1. Confirmar mostrando el nombre y el documento de la afiliada («¿Reasignar la solicitud de Rosa Rueda Pinto a an.sur1?»).
2. Enviar al back-end el id de la solicitud, no su posición en la lista, y rechazar si la solicitud ya no está abierta.
