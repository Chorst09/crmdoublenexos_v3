-- Entregas de alertas B2G no painel, com deduplicação persistente.
-- Idempotente: a mesma tabela também é garantida pela auto-migration de
-- apps/api/lib/prisma.cjs na subida da API.
CREATE TABLE IF NOT EXISTS "alertas_licitacao_entregas" (
    "id" UUID PRIMARY KEY,
    "alerta_id" VARCHAR(255) NOT NULL,
    "edital_key" VARCHAR(500) NOT NULL,
    "canal" VARCHAR(50) NOT NULL DEFAULT 'IN_APP',
    "recipient_id" VARCHAR(255) NOT NULL,
    "userId" VARCHAR(255),
    "tenantCompanyId" VARCHAR(255),
    "titulo" VARCHAR(500),
    "orgao" VARCHAR(500),
    "valor" DECIMAL,
    "prazo" VARCHAR(100),
    "link" VARCHAR(1000),
    "created_at" TIMESTAMP DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS "alertas_entregas_dedupe_unique"
    ON "alertas_licitacao_entregas" ("alerta_id", "edital_key", "canal", "recipient_id");
