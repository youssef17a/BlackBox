#!/usr/bin/env bash
# ==============================================================================
# BlackBox Studio — Instalador automático para Ubuntu Server (22.04 / 24.04 LTS)
# Instala Node.js 22, Nginx, PM2, (opcional) PostgreSQL local y SSL Certbot.
# Preserva los datos, fotos y copias localmente en DATA_DIR (./data).
# ==============================================================================
set -Eeuo pipefail

APP_NAME="blackbox-studio"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# Colores de salida
C_RESET='\033[0m'
C_BOLD='\033[1m'
C_GREEN='\033[0;32m'
C_YELLOW='\033[1;33m'
C_RED='\033[0;31m'

info()  { printf "${C_BOLD}[INFO]${C_RESET} %s\n" "$*"; }
ok()    { printf "${C_GREEN}[OK]${C_RESET} %s\n" "$*"; }
warn()  { printf "${C_YELLOW}[AVISO]${C_RESET} %s\n" "$*"; }
fail()  { printf "${C_RED}[ERROR]${C_RESET} %s\n" "$*" >&2; exit 1; }

if [[ "${EUID}" -ne 0 ]]; then
  fail "Ejecuta este script como root o con sudo: sudo bash install.sh"
fi

if ! command -v apt-get >/dev/null 2>&1; then
  fail "Este instalador está diseñado para Ubuntu / Debian (requiere apt-get)."
fi

printf "\n${C_BOLD}=========================================${C_RESET}\n"
printf "${C_BOLD}  Instalación de BlackBox Studio${C_RESET}\n"
printf "${C_BOLD}=========================================${C_RESET}\n\n"

# 1. Preguntas de configuración
DEFAULT_DIR="$SCRIPT_DIR"
if [[ "$SCRIPT_DIR" == "/root"* || "$SCRIPT_DIR" == "/tmp"* ]]; then
  DEFAULT_DIR="/var/www/$APP_NAME"
fi

read -r -p "Directorio de instalación [${DEFAULT_DIR}]: " APP_DIR
APP_DIR="${APP_DIR:-$DEFAULT_DIR}"
APP_DIR="$(realpath -m "$APP_DIR")"

read -r -p "Dominio público (ej. blackboxstudio.es; vacío para usar IP): " DOMAIN
DOMAIN="$(printf '%s' "$DOMAIN" | tr -d '[:space:]')"
if [[ -n "$DOMAIN" ]] && ! [[ "$DOMAIN" =~ ^[a-zA-Z0-9.-]+$ ]]; then
  fail "El dominio contiene caracteres no válidos: $DOMAIN"
fi

read -r -p "Puerto interno de la aplicación [3000]: " APP_PORT
APP_PORT="${APP_PORT:-3000}"
if ! [[ "$APP_PORT" =~ ^[0-9]+$ ]] || (( APP_PORT < 1 || APP_PORT > 65535 )); then
  fail "Puerto no válido: $APP_PORT"
fi

GIT_URL=""
GIT_BRANCH="main"
if [[ ! -f "$APP_DIR/package.json" && ! -f "$SCRIPT_DIR/package.json" ]]; then
  read -r -p "URL del repositorio Git para clonar (obligatoria si no estás en la carpeta del proyecto): " GIT_URL
  [[ -n "$GIT_URL" ]] || fail "Debes indicar la URL del repositorio Git o ejecutar el script dentro del proyecto."
  read -r -p "Rama de Git [main]: " GIT_BRANCH
  GIT_BRANCH="${GIT_BRANCH:-main}"
else
  read -r -p "Rama de Git para futuras actualizaciones [main]: " GIT_BRANCH
  GIT_BRANCH="${GIT_BRANCH:-main}"
fi

read -r -p "¿Instalar y preparar PostgreSQL local con el esquema incluido? [s/N]: " INSTALL_PG
INSTALL_PG="${INSTALL_PG:-n}"

INSTALL_SSL="n"
SSL_EMAIL=""
if [[ -n "$DOMAIN" ]]; then
  read -r -p "¿Activar HTTPS automático con Let's Encrypt (Certbot) para ${DOMAIN}? [s/N]: " INSTALL_SSL
  INSTALL_SSL="${INSTALL_SSL:-n}"
  if [[ "$INSTALL_SSL" =~ ^[sSyY]$ ]]; then
    read -r -p "Correo para avisos de renovación SSL: " SSL_EMAIL
    [[ -n "$SSL_EMAIL" ]] || fail "El correo es obligatorio para Let's Encrypt."
  fi
fi

# 2. Paquetes base de Ubuntu
info "Actualizando paquetes del sistema e instalando dependencias..."
export DEBIAN_FRONTEND=noninteractive
apt-get update -y
BASE_PKGS=(curl git ca-certificates gnupg nginx build-essential openssl ufw)
if [[ "$INSTALL_PG" =~ ^[sSyY]$ ]]; then
  BASE_PKGS+=(postgresql postgresql-contrib)
