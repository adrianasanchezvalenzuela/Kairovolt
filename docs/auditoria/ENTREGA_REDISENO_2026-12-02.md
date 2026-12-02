# Entrega: integración y rediseño del panel IDC — 2 de diciembre de 2026

Rama `integracion-portal-panel`. Respaldo previo: `respaldo/antes-rediseno-panel` (b1461b9). Solo commits locales: sin push,
sin merge a `main`, sin migraciones nuevas ni remotas y sin escrituras en Zoho, Supabase, correo o WhatsApp.

## 1. Diagnóstico de la integración

Detalle en [DIAGNOSTICO_INTEGRACION_2026-12-01.md](DIAGNOSTICO_INTEGRACION_2026-12-01.md). Zoho y Supabase siguen
implementados y responden en el equipo local.

## 2. Implementaciones recuperadas

No hubo que reconstruir ninguna: los adaptadores de Zoho (CRM, Projects, WorkDrive), Supabase (Auth, base de datos,
Storage), las rutas administrativas, la Bandeja IDC y la cola de correo ya estaban en la rama. No existe en ninguna rama
un envío por SMTP (`EMAIL_USER`/`EMAIL_PASS` no las consume ningún código).

## 3. Por qué parecían desactivadas

- `/demo/...` no llama a servicios externos, por diseño.
- El panel real exige sesión; sin ella redirige a `/acceso`.
- El modo real necesita el backend en ejecución con sus variables.
- `PORTAL_MODO_DEMO` no está definida en `server/.env`; no era la causa.

## 4. Rutas

| Modo | Entrada | Otras |
| --- | --- | --- |
| Demostración | `/demo/portal/demos` (siete escenarios) | `/demo/panel`, `/demo/portal-idc` |
| IDC real | `/acceso` | `/panel`, `/proyectos`, `/portal-idc`, `/bandeja`, `/integraciones`, `/configuracion` |

La landing corporativa sigue en `/`; el logotipo del panel vuelve a ella.

## 5. Cambios visuales y funcionales

- **Centro de control:** indicadores que abren la lista ya filtrada, prioridades calculadas, etapas, citas, documentos y consultas.
- **Proyectos:** tabla, tarjetas y Kanban G0–G3 de solo lectura (arrastrar no avanza compuertas).
- **Documentos:** seis vistas, búsqueda y catálogo de correspondencias; distingue prevalidación digital de recepción física.
- **ReadyCheck:** agrupación por proyecto, severidad, compuerta y tipo; etapa actual frente a futura; las decisiones siguen siendo humanas.
- **Cronograma:** Gantt y tabla. **Seguimiento CFE:** cronología con fechas confirmadas, planeadas o sin dato, días naturales y hábiles.
- **Indicadores:** fórmulas visibles y metas/estimaciones en una tabla aparte, no como resultados.
- **Centro de integraciones:** configurado, autenticado, lectura verificada y última escritura en bitácora, por separado.
- **Configuración:** ocho secciones, cada una marcada como editable o de solo lectura; consulta de auditoría (solo administrador).
- **Gestión del portal:** integrada al panel, con Bandeja de atención y búsqueda por folio; en modo real usa la agenda y la disponibilidad persistentes.
- **Navegación:** iconos Lucide, «ReadyCheck» en el menú, ajustes para pantallas chicas.
- **Datos de demostración:** coherentes por compuerta y ligados a lo que ocurre en el portal. Con 10 proyectos: 3 con
  bloqueantes (7 validaciones; antes 42), 78 validaciones «no cumple» (antes 164) y 68 obligatorios faltantes o vencidos
  (22 ya exigibles y 46 de compuertas posteriores; antes 113). El cambio sale de corregir expedientes que figuraban como
  liberados sin sus documentos, no de cambiar cifras a mano.

## 6. Conectado de verdad (comprobado en local, solo lectura, 2 de diciembre)

