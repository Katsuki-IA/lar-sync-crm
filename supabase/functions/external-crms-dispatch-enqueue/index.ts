import { createClient } from "https://esm.sh/@supabase/supabase-js@2.48.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-internal-secret, x-crm-dispatch-token",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

type EnqueuePayload = {
  leadId: number;
  idEmpresa: number;
  idEmpreendimento?: number;
  additionalTags?: string[];
  triggerReference?: string;
  externalStageKind?: string;
  conversationSummary?: string;
};

type QueueRoutingSettings = {
  cv_distribution_queue_without_whatsapp_id: string | null;
  cv_distribution_queue_blocked_send_id: string | null;
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function createSupabaseAdmin() {
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error("SUPABASE_URL ou SUPABASE_SERVICE_ROLE_KEY ausente");
  }

  return createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

async function authenticate(
  admin: ReturnType<typeof createSupabaseAdmin>,
  req: Request,
  idEmpresa: number,
) {
  const authHeader = req.headers.get("authorization") ?? "";
  const bearerToken = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  const apiKey = req.headers.get("apikey")?.trim() ?? "";
  const internalHeader = req.headers.get("x-internal-secret")?.trim() ?? "";
  const crmToken = req.headers.get("x-crm-dispatch-token")?.trim() ?? "";
  const internalSecret = Deno.env.get("EXTERNAL_CRMS_INTERNAL_SECRET")?.trim() ?? "";
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")?.trim() ?? "";

  if (
    (internalSecret && (internalHeader === internalSecret || bearerToken === internalSecret)) ||
    (serviceRoleKey && (apiKey === serviceRoleKey || bearerToken === serviceRoleKey))
  ) {
    return;
  }

  if (crmToken) {
    const { data, error } = await admin
      .from("credentials")
      .select("cv_crm_token,c2s_crm_token,rd_crm_access_token,rd_hub_access_token,loft_crm_token,maestro_crm_token,climbe_crm_token")
      .eq("id_empresa", idEmpresa)
      .maybeSingle();
    if (error) throw new Error(error.message);
    const validTokens = [
      data?.cv_crm_token,
      data?.c2s_crm_token,
      data?.rd_crm_access_token,
      data?.rd_hub_access_token,
      data?.loft_crm_token,
      data?.maestro_crm_token,
      data?.climbe_crm_token,
    ]
      .map((value) => String(value ?? "").trim())
      .filter(Boolean);
    if (validTokens.includes(crmToken)) return;
  }

  throw new Error("Acesso interno inválido");
}

function normalizeTags(value: unknown) {
  if (!Array.isArray(value)) return [];
  return Array.from(new Set(value.map((tag) => String(tag ?? "").trim()).filter(Boolean))).slice(
    0,
    10,
  );
}

function normalizeExternalStageKind(value: unknown) {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
}

function resolveCvDistributionQueueId(
  externalStageKind: string | null,
  settings: QueueRoutingSettings | null,
  override: QueueRoutingSettings | null,
) {
  const kind = normalizeExternalStageKind(externalStageKind);
  const key = kind === "without_whatsapp"
    ? "cv_distribution_queue_without_whatsapp_id"
    : ["blocked_send", "blocked", "meta_blocked", "bloqueio_envio"].includes(kind)
      ? "cv_distribution_queue_blocked_send_id"
      : null;
  if (!key) return null;

  return String(override?.[key] ?? settings?.[key] ?? "").trim() || null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return jsonResponse({ error: "Método não permitido" }, 405);

  try {
    const payload = (await req.json()) as EnqueuePayload;
    const leadId = Number(payload?.leadId);
    const idEmpresa = Number(payload?.idEmpresa);
    const idEmpreendimento = Number(payload?.idEmpreendimento);
    if (!Number.isSafeInteger(leadId) || leadId <= 0) {
      return jsonResponse({ error: "leadId inválido" }, 400);
    }
    if (!Number.isSafeInteger(idEmpresa) || idEmpresa <= 0) {
      return jsonResponse({ error: "idEmpresa inválido" }, 400);
    }

    const admin = createSupabaseAdmin();
    await authenticate(admin, req, idEmpresa);

    const additionalTags = normalizeTags(payload.additionalTags);
    const triggerReference = String(payload.triggerReference ?? "").trim() || null;
    const externalStageKind = String(payload.externalStageKind ?? "").trim() || null;
    const conversationSummary = String(payload.conversationSummary ?? "").trim() || null;
    const { data: dispatchSettings, error: dispatchSettingsError } = await admin
      .from("crm_lead_dispatch_settings")
      .select(
        "dispatch_delay_minutes,cv_distribution_queue_without_whatsapp_id,cv_distribution_queue_blocked_send_id",
      )
      .eq("id_empresa", idEmpresa)
      .maybeSingle();
    if (dispatchSettingsError) throw new Error(dispatchSettingsError.message);

    const stageOverrideResult = Number.isSafeInteger(idEmpreendimento) && idEmpreendimento > 0
      ? await admin
          .from("crm_lead_dispatch_stage_overrides")
          .select(
            "cv_distribution_queue_without_whatsapp_id,cv_distribution_queue_blocked_send_id",
          )
          .eq("id_empresa", idEmpresa)
          .eq("id_empreendimento", idEmpreendimento)
          .maybeSingle()
      : { data: null, error: null };
    if (stageOverrideResult.error) throw new Error(stageOverrideResult.error.message);

    const cvDistributionQueueId = resolveCvDistributionQueueId(
      externalStageKind,
      dispatchSettings as QueueRoutingSettings | null,
      stageOverrideResult.data as QueueRoutingSettings | null,
    );

    const configuredDelayMinutes = Number(dispatchSettings?.dispatch_delay_minutes ?? 60);
    const dispatchDelayMinutes =
      externalStageKind?.toLowerCase() === "without_whatsapp"
        ? 0
        : Number.isSafeInteger(configuredDelayMinutes) && configuredDelayMinutes >= 0
          ? Math.min(configuredDelayMinutes, 10080)
          : 60;
    const dispatchDelayMs = dispatchDelayMinutes * 60 * 1000;
    const scheduledAt = new Date(Date.now() + dispatchDelayMs).toISOString();

    const { data: job, error } = await admin.rpc("crm_enqueue_external_dispatch", {
      p_id_empresa: idEmpresa,
      p_crm_lead_id: leadId,
      p_scheduled_at: scheduledAt,
      p_trigger_type: "followup",
      p_trigger_reference: triggerReference,
      p_payload: {
        leadId,
        idEmpresa,
        ...(Number.isSafeInteger(idEmpreendimento) && idEmpreendimento > 0
          ? { idEmpreendimento }
          : {}),
        additionalTags,
        ...(externalStageKind ? { externalStageKind } : {}),
        ...(conversationSummary ? { conversationSummary } : {}),
        ...(cvDistributionQueueId ? { cvDistributionQueueId } : {}),
      },
      p_max_attempts: 3,
    });
    if (error) throw new Error(error.message);
    const queueJob = Array.isArray(job) ? job[0] : job;

    return jsonResponse({
      ok: true,
      queued: true,
      scheduledAt: queueJob?.scheduled_at ?? scheduledAt,
      delayMinutes: dispatchDelayMinutes,
      jobId: queueJob?.id ?? null,
      status: queueJob?.status ?? "pending",
    });
  } catch (error) {
    console.error("Falha ao agendar envio para CRM externo", error);
    const message = error instanceof Error ? error.message : "Erro inesperado";
    const status = message.includes("Acesso interno") ? 401 : 500;
    return jsonResponse({ error: message }, status);
  }
});
