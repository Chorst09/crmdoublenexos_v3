#!/bin/bash
# Publica o build do frontend no diretório servido em produção.
#
# O front é servido de frontend/current (symlink para
# frontend/releases/release-*), NÃO de apps/web/dist. O deploy buildava
# mas nunca publicava, então a tela ficava numa release antiga
# (catálogo travado em 10 fontes, sem Querido Diário/alertas novos).
#
# Uso no deploy (após `npm run build`, na raiz /var/www/nexoscrm):
#   bash scripts/publish-frontend.sh
set -euo pipefail

DIST_DIR="${DIST_DIR:-apps/web/dist}"
FRONTEND_DIR="${FRONTEND_DIR:-frontend}"
RELEASE_NAME="${RELEASE_NAME:-release-$(date +%Y%m%d-%H%M%S)-$(git rev-parse --short HEAD 2>/dev/null || echo manual)}"
RELEASE_DIR="$FRONTEND_DIR/releases/$RELEASE_NAME"

test -f "$DIST_DIR/index.html"
mkdir -p "$RELEASE_DIR"
cp -a "$DIST_DIR/." "$RELEASE_DIR/"
test -f "$RELEASE_DIR/index.html"
ln -sfn "releases/$RELEASE_NAME" "$FRONTEND_DIR/current"
echo "Frontend publicado: $RELEASE_NAME -> $FRONTEND_DIR/current"

# Mantém os 5 releases mais recentes para rollback rápido.
ls -1dt "$FRONTEND_DIR"/releases/release-* 2>/dev/null | tail -n +6 | xargs -r rm -rf || true
