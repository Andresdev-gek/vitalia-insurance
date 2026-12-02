# Prueba técnica — Desarrollador de Software (front-end) — DS-FE-20261119-32hp

## 1. Antes de empezar

- Tienes 120 minutos desde que abres este documento. Registra en DECISIONES.md la hora de inicio, la hora en que terminaste la Parte 1 y la hora de fin.
- Lee todo el enunciado antes de empezar. Las tres partes son obligatorias.
- Tiempo sugerido: Parte 1 30 min · Parte 2 25 min · Parte 3 20 min · DECISIONES.md 12 min.
- Si el tiempo no alcanza, trabaja en este orden: Parte 1, Parte 2, Parte 3. Entrega lo que tengas y explica en DECISIONES.md qué faltó y cómo lo resolverías.
- No se espera: back-end real; diseño visual propio de alta fidelidad; despliegue en la nube; integración con proveedores reales de autenticación; más endpoints, pantallas o entidades de los indicados.
- Si algo es ambiguo, no preguntes: decide, documenta el supuesto en DECISIONES.md y sigue.
- Se valora la solución más adecuada para el contexto descrito: rendimiento, seguridad, mantenibilidad y buenas prácticas. Que funcione no basta.

## 2. Contexto de negocio

Vitalia Seguros de Salud vende pólizas de salud en Colombia. Cuando un médico de la red ordena un procedimiento, el afiliado o la IPS pide la autorización y un analista de sede la radica. Cada solicitud tiene un plazo de respuesta según su prioridad; si vence sin respuesta, Vitalia incumple la póliza.

Hoy se radica en una aplicación de escritorio que se retira en marzo. Las sedes atienden por turnos en equipos compartidos. Los analistas se quejan de que, cuando atienden una llamada larga, la sesión expira y pierden lo que llevaban digitado.

Las coordinadoras regionales revisan la bandeja de solicitudes abiertas de su regional para reasignar las que están por vencer y piden ver primero lo más urgente. La bandeja reúne lo que responde cada sede y algunas tienen conectividad inestable.

## 3. Objetivo

Construir la primera versión de la aplicación web que reemplaza a la de escritorio, con dos pantallas: la bandeja de solicitudes abiertas, para las coordinadoras, y el formulario de radicación, para los analistas. El back-end ya existe y lo describe el contrato de la sección 4.2; en esta prueba lo simulas. La mantendrá un equipo que incluye desarrolladores que se están iniciando.

## 4. Datos iniciales y glosario

Estos son los únicos insumos de la prueba. No necesitas buscar información externa.

### 4.1 Datos de ejemplo

Solicitud (elemento de la bandeja). Ejemplos:

```json
[
 {"id": "AUT-2026-0004812", "radicado_en": "2026-11-18T08:41:10-05:00", "fecha_limite": "2026-11-18T14:41:10-05:00",
  "prioridad": "URGENTE", "estado": "EN_ESTUDIO", "sede": "SEDE_NORTE",
  "afiliado": {"tipo_documento": "CC", "numero_documento": "52814377", "nombre": "Luz Marina Ramírez Ortiz"},
  "servicio": {"codigo": "SRV-0412", "nombre": "Resonancia magnética de rodilla"}, "analista": "an.norte3"},
 {"id": "AUT-2026-0031907", "radicado_en": "2026-11-17T10:02:55-05:00", "fecha_limite": "2026-11-19T10:02:55-05:00",
  "prioridad": "PRIORITARIA", "estado": "PENDIENTE_SOPORTES", "sede": "SEDE_SUR",
  "afiliado": {"tipo_documento": "CC", "numero_documento": "41933025", "nombre": "Rosa Rueda Pinto"},
  "servicio": {"codigo": "SRV-0108", "nombre": "Colecistectomía por laparoscopia"}, "analista": "an.sur4"},
 {"id": "AUT-2026-0047720", "radicado_en": "2026-11-15T16:20:00-05:00", "fecha_limite": "2026-11-20T16:20:00-05:00",
  "prioridad": "PROGRAMADA", "estado": "RADICADA", "sede": "SEDE_SOACHA",
  "afiliado": {"tipo_documento": "TI", "numero_documento": "1013598842", "nombre": "Mateo Muñoz Díaz"},
  "servicio": {"codigo": "SRV-0733", "nombre": "Consulta de ortopedia pediátrica"}, "analista": "an.soacha1"}
]
```

