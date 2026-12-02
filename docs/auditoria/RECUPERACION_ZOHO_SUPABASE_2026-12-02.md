# Recuperación de Zoho y Supabase y centro de integraciones — 2 de diciembre de 2026

Rama `integracion-portal-panel`. Respaldo previo: `respaldo/antes-recuperacion-real` (91eacc7). Solo commits locales: sin
push, sin merge a `main`, sin migraciones nuevas ni remotas.

**En este encargo no se llamó a Zoho, Supabase ni correo.** Todo se probó con servicios falsos. Antes de recibir este
encargo (durante la entrega anterior) sí se hizo una comprobación real de solo lectura: respondieron Zoho CRM y Projects y
la base, el Storage y los ajustes de Auth de Supabase. Eso describe aquel momento, no se ha vuelto a comprobar.

## 1. Por qué Zoho dejó de aparecer conectado

La pantalla con «faltan credenciales» y «Projects sin portal» es la de la **demostración** (`/demo/integraciones`). La
demostración ejecuta un servidor dentro del navegador, sin Zoho ni Supabase por diseño; las tarjetas de la entrega anterior
mostraban esa configuración vacía como si fuera la tuya, y el panel de demostración no ofrecía un enlace al panel real.

Comprobado en el equipo, sin red:

- Al leer `server/.env` con el código del servidor: Zoho, portal de Projects, Supabase, clave publicable y `ADMIN_TOKEN`
  quedan reconocidos. WorkDrive y correo quedan sin configurar.
- `PORTAL_MODO_DEMO` no está definida y, además, solo afecta al portal del cliente; no desactiva Zoho ni el inicio de sesión.
- No hay variables del sistema que pisen a las del archivo.
- No se perdieron archivos respecto de `fase-diseno-demo` ni de `main`.
- `vite preview` (puerto 4173) servía solo la interfaz, sin backend. Corregido después: ahora monta la misma API.

**Correo (Gmail → Resend).** Ninguna rama contiene un envío por SMTP. Gmail aparece solo en `supabase/README.md`, como
configuración SMTP que se captura en el panel de Supabase para los correos de recuperación de contraseña. Resend se añadió
en el commit 5f1d145 para la cola de avisos del portal; el historial no explica la elección. `EMAIL_USER`, `EMAIL_PASS`,
`SUPABASE_JWKS_URL` y `DATABASE_URL` no los consume ningún código.

## 2. Código recuperado y reutilizado

No hubo que reconstruir integraciones. Se reutilizan la autenticación y renovación de token de Zoho, el cliente y las
lecturas de CRM y Projects, el mapeo de folio y compuertas, los adaptadores de Projects, CRM y WorkDrive, el motor de
sincronización, las referencias y la bitácora en Supabase, la auditoría, Supabase Auth con perfiles y roles, y la cola de
correo. Lo nuevo es la vista de proyectos existentes, la ruta para vincularlos y la reorganización de la pantalla.

**Tablas usadas por la aplicación:** `proyectos`, `sistemas_fotovoltaicos`, `documentos`, `documento_datos_declarados`,
`requisitos_documentales`, `resoluciones_documentales`, `aprobaciones_checklist_g2`, `perfiles`, `portal_accesos`,
`auditoria_eventos`, `sincronizaciones`, `referencias_externas`, `portal_recepciones`, `expediente_participantes_versiones`,
`portal_preparacion`, `portal_entregas_fisicas`, `portal_eventos_documentales`, `portal_documentos_generados`,
`portal_citas`, `portal_citas_historial`, `portal_agenda_config`. Las de contactos, cola e intentos de correo se usan solo
mediante funciones SQL. `acuerdos_paer` existe en las migraciones y no tiene consumidor en el código.

## 3. Variables de entorno (`server/.env`)

| Variable | Para qué | Estado local |
| --- | --- | --- |
| `ZOHO_CLIENT_ID`, `ZOHO_CLIENT_SECRET`, `ZOHO_REFRESH_TOKEN` | Zoho | Definidas |
| `ZOHO_PROJECTS_PORTAL_ID` | Portal de Projects | Definida |
| `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` | Auth, base y Storage | Definidas |
| `ADMIN_TOKEN` | Acceso de emergencia | Definida |
| `ZOHO_WORKDRIVE_ROOT_FOLDER_ID` | WorkDrive | Falta |
| `PORTAL_RESEND_API_KEY`, `PORTAL_CORREO_DESDE`, `APP_URL` | Correo del portal | Faltan |
| `KV_PERMITIR_VINCULOS` | Autoriza guardar vínculos en Supabase | Nueva; vacía = apagado |

## 4. Rutas

| Modo | Entrada | Comportamiento |
| --- | --- | --- |
| Demostración | `/demo/admin` (panel) y `/demo/portal/demos` (siete escenarios) | Datos ficticios, sin servicios externos, con reinicio |
| Real | `/admin` | Sin sesión verificada por el backend va a `/acceso`. Nunca muestra datos de ejemplo |

`/admin/...` redirige a la ruta equivalente del panel (`/admin/integraciones` → `/integraciones`).

## 5. Estado verificable por integración

«Código probado» significa pruebas con servicios falsos. Ninguna fila se verificó en vivo en este encargo.

