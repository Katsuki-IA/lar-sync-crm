import { resolveAppBaseUrl } from "../_shared/app-base-url.ts";
import { dispatchClimbe } from "./climbe.ts";
import { dispatchMaestro } from "./maestro.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.48.1";
import { qualifiedDispatchJob, reusableScheduledReceipt } from "./qualified-attendance.ts";
import { dispatchProjectField } from "../_shared/kommo-projects.ts";
import { abcrOriginField } from "./kommo-origin.ts";
import { CV_ATTRIBUTION_SELECT, cvAttributionCustomFields, cvAttributionNote, resolveCvOrigin, resolveCvMedia } from "./cv-attribution.ts";
import {
  selectCvCancellationReason,
  type CvCancellationReason,
  type CvCancellationSelection,
} from "./cancellation-reasons.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-internal-secret, x-crm-dispatch-token",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

type Json = null | string | number | boolean | { [key: string]: Json } | Json[];

type DispatchPayload = {
  hubFollowupEvent?: number;
  continueFollowupAI?: boolean;
  enforceQualificationRule?: boolean;
  dispatchJobId?: string;
  leadId: number;
  idEmpresa: number;
  idEmpreendimento?: number;
  cvDistributionQueueId?: string | number;
  additionalTags?: string[];
  conversationSummary?: string;
  cancellationReasonId?: string | number;
  cancellationReasonName?: string;
  cancellationReasonDescription?: string;
  cancellationReasonKind?: string;
  enforceScheduledRule?: boolean;
  externalStageKind?: string;
};

type CrmUser = {
  id: string;
  id_empresa: number | null;
  role: string;
};

type CvCredentials = {
  climbe_crm_url: string | null;
  climbe_crm_token: string | null;
  maestro_crm_url: string | null;
  maestro_crm_token: string | null;
  cv_crm_url: string | null;
  cv_crm_token: string | null;
  cv_crm_email: string | null;
  c2s_crm_url: string | null;
  c2s_crm_token: string | null;
  pipeline_id: string | null;
  loft_crm_url: string | null;
  loft_crm_token: string | null;
  loft_corretor_id: string | number | null;
  default_crm: string | null;
};

type RdCredentials = {
  default_crm: string | null;
  rd_user_id: string | null;
  rd_crm_access_token: string | null;
  rd_client_id: string | null;
  rd_client_secret: string | null;
  rd_refresh_token: string | null;
  rd_hub_access_token: string | null;
  rd_hub_client_id: string | null;
  rd_hub_client_secret: string | null;
  rd_hub_refresh_token: string | null;
  rd_hub_token_expires_at: string | null;
};

type LeadAttribution = {
  meta_campaign_name: string | null;
  meta_ad_name: string | null;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  utm_content: string | null;
};

const RD_CREDENTIALS_SELECT =
  "default_crm,rd_user_id,rd_crm_access_token,rd_client_id,rd_client_secret,rd_refresh_token,rd_hub_access_token,rd_hub_client_id,rd_hub_client_secret,rd_hub_refresh_token,rd_hub_token_expires_at";

type ResolvedRdOAuthCredentials = {
  source: "hub" | "legacy";
  accessToken: string | null;
  clientId: string | null;
  clientSecret: string | null;
  refreshToken: string | null;
  tokenExpiresAt: string | null;
};

type DispatchSettings = {
  cv_distribution_queue_visit_id?: string | null;
  stage_with_contact_id: number | null;
  external_stage_blocked_send_id: string | null;
  external_stage_qualified_id: string | null;
  external_stage_unqualified_id: string | null;
  external_stage_visit_scheduled_id: string | null;
  external_stage_lost_id: string | null;
  external_stage_without_whatsapp_id: string | null;
};

type DispatchStageOverride = Omit<DispatchSettings, "stage_with_contact_id">;

type CvSummaryResult = {
  ok: boolean;
  summary: string;
  used_fallback?: boolean;
  messages_count?: number;
  conversation_url?: string | null;
  whatsapp_url?: string | null;
};

class DispatchRequestError extends Error {
  retryable: boolean;

  constructor(message: string, retryable: boolean) {
    super(message);
    this.name = "DispatchRequestError";
    this.retryable = retryable;
  }
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
    },
  });
}

function createSupabaseAdmin() {
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error("SUPABASE_URL ou SUPABASE_SERVICE_ROLE_KEY ausente");
  }

  return createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

function normalizeCrmKey(value?: string | null) {
  return String(value ?? "")
    .trim()
    .toLowerCase();
}

function trimTrailingSlash(value: string) {
  return value.replace(/\/+$/, "");
}

function onlyDigits(value?: string | null) {
  return (value ?? "").replace(/\D/g, "");
}

function toE164(value?: string | null) {
  const digits = onlyDigits(value);
  return digits ? `+${digits}` : "";
}