Respuesta de ejemplo de GET /api/v1/solicitudes?pagina=1&tamano=2&orden=fecha_limite:

```json
{"pagina": 1, "tamano": 2, "total": 46108, "completo": false, "sedes_sin_respuesta": ["SEDE_SUR"],
 "elementos": [ "...2 solicitudes como las anteriores..." ]}
```

Regla para generar los datos de la API simulada: la regional Centro tiene 50.000 solicitudes abiertas, repartidas por igual entre sus 5 sedes; prioridad URGENTE 10 %, PRIORITARIA 30 %, PROGRAMADA 60 %; radicado_en en los últimos 6 días; fecha_limite según el plazo del glosario; nombres combinando listas de nombres y apellidos colombianos; generación determinista con una semilla fija. Cada solicitud pesa cerca de 600 bytes en JSON.

Catálogo de servicios (códigos internos de Vitalia):

| Código | Servicio |
|---|---|
| SRV-0108 | Colecistectomía por laparoscopia |
| SRV-0215 | Ecografía abdominal total |
| SRV-0301 | Tomografía de tórax |
| SRV-0412 | Resonancia magnética de rodilla |
| SRV-0419 | Resonancia magnética de columna lumbar |
| SRV-0520 | Terapia física (10 sesiones) |
| SRV-0604 | Endoscopia de vías digestivas altas |
| SRV-0733 | Consulta de ortopedia pediátrica |
| SRV-0810 | Holter de 24 horas |
| SRV-0902 | Reemplazo total de rodilla |
| SRV-0955 | Quimioterapia ambulatoria (ciclo) |
| SRV-1001 | Polisomnografía |

Registro del incidente INC-2291 (piloto web descartado, una coordinadora de la regional Centro):

```text
01 09:14:02.118 [rum] sesion=c-77 usuario=coord.centro2 navegador=Edge 129 equipo=SEDE_NORTE-PC14
02 09:14:02.120 [ui] bandeja montada estado=ABIERTAS orden=fecha_limite
03 09:14:02.131 [red] -> r1 GET /api/v1/solicitudes?pagina=1&tamano=200&orden=fecha_limite
04 09:14:02.902 [red] <- r1 200 771 ms total=50000 completo=true filas=200
05 09:14:03.010 [ui] render bandeja q="" filas=200
06 09:14:03.044 [rum] LCP=2.31 s
07 09:14:05.090 [consola] warn: la fuente precargada Inter no se usó en los primeros segundos
08 09:14:11.400 [ui] campo búsqueda valor="r"
09 09:14:11.402 [red] -> r2 GET /api/v1/solicitudes?pagina=1&tamano=200&orden=fecha_limite&q=r
10 09:14:11.561 [ui] campo búsqueda valor="ra"
11 09:14:11.563 [red] -> r3 GET /api/v1/solicitudes?pagina=1&tamano=200&orden=fecha_limite&q=ra
12 09:14:11.702 [ui] campo búsqueda valor="ram"
13 09:14:11.704 [red] -> r4 GET /api/v1/solicitudes?pagina=1&tamano=200&orden=fecha_limite&q=ram
14 09:14:11.851 [ui] campo búsqueda valor="rami"
15 09:14:11.853 [red] -> r5 GET /api/v1/solicitudes?pagina=1&tamano=200&orden=fecha_limite&q=rami
16 09:14:12.010 [ui] campo búsqueda valor="ramir"
17 09:14:12.012 [red] -> r6 GET /api/v1/solicitudes?pagina=1&tamano=200&orden=fecha_limite&q=ramir
18 09:14:12.163 [ui] campo búsqueda valor="ramire"
19 09:14:12.165 [red] -> r7 GET /api/v1/solicitudes?pagina=1&tamano=200&orden=fecha_limite&q=ramire
20 09:14:12.301 [ui] campo búsqueda valor="ramirez"
21 09:14:12.303 [red] -> r8 GET /api/v1/solicitudes?pagina=1&tamano=200&orden=fecha_limite&q=ramirez
22 09:14:12.512 [red] <- r5 429 Retry-After=20 tipo=LIMITE_PETICIONES
23 09:14:12.519 [consola] error: no se pudo buscar (r5 429); aviso «Intenta de nuevo» visible 4 s
24 09:14:12.721 [red] <- r8 200 418 ms total=37 completo=true filas=37
25 09:14:12.736 [ui] render bandeja q="ramirez" filas=37
26 09:14:12.980 [red] <- r7 200 815 ms total=37 completo=true filas=37
27 09:14:12.991 [ui] render bandeja q="ramire" filas=37
28 09:14:13.402 [red] <- r6 200 1390 ms total=41 completo=true filas=41
29 09:14:13.415 [ui] render bandeja q="ramir" filas=41
30 09:14:14.511 [red] <- r4 200 2807 ms total=1932 completo=true filas=200
31 09:14:14.540 [ui] render bandeja q="ram" filas=200
32 09:14:14.866 [red] <- r3 200 3303 ms total=9120 completo=true filas=200
33 09:14:14.899 [ui] render bandeja q="ra" filas=200
34 09:14:15.012 [rum] INP=612 ms objetivo=campo búsqueda
35 09:14:15.240 [red] <- r2 200 3838 ms total=31877 completo=true filas=200
36 09:14:15.281 [ui] render bandeja q="r" filas=200; el campo búsqueda muestra "ramirez"
37 09:14:21.630 [ui] clic fila AUT-2026-0031907 afiliado="Rosa Rueda Pinto" acción=reasignar
38 09:14:22.007 [ui] reasignación enviada AUT-2026-0031907 a an.sur1
39 09:14:22.410 [api] traza r2..r8: cada respuesta corresponde a su parámetro q; las consultas cortas recorren más filas en las 5 sedes
40 09:14:22.415 [api] todas las respuestas de /solicitudes salen con Cache-Control: no-store
```

