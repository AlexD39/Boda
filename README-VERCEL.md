# Invitación de boda — despliegue en Vercel

## Arquitectura

- Next.js/React sirve el frontend.
- Las rutas `/api/config` y `/api/rsvp` son el backend Node.js.
- PostgreSQL almacena la configuración y las confirmaciones.
- Docker se utiliza únicamente para PostgreSQL en desarrollo local.

## Desarrollo local

```bash
docker compose up -d
copy .env.example .env.local
npm install
npm run dev
```

La invitación estará en `http://localhost:3000` y el panel privado en `http://localhost:3000/admin`.

## Base de producción

Crea una base PostgreSQL administrada y ejecuta `database/init.sql`. Puedes usar Supabase, Neon u otro proveedor compatible. Copia su cadena de conexión completa.

## Variables de Vercel

- `DATABASE_URL`: cadena de conexión PostgreSQL.
- `ADMIN_PIN`: NIP privado para el panel de los novios.

Importa el repositorio en Vercel. El framework y el comando `npm run build` se detectan automáticamente.

### Fotos del carrusel con Supabase Storage

Agrega también estas variables en Vercel:

- `SUPABASE_URL`: URL del proyecto de Supabase.
- `SUPABASE_SECRET_KEY`: clave `sb_secret_...` privada del servidor. Nunca uses el prefijo `NEXT_PUBLIC_`. La variable antigua `SUPABASE_SERVICE_ROLE_KEY` también es compatible.
- `SUPABASE_STORAGE_BUCKET`: nombre opcional; por defecto `wedding-gallery`.

El bucket público se crea automáticamente con la primera subida. Se aceptan archivos JPG, PNG, WebP o AVIF de hasta 4 MB y el panel optimiza las fotografías grandes antes de enviarlas.

## Invitaciones individuales

Desde `/admin`, los novios indican el nombre, los pases y un código. Después pueden copiar el enlace o descargar un PDF personalizado. La invitación pública no muestra estas herramientas.