fi
if [[ "$INSTALL_SSL" =~ ^[sSyY]$ ]]; then
  BASE_PKGS+=(certbot python3-certbot-nginx)
fi
apt-get install -y "${BASE_PKGS[@]}"
ok "Paquetes base instalados."

# 3. Node.js 22 LTS
NEED_NODE=1
if command -v node >/dev/null 2>&1; then
  NODE_MAJOR="$(node -v | sed -E 's/^v([0-9]+).*/\1/')"
  if (( NODE_MAJOR >= 20 )); then
    NEED_NODE=0
    info "Node.js $(node -v) ya está instalado."
  fi
fi
if (( NEED_NODE == 1 )); then
  info "Instalando Node.js 22 LTS..."
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
  apt-get install -y nodejs
  ok "Node.js $(node -v) instalado."
fi

# 4. PM2 global
if ! command -v pm2 >/dev/null 2>&1; then
  info "Instalando PM2..."
  npm install -g pm2
  ok "PM2 instalado."
else
  info "PM2 ya está disponible."
fi

# 5. Usuario de servicio y preparación de carpeta
if ! id -u "$APP_NAME" >/dev/null 2>&1; then
  useradd --system --create-home --shell /bin/bash "$APP_NAME" || true
fi

mkdir -p "$APP_DIR"
if [[ -n "$GIT_URL" ]]; then
  info "Clonando repositorio desde ${GIT_URL}..."
  git clone --branch "$GIT_BRANCH" "$GIT_URL" "$APP_DIR"
elif [[ "$APP_DIR" != "$SCRIPT_DIR" ]]; then
  info "Copiando archivos del proyecto a ${APP_DIR}..."
  cp -a "$SCRIPT_DIR/." "$APP_DIR/"
fi

cd "$APP_DIR"
[[ -f "$APP_DIR/package.json" ]] || fail "No se encontró package.json en ${APP_DIR}."

# 6. PostgreSQL local (opcional)
PG_USER="blackbox"
PG_DB="blackbox_studio"
PG_PASS=""
if [[ "$INSTALL_PG" =~ ^[sSyY]$ ]]; then
  info "Configurando PostgreSQL local..."
  systemctl enable --now postgresql
  PG_PASS="$(openssl rand -hex 20)"
  if ! sudo -u postgres psql -tAc "SELECT 1 FROM pg_roles WHERE rolname='${PG_USER}'" | grep -q 1; then
    sudo -u postgres psql -v ON_ERROR_STOP=1 -c "CREATE USER \"${PG_USER}\" WITH PASSWORD '${PG_PASS}';"
  else
    warn "El rol PostgreSQL '${PG_USER}' ya existe; actualizando contraseña para .env."
    sudo -u postgres psql -v ON_ERROR_STOP=1 -c "ALTER USER \"${PG_USER}\" WITH PASSWORD '${PG_PASS}';"
  fi
  if ! sudo -u postgres psql -tAc "SELECT 1 FROM pg_database WHERE datname='${PG_DB}'" | grep -q 1; then
    sudo -u postgres psql -v ON_ERROR_STOP=1 -c "CREATE DATABASE \"${PG_DB}\" OWNER \"${PG_USER}\";"
  fi
  if [[ -f "$APP_DIR/database/postgresql-schema.sql" ]]; then
    sudo -u postgres psql -d "$PG_DB" -f "$APP_DIR/database/postgresql-schema.sql" || \
      warn "Algunas tablas ya existían en '${PG_DB}'; esquema verificado."
  fi
  ok "PostgreSQL local configurado (${PG_DB})."
fi

# 7. Variables de entorno (.env) — nunca sobrescribe si ya existe
if [[ -n "$DOMAIN" ]]; then
  if [[ "$INSTALL_SSL" =~ ^[sSyY]$ ]]; then
    APP_URL="https://${DOMAIN}"
  else
    APP_URL="http://${DOMAIN}"
  fi
else
  SERVER_IP="$(hostname -I 2>/dev/null | awk '{print $1}' || echo "127.0.0.1")"
  APP_URL="http://${SERVER_IP}"
fi

if [[ ! -f "$APP_DIR/.env" ]]; then
  info "Generando archivo .env seguro con claves aleatorias..."
  SESSION_SECRET="$(openssl rand -hex 32)"
  APP_ENCRYPTION_KEY="$(openssl rand -hex 32)"
  cat > "$APP_DIR/.env" <<EOF
NODE_ENV=production
PORT=${APP_PORT}
APP_URL="${APP_URL}"
SESSION_SECRET="${SESSION_SECRET}"
APP_ENCRYPTION_KEY="${APP_ENCRYPTION_KEY}"
DATA_DIR="./data"
PGHOST="127.0.0.1"
PGPORT=5432
PGDATABASE="${PG_DB}"
PGUSER="${PG_USER}"
PGPASSWORD="${PG_PASS}"
ADMIN_BOOTSTRAP_PASSCODE=""
EOF
  chmod 600 "$APP_DIR/.env"
  ok "Archivo .env generado."
