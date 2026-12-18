# API de Integração do CRM

Guia para conectar sistemas externos (ERP, BI, portal do cliente, n8n, Zapier, outros CRMs) ao CRM.

- **Base da API:** `https://<seu-dominio>/api/integration`
- **Documentação interativa (Swagger):** `https://<seu-dominio>/api/integration/docs`
- **Especificação OpenAPI (YAML):** `https://<seu-dominio>/api/integration/openapi`

## 1. Criar as credenciais do parceiro

1. Entre no CRM como administrador e abra **Administração › API de Integrações Enterprise**.
2. Cadastre o parceiro (nome do sistema, tipo, nível e escopos).
3. Copie o `client_id` e o `client_secret`. O secret só aparece uma vez; se perder, use **Rotacionar secret**.

Cada parceiro criado por um administrador de empresa só enxerga os dados dessa empresa.
Parceiros criados pelo usuário MASTER enxergam todas as empresas.

## 2. Obter o token de acesso (OAuth2 client_credentials)

```bash
curl -X POST https://<seu-dominio>/api/integration/oauth/token \
  -d grant_type=client_credentials \
  -d client_id=SEU_CLIENT_ID \
  -d client_secret=SEU_CLIENT_SECRET \
  -d "scope=crm:read"
```

Resposta:

```json
{ "access_token": "itg_...", "token_type": "Bearer", "expires_in": 3600, "scope": "crm:read" }
```

Envie o token em todas as chamadas: `Authorization: Bearer itg_...`. Ele expira em 1 hora; peça outro quando expirar.

## 3. Escopos

| Escopo | Libera |
|---|---|
| `crm:read` | Leitura de empresas, contatos, oportunidades, propostas, contratos e produtos |
| `b2b:read` / `b2b:write` | Consulta e sincronização de clientes, tabelas de preço e pedidos do ERP |
| `b2g:read` / `b2g:write` | Consulta e sincronização de licitações |
| `pre_sales:read` / `pre_sales:write` | Entrada e conversão de leads |
| `webhooks:write` | Disparo manual de eventos |
| `mapping:read` / `mapping:write` | Mapeamento de campos personalizados |

## 4. Endpoints de leitura (`crm:read`)

| Método | Caminho | Filtros |
|---|---|---|
| GET | `/v1/companies` | `search`, `document` (CNPJ), `status`, `clientType`, `updatedSince` |
| GET | `/v1/companies/{id}` | inclui contatos |
| GET | `/v1/companies/{id}/contacts` | |
| GET | `/v1/opportunities` | `stage`, `companyId`, `search`, `updatedSince` |
| GET | `/v1/opportunities/{id ou número}` | inclui produtos e propostas |
| GET | `/v1/proposals` | `status`, `opportunityId`, `updatedSince` |
| GET | `/v1/proposals/{id ou número}` | inclui itens |
| GET | `/v1/contracts` | `status`, `companyId`, `endingBefore`, `updatedSince` |
| GET | `/v1/contracts/{id ou número}` | |
| GET | `/v1/products` | `search`, `category`, `active` |

Todas as listas são paginadas com `page` (começa em 1) e `pageSize` (padrão 50, máximo 200):

```json
{
  "data": [ { "id": "...", "name": "Cliente Alfa", "document": "11222333000181", "status": "ACTIVE" } ],
  "pagination": { "page": 1, "pageSize": 50, "total": 1, "totalPages": 1, "hasMore": false }
}
```

**Sincronização incremental:** guarde a data/hora da última leitura e envie `updatedSince=2026-12-01T00:00:00Z` para receber só o que mudou.

## 5. Endpoints de escrita (já existentes)

| Método | Caminho | Escopo |
|---|---|---|
| POST | `/v1/b2b/customers/sync` | `b2b:write` |
| POST | `/v1/b2b/price-tables/sync` | `b2b:write` |
| POST | `/v1/b2b/orders/sync` | `b2b:write` |
| POST | `/v1/b2g/bids/sync` | `b2g:write` |
| PATCH | `/v1/b2g/bids/{externalBidId}/status` | `b2g:write` |
| POST | `/v1/pre-sales/leads` | `pre_sales:write` |
| POST | `/v1/pre-sales/leads/{externalLeadId}/convert` | `pre_sales:write` |
| POST | `/v1/connectors/{provider}/leads` | `pre_sales:write` |

As chamadas de escrita exigem o cabeçalho `Idempotency-Key` (um valor único por operação). Repetir a mesma chave devolve a mesma resposta sem duplicar o registro.

## 6. Webhooks (o CRM avisa o seu sistema)

Cadastre uma URL no parceiro para receber eventos como `opportunity_created`, `lead_qualified`, `customer_synced` e `bid_status_changed`.
Cada envio traz o cabeçalho `X-CRM-Signature` (HMAC-SHA256 do corpo, em hexadecimal, usando o `webhookSigningSecret` do parceiro); valide a assinatura antes de processar.

## 7. Limites e erros

- Limite por minuto conforme o nível do parceiro: Bronze 60, Silver 180, Gold 600, Platinum 1200.
  Os cabeçalhos `X-RateLimit-Limit`, `X-RateLimit-Remaining` e `X-RateLimit-Reset` mostram o consumo; ao estourar, a API responde `429` com `Retry-After`.
- Erros seguem sempre o formato:

```json
{ "error": { "code": "INSUFFICIENT_SCOPE", "message": "Escopo insuficiente para acessar este recurso.", "details": {}, "correlationId": "..." } }
```

Informe o `correlationId` ao suporte para rastrear a chamada.