### 4.2 Contrato de API o sistema bajo prueba

Base: /api/v1, en el mismo dominio de la aplicación, detrás del gateway de Vitalia.

Sesión: el gateway autentica al usuario antes de cargar la aplicación y deja la cookie de sesión __Host-sid (HttpOnly, Secure, SameSite=Strict). La aplicación no recibe tokens. La sesión expira tras 10 minutos sin peticiones y cada petición autenticada la renueva. Con la sesión vencida, el ingreso se hace en /ingresar (fuera del alcance de la prueba); la cookie nueva sirve también para las pestañas ya abiertas.

CSRF: toda petición que no sea GET lleva el encabezado X-CSRF-Token con el valor de la cookie XSRF-TOKEN, legible desde JavaScript.

Límite: 30 peticiones por minuto por usuario. Al superarlo, la API responde 429 con el encabezado Retry-After en segundos.

Errores: application/problem+json con {tipo, titulo, estado, detalle, errores?: [{campo, mensaje}]}. Tipos: SESION_EXPIRADA (401), CSRF_INVALIDO (403), VALIDACION (422), LIMITE_PETICIONES (429), NO_DISPONIBLE (503).

```text
1) GET /sesion
   200 {usuario, nombre, rol: COORDINADOR | ANALISTA, sede, regional, expira_en (ISO 8601)}
   Renueva la sesión como cualquier otra petición autenticada.

2) GET /solicitudes?pagina&tamano&q&prioridad&orden
   pagina: desde 1. tamano: 1 a 200 (por defecto 50).
   q: texto contenido en el nombre o en el número de documento del afiliado.
   prioridad: URGENTE | PRIORITARIA | PROGRAMADA (opcional).
   orden: fecha_limite | radicado_en, ascendente (opcional).
   200 {pagina, tamano, total, completo, sedes_sin_respuesta: [sede], elementos: [Solicitud]}
   completo es false cuando una o más sedes no respondieron a tiempo; entonces total y
   elementos incluyen solo las sedes que respondieron, y sedes_sin_respuesta las nombra.

3) POST /solicitudes   (requiere X-CSRF-Token)
   Cuerpo: {afiliado: {tipo_documento: CC | TI | RC | CE | PA, numero_documento},
            servicio_codigo, prioridad, diagnostico_cie10,
            justificacion_clinica (20 a 2000 caracteres), telefono_contacto}
   201 {id, radicado_en, fecha_limite}
   422 VALIDACION con errores por campo.
```

Formato de numero_documento: CC de 6 a 10 dígitos; TI y RC de 10 u 11 dígitos; CE de 6 o 7 dígitos; PA de 5 a 12 letras o dígitos. telefono_contacto: 10 dígitos.

### 4.3 Glosario del dominio