| Integración | Configurada | Lectura | Escritura |
| --- | --- | --- | --- |
| Zoho CRM | Sí | Código probado; en vivo pendiente | No verificada |
| Zoho Projects | Sí, con portal | Código probado; en vivo pendiente | No verificada |
| Zoho WorkDrive | No | Pendiente | No verificada |
| Supabase Auth / base / Storage | Sí | Código probado; en vivo pendiente | No verificada |
| Correo | No | No aplica (comprobar no envía) | No verificada |
| WhatsApp | No implementado | — | — |

Cada tarjeta de **Integraciones → Conexiones** comprueba solo su servicio, con lecturas, y no se declara operativa por
tener credenciales.

## 6. Entrar con tu usuario existente

Antes, reemplaza las credenciales expuestas (sección 10). Después:

1. Cierra los servidores que sigan abiertos de antes.
2. En `C:\Kairovolt` ejecuta `npm run dev`, `npm run build` y `npm run preview`, o `npm start` (`http://127.0.0.1:8787`).
3. Abre la dirección que muestre la terminal seguida de `/admin`.
4. Escribe el correo y la contraseña de tu usuario de Supabase. Necesita un perfil activo y con rol válido en `perfiles`.

## 7. Ver tus proyectos de Zoho

1. Abre `/admin/integraciones?pestana=conexiones` y comprueba Zoho Projects, Zoho CRM y Supabase.
2. En **Proyectos vinculados** pulsa **Leer proyectos de Zoho**. Es solo lectura.
3. Aparecen los proyectos del portal configurado (hasta 100), también los que no tienen folio.
4. Para que un proyecto entre en la cartera y tenga expediente, su nombre en Zoho debe empezar con `KV-AAAA-NNN`. Los demás
   salen como «Sin folio KV». Cambiar el nombre en Zoho es decisión tuya; la aplicación no lo hace.
5. **Vincular** guarda solo la referencia folio ↔ proyecto en Supabase (y su auditoría). Está apagado hasta definir
   `KV_PERMITIR_VINCULOS=true` y reiniciar. Vuelve a comprobar folio, identificadores y duplicados; el parecido de nombres
   nunca vincula.

Si algo falla, la pantalla indica el servicio y el motivo sin mostrar claves. Con un error `OAUTH_SCOPE_MISMATCH` hay que
generar un refresh token nuevo con el permiso faltante (`docs/ZOHO_SETUP.md`).

## 8. Cambios en la interfaz

- Integraciones con cuatro pestañas: Conexiones, Proyectos vinculados, Sincronización, Historial y diagnóstico.
- Conexiones: cinco tarjetas compactas (Supabase agrupa Auth, base y Storage); WhatsApp figura como funcionalidad futura.
- Sincronización: buscador de proyecto, vista previa con nombres comprensibles e identificadores en «Detalles avanzados».
- Historial: filtros por servicio, proyecto, resultado y fecha.
- Un solo indicador de entorno. En la demostración hay un botón «Entrar al panel real».
- Panel real sin datos: estado de error con causa, pasos de corrección y reintento.
- La landing y el portal del cliente no se rediseñaron.

**Defecto corregido:** en modo real, la simulación intentaba guardar pasos en `sincronizaciones` (un estado que la tabla no
admite, y además los pasos omitidos o fallidos). Ahora una simulación no escribe nada.

## 9. Pruebas

- `npx tsc --noEmit`: sin errores.
- `npx vitest run`: 567 pruebas en 54 archivos, todas aprobadas.
- `npm run build`: correcto (persiste el aviso de paquetes mayores de 500 kB).
- Navegador, panel real con Zoho y Supabase falsos: sin sesión redirige a `/acceso`; ni la URL ni `localStorage`
  autorizan; lista los proyectos; vincular queda deshabilitado; la simulación no produce escrituras; con Zoho caído muestra
  error y ningún dato ficticio; sin desbordamiento en 390 px en Conexiones y Proyectos vinculados.
- Navegador, demostración: los recorridos y flujos anteriores pasan, sin llamadas a `/api` desde `/demo`. La interfaz sí
  carga las tipografías desde Google Fonts.

## 10. Pendiente y limitaciones

**Credenciales por reemplazar antes de usar los servicios:** secreto del cliente y refresh token de Zoho, clave secreta de
Supabase, `ADMIN_TOKEN` y la contraseña de aplicación guardada en `EMAIL_PASS` (actualízala también en el SMTP de Supabase
si es la misma). El commit da35d67, ya publicado, conserva en el historial un fragmento de 15 caracteres hexadecimales que
conviene tratar como expuesto.

Para la primera comprobación conviene un refresh token **solo de lectura** (alcances `.READ` de CRM, portales, proyectos y
tareas): así Zoho mismo impide escribir. La simulación y algunas lecturas pueden pedir además `tasklists` y `users`.

- Las escrituras que ya existían siguen disponibles para los roles autorizados en el panel real (por ejemplo, registrar
  observaciones y cambios de compuerta hacia Zoho). `KV_PERMITIR_VINCULOS` no las controla; no las uses mientras la fase
  sea de solo lectura.
- La dirección «Abrir en Zoho» se construye a partir del portal y no se ha verificado en tu cuenta.
- Se leen hasta 100 proyectos por portal.
- El historial muestra el usuario solo en los eventos de auditoría, visibles para administración.
- `/api/integracion/estado` es público y canjea un token de Zoho cuando se carga la aplicación real, incluida la landing.
  No se cambió; con el servidor encendido eso ya es un contacto con Zoho.
- Faltan WorkDrive y correo; WhatsApp no está implementado.