| Servicio | Configurado | Autenticado | Lectura |
| --- | --- | --- | --- |
| Zoho CRM | Sí | Sí | Sí (tratos). Listar módulos requiere el alcance `ZohoCRM.settings.modules.READ` |
| Zoho Projects | Sí | Sí | Sí |
| Supabase base de datos | Sí | Sí | Sí |
| Supabase Storage | Sí | Sí | Sí (lista de contenedores) |
| Supabase Auth | Sí | No comprobado | Sí (configuración pública) |
| Auditoría | — | — | Sí (2 eventos) |
| Zoho WorkDrive | No | — | — |
| Correo del portal | No | — | — |
| WhatsApp | No existe integración | — | — |

Sin credencial, las rutas administrativas probadas responden 401 y el navegador sin sesión termina en `/acceso`.
**No verificado:** inicio de sesión con contraseña, cualquier escritura, archivos reales en Storage y el despliegue público.

## 7. Simulado

En `/demo`: expedientes, revisiones, citas, consultas, avance CFE, avisos, destinatarios del aviso al gestor, correo y
sincronización con Zoho. La simulación de sincronización del modo real tampoco escribe.

## 8. Pendiente

- Aviso por correo al gestor cuando hay cita nueva: no hay dónde guardar destinatarios (requiere una migración nueva) ni envío activo.
- Correo al cliente: configurar `PORTAL_RESEND_API_KEY`, `PORTAL_CORREO_DESDE`, `APP_URL` y programar `npm run correo:portal`.
- WhatsApp, WorkDrive, consultas de proyectos nuevos y registro del avance CFE en modo real.
- El Gantt no dibuja dependencias porque la fuente no las entrega.
- Sin credenciales de Zoho, el panel fuera de `/demo` muestra datos de ejemplo rotulados «Datos MOCK».
- **Seguridad:** un fragmento de 15 caracteres hexadecimales se quitó de `server/.env.example`, pero sigue en el
  historial publicado (commit `da35d67`). Si formaba parte de una credencial, conviene rotarla.

## 9. Pruebas

| Prueba | Resultado |
| --- | --- |
| `npm run typecheck` | Sin errores |
| `npm test` | 554 pruebas en 53 archivos, todas pasan |
| `npm run build` | Correcto (aviso de tamaño de un paquete mayor a 500 kB) |
| Recorrido en navegador (Edge, compilación estática) | Landing, siete escenarios y pantallas del panel, sin errores de página |
| Flujos portal ↔ panel | Revisión documental, Carta Poder, citas, disponibilidad, consultas, instalación y reinicio: pasan |
| Anchos 390, 820 y 1440 px | Sin desbordamiento horizontal en las pantallas revisadas |
| Aislamiento de la demostración | Ninguna petición `/api` ni escritura sale del navegador; el único host externo es Google Fonts (lectura) |

## 10. Archivos modificados

`git diff --name-status b1461b9 HEAD` da la lista completa. Zonas: `src/pages`, `src/components`, `src/application`,
`src/data`, `src/demo`, `src/features/portal-idc`, `src/styles`, `server/app.ts`, `server/config.ts`,
`server/integracion/verificar.ts`, `server/.env.example` y `docs/auditoria`. Rutas nuevas del servidor, ambas de solo
lectura: `GET /api/admin/integracion/verificar` y `GET /api/admin/auditoria`.

## 11. Migraciones nuevas

Ninguna. Las históricas no se tocaron.

## 12. Cómo probar

**Demostración:** `npm install`, `npm run dev`, abrir `http://localhost:5173/demo/portal/demos`. Elegir un escenario y, en
otra pestaña, `http://localhost:5173/demo/portal-idc`. «Reiniciar demostración» devuelve el estado inicial.

**Real:** con `server/.env` completo, `npm run dev`, abrir `http://localhost:5173/acceso`, iniciar sesión con un usuario
IDC y usar «Integraciones → Comprobar conexiones» (solo lee). Confirmar citas, cambiar disponibilidad o revisar
documentos en este modo sí escribe en los servicios reales.