| Término | Significado |
|---|---|
| Afiliado | Persona cubierta por una póliza de salud de Vitalia. |
| IPS | Institución prestadora de servicios de salud de la red (clínica, laboratorio, centro de imágenes). |
| Solicitud de autorización | Petición para que Vitalia cubra un servicio ordenado por un médico. |
| Radicar | Registrar la solicitud. Desde ese momento corre el plazo de respuesta. |
| Prioridad y plazo | URGENTE: 6 horas. PRIORITARIA: 48 horas. PROGRAMADA: 5 días calendario. |
| Fecha límite | radicado_en más el plazo de la prioridad. |
| Solicitud por vencer | La que está cerca de su fecha límite. |
| Solicitud abierta | En estado RADICADA, EN_ESTUDIO o PENDIENTE_SOPORTES. |
| CIE-10 | Clasificación de diagnósticos: una letra, dos dígitos y, opcionalmente, punto y un dígito (por ejemplo K80.2). |
| Justificación clínica | Resumen del médico tratante. Hace parte de la historia clínica, que tiene reserva legal. |
| Regional Centro | Agrupa 5 sedes: SEDE_NORTE, SEDE_SUR, SEDE_CHAPINERO, SEDE_SOACHA y SEDE_ZIPAQUIRA. |
| Coordinadora regional | Usa la bandeja para reasignar solicitudes entre analistas. |
| Analista de sede | Radica las solicitudes que llegan por ventanilla, teléfono o correo. |
| Equipo compartido | Equipo de una sede que usan varios analistas en el mismo turno, con la misma cuenta del sistema operativo. |


## 5. Lo que debes resolver

### 5.1 Parte 1: Aplicación y flujo de datos (30 min)

Construir desde cero la aplicación cliente, simular la API a partir del contrato de 3 endpoints y la pantalla de consulta con sus estados de carga, vacío y error, con pruebas de componentes.

La pantalla de consulta es la bandeja de solicitudes abiertas de la regional. Por cada solicitud muestra id, afiliado (nombre y documento), servicio, prioridad, sede, estado y fecha límite, distingue las solicitudes por vencer y permite buscar por afiliado. La API simulada responde los tres endpoints de la sección 4.2 con datos generados según la sección 4.1, las respuestas de error del contrato y latencia configurable. El README explica cómo provocar cada respuesta simulada.

Entregables de esta parte: código de la aplicación, API simulada, pruebas de componentes, README.md.

### 5.2 Parte 2: Formulario seguro y accesible (25 min)

Construir el formulario descrito, con datos sensibles, validación, manejo de la sesión, accesibilidad WCAG 2.2 AA y funcionamiento en Google Chrome, Microsoft Edge y Mozilla Firefox.

El formulario es el de radicación, con los campos del cuerpo de POST /solicitudes; el servicio se elige del catálogo de la sección 4.1. Al radicar, muestra el id y la fecha límite que devuelve la API, y presenta los errores 422 junto a cada campo. Si la sesión expira mientras el analista diligencia el formulario, no debe perder lo que lleva digitado.

Entregables de esta parte: código del formulario, pruebas del formulario.

### 5.3 Parte 3: Rendimiento, incidente y extensión (20 min)

Mostrar los 50000 registros descritos sin degradar la experiencia, controlar las búsquedas concurrentes, analizar el incidente descrito, registrar los riesgos técnicos y dejar una guía para que un desarrollador junior agregue una pantalla.

La coordinadora debe poder recorrer las 50.000 solicitudes abiertas de la regional desde la misma vista, en orden, y buscar en ellas. El piloto web descartado tuvo el incidente INC-2291: una coordinadora buscó «ramirez» y reasignó la solicitud de otra afiliada; el registro está en la sección 4.1. En INCIDENTE.md presenta las hipótesis que descartaste con su evidencia, la causa raíz y cómo la previene tu solución. En RIESGOS.md registra los riesgos técnicos con probabilidad, impacto y mitigación. GUIA-EXTENSION.md debe permitir a un desarrollador que se está iniciando agregar, sin ayuda, una tercera pantalla: el detalle de una solicitud.

Entregables de esta parte: INCIDENTE.md, RIESGOS.md, GUIA-EXTENSION.md.


## 6. Requisitos no funcionales y restricciones

