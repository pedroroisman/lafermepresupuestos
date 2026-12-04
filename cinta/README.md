# Cinta

Presupuestos y seguimiento para comercios que venden a medida. Dominio: **heycinta.com**.

Esta carpeta es la app nueva. La herramienta de La Ferme (la raíz del repo) sigue igual y no se toca.

## Qué tiene la etapa 1 (Base)

- Ingreso sin contraseña: enlace por email o Google (Supabase Auth).
- Alta del comercio: nombre, idioma, moneda, medidas e impuesto.
- Tres roles por comercio: dueño, encargado y vendedor. El dueño invita por email; al entrar con ese email, la persona queda en el equipo.
- Ajustes: tu cuenta, comercio, marca (logo y color), sucursales y equipo.
- Inglés y castellano (`src/lib/i18n`).
- Estructura de la app con las cinco secciones (Para hoy, Presupuestos, Calcular, Clientes, Resumen). Su contenido llega en las etapas 2 y 3.
- Datos separados por comercio con seguridad por fila en Postgres (`supabase/migrations`).

## Puesta en marcha

### 1. Supabase

1. Creá un proyecto en [supabase.com](https://supabase.com).
2. En **SQL Editor**, pegá y ejecutá `supabase/migrations/20261204000000_base.sql`.
   (Con la CLI de Supabase: `supabase link` y `supabase db push`.)
3. En **Authentication → URL Configuration**:
   - Site URL: `https://heycinta.com` (o `http://localhost:3000` mientras probás).
   - Redirect URLs: `http://localhost:3000/auth/callback` y `https://heycinta.com/auth/callback`.
4. En **Authentication → Sign In / Providers**, activá **Google** con un cliente OAuth de Google Cloud.
   La URL de retorno que pide Google es la que muestra Supabase en esa pantalla.
5. En **Project Settings → API** copiá la URL del proyecto y la *publishable key*.

### 2. Variables de entorno

Copiá `.env.example` a `.env.local` y completalo:

| Variable | De dónde sale |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Project Settings → API |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase → Project Settings → API |
| `NEXT_PUBLIC_SITE_URL` | `http://localhost:3000` en tu compu; `https://heycinta.com` en producción |
| `BLOB_READ_WRITE_TOKEN` | Vercel → Storage → Blob (para los logos) |

### 3. Correr en tu compu

```bash
cd cinta
npm install
npm run dev
```

Abrí http://localhost:3000.

### 4. Vercel

Creá un proyecto nuevo en Vercel desde este mismo repositorio, con **Root Directory = `cinta`**. Así queda separado del proyecto de La Ferme.
Cargá las variables de entorno, conectá un Blob store y asigná el dominio `heycinta.com`.

## Cómo está organizado

```
src/
  proxy.ts                  Renueva la sesión y manda a /login a quien no entró
  lib/supabase/             Clientes de Supabase (servidor y proxy)
  lib/session.ts            Usuario, comercio activo y rol
  lib/i18n/                 Textos en castellano (es.ts) e inglés (en.ts)
  app/login                 Ingreso
  app/auth/callback         Vuelta desde el email o Google
  app/onboarding            Alta del comercio
  app/(app)/                Pantallas con sesión: menú y secciones
  app/(app)/ajustes         Cuenta, comercio, marca, sucursales y equipo
supabase/migrations/        Tablas, funciones y seguridad por fila
```

## Reglas para seguir construyendo

- Toda consulta usa el cliente con la sesión del usuario (`lib/supabase/server.ts`). La seguridad por fila es la que separa comercios; no usar la clave de servicio en pantallas.
- Cada Server Action verifica el rol con `requireRole` antes de escribir.
- Ningún mensaje sale solo: la app arma el enlace (WhatsApp, SMS, email) y lo manda el vendedor.
- Textos nuevos: agregarlos en `es.ts` y `en.ts` (TypeScript avisa si falta uno).
- Diseño: tokens y componentes base en `src/app/globals.css`; criterios en el lienzo de identidad.
