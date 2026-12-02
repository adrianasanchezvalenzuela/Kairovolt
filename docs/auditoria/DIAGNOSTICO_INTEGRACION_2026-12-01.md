# Diagnóstico de integración — 1 de diciembre de 2026

Rama revisada: `integracion-portal-panel` (b1461b9). Respaldo local: `respaldo/antes-rediseno-panel`.
Las comprobaciones contra Zoho y Supabase fueron **solo de lectura** (peticiones GET en el servidor local con la
configuración privada). No se escribió en ningún servicio, no se envió correo y no se ejecutaron migraciones.

## 1. Conclusión

Las integraciones **no se perdieron ni se desactivaron en el código**. En el equipo local, Zoho y Supabase responden.

| Comprobación (local, 01-12-2026) | Resultado |
| --- | --- |
| OAuth de Zoho (refresh token) | Autenticado |
| Zoho Projects: portales | 1 portal leído |
| Zoho CRM + Projects: proyectos | 1 proyecto leído, con trato enlazado, 4 compuertas, 1 observación, 1 actividad |
| Zoho CRM: lista de módulos | **Falla 401 `OAUTH_SCOPE_MISMATCH`**: el token no tiene `ZohoCRM.settings.modules.READ` |
| Supabase: catálogo documental | 34 requisitos |
| Supabase: perfiles | 2 usuarios (rol activo: admin) |
| Supabase: bitácora de sincronización | 2 registros |
| Supabase: accesos del portal | Consulta correcta, 0 accesos para KV-2026-004 |
| Rutas administrativas sin credencial | 401 |
| WorkDrive | Deshabilitado: falta `ZOHO_WORKDRIVE_ROOT_FOLDER_ID` |

No verificado: inicio de sesión con correo y contraseña (no se usó ninguna contraseña), cualquier escritura, el
despliegue público (Vercel), Supabase Storage con archivos reales y el estado de las migraciones remotas más allá de
lo que implican las consultas anteriores.

## 2. Por qué parecían desactivadas

1. Las rutas `/demo/...` no llaman a ningún servicio, por diseño.
2. El panel real (`/panel`) exige iniciar sesión. Sin sesión redirige a `/acceso`; antes mostraba datos de ejemplo.
3. El modo real necesita el backend en ejecución con sus variables (`npm run dev`, `npm start` o funciones de Vercel
   con las variables configuradas allí; esto último no está comprobado).
4. `PORTAL_MODO_DEMO` **no está definida** en `server/.env`, así que no era la causa local.

## 3. Cómo se interpreta `PORTAL_MODO_DEMO`

`server/config.ts` la activa con `1`, `true`, `si` o `sí`. Además el portal queda en demostración si no hay Zoho ni
Supabase. Afecta **solo al portal del cliente y lo que depende de él** (adaptadores en memoria, catálogo de ejemplo,
citas y accesos en memoria, sin verificación de correo ni cola de envío). **No** desactiva el inicio de sesión con
Supabase ni las rutas de Zoho del panel. En un despliegue real debe estar ausente o en `false`.

## 4. Autenticación y permisos (código)

- Sesión: correo y contraseña contra Supabase Auth, o `ADMIN_TOKEN`; ambos se cambian por una cookie HttpOnly firmada.
- Cada petición vuelve a leer el perfil activo (caché de 15 s). Si Supabase falla, responde 503; no concede acceso.
- Roles: admin, coordinación administrativa, proyectista, supervisor de campo y consulta. La matriz está en
  `src/domain/usuarios/permisos.ts` y se exige en el backend. Quién puede liberar compuertas o escribir en Zoho sigue
  marcado como supuesto por confirmar con IDC.
- Las rutas `/api/demo/*` solo existen en el servidor de desarrollo y usan memoria separada.

## 5. Servicios y adaptadores

| Pieza | Estado |
| --- | --- |
| `server/zoho/` (OAuth, cliente, lectura, escritura, observaciones, mapeo, adaptadores CRM/Projects/WorkDrive) | Presente y en uso |
| `server/integracion/` (sincronización con simulación por defecto, bitácora, referencias) | Presente y en uso |
| `server/supabase/` (cliente, login, perfiles, usuarios, cuenta, auditoría) | Presente y en uso |
| `server/portal/`, `server/citas/`, `server/correo-portal.ts`, `server/expediente.ts` | Presentes y en uso |

Escrituras existentes (no se ejecutaron): compuerta y observación hacia Zoho, sincronización de proyecto
(`simular` es verdadero por defecto), usuarios, citas, revisiones, recepciones y accesos del portal.

## 6. Historial de Git

- El único borrado de archivos en todas las ramas es el commit `da35d67` («push»): versiones tempranas de pantallas y
  un mock del portal, sustituidas por las actuales. No se perdió ningún servicio en las integraciones de ramas.
- `fase-diseno-demo` no cambió nada en `server/` ni en `supabase/`.
- `EMAIL_USER`, `EMAIL_PASS`, `SUPABASE_JWKS_URL` y `DATABASE_URL`: **ningún código de ninguna rama los usa**. No hay
  una implementación de correo SMTP que recuperar.

## 7. Variables de entorno

- Usadas: `ZOHO_CLIENT_ID`, `ZOHO_CLIENT_SECRET`, `ZOHO_REFRESH_TOKEN`, `ZOHO_PROJECTS_PORTAL_ID`, `ADMIN_TOKEN`,
  `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`.
- Opcionales y ausentes en local: `ZOHO_WORKDRIVE_ROOT_FOLDER_ID` (WorkDrive), `PORTAL_RESEND_API_KEY` y
  `PORTAL_CORREO_DESDE` (envío de correo), `APP_URL` (enlaces en correos), `SESSION_SECRET`, `PORTAL_MODO_DEMO`.
- Presentes pero sin consumidor: `SUPABASE_JWKS_URL`, `EMAIL_USER`, `EMAIL_PASS`.

## 8. Tablas de Supabase

- Con consumidor: perfiles, proyectos, expedientes, documentos, referencias externas, sincronizaciones, auditoría,
  requisitos, tablas del portal, y vía `server/expediente.ts` los datos declarados, sistemas fotovoltaicos,
  resoluciones y aprobaciones de checklist.
- Cola y contactos de correo: se usan mediante funciones RPC.
- `acuerdos_paer`: **sin consumidor** en la aplicación.

## 9. Correo y WhatsApp

- Correo: existe una cola con envío por Resend, inactiva sin sus dos variables. La recuperación de contraseña la envía
  Supabase.
- WhatsApp: no existe integración. Debe mostrarse como pendiente.

## 10. Hallazgos que requieren acción de IDC

1. `server/.env.example` contenía en la línea 13 un fragmento suelto de 15 caracteres hexadecimales (commit
   `da35d67`, ya publicado en GitHub). No coincide con ningún valor actual de `server/.env`. Se quitó del archivo, pero
   **sigue en el historial**; si pudo ser parte de una credencial, conviene rotarla.
2. Para listar módulos de CRM, regenerar el refresh token con el alcance `ZohoCRM.settings.modules.READ`.
3. WorkDrive y correo requieren la configuración indicada en la sección 7.
