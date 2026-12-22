# Guía de instalación — BlackBox Studio en Ubuntu Server

Esta guía te lleva paso a paso desde un servidor **Ubuntu 22.04 o 24.04 LTS** hasta tener **BlackBox Studio** funcionando en producción con HTTPS, almacenamiento local de datos/fotografías, cuenta **Super Admin con MFA** y notificaciones **SMTP**.

---

## 1. Requisitos previos

- Un servidor Ubuntu Server 22.04 o 24.04 LTS con acceso SSH y permisos `sudo`.
- (Recomendado) Un dominio o subdominio (por ejemplo `blackboxstudio.es` o `reservas.blackboxstudio.es`) apuntando por registro DNS **A** a la IP pública de tu servidor.
- Tu repositorio Git con los archivos de BlackBox Studio (o los archivos subidos por SCP/SFTP).
- Opcional: datos de tu servidor SMTP (host, puerto, usuario y contraseña) para enviar confirmaciones por correo.

---

## 2. Subir o clonar el proyecto en el servidor

Conéctate por SSH a tu servidor:

```bash
ssh usuario@TU_IP_DEL_SERVIDOR
```

Clona tu repositorio en `/var/www/blackbox-studio`:

```bash
sudo mkdir -p /var/www
sudo chown -R "$USER":"$USER" /var/www
git clone https://github.com/TU_USUARIO/TU_REPOSITORIO.git /var/www/blackbox-studio
cd /var/www/blackbox-studio
```

> Si subiste el proyecto por SCP/SFTP en lugar de Git, colócalo igualmente en `/var/www/blackbox-studio`.

---

## 3. Ejecutar el instalador automático (`install.sh`)

```bash
chmod +x install.sh actualizar-web.sh
sudo bash install.sh
```

El instalador te hará unas preguntas sencillas:

| Pregunta | Qué escribir |
| --- | --- |
| **Directorio de instalación** | Pulsa `Enter` para usar `/var/www/blackbox-studio`. |
| **Dominio público** | Tu dominio (ej. `blackboxstudio.es`) o vacío si entras por IP. |
| **Puerto interno** | Pulsa `Enter` para `3000` (Nginx lo publica en 80/443). |
| **Rama de Git** | Pulsa `Enter` para `main` (o la rama que uses). |
| **Instalar PostgreSQL local** | `s` si quieres instalar PostgreSQL local y cargar `database/postgresql-schema.sql`; `n` si vas a usar el almacenamiento local integrado en `./data`. |
| **Activar HTTPS con Let's Encrypt** | `s` si ya tienes el dominio apuntando al servidor + tu correo de renovación. |

### ¿Qué hace `install.sh` automáticamente?
1. Instala **Node.js 22 LTS**, **Nginx**, **PM2**, **OpenSSL**, **UFW** y opcionalmente **PostgreSQL** y **Certbot**.
2. Genera el archivo `.env` con claves aleatorias seguras (`SESSION_SECRET` y `APP_ENCRYPTION_KEY`) con permisos `600` (si ya existe, lo respeta).
3. Crea las carpetas persistentes locales:
   - `./data/` — base de datos local y clave cifrada.
   - `./data/uploads/` — fotos de cortes, logotipo y portada optimizadas en WebP.
   - `./data/backups/` — copias de seguridad locales.
4. Instala las dependencias (`npm ci` / `npm install`) y compila la aplicación (`npm run build`).
5. Configura **Nginx** como proxy inverso (límite de `15 MB` para subida de imágenes).
6. Arranca la aplicación en **PM2** con inicio automático al reiniciar el servidor.
7. Comprueba que la API local responda correctamente.

---

## 4. Activar el firewall (opcional recomendado)

Si UFW estaba inactivo, puedes activarlo asegurándote antes de que SSH y Nginx estén permitidos:

```bash
sudo ufw allow OpenSSH
sudo ufw allow 'Nginx Full'
sudo ufw enable
sudo ufw status
```

---

## 5. Primer acceso: crear Super Admin y activar MFA

1. Abre en tu navegador:
   - `https://TU_DOMINIO/#admin` (o `http://TU_IP/#admin` si aún no usas dominio).
2. Verás el formulario **Crear Super Admin**:
   - Introduce tu nombre completo, correo electrónico y contraseña (mín. 6 caracteres).
   - Deja marcada la opción **Activar verificación en dos pasos (MFA) ahora**.
   - Pulsa **Registrar y configurar MFA**.