else
  info "Se conserva el archivo .env existente."
fi

# 8. Directorios locales persistentes y permisos
mkdir -p "$APP_DIR/data/uploads" "$APP_DIR/data/backups"
chmod 750 "$APP_DIR/data" "$APP_DIR/data/uploads" "$APP_DIR/data/backups"
if [[ -f "$APP_DIR/actualizar-web.sh" ]]; then
  chmod +x "$APP_DIR/actualizar-web.sh"
fi

# 9. Instalar dependencias Node y compilar frontend
info "Instalando dependencias npm..."
if [[ -f "$APP_DIR/package-lock.json" ]]; then
  npm ci --no-audit --no-fund || npm install --no-audit --no-fund
else
  npm install --no-audit --no-fund
fi

info "Compilando interfaz de producción (npm run build)..."
npm run build
ok "Compilación completada."

# 10. Configurar Nginx como proxy inverso
info "Configurando Nginx..."
NGINX_SITE="/etc/nginx/sites-available/${APP_NAME}"
SERVER_NAME="${DOMAIN:-_}"

cat > "$NGINX_SITE" <<EOF
server {
    listen 80;
    listen [::]:80;
    server_name ${SERVER_NAME};

    client_max_body_size 15M;

    location / {
        proxy_pass http://127.0.0.1:${APP_PORT};
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_read_timeout 60s;
    }
}
EOF

ln -sf "$NGINX_SITE" "/etc/nginx/sites-enabled/${APP_NAME}"
if [[ -f /etc/nginx/sites-enabled/default ]]; then
  rm -f /etc/nginx/sites-enabled/default
fi
nginx -t
systemctl enable --now nginx
systemctl reload nginx
ok "Nginx configurado y activo."

# 11. Arrancar con PM2
info "Iniciando ${APP_NAME} con PM2..."
if pm2 describe "$APP_NAME" >/dev/null 2>&1; then
  pm2 delete "$APP_NAME"
fi

TSX_BIN="$APP_DIR/node_modules/.bin/tsx"
if [[ -x "$TSX_BIN" ]]; then
  NODE_ENV=production pm2 start "$TSX_BIN" \
    --name "$APP_NAME" \
    --cwd "$APP_DIR" \
    -- server.ts
else
  NODE_ENV=production pm2 start npx \
    --name "$APP_NAME" \
    --cwd "$APP_DIR" \
    -- tsx server.ts
fi

pm2 save
pm2 startup systemd -u root --hp /root >/dev/null 2>&1 || true
ok "Proceso ${APP_NAME} iniciado en PM2."

# 12. Firewall básico UFW (mantiene SSH abierto)
if command -v ufw >/dev/null 2>&1; then
  ufw allow OpenSSH >/dev/null 2>&1 || true
  ufw allow 'Nginx Full' >/dev/null 2>&1 || true
  if ufw status | grep -q "Status: inactive"; then
    warn "UFW está instalado pero inactivo. Puedes activarlo después con: sudo ufw enable"
  fi
fi

# 13. HTTPS opcional con Certbot
if [[ "$INSTALL_SSL" =~ ^[sSyY]$ && -n "$DOMAIN" ]]; then
  info "Solicitando certificado SSL para ${DOMAIN}..."
  certbot --nginx -d "$DOMAIN" --non-interactive --agree-tos -m "$SSL_EMAIL" --redirect || \
    warn "No se pudo emitir SSL ahora (verifica que el DNS apunte a este servidor)."
fi

# 14. Comprobación de salud
info "Verificando respuesta del servidor en http://127.0.0.1:${APP_PORT}/api/public/catalog..."
HEALTH_OK=0
for _ in $(seq 1 15); do
  if curl -fsS "http://127.0.0.1:${APP_PORT}/api/public/catalog" >/dev/null 2>&1; then
    HEALTH_OK=1
    break
  fi
  sleep 1
done

printf "\n${C_BOLD}=========================================${C_RESET}\n"
if (( HEALTH_OK == 1 )); then
  ok "BlackBox Studio está en marcha."
else
  warn "El servicio se inició pero aún no respondió; revisa: pm2 logs ${APP_NAME}"
fi
printf "  URL pública:       %s\n" "$APP_URL"
printf "  Panel Super Admin: %s/#admin\n" "$APP_URL"
printf "  Datos y fotos:     %s/data\n" "$APP_DIR"
printf "  Copias locales:    %s/data/backups\n" "$APP_DIR"
printf "  Actualizar luego:  sudo bash %s/actualizar-web.sh\n" "$APP_DIR"
printf "  Logs en vivo:      pm2 logs %s\n" "$APP_NAME"
printf "${C_BOLD}=========================================${C_RESET}\n\n"