function stripDiacritics(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function normalizeLabel(value?: string | null) {
  return stripDiacritics(String(value ?? "").trim()).toLowerCase();
}

function isLostDispatch(currentStageName?: string | null, externalStageKind?: string | null) {
  const normalizedKind = normalizeLabel(externalStageKind).replace(/[\s-]+/g, "_");
  const normalizedStage = normalizeLabel(currentStageName);
  return ["lost", "perdido", "perda"].includes(normalizedKind) || normalizedStage === "perdido";
}

function parseCvCancellationReasons(payload: unknown): CvCancellationReason[] {
  const record =
    payload && typeof payload === "object" ? (payload as Record<string, unknown>) : null;
  const candidates = Array.isArray(payload)
    ? payload
    : Array.isArray(record?.dados)
      ? record.dados
      : Array.isArray(record?.data)
        ? record.data
        : [];

  return candidates
    .map((item): CvCancellationReason | null => {
      if (!item || typeof item !== "object") return null;
      const reason = item as Record<string, unknown>;
      const id = reason.id;
      const nome = String(reason.nome ?? reason.name ?? "").trim();
      const status = normalizeLabel(String(reason.situacao ?? reason.status ?? ""));
      const isInactive = ["i", "inativo", "inactive", "false", "0"].includes(status);
      if ((typeof id !== "string" && typeof id !== "number") || !nome || isInactive) return null;
      return { id, nome };
    })
    .filter((item): item is CvCancellationReason => item != null);
}

async function loadCvCancellationReasons(args: {
  cvUrl: string;
  cvToken: string;
  cvEmail: string;
}) {
  let response: Response;
  try {
    response = await fetch(`${args.cvUrl}/api/v1/comercial/motivos-cancelamento-lead`, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
        token: args.cvToken,
        email: args.cvEmail,
        origemcv: "true",
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Falha de rede";
    throw new Error(`Falha ao consultar motivos de cancelamento no CV: ${message}`);
  }

  const payload = await parseResponsePayload(response);
  if (!response.ok) {
    throw new Error(
      externalApiError(payload, `CV CRM retornou ${response.status} ao consultar os motivos`),
    );
  }
  const reasons = parseCvCancellationReasons(payload);
  if (!reasons.length) throw new Error("O CV não retornou motivos de cancelamento ativos.");
  return reasons;
}

function buildWhatsAppUrl(phone?: string | null, empreendimento?: string | null) {
  const digits = onlyDigits(phone);
  if (!digits) return null;

  const text = empreendimento
    ? `Posso te ajudar com mais informacoes sobre ${stripDiacritics(empreendimento)}?`
    : "Posso te ajudar com mais informacoes?";

  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

function appendConversationLinks(
  summary: string,
  conversationUrl: string,
  whatsappUrl: string | null,
) {
  const links = [summary.trim()];

  if (!summary.includes("Você pode ler a conversa completa através do link:")) {
    links.push(`Você pode ler a conversa completa através do link:\n${conversationUrl}`);
  }

  if (!summary.includes("Você pode atender o usuário através do link:")) {
    links.push(`Você pode atender o usuário através do link:\n${whatsappUrl ?? "Não disponível"}`);
  }

  return links
    .filter(Boolean)
    .join("\n\n")
    .replace(/(Você pode ler a conversa completa através do link:)\s*(https?:\/\/\S+)/g, "$1\n$2")
    .replace(/(Você pode atender o usuário através do link:)\s*(https?:\/\/\S+)/g, "$1\n$2");
}

function normalizeDispatchTags(value: unknown) {
  const supplied = Array.isArray(value)
    ? value.map((tag) => String(tag ?? "").trim()).filter(Boolean)
    : [];
  const seen = new Set<string>();

  return ["Atendimento IA", ...supplied].filter((tag) => {
    const normalized = normalizeLabel(tag);
    if (!normalized || seen.has(normalized)) return false;
    seen.add(normalized);
    return true;
  });
}

function toScalarId(value?: string | null) {
  const normalized = String(value ?? "").trim();
  if (!normalized) return null;
  return /^\d+$/.test(normalized) ? Number(normalized) : normalized;
}

function inferExternalId(payload: any): string | null {
  if (Array.isArray(payload)) {
    for (const item of payload) {
      const inferred = inferExternalId(item);
      if (inferred) return inferred;
    }
    return null;
  }
  if (!payload || typeof payload !== "object") return null;
  const candidates = [
    payload.Codigo,
    payload.codigo,
    payload.id,
    payload.lead_id,
    payload.idlead,
    payload.id_lead,
    payload?.data?.id,
    payload?.data?.lead_id,
    payload?.data?.idlead,
    payload?.lead?.id,
  ];
  for (const candidate of candidates) {
    if (candidate == null) continue;
    const normalized = String(candidate).trim();
    if (normalized) return normalized;
  }
  return null;
}

function inferLoftDuplicateClientId(payload: unknown): string | null {
  if (payload == null) return null;
  if (Array.isArray(payload)) {
    for (const item of payload) {
      const inferred = inferLoftDuplicateClientId(item);
      if (inferred) return inferred;
    }
    return null;
  }
  if (typeof payload === "string") {
    try {
      return inferLoftDuplicateClientId(JSON.parse(payload));
    } catch {
      const match = payload.match(/Cliente_codigo[\\"']?\s*[:=]\s*[\\"']?(\d+)/i);
      return match?.[1] ?? null;
    }
  }
  if (typeof payload !== "object") return null;
  const record = payload as Record<string, unknown>;
  const direct = record.Cliente_codigo ?? record.cliente_codigo;
  if (direct != null && String(direct).trim()) return String(direct).trim();
  for (const value of Object.values(record)) {
    const inferred = inferLoftDuplicateClientId(value);
    if (inferred) return inferred;
  }
  return null;
}

function loftDateTimeParts() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date());
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((item) => item.type === type)?.value ?? "";
  return {
    date: `${part("year")}-${part("month")}-${part("day")}`,
    time: `${part("hour")}:${part("minute")}`,
  };
}

async function requestToLoft(
  baseUrl: string,
  token: string,
  path: string,
  method: "POST" | "PUT",
  body?: Record<string, unknown>,
  extraQuery?: Record<string, string>,
) {
  const url = new URL(`${baseUrl}/${path.replace(/^\/+/, "")}`);
  url.searchParams.set("key", token);
  for (const [key, value] of Object.entries(extraQuery ?? {})) {
    url.searchParams.set(key, value);
  }
  return fetch(url, {
    method,
    headers: {
      Accept: "application/json",
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
}

function isSuccessfulExportActivity(activity: { descricao?: string | null; metadata?: any }) {
  if (activity?.metadata?.event === "external_crm_sent") return true;
  return (
    String(activity?.descricao ?? "")
      .toLowerCase()
      .includes("lead enviado ao crm") &&
    String(activity?.descricao ?? "")
      .toLowerCase()
      .includes("com sucesso")
  );
}

async function parseResponsePayload(response: Response) {
  const raw = await response.text();
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return { raw };
  }
}

function externalApiError(payload: any, fallback: string) {
  const stringifyErrorValue = (value: unknown): string => {
    if (typeof value === "string") return value.trim();
    if (Array.isArray(value)) {
      return value.map(stringifyErrorValue).filter(Boolean).join("; ");
    }
    if (value && typeof value === "object") {
      const record = value as Record<string, unknown>;
      const nested =
        stringifyErrorValue(record.message) ||
        stringifyErrorValue(record.Message) ||
        stringifyErrorValue(record.error) ||
        stringifyErrorValue(record.Erro);
      if (nested) return nested;
      try {
        return JSON.stringify(record);
      } catch {
        return "";
      }
    }
    return value == null ? "" : String(value).trim();
  };
  const direct = [payload?.message, payload?.error, payload?.errors, payload?.raw]
    .map(stringifyErrorValue)
    .find(Boolean);
  return direct ? direct.slice(0, 2000) : fallback;
}

function requireRdCredential(value: string | null | undefined, label: string) {
  const normalized = String(value ?? "").trim();
  if (!normalized)
    throw new Error(`A credencial RD ${label} não está configurada para esta empresa.`);
  return normalized;
}

function rdTokenExpiresAt(expiresIn: unknown) {
  const parsedSeconds = Number(expiresIn);
  const seconds = Number.isFinite(parsedSeconds) && parsedSeconds > 0 ? parsedSeconds : 7200;
  return new Date(Date.now() + seconds * 1000).toISOString();
}

function resolveRdOAuthCredentials(credentials: RdCredentials): ResolvedRdOAuthCredentials {
  const hubValues = [
    credentials.rd_hub_access_token,
    credentials.rd_hub_client_id,
    credentials.rd_hub_client_secret,
    credentials.rd_hub_refresh_token,
  ].map((value) => String(value ?? "").trim());
  const hasAnyHubCredential = hubValues.some(Boolean);
  const hasCompleteHubCredentials = hubValues.every(Boolean);

  if (hasAnyHubCredential && !hasCompleteHubCredentials) {
    throw new Error("As credenciais RD dedicadas ao Hub estão incompletas para esta empresa.");
  }

  if (hasCompleteHubCredentials) {
    return {
      source: "hub",
      accessToken: credentials.rd_hub_access_token,
      clientId: credentials.rd_hub_client_id,
      clientSecret: credentials.rd_hub_client_secret,
      refreshToken: credentials.rd_hub_refresh_token,
      tokenExpiresAt: credentials.rd_hub_token_expires_at,
    };
  }

  return {
    source: "legacy",
    accessToken: credentials.rd_crm_access_token,
    clientId: credentials.rd_client_id,
    clientSecret: credentials.rd_client_secret,
    refreshToken: credentials.rd_refresh_token,
    tokenExpiresAt: null,
  };
}

function hasFreshRdAccessToken(credentials: ResolvedRdOAuthCredentials) {
  if (!credentials.accessToken || !credentials.tokenExpiresAt) return false;
  const expiresAt = new Date(credentials.tokenExpiresAt).getTime();
  return Number.isFinite(expiresAt) && expiresAt > Date.now() + 60_000;
}

async function loadRdCredentials(admin: ReturnType<typeof createSupabaseAdmin>, idEmpresa: number) {
  const { data, error } = await admin
    .from("credentials")
    .select(RD_CREDENTIALS_SELECT)
    .eq("id_empresa", idEmpresa)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Error("As credenciais RD do Hub não foram encontradas para esta empresa.");
  return data as unknown as RdCredentials;
}

async function loadRotatedRdCredentials(
  admin: ReturnType<typeof createSupabaseAdmin>,
  idEmpresa: number,
  previousCredentials: ResolvedRdOAuthCredentials,
) {
  for (const delayMs of [100, 250, 500]) {
    await new Promise((resolve) => setTimeout(resolve, delayMs));
    const latest = await loadRdCredentials(admin, idEmpresa);
    const latestOAuth = resolveRdOAuthCredentials(latest);
    if (
      latestOAuth.accessToken &&
      (latestOAuth.source !== previousCredentials.source ||
        latestOAuth.refreshToken !== previousCredentials.refreshToken ||
        latestOAuth.accessToken !== previousCredentials.accessToken)
    ) {
      return latest;
    }
  }
  return null;
}

async function refreshRdCredentials(
  admin: ReturnType<typeof createSupabaseAdmin>,
  idEmpresa: number,
  credentials: RdCredentials,
) {
  const latestBeforeRefresh = await loadRdCredentials(admin, idEmpresa);
  const previousOAuth = resolveRdOAuthCredentials(credentials);
  const latestOAuth = resolveRdOAuthCredentials(latestBeforeRefresh);
  if (
    latestOAuth.source !== previousOAuth.source ||
    latestOAuth.refreshToken !== previousOAuth.refreshToken ||
    latestOAuth.accessToken !== previousOAuth.accessToken
  ) {
    return latestBeforeRefresh;
  }

  const credentialLabel = latestOAuth.source === "hub" ? "Hub" : "legada";
  const clientId = requireRdCredential(latestOAuth.clientId, `${credentialLabel} client_id`);
  const clientSecret = requireRdCredential(
    latestOAuth.clientSecret,
    `${credentialLabel} client_secret`,
  );
  const refreshToken = requireRdCredential(
    latestOAuth.refreshToken,
    `${credentialLabel} refresh_token`,
  );

  const response = await fetch("https://api.rd.services/oauth2/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: "refresh_token",
    }),
  });
  const payload = await parseResponsePayload(response);
  if (!response.ok) {
    const rotatedCredentials = await loadRotatedRdCredentials(admin, idEmpresa, latestOAuth);
    if (rotatedCredentials) return rotatedCredentials;
    throw new Error(
      externalApiError(payload, `RD Station retornou ${response.status} ao renovar o token.`),
    );
  }

  const accessToken = requireRdCredential(payload?.access_token, "access_token retornado");
  const nextRefreshToken = requireRdCredential(payload?.refresh_token, "refresh_token retornado");
  const tokenExpiresAt = rdTokenExpiresAt(payload?.expires_in);
  const tokenUpdate =
    latestOAuth.source === "hub"
      ? {
          rd_hub_access_token: accessToken,
          rd_hub_refresh_token: nextRefreshToken,
          rd_hub_token_expires_at: tokenExpiresAt,
          updated_at: new Date().toISOString(),
        }
      : {
          rd_crm_access_token: accessToken,
          rd_refresh_token: nextRefreshToken,
          updated_at: new Date().toISOString(),
        };
  const refreshTokenColumn =
    latestOAuth.source === "hub" ? "rd_hub_refresh_token" : "rd_refresh_token";
  const { data, error } = await admin
    .from("credentials")
    .update(tokenUpdate)
    .eq("id_empresa", idEmpresa)
    .eq(refreshTokenColumn, refreshToken)
    .select(RD_CREDENTIALS_SELECT)
    .maybeSingle();
  if (error) throw new Error(error.message);

  if (data) return data as unknown as RdCredentials;
  return await loadRdCredentials(admin, idEmpresa);
}

async function requestToRd(
  admin: ReturnType<typeof createSupabaseAdmin>,
  idEmpresa: number,
  credentials: RdCredentials,
  path: string,
  body: Record<string, unknown>,
  method: "POST" | "PUT" = "POST",
) {
  const send = (accessToken: string) =>
    fetch(`https://api.rd.services/crm/v2/${path}`, {
      method,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify(body),
    });

  let activeCredentials = await loadRdCredentials(admin, idEmpresa);
  let activeOAuth = resolveRdOAuthCredentials(activeCredentials);
  if (!activeOAuth.accessToken) {
    activeCredentials = credentials;
    activeOAuth = resolveRdOAuthCredentials(activeCredentials);
  }
  if (activeOAuth.tokenExpiresAt && !hasFreshRdAccessToken(activeOAuth)) {
    activeCredentials = await refreshRdCredentials(admin, idEmpresa, activeCredentials);
    activeOAuth = resolveRdOAuthCredentials(activeCredentials);
  }

  let accessToken = requireRdCredential(
    activeOAuth.accessToken,
    `${activeOAuth.source === "hub" ? "Hub" : "legada"} access_token`,
  );
  let response = await send(accessToken);
  if (response.status !== 401) return response;

  const latestCredentials = await loadRdCredentials(admin, idEmpresa);
  const latestOAuth = resolveRdOAuthCredentials(latestCredentials);
  if (latestOAuth.accessToken && latestOAuth.accessToken !== accessToken) {
    activeCredentials = latestCredentials;
    activeOAuth = latestOAuth;
    accessToken = latestOAuth.accessToken;
    response = await send(accessToken);
    if (response.status !== 401) return response;
  }

  const refreshedCredentials = await refreshRdCredentials(admin, idEmpresa, activeCredentials);
  const refreshedOAuth = resolveRdOAuthCredentials(refreshedCredentials);
  response = await send(requireRdCredential(refreshedOAuth.accessToken, "access_token renovado"));
  return response;
}

async function authenticateDispatchRequest(
  supabaseAdmin: ReturnType<typeof createSupabaseAdmin>,
  req: Request,
  idEmpresa: number,
) {
  const authHeader = req.headers.get("authorization") ?? "";
  const bearerToken = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  const apiKey = req.headers.get("apikey")?.trim() ?? "";
  const internalSecretHeader = req.headers.get("x-internal-secret")?.trim() ?? "";
  const crmDispatchToken = req.headers.get("x-crm-dispatch-token")?.trim() ?? "";
  const internalSecret = Deno.env.get("EXTERNAL_CRMS_INTERNAL_SECRET")?.trim() ?? "";
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")?.trim() ?? "";

  const isInternalRequest =
    (internalSecret &&
      (internalSecretHeader === internalSecret || bearerToken === internalSecret)) ||
    (serviceRoleKey && (apiKey === serviceRoleKey || bearerToken === serviceRoleKey));

  if (isInternalRequest) {
    return { crmUserId: null as string | null, internal: true };
  }

  if (crmDispatchToken) {
    const { data: credentials, error: credentialsError } = await supabaseAdmin
      .from("credentials")
      .select("cv_crm_token,c2s_crm_token,rd_crm_access_token,rd_hub_access_token,loft_crm_token,maestro_crm_token,climbe_crm_token")
      .eq("id_empresa", idEmpresa)
      .maybeSingle();
    if (credentialsError) throw new Error(credentialsError.message);
    const validTokens = [
      credentials?.cv_crm_token,
      credentials?.c2s_crm_token,
      credentials?.rd_crm_access_token,
      credentials?.rd_hub_access_token,
      credentials?.loft_crm_token,
      credentials?.maestro_crm_token,
      credentials?.climbe_crm_token,
    ]
      .map((value) => String(value ?? "").trim())
      .filter(Boolean);
    if (validTokens.includes(crmDispatchToken)) {
      return { crmUserId: null as string | null, internal: true };
    }
  }

  if (!bearerToken) {
    throw new Error("Acesso interno inválido");
  }

  const { data: authData, error: authError } = await supabaseAdmin.auth.getUser(bearerToken);
  if (authError || !authData.user) {
    throw new Error("Acesso interno inválido");
  }

  const { data: crmUser, error: crmUserError } = await supabaseAdmin
    .from("crm_users")
    .select("id,id_empresa,role")
    .eq("auth_user_id", authData.user.id)
    .maybeSingle();

  if (crmUserError || !crmUser) {
    throw new Error("Usuário do CRM não encontrado");
  }

  if (
    crmUser.role !== "super_admin" &&
    !(crmUser.role === "manager" && (crmUser.id_empresa === idEmpresa || (await supabaseAdmin.from("crm_user_company_access")
        .select("id_empresa").eq("crm_user_id", crmUser.id).eq("id_empresa", idEmpresa)
        .maybeSingle()).data != null))
  ) {
    throw new Error("Sem permissão para enviar lead desta empresa");
  }

  return { crmUserId: (crmUser as CrmUser).id, internal: false };
}

async function invokeCvSummaryFunction(args: { leadId: number; idEmpresa: number }) {
  const supabaseUrl = String(Deno.env.get("SUPABASE_URL") ?? "").trim();
  const internalSecret = Deno.env.get("EXTERNAL_CRMS_INTERNAL_SECRET")?.trim() ?? "";
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")?.trim() ?? "";

  if (!supabaseUrl) {
    throw new Error("SUPABASE_URL ausente para gerar resumo do CV.");
  }

  if (!internalSecret && !serviceRoleKey) {
    throw new Error("Nenhuma credencial interna disponível para gerar resumo do CV.");
  }

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };

  if (internalSecret) {
    headers["x-internal-secret"] = internalSecret;
  } else if (serviceRoleKey) {
    headers.apikey = serviceRoleKey;
    headers.Authorization = `Bearer ${serviceRoleKey}`;
  }

  const response = await fetch(
    `${trimTrailingSlash(supabaseUrl)}/functions/v1/external-crms-cv-summary`,
    {
      method: "POST",
      headers,
      body: JSON.stringify({
        leadId: args.leadId,
        idEmpresa: args.idEmpresa,
      }),
    },
  );

  const payload = await parseResponsePayload(response);
  if (!response.ok) {
    const message =
      (typeof payload?.error === "string" && payload.error) ||
      (typeof payload?.message === "string" && payload.message) ||
      `Resumo CV retornou ${response.status}`;
    throw new Error(message);
  }

  return payload as CvSummaryResult;
}

async function resolveLeadDestination(
  admin: ReturnType<typeof createSupabaseAdmin>,
  lead: {
    id: number;
    id_empresa: number;
    id_empreendimento: number | null;
  },
  preferredEmpreendimentoId?: number | null,
) {
  let localEmpreendimentoId = preferredEmpreendimentoId ?? lead.id_empreendimento;

  if (!localEmpreendimentoId) {
    const { data: leadContext, error: leadContextError } = await admin
      .from("lead")
      .select("empreendimento_em_foco_id")
      .eq("id_empresa", lead.id_empresa)
      .eq("id_crm", String(lead.id))
      .order("updated_at", { ascending: false })
      .limit(1);
    if (leadContextError) throw new Error(leadContextError.message);
    localEmpreendimentoId = leadContext?.[0]?.empreendimento_em_foco_id ?? null;
  }

  let cvEmpreendimentoId: string | number | null = null;
  let empreendimentoNome: string | null = null;
  let c2sKeywordsEmpreendimento: string | null = null;
  if (localEmpreendimentoId) {
    const { data: empreendimento, error: empreendimentoError } = await admin
      .from("empreendimento")
      .select("cv_id_empreendimento,nome,c2s_keywords_empreendimento")
      .eq("id", localEmpreendimentoId)
      .eq("id_empresa", lead.id_empresa)
      .maybeSingle();
    if (empreendimentoError) throw new Error(empreendimentoError.message);
    cvEmpreendimentoId = toScalarId(empreendimento?.cv_id_empreendimento ?? null);
    empreendimentoNome = empreendimento?.nome?.trim() || null;
    c2sKeywordsEmpreendimento = empreendimento?.c2s_keywords_empreendimento?.trim() || null;
  }

  return {
    localEmpreendimentoId,
    cvEmpreendimentoId,
    empreendimentoNome,
    c2sKeywordsEmpreendimento,
  };
}

async function loadLeadTagNames(
  admin: ReturnType<typeof createSupabaseAdmin>,
  leadId: number,
  idEmpresa: number,
) {
  const { data: tagLinks, error: tagLinksError } = await admin
    .from("crm_lead_tags")
    .select("tag_id")
    .eq("lead_id", leadId);
  if (tagLinksError) throw new Error(tagLinksError.message);

  const tagIds = (tagLinks ?? [])
    .map((link: any) => Number(link.tag_id))
    .filter((tagId: number) => Number.isFinite(tagId));
  if (!tagIds.length) return [];

  const { data: tags, error: tagsError } = await admin
    .from("crm_tags")
    .select("nome")
    .eq("id_empresa", idEmpresa)
    .in("id", tagIds);
  if (tagsError) throw new Error(tagsError.message);

  return (tags ?? []).map((tag: any) => String(tag.nome ?? "").trim()).filter(Boolean);
}

function resolveExternalStageId(
  stageName: string | null,
  settings: DispatchSettings,
  override?: DispatchStageOverride | null,
  leadTagNames: string[] = [],
  externalStageKind?: string | null,
) {
  const stageValue = (key: keyof DispatchStageOverride) =>
    String(override?.[key] ?? settings[key] ?? "").trim() || String(settings[key] ?? "").trim();
  const blockedSend = stageValue("external_stage_blocked_send_id");
  const qualified = stageValue("external_stage_qualified_id");
  const unqualified = stageValue("external_stage_unqualified_id");
  const visitScheduled = stageValue("external_stage_visit_scheduled_id");
  const lost = stageValue("external_stage_lost_id");
  const withoutWhatsapp = stageValue("external_stage_without_whatsapp_id");
  const hasQualifiedTag = leadTagNames.some((tagName) => normalizeLabel(tagName) === "qualificado");
  const normalizedStageName = normalizeLabel(stageName);
  const normalizedExternalStageKind = normalizeLabel(externalStageKind);
  const isBlockedSend =
    normalizedStageName === "bloqueio envio" ||
    ["blocked_send", "blocked", "meta_blocked", "bloqueio_envio"].includes(
      normalizedExternalStageKind,
    );

  if (!unqualified) {
    throw new Error("O ID externo de Não qualificado não está configurado para esta empresa.");
  }

  if (isBlockedSend) return blockedSend || unqualified;
  if (normalizedExternalStageKind === "without_whatsapp") return withoutWhatsapp || unqualified;
  if (["lost", "perdido"].includes(normalizedExternalStageKind)) return lost || unqualified;
  if (stageName === "Perdido") return lost || unqualified;
  if (stageName === "Visita Agendada") return visitScheduled || unqualified;
  if (hasQualifiedTag) return qualified || unqualified;
  return unqualified;
}

async function moveLeadToSentStage(
  admin: ReturnType<typeof createSupabaseAdmin>,
  leadId: number,
  idEmpresa: number,
) {
  let sentStage =
    (
      await admin
        .from("crm_stages")
        .select("id,nome").eq("module", "ia")
        .eq("id_empresa", idEmpresa)
        .eq("nome", "Enviado ao CRM")
        .eq("ativo", true)
        .limit(1)
    ).data?.[0] ?? null;

  if (!sentStage) {
    const syncResult = await admin.rpc("crm_sync_company_global_config", {
      p_id_empresa: idEmpresa,
    });
    if (syncResult.error) throw new Error(syncResult.error.message);

    const retry = await admin
      .from("crm_stages")
      .select("id,nome").eq("module", "ia")
      .eq("id_empresa", idEmpresa)
      .eq("nome", "Enviado ao CRM")
      .eq("ativo", true)
      .limit(1);
    if (retry.error) throw new Error(retry.error.message);
    sentStage = retry.data?.[0] ?? null;
  }

  if (!sentStage) return null;

  const { data: leadBefore, error: leadBeforeError } = await admin
    .from("crm_leads")
    .select("crm_stage_id")
    .eq("id", leadId)
    .maybeSingle();
  if (leadBeforeError) throw new Error(leadBeforeError.message);

  if (leadBefore?.crm_stage_id === sentStage.id) {
    return sentStage;
  }

  const oldStageId = leadBefore?.crm_stage_id ?? null;
  const oldStageName =
    oldStageId != null
      ? ((await admin.from("crm_stages").select("nome").eq("module", "ia").eq("id", oldStageId).limit(1)).data?.[0]
          ?.nome ?? "—")
      : "—";

  const { error: updateError } = await admin
    .from("crm_leads")
    .update({ crm_stage_id: sentStage.id, updated_at: new Date().toISOString() })
    .eq("id", leadId);
  if (updateError) throw new Error(updateError.message);

  return {
    ...sentStage,
    oldStageId,
    oldStageName,
  };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    if (req.method !== "POST") {
      return jsonResponse({ error: "Método não permitido" }, 405);
    }

    const body = (await req.json()) as Partial<DispatchPayload>;
    const leadId = Number(body.leadId);
    const idEmpresa = Number(body.idEmpresa);

    if (!Number.isFinite(leadId) || !Number.isFinite(idEmpresa)) {
      throw new Error("leadId e idEmpresa são obrigatórios");
    }

    const admin = createSupabaseAdmin();
    const authContext = await authenticateDispatchRequest(admin, req, idEmpresa);
    // Opt-in interno: não depende de credenciais/IDs externos e nunca faz fallback
    // externo quando a configuração interna está ativa mas inválida.
    const internal = await admin.rpc("hub_dispatch_internal_crm", {
      p_company_id: idEmpresa, p_lead_id: leadId,
      p_kind: body.externalStageKind ?? null,
    });
    if (internal.error) throw new Error(internal.error.message);
    if (internal.data?.handled) return jsonResponse(internal.data);
    const qualifiedJobId = qualifiedDispatchJob(authContext.internal, body);
    const aiUserIdResult = await admin.rpc("crm_get_or_create_ai_user", {
      p_id_empresa: idEmpresa,
    });
    if (aiUserIdResult.error) throw new Error(aiUserIdResult.error.message);
    const activityUserId = authContext.crmUserId ?? (aiUserIdResult.data as string | null);

    const { data: lead, error: leadError } = await admin
      .from("crm_leads")
      .select(
        "id,id_empresa,nome,telefone,email,origem,crm_stage_id,id_empreendimento,historico_token",
      )
      .eq("id", leadId)
      .eq("id_empresa", idEmpresa)
      .maybeSingle();
    if (leadError) throw new Error(leadError.message);
    if (!lead) throw new Error("Lead não encontrado.");

    const { data: previousExportActivities, error: previousExportActivitiesError } = await admin
      .from("crm_lead_activities")
      .select("id,descricao,metadata")
      .eq("lead_id", lead.id)
      .eq("tipo", "crm_export");
    if (previousExportActivitiesError) throw new Error(previousExportActivitiesError.message);

    const hasPreviousExportActivity = (previousExportActivities ?? []).some(
      isSuccessfulExportActivity,
    );

    const { data: previousSuccessfulSends, error: previousSuccessfulSendsError } = await admin
      .from("crm_external_crm_send_logs")
      .select("id,external_id,provider")
      .eq("lead_id", lead.id)
      .eq("status", "sent")
      .limit(1);
    if (previousSuccessfulSendsError) throw new Error(previousSuccessfulSendsError.message);
    const hasPreviousSuccessfulSend = Boolean(previousSuccessfulSends?.length);

    const [{ data: empresa, error: empresaError }, { data: credentials, error: credentialsError }] =
      await Promise.all([
        admin
          .from("empresa_dados")
          .select("id,nome,default_crm")
          .eq("id", lead.id_empresa)
          .maybeSingle(),
        admin
          .from("credentials")
          .select(
            `climbe_crm_url,climbe_crm_token,maestro_crm_url,maestro_crm_token,cv_crm_url,cv_crm_token,cv_crm_email,c2s_crm_url,c2s_crm_token,pipeline_id,loft_crm_url,loft_crm_token,loft_corretor_id,${RD_CREDENTIALS_SELECT}`,
          )
          .eq("id_empresa", lead.id_empresa)
          .maybeSingle(),
      ]);

    if (empresaError) throw new Error(empresaError.message);
    if (credentialsError) throw new Error(credentialsError.message);
    if (!empresa) throw new Error("Empresa do lead não encontrada.");

    const crmKey =
      normalizeCrmKey(empresa.default_crm) ||
      normalizeCrmKey((credentials as CvCredentials | null)?.default_crm);
    const isClimbeCrm = crmKey === "climbe";
    const isMaestroCrm = crmKey === "maestro";
    const isCvCrm = ["cv", "cv_crm"].includes(crmKey);
    const isC2sCrm = ["c2s", "c2s_crm"].includes(crmKey);
    let c2sRouting: { tipo_negociacao: string; fila_id: number | null; type_negotiation: string | null; requires_queue: boolean } | null = null;
    const isKommoCrm = ["kommo", "kommo_crm"].includes(crmKey);
    const isLoftCrm = ["loft", "vista", "vista_crm"].includes(crmKey);
    const isRdCrm = ["rd", "rd_crm", "rdstation", "rd_station"].includes(crmKey);
    const isKatsukiCrm = ["katsuki", "katsuki_crm"].includes(crmKey);
    if (!isClimbeCrm && !isMaestroCrm && !isCvCrm && !isC2sCrm && !isKommoCrm && !isLoftCrm && !isRdCrm && !isKatsukiCrm) {
      throw new Error("O CRM padrão desta empresa não é suportado para envio.");
    }

    const isScheduledLoftUpdate = body.enforceScheduledRule === true && isLoftCrm;
    const isScheduledClimbeUpdate = authContext.internal && body.enforceScheduledRule === true && isClimbeCrm;
    // A visit after automatic qualification must not recreate an existing CRM lead.
    // Only server-owned continuation proof enables this path, never an arbitrary old log.
    if (authContext.internal && body.enforceScheduledRule === true &&
        !isClimbeCrm && !isCvCrm && !isLoftCrm && (hasPreviousExportActivity || hasPreviousSuccessfulSend)) {
      const receipt = await admin.rpc("crm_qualified_continuation_receipt", {
        p_company: lead.id_empresa, p_crm_lead: lead.id,
      });
      if (receipt.error) throw new Error(receipt.error.message);
      const expectedProvider = isMaestroCrm ? "maestro" : isKommoCrm ? "kommo" : isC2sCrm ? "c2s" : isKatsukiCrm ? "katsuki_crm" : "rd_crm";
      if (reusableScheduledReceipt(authContext.internal, true, expectedProvider, receipt.data)) {
        // Scheduling owns the visit and attendance state. Do not reset it here.
        return jsonResponse({ ok: true, provider: expectedProvider, reused_qualified_export: true,
          external_id: receipt.data.external_id, external_lead_status_updated: true,
          moved_to_stage: lead.crm_stage_id, crm_record_created: false,
          conversation_summary_synced: false });
      }
    }
    if (hasPreviousExportActivity && !isScheduledLoftUpdate && !isScheduledClimbeUpdate) {
      throw new Error("Este lead já foi enviado para o CRM.");
    }
    if (hasPreviousSuccessfulSend && !isScheduledLoftUpdate && !isScheduledClimbeUpdate) {
      throw new Error("Este lead já possui um envio confirmado para o CRM externo.");
    }

    const cvCredentials = credentials as CvCredentials | null;
    const cvUrl = trimTrailingSlash(String(cvCredentials?.cv_crm_url ?? "").trim());
    const cvToken = String(cvCredentials?.cv_crm_token ?? "").trim();
    const cvEmail = String(cvCredentials?.cv_crm_email ?? "").trim();
    const c2sUrl = trimTrailingSlash(String(cvCredentials?.c2s_crm_url ?? "").trim());
    const c2sToken = String(cvCredentials?.c2s_crm_token ?? "").trim();
    const kommoPipelineId = Number(cvCredentials?.pipeline_id);
    const loftUrl = trimTrailingSlash(String(cvCredentials?.loft_crm_url ?? "").trim());
    const loftToken = String(cvCredentials?.loft_crm_token ?? "").trim();
    const loftCorretorId = String(cvCredentials?.loft_corretor_id ?? "").trim();

    if (isCvCrm && (!cvUrl || !cvToken || !cvEmail)) {
      throw new Error("As credenciais do CV CRM estão incompletas para esta empresa.");
    }
    if (isC2sCrm && (!c2sUrl || !c2sToken)) {
      throw new Error("A URL ou o token do C2S não está configurado em credentials.");
    }
    if (isKommoCrm && (!cvUrl || !cvToken)) {
      throw new Error("A URL ou o token do Kommo não está configurado em credentials.");
    }
    if (isKommoCrm && (!Number.isSafeInteger(kommoPipelineId) || kommoPipelineId <= 0)) {
      throw new Error("O pipeline_id do Kommo não está configurado em credentials.");
    }
    if (isLoftCrm && (!loftUrl || !loftToken || !loftCorretorId)) {
      throw new Error(
        "A URL, o token ou o loft_corretor_id do Loft não está configurado em credentials.",
      );
    }

    const katsukiApiKey = cvToken;
    if (isKatsukiCrm && (!cvUrl || !katsukiApiKey)) {
      throw new Error("A URL ou a chave do Katsuki CRM não está configurada em credentials.");
    }

    const dispatchSettingsResult = await admin
      .from("crm_lead_dispatch_settings")
      .select(
        "stage_with_contact_id,cv_distribution_queue_visit_id,external_stage_blocked_send_id,external_stage_qualified_id,external_stage_unqualified_id,external_stage_visit_scheduled_id,external_stage_lost_id,external_stage_without_whatsapp_id",
      )
      .eq("id_empresa", lead.id_empresa)
      .maybeSingle();
    if (dispatchSettingsResult.error) throw new Error(dispatchSettingsResult.error.message);
    const dispatchSettings = (dispatchSettingsResult.data ?? {
      stage_with_contact_id: null,
      external_stage_blocked_send_id: null,
      external_stage_qualified_id: null,
      external_stage_unqualified_id: null,
      external_stage_visit_scheduled_id: null,
      external_stage_lost_id: null,
      external_stage_without_whatsapp_id: null,
    }) as DispatchSettings;

    const stageResult = lead.crm_stage_id
      ? await admin.from("crm_stages").select("id,nome").eq("module", "ia").eq("id", lead.crm_stage_id).limit(1)
      : { data: [], error: null };
    if (stageResult.error) throw new Error(stageResult.error.message);
    const currentStageName = stageResult.data?.[0]?.nome ?? null;

    if (body.enforceScheduledRule === true) {
      const scheduledStageId = Number(dispatchSettings.stage_with_contact_id);
      if (!Number.isFinite(scheduledStageId) || scheduledStageId !== Number(lead.crm_stage_id)) {
        return jsonResponse({
          ok: true,
          skipped: true,
          reason: "visit_scheduled_rule_not_enabled",
          configured_stage_id: Number.isFinite(scheduledStageId) ? scheduledStageId : null,
          current_stage_id: lead.crm_stage_id,
        });
      }
    }

    if (authContext.internal && isCvCrm && body.enforceScheduledRule === true &&
        currentStageName === "Visita Agendada" && dispatchSettings.cv_distribution_queue_visit_id) {
      body.cvDistributionQueueId ??= dispatchSettings.cv_distribution_queue_visit_id;
    }
    const requestedEmpreendimentoId = Number(body.idEmpreendimento);
    const preferredEmpreendimentoId =
      authContext.internal &&
      Number.isSafeInteger(requestedEmpreendimentoId) &&
      requestedEmpreendimentoId > 0
        ? requestedEmpreendimentoId
        : null;
    const {
      localEmpreendimentoId,
      cvEmpreendimentoId,
      empreendimentoNome,
      c2sKeywordsEmpreendimento,
    } = await resolveLeadDestination(admin, lead, preferredEmpreendimentoId);
    const stageOverrideResult = localEmpreendimentoId
      ? await admin
          .from("crm_lead_dispatch_stage_overrides")
          .select(
            "external_stage_blocked_send_id,external_stage_qualified_id,external_stage_unqualified_id,external_stage_visit_scheduled_id,external_stage_lost_id,external_stage_without_whatsapp_id",
          )
          .eq("id_empresa", lead.id_empresa)
          .eq("id_empreendimento", localEmpreendimentoId)
          .maybeSingle()
      : { data: null, error: null };
    if (stageOverrideResult.error) throw new Error(stageOverrideResult.error.message);
    const leadTagNames = await loadLeadTagNames(admin, lead.id, lead.id_empresa);
    const { data: attributionData, error: attributionError } = await admin
      .from("crm_lead_attribution")
      .select(CV_ATTRIBUTION_SELECT)
      .eq("crm_lead_id", lead.id)
      .eq("id_empresa", lead.id_empresa)
      .order("updated_at", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (attributionError) throw new Error(attributionError.message);
    const attribution = attributionData as LeadAttribution | null;
    // Existing company/project dispatch settings take precedence over the Maestro reference steps.
    if (isMaestroCrm) {
      const steps = await admin.from("steps_cv_crm").select("responded,scheduled,ia_lost")
        .eq("id_empresa", lead.id_empresa).maybeSingle();
      if (steps.error) throw new Error(steps.error.message);
      dispatchSettings.external_stage_unqualified_id ||= steps.data?.responded ? String(steps.data.responded) : null;
      dispatchSettings.external_stage_qualified_id ||= steps.data?.responded ? String(steps.data.responded) : null;
      dispatchSettings.external_stage_visit_scheduled_id ||= steps.data?.scheduled ? String(steps.data.scheduled) : null;
      dispatchSettings.external_stage_lost_id ||= steps.data?.ia_lost ? String(steps.data.ia_lost) : null;
    }
    const maestroExplicitStageKey = isMaestroCrm || isClimbeCrm
      ? ({ qualified: "external_stage_qualified_id", unqualified: "external_stage_unqualified_id",
          lost: "external_stage_lost_id", without_whatsapp: "external_stage_without_whatsapp_id" } as const)
          [String(body.externalStageKind || "").toLowerCase() as "qualified" | "unqualified" | "lost" | "without_whatsapp"]
      : undefined;
    const maestroExplicitStage = maestroExplicitStageKey
      ? String((stageOverrideResult.data as DispatchStageOverride | null)?.[maestroExplicitStageKey] || dispatchSettings[maestroExplicitStageKey] || "").trim()
      : "";
    const externalStageId = maestroExplicitStage || (isC2sCrm ? "" : resolveExternalStageId(
      currentStageName,
      dispatchSettings,
      stageOverrideResult.data as DispatchStageOverride | null,
      leadTagNames,
      body.externalStageKind,
    ));
    const appBaseUrl = (
      resolveAppBaseUrl(Deno.env.get("APP_BASE_URL"))
    ).replace(/\/+$/, "");
    const conversationUrl = `${appBaseUrl}/historico/${lead.historico_token ?? lead.id}`;
    const whatsappUrl = buildWhatsAppUrl(lead.telefone, empreendimentoNome);

    const provider = isClimbeCrm ? "climbe" : isMaestroCrm ? "maestro" : isCvCrm
      ? "cv_crm"
      : isC2sCrm
        ? "c2s"
        : isKommoCrm
          ? "kommo"
          : isLoftCrm
            ? "loft"
            : isKatsukiCrm
              ? "katsuki_crm"
              : "rd_crm";
    const providerLabel = isClimbeCrm ? "Climbe Sales" : isMaestroCrm ? "Maestro" : isCvCrm
      ? "CV"
      : isC2sCrm
        ? "C2S"
        : isKommoCrm
          ? "Kommo"
          : isLoftCrm
            ? "Loft"
            : isKatsukiCrm
              ? "Katsuki"
              : "RD";
    const email = String(lead.email ?? "").trim();
    const phone = String(lead.telefone ?? "").trim();
    const requestedTags = normalizeDispatchTags(body.additionalTags);
    const tags =
      isClimbeCrm || isMaestroCrm || isCvCrm || isC2sCrm || isKommoCrm || isLoftCrm || isKatsukiCrm
        ? normalizeDispatchTags([...leadTagNames, ...requestedTags])
        : requestedTags;
    let requestPayload: Record<string, unknown> = {};
    let responsePayload: Json | Record<string, unknown> | null = null;
    let summaryPayload: CvSummaryResult | null = null;
    let summaryErrorMessage: string | null = null;
    let conversationSummarySynced = false;
    let externalId: string | null = null;
    let cvCancellationReasonId: string | number | null = null;
    let cvCancellationReasonName: string | null = null;
    let cvCancellationReasonSource: CvCancellationSelection["source"] | null = null;
    const suppliedSummary = String(body.conversationSummary ?? "").trim();
    const isWithoutWhatsappStage =
      normalizeLabel(body.externalStageKind) === "without_whatsapp" &&
      normalizeLabel(currentStageName) !== "bloqueio envio";

    try {
      if (suppliedSummary || isWithoutWhatsappStage) {
        summaryPayload = {
          ok: true,
          summary: isWithoutWhatsappStage
            ? suppliedSummary || "Lead sem WhatsApp ou telefone."
            : appendConversationLinks(suppliedSummary, conversationUrl, whatsappUrl),
          used_fallback: false,
          conversation_url: conversationUrl,
          whatsapp_url: whatsappUrl,
        };
      } else {
        try {
          summaryPayload = await invokeCvSummaryFunction({
            leadId: lead.id,
            idEmpresa: lead.id_empresa,
          });
        } catch (error) {
          summaryErrorMessage =
            error instanceof Error
              ? error.message
              : "Falha ao gerar resumo da conversa para envio ao CRM.";
        }
      }

      if (isClimbeCrm) {
        let dueDate: string | undefined;
        if (currentStageName === "Visita Agendada") {
          const legacy = await admin.from("lead").select("id").eq("id_empresa", lead.id_empresa)
            .eq("id_crm", String(lead.id)).maybeSingle();
          if (legacy.error) throw new Error(legacy.error.message);
          if (legacy.data) {
            const visit = await admin.from("agendamento").select("day,time").eq("id_empresa", lead.id_empresa)
              .eq("id_lead", legacy.data.id).is("deleted_at", null).order("id", { ascending: false }).limit(1).maybeSingle();
            if (visit.error) throw new Error(visit.error.message);
            if (visit.data?.day && visit.data.time) dueDate = visit.data.day + "T" + visit.data.time.slice(0, 5) + ":00-03:00";
          }
        }
        const previous = previousSuccessfulSends?.[0];
        const result = await dispatchClimbe({
          url: String(cvCredentials?.climbe_crm_url || ""), token: String(cvCredentials?.climbe_crm_token || ""),
          companyId: lead.id_empresa, panel: String(cvCredentials?.pipeline_id || ""), stage: String(externalStageId),
          phone, email, name: String(lead.nome || ""), tags, summary: summaryPayload?.summary, dueDate,
          existingId: previous?.provider === "climbe" ? previous.external_id || undefined : undefined,
        });
        externalId = result.externalId;
        requestPayload = result.requestPayload;
        responsePayload = result.responsePayload;
        conversationSummarySynced = result.summarySynced;
        summaryErrorMessage = result.summaryError || summaryErrorMessage;
      } else if (isMaestroCrm) {
        const result = await dispatchMaestro({
          url: String(cvCredentials?.maestro_crm_url || "https://crm.maestroia.com.br/api/v1"),
          token: String(cvCredentials?.maestro_crm_token || ""),
          companyId: lead.id_empresa, leadId: lead.id, name: String(lead.nome || ""),
          phone, email, pipelineId: String(cvCredentials?.pipeline_id || ""), stageId: externalStageId,
          tags, summary: summaryPayload?.summary,
        });
        externalId = result.externalId;
        requestPayload = result.requestPayload;
        responsePayload = result.responsePayload;
        conversationSummarySynced = result.summarySynced;
        summaryErrorMessage = result.summaryError || summaryErrorMessage;
      } else if (isCvCrm) {
        requestPayload = {
          telefone: phone,
          nome: String(lead.nome ?? "").trim() || "Lead sem nome",
          ...(!hasPreviousExportActivity && !hasPreviousSuccessfulSend
            ? { origem: resolveCvOrigin(attribution, lead.origem) }
            : {}),
          idsituacao: toScalarId(externalStageId),
          permitir_alteracao: true,
          tags,
        };
        const attributionFields = cvAttributionCustomFields(attribution, lead.id_empresa, cvUrl);
        if (attributionFields) requestPayload.campos_adicionais = attributionFields;
        // J Cezar: omit only the confirmed synthetic address, never a real email.
        const omitJcezarProvisionalEmail = Number(lead.id_empresa) === 32 &&
          /^provisorio\+32-\d+@gmail\.com$/i.test(email);
        if (email && !omitJcezarProvisionalEmail) requestPayload.email = email;
        if (cvEmpreendimentoId != null) requestPayload.idempreendimento = cvEmpreendimentoId;
        const cvDistributionQueueId = toScalarId(
          body.cvDistributionQueueId == null ? null : String(body.cvDistributionQueueId),
        );
        if (cvDistributionQueueId != null) {
          requestPayload.idfila_distribuicao_leads = cvDistributionQueueId;
        }
        const prospectVisit = body.enforceScheduledRule === true && requestedTags.includes("ativacao-modan");
        if (Number(lead.id_empresa) === 41 && (cvDistributionQueueId != null || prospectVisit)) {
          requestPayload.tags = normalizeDispatchTags([...tags, "ativacao-modan"]);
          requestPayload.lead_utilizar_fila = true;
        }

        if (summaryPayload?.summary) {
          requestPayload.interacoes = [{ descricao: summaryPayload.summary, tipo: "W" }];
          conversationSummarySynced = true;
        }

        if (!hasPreviousExportActivity && !hasPreviousSuccessfulSend) {
          const media = resolveCvMedia(attribution, lead.origem);
          if (media) requestPayload.midia = media;
          const attributionNote = cvAttributionNote(attribution);
          if (attributionNote) {
            requestPayload.interacoes = [
              ...((requestPayload.interacoes as Array<{ descricao: string; tipo: string }>) ?? []),
              { descricao: attributionNote, tipo: "A" },
            ];
          }
        }

        if (isLostDispatch(currentStageName, body.externalStageKind)) {
          const reasons = await loadCvCancellationReasons({ cvUrl, cvToken, cvEmail });
          const cancellationContext = suppliedSummary || summaryPayload?.summary || "";
          const selection = selectCvCancellationReason({
            reasons,
            context: cancellationContext,
            providedId: body.cancellationReasonId,
            providedName: body.cancellationReasonName,
            reasonKind: body.cancellationReasonKind,
          });
          const isFollowupNoResponse =
            normalizeLabel(body.cancellationReasonKind).replace(/[\s-]+/g, "_") ===
            "followup_no_response";
          const cancellationDescription = String(
            body.cancellationReasonDescription ||
              (isFollowupNoResponse
                ? "Lead não respondeu após a última etapa da cadência de follow-up."
                : "") ||
              suppliedSummary ||
              summaryPayload?.summary ||
              "Cliente relatou que não tem interesse.",
          )
            .trim()
            .slice(0, 5000);

          requestPayload.motivo_cancelamento = selection.reason.nome;
          requestPayload.descricao_motivo_cancelamento =
            cancellationDescription || "Cliente relatou que não tem interesse.";
          cvCancellationReasonId = selection.reason.id;
          cvCancellationReasonName = selection.reason.nome;
          cvCancellationReasonSource = selection.source;
        }

        const response = await fetch(`${cvUrl}/api/v1/comercial/leads`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            token: cvToken,
            email: cvEmail,
            origemcv: "true",
          },
          body: JSON.stringify(requestPayload),
        });
        responsePayload = await parseResponsePayload(response);
        if (!response.ok)
          throw new Error(externalApiError(responsePayload, `CV CRM retornou ${response.status}`));
        externalId = inferExternalId(responsePayload);
      } else if (isC2sCrm) {
        if (!phone) throw new Error("O lead precisa ter telefone para ser enviado ao C2S.");
        const { data: routing, error: routingError } = await admin.rpc("crm_resolve_c2s_routing", {
          p_id_empresa: lead.id_empresa, p_crm_lead_id: lead.id,
          p_id_empreendimento: localEmpreendimentoId,
        });
        if (routingError) throw new Error(routingError.message);
        c2sRouting = routing;
        if (!c2sRouting || c2sRouting.tipo_negociacao === "indefinido") throw new DispatchRequestError("Defina se o lead procura venda ou locação antes do envio ao C2S.", false);
        const hasQueueConfiguration = c2sRouting.fila_id != null;
        // Preserve integrations that have no explicit queues and use C2S distribution rules.
        if (c2sRouting.requires_queue && !hasQueueConfiguration) throw new DispatchRequestError("Configure a fila C2S para esta modalidade antes do envio.", false);
        const { data: incompleteSends, error: incompleteError } = await admin.from("crm_external_crm_send_logs")
          .select("external_id").eq("id_empresa",lead.id_empresa).eq("lead_id",lead.id).eq("provider","c2s").eq("status","failed").not("external_id","is",null).limit(1);
        if (incompleteError) throw new Error(incompleteError.message);
        if (incompleteSends?.length) throw new DispatchRequestError("Lead já criado no C2S com envio incompleto. Revisar o vínculo antes de repetir.", false);

        // Mantém o contrato já utilizado no fluxo "Prospect JMF - Primeira Mensagem":
        // cria o lead e, depois, registra a conversa como mensagem no C2S.
        const createLeadPayload: Record<string, unknown> = {
          data: {
            type: "lead",
            attributes: {
              source: "Agente IA",
              name: String(lead.nome ?? "").trim() || "Lead sem nome",
              phone: onlyDigits(phone),
              description: c2sKeywordsEmpreendimento ?? "",
              price: "0",
              type_negotiation: c2sRouting.type_negotiation,
              body: String(summaryPayload?.summary ?? "").slice(0,15000),
              tags,
            },
          },
        };
        requestPayload = { create_lead: createLeadPayload };

        let createLeadResponse: Response;
        try {
          createLeadResponse = await fetch(`${c2sUrl}/leads`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${c2sToken}`,
            },
            body: JSON.stringify(createLeadPayload),
          });
        } catch (error) {
          const message = error instanceof Error ? error.message : "Falha de rede";
          throw new DispatchRequestError(
            `Falha de rede ao enviar para o C2S: ${message}. Reenvio automático bloqueado para evitar duplicidade.`,
            false,
          );
        }
        const createLeadResult = await parseResponsePayload(createLeadResponse);
        responsePayload = { create_lead: createLeadResult };
        if (!createLeadResponse.ok) {
          throw new DispatchRequestError(
            externalApiError(
              createLeadResult,
              `C2S retornou ${createLeadResponse.status} ao criar o lead.`,
            ),
            createLeadResponse.status === 429 || createLeadResponse.status >= 500,
          );
        }
        externalId = inferExternalId(createLeadResult);
        if (!externalId) throw new Error("O C2S não retornou o lead_id criado.");

        if (c2sRouting.fila_id) {
          const distributionPayload = { id: externalId };
          requestPayload = { ...requestPayload, distribution_queue_id: c2sRouting.fila_id, tipo_negociacao: c2sRouting.tipo_negociacao, redistribute_lead: distributionPayload };
          try {
            const response = await fetch(`${c2sUrl}/distribution_queues/${c2sRouting.fila_id}/redistribute_lead`, {
              method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${c2sToken}` }, body: JSON.stringify(distributionPayload),
            });
            const distribution = await parseResponsePayload(response);
            responsePayload = { create_lead: createLeadResult, redistribute_lead: distribution };
            if (!response.ok || distribution?.success !== true || String(distribution?.lead_id ?? "") !== externalId) throw new Error("C2S não confirmou a distribuição na fila configurada");
          } catch (error) { throw new DispatchRequestError(`${error instanceof Error ? error.message : "Falha na distribuição C2S"}. Lead já criado; revisão necessária, sem recriar.`, false); }
        }

        const summary = String(summaryPayload?.summary ?? "").trim();
        if (summary) {
          const createMessagePayload = { body: summary };
          requestPayload = { ...requestPayload, create_message: createMessagePayload };
          try {
            const createMessageResponse = await fetch(
              `${c2sUrl}/leads/${encodeURIComponent(externalId)}/create_message`,
              {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                  Authorization: `Bearer ${c2sToken}`,
                },
                body: JSON.stringify(createMessagePayload),
              },
            );
            const createMessageResult = await parseResponsePayload(createMessageResponse);
            responsePayload = {
              ...(responsePayload as Record<string, unknown>),
              create_lead: createLeadResult,
              create_message: createMessageResult,
            };
            if (!createMessageResponse.ok) {
              summaryErrorMessage = externalApiError(
                createMessageResult,
                `C2S retornou ${createMessageResponse.status} ao registrar a mensagem.`,
              );
            } else {
              conversationSummarySynced = true;
            }
          } catch (error) {
            summaryErrorMessage =
              error instanceof Error
                ? `Falha de rede ao registrar a mensagem no C2S: ${error.message}`
                : "Falha de rede ao registrar a mensagem no C2S.";
          }
        }
      } else if (isKommoCrm) {
        if (!phone && !email) {
          throw new Error("O lead precisa ter telefone ou e-mail para ser enviado ao Kommo.");
        }

        const projectIdentification = await dispatchProjectField(admin, lead.id_empresa, lead, preferredEmpreendimentoId);
        const originIdentification = abcrOriginField(lead.id_empresa, cvUrl, attribution, lead.origem);
        const leadCustomFields = [projectIdentification?.value, originIdentification].filter(Boolean);

        const contactCustomFields: Array<Record<string, unknown>> = [];
        if (phone) {
          contactCustomFields.push({
            field_code: "PHONE",
            values: [{ value: onlyDigits(phone) }],
          });
        }
        if (email) {
          contactCustomFields.push({
            field_code: "EMAIL",
            values: [{ value: email }],
          });
        }

        const kommoLeadPayload: Record<string, unknown> = {
          name: String(lead.nome ?? "").trim() || "Lead sem nome",
          pipeline_id: kommoPipelineId,
          ...(leadCustomFields.length ? { custom_fields_values: leadCustomFields } : {}),
          _embedded: {
            tags: tags.map((name) => ({ name })),
            contacts: [
              {
                name: String(lead.nome ?? "").trim() || "Lead sem nome",
                custom_fields_values: contactCustomFields,
              },
            ],
          },
        };

        const kommoStatusId = Number(externalStageId);
        if (Number.isSafeInteger(kommoStatusId) && kommoStatusId > 0) {
          kommoLeadPayload.status_id = kommoStatusId;
        }

        const createLeadPayload = [kommoLeadPayload];
        requestPayload = { create_lead: createLeadPayload };

        let createLeadResponse: Response;
        try {
          createLeadResponse = await fetch(`${cvUrl}/api/v4/leads/complex`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${cvToken}`,
            },
            body: JSON.stringify(createLeadPayload),
          });
        } catch (error) {
          const message = error instanceof Error ? error.message : "Falha de rede";
          throw new DispatchRequestError(
            `Falha de rede ao enviar para o Kommo: ${message}. Reenvio automático bloqueado para evitar duplicidade.`,
            false,
          );
        }

        const createLeadResult = await parseResponsePayload(createLeadResponse);
        responsePayload = { create_lead: createLeadResult };
        if (!createLeadResponse.ok) {
          throw new DispatchRequestError(
            externalApiError(
              createLeadResult,
              `Kommo retornou ${createLeadResponse.status} ao criar o lead.`,
            ),
            createLeadResponse.status === 429 || createLeadResponse.status >= 500,
          );
        }

        externalId = inferExternalId(createLeadResult);
        if (!externalId) throw new Error("O Kommo não retornou o ID do lead criado.");

        const summary = String(summaryPayload?.summary ?? "").trim();
        if (summary) {
          const createNotePayload = [
            {
              entity_id: Number(externalId),
              note_type: "common",
              params: { text: summary },
            },
          ];
          requestPayload = {
            create_lead: createLeadPayload,
            create_lead_note: createNotePayload,
          };
          try {
            const createNoteResponse = await fetch(`${cvUrl}/api/v4/leads/notes`, {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${cvToken}`,
              },
              body: JSON.stringify(createNotePayload),
            });
            const createNoteResult = await parseResponsePayload(createNoteResponse);
            responsePayload = {
              create_lead: createLeadResult,
              create_lead_note: createNoteResult,
            };
            if (!createNoteResponse.ok) {
              summaryErrorMessage = externalApiError(
                createNoteResult,
                `Kommo retornou ${createNoteResponse.status} ao registrar o resumo.`,
              );
            } else {
              conversationSummarySynced = true;
            }
          } catch (error) {
            summaryErrorMessage =
              error instanceof Error
                ? `Falha de rede ao registrar o resumo no Kommo: ${error.message}`
                : "Falha de rede ao registrar o resumo no Kommo.";
          }
        }
      } else if (isLoftCrm) {
        if (!phone) throw new Error("O lead precisa ter telefone para ser enviado ao Loft.");

        const loftStageName = String(externalStageId ?? "").trim();
        if (!loftStageName) {
          throw new Error("A etapa externa do Loft não está configurada para este estágio do HUB.");
        }

        const [
          { data: loftSteps, error: loftStepsError },
          { data: legacyLead, error: legacyLeadError },
        ] = await Promise.all([
          admin
            .from("loft_steps")
            .select("contato_feito")
            .eq("id_empresa", lead.id_empresa)
            .maybeSingle(),
          admin
            .from("lead")
            .select("id,loft_cliente_id,loft_id_negociacao")
            .eq("id_empresa", lead.id_empresa)
            .eq("id_crm", String(lead.id))
            .limit(1)
            .maybeSingle(),
        ]);
        if (loftStepsError) throw new Error(loftStepsError.message);
        if (legacyLeadError) throw new Error(legacyLeadError.message);
        if (!legacyLead) {
          throw new Error("O vínculo do lead do HUB com a tabela lead não foi encontrado.");
        }

        const contatoFeitoStage = String(loftSteps?.contato_feito ?? "").trim();
        if (!contatoFeitoStage) {
          throw new Error("A etapa contato_feito do Loft não está configurada para esta empresa.");
        }

        const leadName = String(lead.nome ?? "").trim() || "Lead sem nome";
        const empreendimentoPrefix = String(empreendimentoNome ?? "")
          .trim()
          .split(/\s+/)
          .filter(Boolean)
          .slice(0, 2)
          .join(" ");
        const businessName = empreendimentoPrefix
          ? `${empreendimentoPrefix} - ${leadName}`
          : leadName;

        let loftClientId = String(legacyLead.loft_cliente_id ?? "").trim();
        let loftDealId = String(
          legacyLead.loft_id_negociacao ?? previousSuccessfulSends?.[0]?.external_id ?? "",
        ).trim();
        if (
          isScheduledLoftUpdate &&
          (hasPreviousExportActivity || hasPreviousSuccessfulSend) &&
          !loftDealId
        ) {
          throw new Error(
            "O lead já foi enviado ao Loft, mas não possui loft_id_negociacao para uma atualização segura.",
          );
        }
        let createClientResult: unknown = null;
        let createDealResult: unknown = null;
        let updateStageResult: unknown = null;
        let createActivityResult: unknown = null;

        const createClientPayload = {
          cadastro: {
            fields: {
              Nome: leadName,
              FonePrincipal: onlyDigits(phone),
              VeiculoCaptacao: "IA",
              Interesse: "Venda",
            },
          },
        };
        requestPayload = { create_client: createClientPayload };

        if (!loftClientId) {
          let createClientResponse: Response;
          try {
            createClientResponse = await requestToLoft(
              loftUrl,
              loftToken,
              "clientes/detalhes",
              "POST",
              createClientPayload,
            );
          } catch (error) {
            const message = error instanceof Error ? error.message : "Falha de rede";
            throw new DispatchRequestError(
              `Falha de rede ao criar o cliente no Loft: ${message}`,
              true,
            );
          }
          createClientResult = await parseResponsePayload(createClientResponse);
          loftClientId = inferExternalId(createClientResult) ?? "";
          if (!createClientResponse.ok && !loftClientId) {
            loftClientId = inferLoftDuplicateClientId(createClientResult) ?? "";
          }
          if (!loftClientId) {
            throw new DispatchRequestError(
              externalApiError(
                createClientResult,
                `Loft retornou ${createClientResponse.status} ao criar o cliente.`,
              ),
              createClientResponse.status === 429 || createClientResponse.status >= 500,
            );
          }

          const persistClient = await admin
            .from("lead")
            .update({ loft_cliente_id: loftClientId, updated_at: new Date().toISOString() })
            .eq("id", legacyLead.id);
          if (persistClient.error) throw new Error(persistClient.error.message);
        }

        const createDealPayload = {
          cadastro: {
            fields: {
              CodigoCliente: loftClientId,
              NomeNegocio: businessName,
              VeiculoCaptacao: "WhatsApp",
              CorretorNegocio: loftCorretorId,
              CodigoPipe: "1",
              EtapaAtual: contatoFeitoStage,
            },
          },
        };
        requestPayload = {
          create_client: createClientPayload,
          create_deal: createDealPayload,
        };

        if (!loftDealId) {
          let createDealResponse: Response;
          try {
            createDealResponse = await requestToLoft(
              loftUrl,
              loftToken,
              "negocios/detalhes",
              "POST",
              createDealPayload,
            );
          } catch (error) {
            const message = error instanceof Error ? error.message : "Falha de rede";
            throw new DispatchRequestError(
              `Falha de rede ao criar o negócio no Loft: ${message}. O cliente ${loftClientId} já foi preservado para uma nova tentativa.`,
              true,
            );
          }
          createDealResult = await parseResponsePayload(createDealResponse);
          if (!createDealResponse.ok) {
            throw new DispatchRequestError(
              externalApiError(
                createDealResult,
                `Loft retornou ${createDealResponse.status} ao criar o negócio.`,
              ),
              createDealResponse.status === 429 || createDealResponse.status >= 500,
            );
          }
          loftDealId = inferExternalId(createDealResult) ?? "";
          if (!loftDealId) throw new Error("O Loft não retornou o Código do negócio criado.");

          const persistDeal = await admin
            .from("lead")
            .update({ loft_id_negociacao: loftDealId, updated_at: new Date().toISOString() })
            .eq("id", legacyLead.id);
          if (persistDeal.error) throw new Error(persistDeal.error.message);
        }

        let updateStagePayload = {
          codigo_negocio: loftDealId,
          nome_etapa: loftStageName,
        };
        requestPayload = {
          create_client: createClientPayload,
          create_deal: createDealPayload,
          update_stage: updateStagePayload,
        };
        let updateStageResponse = await requestToLoft(
          loftUrl,
          loftToken,
          "negocios/etapas",
          "PUT",
          updateStagePayload,
        );
        updateStageResult = await parseResponsePayload(updateStageResponse);
        if (!updateStageResponse.ok) {
          const updateStageError = externalApiError(
            updateStageResult,
            `Loft retornou ${updateStageResponse.status} ao atualizar a etapa do negócio.`,
          );
          const missingExistingDeal =
            isScheduledLoftUpdate &&
            normalizeLabel(updateStageError).includes("codigo do negocio informado nao existe");

          if (!missingExistingDeal) {
            throw new DispatchRequestError(
              updateStageError,
              updateStageResponse.status === 429 || updateStageResponse.status >= 500,
            );
          }

          let replacementDealResponse: Response;
          try {
            replacementDealResponse = await requestToLoft(
              loftUrl,
              loftToken,
              "negocios/detalhes",
              "POST",
              createDealPayload,
            );
          } catch (error) {
            const message = error instanceof Error ? error.message : "Falha de rede";
            throw new DispatchRequestError(
              `O negócio anterior não existe no Loft e houve falha de rede ao recriá-lo: ${message}`,
              true,
            );
          }

          createDealResult = await parseResponsePayload(replacementDealResponse);
          if (!replacementDealResponse.ok) {
            throw new DispatchRequestError(
              externalApiError(
                createDealResult,
                `Loft retornou ${replacementDealResponse.status} ao recriar o negócio inexistente.`,
              ),
              replacementDealResponse.status === 429 || replacementDealResponse.status >= 500,
            );
          }

          loftDealId = inferExternalId(createDealResult) ?? "";
          if (!loftDealId) {
            throw new Error("O Loft não retornou o Código do negócio recriado.");
          }

          const persistReplacementDeal = await admin
            .from("lead")
            .update({ loft_id_negociacao: loftDealId, updated_at: new Date().toISOString() })
            .eq("id", legacyLead.id);
          if (persistReplacementDeal.error) {
            throw new Error(persistReplacementDeal.error.message);
          }

          updateStagePayload = {
            codigo_negocio: loftDealId,
            nome_etapa: loftStageName,
          };
          requestPayload = {
            create_client: createClientPayload,
            create_deal: createDealPayload,
            update_stage: updateStagePayload,
          };
          updateStageResponse = await requestToLoft(
            loftUrl,
            loftToken,
            "negocios/etapas",
            "PUT",
            updateStagePayload,
          );
          updateStageResult = await parseResponsePayload(updateStageResponse);
          if (!updateStageResponse.ok) {
            throw new DispatchRequestError(
              externalApiError(
                updateStageResult,
                `Loft retornou ${updateStageResponse.status} ao atualizar a etapa do negócio recriado.`,
              ),
              updateStageResponse.status === 429 || updateStageResponse.status >= 500,
            );
          }
        }

        if (String(legacyLead.loft_id_negociacao ?? "").trim() !== loftDealId) {
          const persistConfirmedDeal = await admin
            .from("lead")
            .update({ loft_id_negociacao: loftDealId, updated_at: new Date().toISOString() })
            .eq("id", legacyLead.id);
          if (persistConfirmedDeal.error) throw new Error(persistConfirmedDeal.error.message);
        }

        const summary = String(summaryPayload?.summary ?? "").trim();
        if (summary) {
          const now = loftDateTimeParts();
          const activityFields = {
            CodigoCliente: loftClientId,
            Corretor: loftCorretorId,
            Responsavel: loftCorretorId,
            CodigoNegocio: loftDealId,
            Assunto: "Atendimento IA - WhatsApp",
            Texto: summary,
            Data: now.date,
            Hora: now.time,
            Duracao: "1",
            TipoAtividade: "WhatsApp",
            Realizada: "Sim",
          };
          const activityQuery = JSON.stringify({ fields: activityFields });
          requestPayload = {
            create_client: createClientPayload,
            create_deal: createDealPayload,
            update_stage: updateStagePayload,
            create_activity: { cadastro: { fields: activityFields } },
          };
          try {
            const activityResponse = await requestToLoft(
              loftUrl,
              loftToken,
              "negocios/atividades",
              "POST",
              undefined,
              { cadastro: activityQuery },
            );
            createActivityResult = await parseResponsePayload(activityResponse);
            if (!activityResponse.ok) {
              summaryErrorMessage = externalApiError(
                createActivityResult,
                `Loft retornou ${activityResponse.status} ao registrar a atividade.`,
              );
            } else {
              conversationSummarySynced = true;
            }
          } catch (error) {
            summaryErrorMessage =
              error instanceof Error
                ? `Falha de rede ao registrar a atividade no Loft: ${error.message}`
                : "Falha de rede ao registrar a atividade no Loft.";
          }
        }

        externalId = loftDealId;
        responsePayload = {
          create_client: createClientResult,
          create_deal: createDealResult,
          update_stage: updateStageResult,
          create_activity: createActivityResult,
          loft_cliente_id: loftClientId,
          loft_id_negociacao: loftDealId,
        };
      } else if (isKatsukiCrm) {
        const campaignName = String(
          attribution?.meta_campaign_name ?? attribution?.utm_campaign ?? "",
        ).trim();
        const sourceName = String(lead.origem ?? "").trim();
        const summary = String(summaryPayload?.summary ?? "")
          .trim()
          .slice(0, 5000);

        requestPayload = {
          nome: String(lead.nome ?? "").trim() || "Lead sem nome",
          canal: "Hub Katsuki",
          etapa_id: String(externalStageId),
        };
        if (email) requestPayload.email = email;
        if (phone) requestPayload.telefone = toE164(phone);
        if (sourceName) requestPayload.portal = sourceName;
        if (campaignName) requestPayload.campanha = campaignName;
        if (cvEmpreendimentoId != null) {
          requestPayload.empreendimento_id = String(cvEmpreendimentoId);
        }
        if (attribution?.utm_source) requestPayload.utm_source = attribution.utm_source;
        if (attribution?.utm_medium) requestPayload.utm_medium = attribution.utm_medium;
        if (attribution?.utm_campaign) requestPayload.utm_campaign = attribution.utm_campaign;
        if (attribution?.utm_content || attribution?.meta_ad_name) {
          requestPayload.utm_content = attribution?.utm_content || attribution?.meta_ad_name;
        }
        if (tags.length) requestPayload.tags = tags.slice(0, 30);
        if (summary) {
          requestPayload.atividades = [
            {
              tipo: "nota",
              descricao: summary,
              metadata: {
                canal: "whatsapp",
                source: "hub_katsuki",
                crm_lead_id: lead.id,
              },
            },
          ];
        }

        let response: Response;
        try {
          response = await fetch(cvUrl, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "x-api-key": katsukiApiKey,
            },
            body: JSON.stringify(requestPayload),
          });
        } catch (error) {
          const message = error instanceof Error ? error.message : "Falha de rede";
          throw new DispatchRequestError(
            `Falha de rede ao enviar para o Katsuki CRM: ${message}. Reenvio automático bloqueado para evitar duplicidade.`,
            false,
          );
        }
        responsePayload = await parseResponsePayload(response);
        if (!response.ok) {
          throw new DispatchRequestError(
            externalApiError(responsePayload, `Katsuki CRM retornou ${response.status}`),
            response.status === 429 || response.status >= 500,
          );
        }
        externalId = inferExternalId(responsePayload);
        if (!externalId) throw new Error("O Katsuki CRM não retornou o lead_id criado.");
        conversationSummarySynced = Boolean(summary);
      } else if (isRdCrm) {
        if (!phone && !email)
          throw new Error("O lead precisa ter telefone ou e-mail para ser enviado ao RD.");

        const rdCredentials = credentials as RdCredentials;
        const contactName = String(lead.nome ?? "").trim();
        const contactData: Record<string, unknown> = {
          name: contactName.length >= 3 ? contactName : "Cliente sem nome",
        };
        if (email) contactData.emails = [{ email }];
        if (phone) contactData.phones = [{ phone }];

        const contactRequestPayload = { data: contactData };
        requestPayload = { create_contact: contactRequestPayload };
        const contactResponse = await requestToRd(
          admin,
          lead.id_empresa,
          rdCredentials,
          "contacts",
          contactRequestPayload,
        );
        const contactPayload = await parseResponsePayload(contactResponse);
        if (!contactResponse.ok) {
          responsePayload = { create_contact: contactPayload };
          throw new Error(
            externalApiError(
              contactPayload,
              `RD Station retornou ${contactResponse.status} ao criar o contato.`,
            ),
          );
        }

        const contactId = inferExternalId(contactPayload);
        if (!contactId) {
          responsePayload = { create_contact: contactPayload };
          throw new Error("A RD Station não retornou o ID do contato criado.");
        }

        const dealRequestPayload = {
          data: {
            owner_id: requireRdCredential(rdCredentials.rd_user_id, "user_id"),
            name: String(contactData.name),
            status: "ongoing",
            stage_id: externalStageId,
            expected_close_date: new Date().toISOString().slice(0, 10),
            contact_ids: [contactId],
            custom_fields: { tags },
          },
        };
        requestPayload = { create_contact: contactRequestPayload, create_deal: dealRequestPayload };
        const dealResponse = await requestToRd(
          admin,
          lead.id_empresa,
          rdCredentials,
          "deals",
          dealRequestPayload,
        );
        const dealPayload = await parseResponsePayload(dealResponse);
        responsePayload = { create_contact: contactPayload, create_deal: dealPayload };
        if (!dealResponse.ok) {
          throw new Error(
            externalApiError(
              dealPayload,
              `RD Station retornou ${dealResponse.status} ao criar a negociação.`,
            ),
          );
        }
        externalId = inferExternalId(dealPayload);

        if (summaryPayload?.summary && externalId) {
          const createDealNotePayload = {
            data: {
              description: summaryPayload.summary,
              user_id: requireRdCredential(rdCredentials.rd_user_id, "user_id"),
            },
          };
          requestPayload = {
            create_contact: contactRequestPayload,
            create_deal: dealRequestPayload,
            create_deal_note: createDealNotePayload,
          };
          const createDealNoteResponse = await requestToRd(
            admin,
            lead.id_empresa,
            rdCredentials,
            `deals/${externalId}/notes`,
            createDealNotePayload,
          );
          const createDealNoteResult = await parseResponsePayload(createDealNoteResponse);
          responsePayload = {
            create_contact: contactPayload,
            create_deal: dealPayload,
            create_deal_note: createDealNoteResult,
          };
          if (!createDealNoteResponse.ok) {
            summaryErrorMessage = externalApiError(
              createDealNoteResult,
              `RD Station retornou ${createDealNoteResponse.status} ao criar a anotação da negociação.`,
            );
          } else {
            conversationSummarySynced = true;
          }
        }
      } else {
        throw new Error("Provedor de CRM sem implementação de dispatch.");
      }

      await admin.from("crm_external_crm_send_logs").insert({
        id_empresa: lead.id_empresa,
        lead_id: lead.id,
        connection_id: null,
        provider,
        request_payload: requestPayload,
        status: "sent",
        response_payload: {
          dispatch: responsePayload,
          conversation_summary: summaryPayload,
          summary_error: summaryErrorMessage,
        },
        external_id: externalId,
      });
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "Falha ao enviar lead para o CRM externo.";
      await admin.from("crm_external_crm_send_logs").insert({
        id_empresa: lead.id_empresa,
        lead_id: lead.id,
        connection_id: null,
        provider,
        request_payload: requestPayload,
        status: "failed",
        external_id: externalId,
        response_payload: responsePayload,
        error_message: errorMessage,
      });
      await admin.from("crm_lead_activities").insert({
        lead_id: lead.id,
        crm_user_id: activityUserId,
        tipo: "crm_export",
        descricao: `Falha ao enviar lead ao CRM ${providerLabel}: ${errorMessage}`,
        metadata: {
          source: authContext.internal ? "n8n" : "crm",
          event: "external_crm_failed",
          provider,
          response: responsePayload,
        },
      });
      throw error;
    }

    let externalLeadStatusErrorMessage: string | null = null;
    let preserveQualifiedStatus = false;
    let qualifiedAttendanceContinued = false;
    if (qualifiedJobId) {
      const preserved = await admin.rpc("crm_preserve_qualified_attendance", {
        p_job_id: qualifiedJobId, p_company: lead.id_empresa, p_crm_lead: lead.id,
        p_provider: provider, p_external_id: externalId,
      });
      if (preserved.error) {
        // CRM has already confirmed. Never reactivate, overwrite a takeover, or resend on this error.
        externalLeadStatusErrorMessage = preserved.error.message;
      } else {
        preserveQualifiedStatus = preserved.data?.preserve_status === true;
        qualifiedAttendanceContinued = preserved.data?.continued === true;
      }
    }
    const keepFollowup = authContext.internal && !!body.hubFollowupEvent && body.continueFollowupAI === true;
    if (!keepFollowup && !preserveQualifiedStatus && !externalLeadStatusErrorMessage) {
      const externalLeadStatusUpdate = await admin
        .from("lead")
        .update({
          status: "Enviado CRM",
          updated_at: new Date().toISOString(),
        })
        .eq("id_empresa", lead.id_empresa)
        .eq("id_crm", String(lead.id))
        .select("id")
        .limit(1);

      if (externalLeadStatusUpdate.error) {
        externalLeadStatusErrorMessage = externalLeadStatusUpdate.error.message;
      } else if (!externalLeadStatusUpdate.data?.length) {
        externalLeadStatusErrorMessage =
          "Nenhum registro correspondente foi encontrado na tabela lead para marcar status como Enviado CRM.";
      }
    }

    const sentStage = keepFollowup ? null : await moveLeadToSentStage(admin, lead.id, lead.id_empresa);

    if (sentStage && "oldStageId" in sentStage && sentStage.oldStageId != null && sentStage.oldStageId !== sentStage.id) {
      await admin.from("crm_lead_activities").insert({
        lead_id: lead.id,
        crm_user_id: activityUserId,
        tipo: "stage_change",
        descricao: `De ${sentStage.oldStageName ?? "—"} para ${sentStage.nome}`,
        metadata: {
          source: authContext.internal ? "n8n" : "crm",
          event: "lead_sent_to_external_crm_stage_change",
          provider,
          old_stage_id: sentStage.oldStageId,
          new_stage_id: sentStage.id,
        },
      });
    }

    await admin.from("crm_lead_activities").insert({
      lead_id: lead.id,
      crm_user_id: activityUserId,
      tipo: "crm_export",
      descricao: `Lead enviado ao CRM ${providerLabel} com sucesso`,
      metadata: {
        source: authContext.internal ? "n8n" : "crm",
        event: "external_crm_sent",
        followup_event_id: authContext.internal ? body.hubFollowupEvent ?? null : null,
        followup_continued: keepFollowup,
        qualification_dispatch_id: qualifiedJobId,
        attendance_status_preserved: preserveQualifiedStatus || keepFollowup,
        qualified_attendance_continued: qualifiedAttendanceContinued,
        provider,
        external_id: externalId,
        tipo_negociacao: c2sRouting?.tipo_negociacao ?? null,
        c2s_distribution_queue_id: c2sRouting?.fila_id ?? null,
        id_empreendimento_local: localEmpreendimentoId,
        external_empreendimento_id: isCvCrm || isKatsukiCrm ? cvEmpreendimentoId : null,
        external_stage_id: isCvCrm ? toScalarId(externalStageId) : externalStageId,
        cv_cancellation_reason_id: cvCancellationReasonId,
        cv_cancellation_reason_name: cvCancellationReasonName,
        cv_cancellation_reason_source: cvCancellationReasonSource,
        cv_distribution_queue_id:
          isCvCrm && body.cvDistributionQueueId != null
            ? toScalarId(String(body.cvDistributionQueueId))
            : null,
        qualified_by_tag: leadTagNames.some((tagName) => normalizeLabel(tagName) === "qualificado"),
        conversation_summary_synced: conversationSummarySynced,
        conversation_summary_error: summaryErrorMessage,
        conversation_summary_used_fallback: summaryPayload?.used_fallback ?? false,
        external_lead_status_updated: !keepFollowup && !externalLeadStatusErrorMessage,
        external_lead_status_error: externalLeadStatusErrorMessage,
      },
    });

    if (summaryErrorMessage) {
      await admin.from("crm_lead_activities").insert({
        lead_id: lead.id,
        crm_user_id: activityUserId,
        tipo: "crm_export",
        descricao: `Lead enviado ao CRM ${providerLabel} sem resumo de conversa: ${summaryErrorMessage}`,
        metadata: {
          source: authContext.internal ? "n8n" : "crm",
          event: "external_crm_summary_generation_failed",
          provider,
          external_id: externalId,
        },
      });
    }

    if (externalLeadStatusErrorMessage) {
      await admin.from("crm_lead_activities").insert({
        lead_id: lead.id,
        crm_user_id: activityUserId,
        tipo: "crm_export",
        descricao: `Lead enviado ao CRM ${providerLabel}, mas não foi possível atualizar o status externo para Enviado CRM: ${externalLeadStatusErrorMessage}`,
        metadata: {
          source: authContext.internal ? "n8n" : "crm",
          event: "external_crm_external_lead_status_update_failed",
          provider,
          external_id: externalId,
        },
      });
    }

    return jsonResponse({
      ok: true,
      provider,
      moved_to_stage: sentStage?.id ?? null,
      attendance_status_preserved: preserveQualifiedStatus || keepFollowup,
      qualified_attendance_continued: qualifiedAttendanceContinued,
      conversation_summary_synced: conversationSummarySynced,
      external_lead_status_updated: !keepFollowup && !externalLeadStatusErrorMessage,
      summary_error: summaryErrorMessage,
    });
  } catch (error) {
    console.error(error);
    const retryable = error instanceof DispatchRequestError ? error.retryable : undefined;
    return jsonResponse(
      {
        error: error instanceof Error ? error.message : "Erro interno",
        ...(retryable == null ? {} : { retryable }),
      },
      retryable === true ? 503 : 400,
    );
  }
});
