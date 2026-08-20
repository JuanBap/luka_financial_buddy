# Luka — Financial buddy

Aplicación financiera personal construida con Next.js 16, PostgreSQL de Supabase, Supabase Auth y Drizzle ORM. Está preparada para ejecutarse localmente y desplegarse en Vercel sin almacenamiento local persistente.

## Configuración local

1. Crea un proyecto en Supabase.
2. Copia `.env.example` como `.env.local` y completa:
   - `DATABASE_URL`: usa la cadena **Transaction pooler** (puerto `6543`) de Supabase.
   - `NEXT_PUBLIC_SUPABASE_URL`.
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (o la anon key antigua).
   - `LUKA_OWNER_EMAIL`: el Gmail que debe recibir los datos existentes.
3. Crea el esquema y los datos iniciales:

```bash
npm run db:migrate
```

4. En Supabase, configura **Authentication > URL Configuration** con `http://localhost:3000/auth/callback` y, para producción, `https://TU-DOMINIO.vercel.app/auth/callback` en Redirect URLs.
5. Inicia la aplicación y crea la cuenta desde `/login`:

```bash
npm run dev
```

La aplicación queda disponible en [http://localhost:3000](http://localhost:3000).

### Importar los datos locales existentes

Después de aplicar las migraciones, puedes reemplazar los datos iniciales de Supabase con el contenido de `luka.db`:

```bash
npm run db:import-sqlite -- --replace
```

El importador no sube el archivo SQLite a Git y no imprime valores financieros. `--replace` es obligatorio porque el proceso vacía las tablas de negocio del destino antes de copiarlas. En el siguiente inicio de sesión, el usuario cuyo correo coincide con `LUKA_OWNER_EMAIL` reclama esos datos. Para otra ruta usa `SQLITE_PATH=/ruta/base.db`.

## Despliegue en Vercel

1. Importa el repositorio en Vercel.
2. Agrega las cuatro variables de `.env.example` en **Project Settings > Environment Variables** para Production (y Preview si deseas que los previews usen esa base).
3. Despliega. Vercel detecta `vercel-build`, ejecuta las migraciones pendientes de Drizzle y luego compila Next.js.

No agregues una `NEXT_PUBLIC_` delante de `DATABASE_URL`: esa variable es exclusivamente del servidor. La URL y la publishable key sí son públicas por diseño; nunca uses la `service_role` key en una variable pública.

## Comandos

```bash
npm run dev          # desarrollo
npm run typecheck    # tipos de TypeScript
npm run lint         # ESLint
npm run build        # build de Next.js
npm run db:generate  # genera una migración al cambiar el esquema
npm run db:migrate   # aplica migraciones a DATABASE_URL
npm run db:studio    # inspección con Drizzle Studio
npm run db:import-sqlite -- --replace # copia la base local a Supabase
```

## Arquitectura de datos

- Las consultas de la aplicación se ejecutan únicamente en Server Components y Server Actions.
- El driver usa `prepare: false` y una conexión por instancia para ser compatible con el transaction pooler de Supabase y el runtime serverless de Vercel.
- Supabase Auth protege todas las rutas de negocio; `/login` es la única ruta pública de la interfaz.
- Cada tabla de negocio tiene un `user_id`; las acciones del servidor filtran por el usuario autenticado y las políticas RLS de Supabase aplican el mismo aislamiento a su API.
- El primer login de `LUKA_OWNER_EMAIL` reclama los datos históricos sin exponerlos a usuarios que se registren antes. Cada cuenta adicional recibe perfil, categorías y presupuesto propios.
- El esquema vive en `src/db/schema.ts` y las migraciones versionadas en `drizzle/`.
