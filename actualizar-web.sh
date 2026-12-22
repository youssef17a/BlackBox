#!/usr/bin/env bash
# ==============================================================================
# BlackBox Studio — Script de actualización desde Git en Ubuntu Server
# Hace copia de seguridad local automática de ./data antes de actualizar,
# nunca sobrescribe .env, fotos subidas ni la base de datos local.
# ==============================================================================
set -Eeuo pipefail

APP_NAME="blackbox-studio"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_DIR="$SCRIPT_DIR"
BRANCH="main"
FORCE=0
SKIP_BACKUP=0

C_RESET='\033[0m'
C_BOLD='\033[1m'
C_GREEN='\033[0;32m'
C_YELLOW='\033[1;33m'
C_RED='\033[0;31m'

info()  { printf "${C_BOLD}[INFO]${C_RESET} %s\n" "$*"; }
ok()    { printf "${C_GREEN}[OK]${C_RESET} %s\n" "$*"; }
warn()  { printf "${C_YELLOW}[AVISO]${C_RESET} %s\n" "$*"; }
fail()  { printf "${C_RED}[ERROR]${C_RESET} %s\n" "$*" >&2; exit 1; }

while [[ $# -gt 0 ]]; do
  case "$1" in
    --branch)
      [[ $# -ge 2 ]] || fail "Falta el nombre de rama tras --branch"
      BRANCH="$2"
      shift 2
      ;;
    --force)
      FORCE=1
      shift
      ;;
    --skip-backup)
      SKIP_BACKUP=1
      shift
      ;;
    -h|--help)
      echo "Uso: bash actualizar-web.sh [--branch main] [--force] [--skip-backup]"
      exit 0
      ;;
    *)
      fail "Opción desconocida: $1 (usa --help)"
      ;;
  esac
done

cd "$APP_DIR"

[[ -f "$APP_DIR/package.json" ]] || fail "No se encontró package.json en ${APP_DIR}."
[[ -d "$APP_DIR/.git" ]] || fail "Esta carpeta no es un repositorio Git: ${APP_DIR}"
command -v git >/dev/null 2>&1 || fail "Git no está instalado."
command -v npm >/dev/null 2>&1 || fail "npm no está instalado."

# Leer puerto desde .env si existe
APP_PORT="3000"
if [[ -f "$APP_DIR/.env" ]]; then
  ENV_PORT="$(grep -E '^PORT=' "$APP_DIR/.env" | tail -n1 | cut -d'=' -f2- | tr -d '[:space:]"' || true)"
  if [[ "$ENV_PORT" =~ ^[0-9]+$ ]]; then
    APP_PORT="$ENV_PORT"
  fi
fi

# 1. Comprobar si hay cambios remotos en Git
info "Comprobando actualizaciones en origin/${BRANCH}..."
git fetch origin "$BRANCH"

PREV_COMMIT="$(git rev-parse HEAD)"
REMOTE_COMMIT="$(git rev-parse "origin/${BRANCH}")"

if [[ "$PREV_COMMIT" == "$REMOTE_COMMIT" && "$FORCE" -eq 0 ]]; then
  ok "La web ya está en la última versión (${PREV_COMMIT:0:7}). Usa --force para recompilar igualmente."
  exit 0
fi

# Verificar que no haya cambios locales en archivos versionados que bloqueen el pull
if ! git diff --quiet || ! git diff --cached --quiet; then
  fail "Hay cambios locales sin guardar en archivos del proyecto. Revisa 'git status' antes de actualizar (tus datos en ./data y .env no se ven afectados)."
fi

# 2. Copia de seguridad local previa a la actualización
mkdir -p "$APP_DIR/data/uploads" "$APP_DIR/data/backups"
BACKUP_FILE=""
if [[ "$SKIP_BACKUP" -eq 0 && -f "$APP_DIR/data/blackbox-db.json" ]]; then
  STAMP="$(date -u +%Y-%m-%dT%H-%M-%SZ)"
  BACKUP_FILE="$APP_DIR/data/backups/blackbox-backup-preupdate-${STAMP}.json"
  cp "$APP_DIR/data/blackbox-db.json" "$BACKUP_FILE"
  chmod 640 "$BACKUP_FILE"
  ok "Copia de seguridad previa creada: $(basename "$BACKUP_FILE")"
