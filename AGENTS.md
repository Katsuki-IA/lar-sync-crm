## Authorization boundaries
- Lead-report attribution enrichment uses tenant-filtered batched/paginated reads and one shared column definition for table/CSV to preserve isolation and export parity.
- Route IA-stage and tag-definition mutations through authenticated server functions that verify the existing database-derived current role before invoking user-scoped RPCs; lead-tag associations and commercial CRM operations stay separate to preserve normal lead workflows.

## Settings presentation
- Reuse config-presentation primitives and scoped config-page/config-form/config-dialog styles for company, module and secretary settings; keep visual consistency separate from permissions and data operations.
## Global prospect notices
- Mount prospect reply notices beside SalesOfferAlert inside AppShell's ActiveEmpresaProvider; gate the inner polling/audio component by the designated active CRM recipient before any notice RPC, and use the existing company switcher and TanStack conversation navigation.
## Secretary text interpretation (phase 1)
- Free-text secretary messages are orchestrated by src/lib/secretary-engine.ts, which only validates input and produces a sealed SecretaryCommand; all execution happens in one transactional RPC (private.hub_secretary_finalize via the service_role-only public wrapper) that locks the event, checks replay, revalidates sender/module/settings/offer, executes, records and enqueues the reply atomically. AI output is validated strictly in src/lib/secretary-interpreter.ts (enum listar/aceitar/recusar/desconhecido only), legacy ACEITAR/RECUSAR+code keeps precedence, and identity comes only from the server-validated channel/phone. OpenAI credentials/model stay server-only (src/lib/secretary-ai.server.ts). Free replies use the dedicated private.hub_secretary_replies outbox (never hub_secretary_notices/hub_whatsapp_outbox, whose constraints require an offer). DB objects live in docs/secretary-ai-fase1-candidato.sql (not applied) and are covered by real PGlite tests in src/lib/secretary-sql.test.ts.
## Public web chat (Clara)
- Keep the web greeting deterministic and persist it through the existing begin/finish lease; split only its exact assistant text into bubbles so legacy messages and replay semantics stay intact.
- /chat talks only to /api/public/clara-chat (same-site Origin, JSON, byte-limited body); session token is an httpOnly cookie hashed in the DB, and idempotency, per-attempt lease tokens, rate limits, greeting-once, CRM promotion and scheduling live in the private.web_chat_* RPCs (docs/clara-chat-candidato.sql) so retries and expired attempts never duplicate or overwrite work. System text is always loaded from prompt_especifico + empresa_conhecimento; contact data must appear in the visitor's own messages, promotion needs a real phone and never merges with an existing lead.

## Glória conciliation endpoint
- /api/public/gloria-conciliacao reads only the service_role-only aggregate public.gloria_conciliacao (token x-katsuki-token vs GLORIA_SYNC_TOKEN, falling back to service_role-only public.integracao_tokens id=gloria); form/WhatsApp classification lives in that SQL so the panel never receives personal data.