- Navegadores: las dos últimas versiones de Google Chrome, Microsoft Edge y Mozilla Firefox.
- Accesibilidad: WCAG 2.2 nivel AA en las dos pantallas.
- Equipos de sede: 4 GB de RAM y Microsoft Edge; red compartida con latencia típica de 300 ms.
- Bandeja con 50.000 solicitudes: desplazarse y buscar responden en menos de 200 ms (INP) y la pestaña no supera 300 MB de memoria.
- Los datos del afiliado y de la solicitud solo existen en memoria mientras se usan: no se guardan en el almacenamiento del navegador ni aparecen en la URL de la aplicación o en la consola.
- JavaScript inicial: máximo 250 KB comprimido.
- Stack: Angular, React o Vue, con TypeScript o JavaScript.

## 7. Verificación y calidad

Tu entrega debe incluir pruebas automatizadas que se ejecuten con un solo comando documentado en el README, y al menos una verificación no funcional: una revisión automática de accesibilidad y una medición de rendimiento de la vista con más registros. Indica en DECISIONES.md qué probaste, qué no y por qué.

## 8. Registro de decisiones

DECISIONES.md es obligatorio y se evalúa tanto como la solución. Registra cada decisión que tomes, no solo las grandes: tecnología, arquitectura, patrones, diseño, datos, seguridad, rendimiento, pruebas y lo que decidiste no hacer. Para cada una explica qué alternativas consideraste y por qué elegiste la tuya en este contexto. En la sustentación tendrás que defender cada decisión registrada.

```markdown
# Registro de decisiones — DS-FE-20261119-32hp
Inicio: <hora> · Fin de la Parte 1: <hora> · Fin: <hora>

## Supuestos
| # | Supuesto | Por qué lo asumí | Qué cambiaría si es falso |
|---|---|---|---|

## Decisiones
### D-01 <Título corto>
- **Tema:** stack | arquitectura | patrón | diseño | datos | seguridad | rendimiento | pruebas | operación | proceso | otro
- **Contexto:** qué problema o restricción obliga a decidir.
- **Alternativas consideradas:** al menos dos, con pros y contras en este contexto.
- **Decisión:** qué elegí.
- **Por qué:** la razón determinante, con datos del enunciado si aplica.
- **Consecuencias y trade-offs:** qué gano, qué sacrifico, qué deuda acepto.
- **Dónde se ve:** archivo, componente, commit o artefacto.

(Una entrada por cada decisión: no solo las grandes. Incluye lo que decidiste no hacer.)

## Lo que dejé fuera y por qué

## Si tuviera más tiempo
```

## 9. Uso de IA

Puedes usar asistentes de IA durante la prueba. No necesitas entregar tus conversaciones con la IA.
Ten presente que la evaluación no termina con la entrega. En una sustentación de 30 minutos, sin asistencia de IA, tendrás que:
- explicar tu solución de memoria y recorrerla sin ayuda;
- defender cada decisión de DECISIONES.md y las alternativas que descartaste;
- adaptar tu solución en vivo a un cambio que se te planteará;
- responder por cualquier parte de lo que entregaste.

Lo que no puedas explicar o defender en la sustentación no cuenta como evidencia, aunque esté en la entrega. Usa la IA como apoyo, pero toma tú cada decisión y asegúrate de entender todo lo que entregas.

## 10. Criterio de completitud

Tu prueba está completa cuando se cumple todo lo siguiente:
- Parte 1: La pantalla de consulta funciona contra la API simulada en sus tres estados y las pruebas de componentes pasan con un solo comando.
- Parte 2: El formulario valida, protege los datos sensibles y la sesión, y pasa la revisión automática de accesibilidad.
- Parte 3: La vista maneja el volumen sin bloquear la interfaz, INCIDENTE.md tiene causa raíz con evidencia y GUIA-EXTENSION.md permite agregar una pantalla sin ayuda.
- DECISIONES.md registra cada decisión con sus alternativas y las tres horas.

Una parte incompleta se evalúa por lo que muestra; lo que no alcanzaste a hacer se explorará en la sustentación.

## 11. Entrega

Entrega un repositorio Git con commits pequeños y descriptivos (la historia de commits se revisa) y un README con los comandos para instalar, ejecutar y probar.

Archivos obligatorios:
- `README.md`
- `DECISIONES.md`
- `INCIDENTE.md`
- `RIESGOS.md`
- `GUIA-EXTENSION.md`