fi

# 3. Descargar nuevos cambios de Git
if [[ "$PREV_COMMIT" != "$REMOTE_COMMIT" ]]; then
  info "Actualizando código (${PREV_COMMIT:0:7} → ${REMOTE_COMMIT:0:7}):"
  git log --oneline "${PREV_COMMIT}..${REMOTE_COMMIT}" | sed 's/^/  - /'
  git pull --ff-only origin "$BRANCH"
  ok "Código actualizado."
fi

NEW_COMMIT="$(git rev-parse HEAD)"

# 4. Instalar dependencias si cambiaron (o --force)
CHANGED_DEPS=0
if [[ "$FORCE" -eq 1 ]]; then
  CHANGED_DEPS=1
elif [[ "$PREV_COMMIT" != "$NEW_COMMIT" ]]; then
  if git diff --name-only "$PREV_COMMIT" "$NEW_COMMIT" | grep -qE '^(package\.json|package-lock\.json|bun\.lock)$'; then
    CHANGED_DEPS=1
  fi
fi

if [[ "$CHANGED_DEPS" -eq 1 || ! -d "$APP_DIR/node_modules" ]]; then
  info "Instalando dependencias npm..."
  if [[ -f "$APP_DIR/package-lock.json" ]]; then
    npm ci --no-audit --no-fund || npm install --no-audit --no-fund
  else
    npm install --no-audit --no-fund
  fi
else
  info "Sin cambios en dependencias; omitiendo npm install."
fi

# 5. Compilar frontend de producción
info "Compilando nueva versión (npm run build)..."
if ! npm run build; then
  warn "La compilación falló. Puedes volver a la versión anterior con:"
  warn "  git reset --hard ${PREV_COMMIT} && npm run build && pm2 reload ${APP_NAME}"
  fail "Actualización detenida por error de compilación."
fi
ok "Compilación completada."

# 6. Asegurar permisos de carpetas persistentes y scripts
mkdir -p "$APP_DIR/data/uploads" "$APP_DIR/data/backups"
chmod 750 "$APP_DIR/data" "$APP_DIR/data/uploads" "$APP_DIR/data/backups"
if [[ -f "$APP_DIR/.env" ]]; then
  chmod 600 "$APP_DIR/.env"
fi
if [[ -f "$APP_DIR/actualizar-web.sh" ]]; then
  chmod +x "$APP_DIR/actualizar-web.sh"
fi

# 7. Reiniciar / recargar el servicio en PM2
info "Recargando ${APP_NAME} en PM2..."
if command -v pm2 >/dev/null 2>&1; then
  if pm2 describe "$APP_NAME" >/dev/null 2>&1; then
    pm2 reload "$APP_NAME" --update-env || pm2 restart "$APP_NAME" --update-env
  else
    TSX_BIN="$APP_DIR/node_modules/.bin/tsx"
    if [[ -x "$TSX_BIN" ]]; then
      NODE_ENV=production pm2 start "$TSX_BIN" --name "$APP_NAME" --cwd "$APP_DIR" -- server.ts
    else
      NODE_ENV=production pm2 start npx --name "$APP_NAME" --cwd "$APP_DIR" -- tsx server.ts
    fi
  fi
  pm2 save >/dev/null 2>&1 || true
else
  warn "PM2 no encontrado; recuerda reiniciar manualmente tu servicio systemd/Node."
fi

# 8. Comprobación de salud
info "Verificando que la web responda en http://127.0.0.1:${APP_PORT}/api/public/catalog..."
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
  ok "Actualización completada y verificada (${NEW_COMMIT:0:7})."
else
  warn "La web no respondió tras reiniciar. Revisa: pm2 logs ${APP_NAME}"
  warn "Para revertir: git reset --hard ${PREV_COMMIT} && npm run build && pm2 reload ${APP_NAME}"
fi
if [[ -n "$BACKUP_FILE" ]]; then
  printf "  Copia de seguridad: %s\n" "$BACKUP_FILE"
fi
printf "  Logs en vivo:       pm2 logs %s\n" "$APP_NAME"
printf "${C_BOLD}=========================================${C_RESET}\n\n"
