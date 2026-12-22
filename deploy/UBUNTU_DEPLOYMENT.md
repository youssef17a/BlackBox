# Despliegue de BlackBox Studio en Ubuntu Server

Todo el almacenamiento (datos, copias de seguridad e imágenes optimizadas de servicios y logotipos) reside localmente en tu propio servidor Ubuntu dentro de `DATA_DIR` (por defecto `./data`), sin depender de servicios externos.

## 1. Instalación automática con `install.sh`

Sube o clona el proyecto en tu Ubuntu Server (22.04 / 24.04 LTS) y ejecuta:

```bash
chmod +x install.sh actualizar-web.sh
sudo bash install.sh
```

El instalador se encarga automáticamente de:
- Instalar Node.js 22 LTS, Nginx, PM2, OpenSSL y UFW.
- (Opcional) Instalar PostgreSQL local y aplicar `database/postgresql-schema.sql`.
- Generar `.env` seguro con claves aleatorias (`SESSION_SECRET` y `APP_ENCRYPTION_KEY`) sin sobrescribirlo si ya existe.
- Crear los directorios locales `data/`, `data/uploads/` y `data/backups/`.
- Instalar dependencias, compilar con `npm run build` y arrancar el servicio con PM2.
- Configurar Nginx como proxy inverso (límite de 15 MB para subida de fotografías) y, si indicas dominio, emitir HTTPS con Let's Encrypt.

## 2. Actualizar cuando subas cambios a Git (`actualizar-web.sh`)

Cada vez que subas una actualización a tu repositorio Git:

```bash
bash actualizar-web.sh
```

Opciones útiles:
- `bash actualizar-web.sh --branch develop` (actualizar desde otra rama).
- `bash actualizar-web.sh --force` (reinstalar dependencias y recompilar aunque no haya commits nuevos).
- `bash actualizar-web.sh --skip-backup` (omitir la copia previa de `data/blackbox-db.json`).

El script hace una copia de seguridad automática antes de actualizar, respeta tu `.env`, las fotos de `data/uploads/` y tus datos de `data/`, recarga PM2 y verifica que la web responda correctamente.

## 3. Primer acceso Super Admin

Abre `https://tu-dominio.com/#admin`. Al no existir aún un administrador, aparecerá el asistente inicial para crear la cuenta **Super Admin**. A partir de ahí, todo (servicios, fotografías locales, precios, barberos, sillas, horarios, festivos, plantillas y SMTP) se controla desde el panel web sin entrar por SSH.
