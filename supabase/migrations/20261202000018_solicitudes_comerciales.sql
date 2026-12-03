-- ============================================================
-- KAIROVOLT | MIGRACION 018
-- Solicitudes comerciales: recepción preliminar de consultas del formulario
-- público, su seguimiento, eventos de captación (sin datos personales) y
-- encuesta opcional. Zoho CRM sigue siendo la fuente de verdad comercial una
-- vez vinculada la oportunidad (aquí solo queda la referencia).
-- Solo crea objetos nuevos: no modifica ni borra nada existente.
-- ============================================================

begin;

create sequence if not exists public.solicitudes_comerciales_numero;

create table if not exists public.solicitudes_comerciales (
    referencia text primary key
        default ('PRE-' || to_char(now() at time zone 'America/Hermosillo', 'YYYY') || '-'
                 || lpad(nextval('public.solicitudes_comerciales_numero')::text, 4, '0'))
        check (referencia ~ '^PRE-[0-9]{4}-[0-9]{3,}$'),
    -- Identificador aleatorio de la sesión del formulario: evita registrar dos veces el mismo envío.
    sesion text not null unique check (length(sesion) between 16 and 64),
    codigo_hash text not null check (codigo_hash ~ '^[0-9a-f]{64}$'),
    datos jsonb not null,
    gestion jsonb not null,
    version integer not null default 1 check (version >= 1),
    creado_en timestamptz not null default now(),
    actualizado_en timestamptz not null default now()
);
create index if not exists solicitudes_comerciales_creado_idx on public.solicitudes_comerciales (creado_en desc);

create table if not exists public.captacion_eventos (
    sesion text not null check (length(sesion) between 8 and 64),
    tipo text not null check (tipo in ('visita', 'inicio', 'paso', 'envio', 'primera_atencion', 'contacto', 'conversion', 'encuesta')),
    paso smallint not null default -1 check (paso between -1 and 3),
    creado_en timestamptz not null default now(),
    primary key (sesion, tipo, paso)
);
create index if not exists captacion_eventos_creado_idx on public.captacion_eventos (creado_en desc);

create table if not exists public.captacion_encuestas (
    referencia text primary key references public.solicitudes_comerciales(referencia) on delete cascade,
    facilidad smallint not null check (facilidad between 1 and 5),
    claridad text check (claridad in ('si', 'parcialmente', 'no')),
    comentario text check (comentario is null or length(comentario) <= 600),
    creado_en timestamptz not null default now()
);

-- Solo el backend (service_role) accede. Ni anon ni authenticated: el panel pasa siempre por el servidor.
alter table public.solicitudes_comerciales enable row level security;
alter table public.captacion_eventos enable row level security;
alter table public.captacion_encuestas enable row level security;
revoke all on public.solicitudes_comerciales, public.captacion_eventos, public.captacion_encuestas from public, anon, authenticated;
grant select, insert, update on public.solicitudes_comerciales to service_role;
grant select, insert on public.captacion_eventos, public.captacion_encuestas to service_role;
grant usage, select on sequence public.solicitudes_comerciales_numero to service_role;

commit;
