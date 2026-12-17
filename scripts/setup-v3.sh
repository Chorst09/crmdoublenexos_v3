#!/usr/bin/env bash

# setup-v3.sh – prepara o ambiente da versão v3 do NEXOS CRM
#   - instala as dependências básicas
#   - adiciona novas bibliotecas especificadas em package-updates-v3.json
#   - gera o cliente Prisma
#   - cria diretórios de componentes UI se ainda não existirem

set -euo pipefail

# Diretório raiz do projeto (assume que o script está em ./scripts)
PROJECT_ROOT=$(cd "$(dirname "$0")/.." && pwd)
cd "$PROJECT_ROOT"

echo "🔧 Iniciando setup da v3…"

# 1️⃣ Instalar dependências existentes (package-lock.json) se houver
if [ -f package-lock.json ]; then
  echo "📦 Executando npm ci…"
  npm ci
else
  echo "⚠️ package-lock.json não encontrado – usando npm install"
  npm install
fi

# 2️⃣ Instalar novas dependências listadas em package-updates-v3.json
if [ -f package-updates-v3.json ]; then
  echo "📦 Instalando novas dependências…"
  # extrair os nomes dos pacotes (ignore versão, assume latest)
  deps=$(jq -r 'keys[]' package-updates-v3.json)
  for dep in $deps; do
    echo "   → $dep"
  done
  npm install $deps
else
  echo "⚠️ package-updates-v3.json não encontrado – nenhuma nova dependência será instalada"
fi

# 3️⃣ Gerar cliente Prisma (caso exista schema.prisma)
if [ -f prisma/schema.prisma ]; then
  echo "🛠️ Gerando Prisma client…"
  npx prisma generate
else
  echo "⚠️ prisma/schema.prisma não encontrado – pulando geração do client"
fi

# 4️⃣ Criar diretórios de componentes UI (caso ainda não existam)
COMP_DIRS=(
  "apps/web/src/components/dashboards"
  "apps/web/src/components/analytics"
  "apps/web/src/components/forecast"
  "apps/web/src/components/shared"
)
for d in "${COMP_DIRS[@]}"; do
  if [ ! -d "$d" ]; then
    echo "📂 Criando diretório $d"
    mkdir -p "$d"
  fi
done

# 5️⃣ Instalar dependências de desenvolvimento para análise de bundle (webpack-bundle-analyzer) – opcional
if ! npm list webpack-bundle-analyzer >/dev/null 2>&1; then
  echo "🔎 Instalando webpack-bundle-analyzer para análise de bundle"
  npm install --save-dev webpack-bundle-analyzer
fi

echo "✅ Setup concluído. Você pode iniciar a aplicação com 'npm run dev'"
