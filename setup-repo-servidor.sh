#!/bin/bash
# Script para configurar repositório no servidor

sshpass -p 'XKn6KvIVHSTnSaFJ' ssh root@209.50.241.25 << 'ENDSSH'

echo "🔧 Configurando repositório Git no servidor..."

# Ir para o diretório
cd /var/www/crmnexointegrator_3026

# Verificar se já é um repositório Git
if [ -d .git ]; then
    echo "✓ Já é um repositório Git"
    
    # Atualizar remote
    git remote set-url origin https://github.com/Chorst09/crmdoublenexos_v3.git
    echo "✓ Remote atualizado"
else
    echo "✗ Não é um repositório Git. Inicializando..."
    
    # Fazer backup dos arquivos atuais
    mkdir -p /tmp/backup_crm_$(date +%Y%m%d_%H%M%S)
    cp -r * /tmp/backup_crm_$(date +%Y%m%d_%H%M%S)/ 2>/dev/null || true
    
    # Inicializar Git
    git init
    git remote add origin https://github.com/Chorst09/crmdoublenexos_v3.git
    echo "✓ Git inicializado"
fi

# Buscar código
echo "📥 Baixando código do repositório..."
git fetch origin main

# Fazer checkout forçado
echo "🔄 Aplicando código..."
git reset --hard origin/main

echo "✅ Repositório configurado com sucesso!"

ENDSSH
