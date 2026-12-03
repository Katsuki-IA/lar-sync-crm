// Conciliação Meta Ads x atendimento IA para o painel Glória.
// Somente SELECT agregado (public.gloria_conciliacao). Nenhum dado pessoal de lead é exposto.
import { createFileRoute } from "@tanstack/react-router";

const corsHeaders: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, x-katsuki-token",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

function constantTimeEquals(left: string, right: string) {
  const encoder = new TextEncoder();
  const a = encoder.encode(left);
  const b = encoder.encode(right);
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let index = 0; index < a.length; index += 1) diff |= a[index]! ^ b[index]!;
  return diff === 0;
}

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 86_400_000;
const MAX_DAYS = 120;

const CRITERIOS = {
  formulario:
    "Lead do Hub (crm_leads.created_at no período, fuso America/Sao_Paulo) com origem 'FB', ou vinculado a crm_meta_leads.crm_lead_id, ou com crm_lead_attribution.meta_leadgen_id. leads_formulario = todos esses; conversas_ia_formulario = os que têm mensagem outbound em wa_messages (mesmo tenant_id) a partir de 1h antes da entrada do lead, ligada por wa_identity_id, conversation_key, telefone do crm_leads ou lead.numero do atendimento IA vinculado (lead.id_crm = crm_leads.id); ou mensagem type='ai' em n8n_chat_conversas (numero = lead.numero || id_empresa) a partir de 1h antes da entrada. Contagem única por telefone.",
  whatsapp:
    "Lead do Hub no período, que não é formulário, com origem 'WA' ou com ctwa_clid em crm_lead_attribution. whatsapp_ctwa = os que têm crm_lead_attribution.ctwa_clid. Contagem única por telefone. outras_origens = demais leads (GO, SI, PA, ND, manual, CSV, RD etc.). Empresas listadas: empresa_dados.webhook_status = true.",
};

function todaySaoPaulo() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
}

function parseDate(value: string) {
  if (!DATE_PATTERN.test(value)) return null;
  const time = Date.parse(`${value}T00:00:00Z`);
  if (Number.isNaN(time) || new Date(time).toISOString().slice(0, 10) !== value) return null;
  return time;
}

export const Route = createFileRoute("/api/public/gloria-conciliacao")({
  server: {
    handlers: {
      OPTIONS: () => new Response(null, { status: 204, headers: corsHeaders }),
      GET: async ({ request }) => {
        try {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          let expected = process.env["GLORIA_SYNC_TOKEN"];
          if (!expected) {
            const tokenTable = supabaseAdmin as unknown as {
              from: (t: string) => {
                select: (c: string) => {
                  eq: (k: string, v: string) => {
                    maybeSingle: () => Promise<{ data: { token: string } | null; error: { message: string } | null }>;
                  };
                };
              };
            };
            const row = await tokenTable.from("integracao_tokens").select("token").eq("id", "gloria").maybeSingle();
            if (row.error) throw new Error(row.error.message);
            expected = row.data?.token?.trim() || undefined;
          }
          if (!expected) {
            console.error("[gloria-conciliacao] token da Glória ausente (env e integracao_tokens)");
            return json({ error: "Integração não configurada" }, 503);
          }
          const provided = request.headers.get("x-katsuki-token") ?? "";
          if (!provided || !constantTimeEquals(provided, expected)) {
            return json({ error: "Token inválido ou ausente no header x-katsuki-token" }, 401);
          }

          const url = new URL(request.url);
          const fim = (url.searchParams.get("fim") ?? "").trim() || todaySaoPaulo();
          const fimTime = parseDate(fim);
          if (fimTime === null) return json({ error: "fim inválido: use YYYY-MM-DD" }, 400);
          const inicio =
            (url.searchParams.get("inicio") ?? "").trim() ||
            new Date(fimTime - 29 * DAY_MS).toISOString().slice(0, 10);
          const inicioTime = parseDate(inicio);
          if (inicioTime === null) return json({ error: "inicio inválido: use YYYY-MM-DD" }, 400);
          if (inicioTime > fimTime) return json({ error: "inicio deve ser anterior ou igual a fim" }, 400);
          if ((fimTime - inicioTime) / DAY_MS + 1 > MAX_DAYS) {
            return json({ error: `Período máximo de ${MAX_DAYS} dias` }, 400);
          }

          const rpc = supabaseAdmin as unknown as {
            rpc: (
              fn: string,
              args: Record<string, unknown>,
            ) => Promise<{ data: unknown; error: { message: string } | null }>;
          };
          const result = await rpc.rpc("gloria_conciliacao", { p_inicio: inicio, p_fim: fim });
          if (result.error) throw new Error(result.error.message);

          return json({
            inicio,
            fim,
            gerado_em: new Date().toISOString(),
            criterios: CRITERIOS,
            empresas: (result.data as unknown[] | null) ?? [],
          });
        } catch (error) {
          const message = error instanceof Error ? error.message : "Erro interno";
          console.error("[gloria-conciliacao]", message);
          return json({ error: "Erro interno" }, 500);
        }
      },
    },
  },
});