3. Escanea el **código QR** con tu app de autenticación (**Google Authenticator**, **Authy**, **1Password** o **Microsoft Authenticator**).
4. Introduce el código temporal de 6 dígitos y pulsa **Verificar y activar MFA**.
5. **Guarda los 8 códigos de recuperación** en un lugar seguro (no se volverán a mostrar; sirven si pierdes el móvil).
6. Pulsa **Entrar al panel Super Admin**.

> A partir de este momento, el registro inicial queda bloqueado automáticamente y nadie más podrá crear otra cuenta Super Admin desde fuera.

---

## 6. Configuración básica dentro del panel Super Admin

Todo se administra desde la interfaz web, sin necesidad de volver a entrar por SSH:

1. **Datos del estudio**: nombre, lema, dirección, teléfono, correo, Instagram, política de cancelación y subida del logotipo.
2. **Servicios y fotos**: edita precios, duraciones, descripciones, orden, peluqueros asignados y sube las fotografías reales desde tu ordenador (se convierten automáticamente a WebP en `./data/uploads/`).
3. **Equipo, sillas y horarios**: da de alta tus barberos, asígnalos a sus sillas, configura el horario general, horarios individuales, festivos y vacaciones.
4. **Configuración de correo (SMTP)**:
   - Rellena Host, Puerto (`587` STARTTLS o `465` SSL), Usuario, Contraseña, Remitente, Reply-To y correo del administrador.
   - Pulsa **Probar conexión SMTP** para verificar al instante que host, cifrado y autenticación funcionan (incluso antes de guardar).
   - Introduce un correo en destino y pulsa **Enviar correo de prueba** para confirmar la recepción real.
   - Pulsa **Guardar configuración SMTP** (la contraseña se cifra automáticamente en el servidor y no vuelve a mostrarse).
5. **Copias de seguridad**: genera y descarga instantáneas locales en cualquier momento desde **Copias de seguridad**.

---

## 7. Cómo actualizar la web cuando subas cambios a Git

Cada vez que hagas `git push` de una nueva versión a tu repositorio, entra por SSH a tu servidor y ejecuta:

```bash
cd /var/www/blackbox-studio
bash actualizar-web.sh
```

El script:
- Crea automáticamente una copia de seguridad previa en `./data/backups/`.
- Descarga los nuevos cambios desde Git sin tocar `.env`, `./data/`, tus fotos ni tus copias.
- Reinstala dependencias solo si cambió `package.json`.
- Compila (`npm run build`), recarga PM2 y comprueba que la web responda.

Opciones útiles:
- Otra rama: `bash actualizar-web.sh --branch develop`
- Forzar reinstalación y recompilación: `bash actualizar-web.sh --force`
- Omitir copia previa: `bash actualizar-web.sh --skip-backup`

---

## 8. Comandos útiles de mantenimiento y diagnóstico

```bash
# Ver estado de la aplicación
pm2 status

# Ver logs en tiempo real
pm2 logs blackbox-studio

# Reiniciar manualmente
pm2 reload blackbox-studio --update-env

# Comprobar configuración de Nginx
sudo nginx -t && sudo systemctl reload nginx

# Ver estado del certificado SSL
sudo certbot certificates

# Probar renovación automática SSL
sudo certbot renew --dry-run
```

---

## 9. Problemas frecuentes

- **La web no abre desde el navegador**: verifica que los puertos `80` y `443` estén abiertos tanto en UFW como en el panel de firewall de tu proveedor VPS, y revisa `pm2 logs blackbox-studio`.
- **Error al emitir SSL con Certbot**: confirma que el registro DNS **A** de tu dominio ya apunta a la IP del servidor y vuelve a ejecutar `sudo certbot --nginx -d TU_DOMINIO`.
- **No salen los correos SMTP**: usa **Probar conexión SMTP** dentro de **Admin → Configuración de correo** para leer el error exacto (puerto bloqueado por el proveedor, contraseña de aplicación necesaria en Gmail/Microsoft, o tipo de cifrado SSL vs STARTTLS).
- **Código MFA no coincide**: comprueba que la fecha y hora tanto del servidor Ubuntu (`timedatectl status`) como del móvil estén sincronizadas automáticamente.
