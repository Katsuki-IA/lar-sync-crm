import { createClient } from "https://esm.sh/@supabase/supabase-js@2.108.1";
const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Cache-Control": "no-store",
};
const reply = (data: unknown, status = 200) => Response.json(data, { headers, status });
const formats: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "video/mp4": "mp4",
  "video/3gpp": "3gp",
};
const limit = 32 * 1024 * 1024;
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers });
  if (req.method !== "POST") return reply({}, 405);
  try {
    const base = Deno.env.get("SUPABASE_URL")!;
    const admin = createClient(base, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
      auth: { persistSession: false },
    });
    const input = await req.json();
    const worker = typeof input.ticket === "string";
    const chat = Number(String(input.chatId ?? "").replace(/^chat-/, ""));
    const lead = Number(input.leadId);
    if (!worker) {
      const authorization = req.headers.get("authorization") || "";
      if (!authorization.startsWith("Bearer ")) return reply({}, 401);
      if (
        ![chat, lead].every((x) => Number.isSafeInteger(x) && x > 0 && x < Number.MAX_SAFE_INTEGER)
      )
        return reply({}, 400);
      const user = createClient(base, Deno.env.get("SUPABASE_ANON_KEY")!, {
        global: { headers: { Authorization: authorization } },
        auth: { persistSession: false },
      });
      const { data: auth } = await user.auth.getUser();
      if (!auth.user) return reply({}, 401);
      const { data } = await user.rpc("crm_whatsapp_conversation_messages_v2", {
        p_lead_id: lead,
        p_before_id: chat + 1,
        p_limit: 1,
      });
      if (Number(data?.[0]?.id) !== chat || data[0].source !== "hub_incoming_media")
        return reply({}, 403);
    }
    const { data: item } = await admin.rpc("hub_incoming_media_lookup", {
      p_ticket: worker ? input.ticket : null,
      p_chat: worker ? null : chat,
      p_lead: worker ? null : lead,
    });
    if (!item) return reply({}, 404);
    const { data: m } = await admin
      .from("wa_messages")
      .select("raw,phone_number_id,direction,tenant_id")
      .eq("id", item.message_id)
      .single();
    if (
      !m ||
      m.direction !== "inbound" ||
      (m.tenant_id != null && Number(m.tenant_id) !== Number(item.company))
    )
      return reply({}, 403);
    const media = (m.raw?.message ?? m.raw?.value?.messages?.[0])?.[item.kind];
    const mime = String(media?.mime_type || "")
      .split(";")[0]
      .toLowerCase();
    const ext = formats[mime];
    if (!ext || !mime.startsWith(item.kind + "/") || !/^\d+$/.test(String(media?.id)))
      return reply({}, 415);
    const storage = admin.storage.from("hub-incoming-media");
    const path = item.company + "/" + item.message_id + "." + ext;
    if (!(await storage.info(path)).data) {
      const { data: cred } = await admin
        .from("credentials")
        .select("whatsapp_access_token")
        .eq("id_empresa", item.company)
        .eq("whatsapp_business_id", m.phone_number_id)
        .single();
      if (!cred?.whatsapp_access_token) return reply({}, 403);
      const fetchMeta = (url: string) =>
        fetch(url, {
          headers: { Authorization: "Bearer " + cred.whatsapp_access_token },
          redirect: "error",
          signal: AbortSignal.timeout(30000),
        });
      const meta = await fetchMeta("https://graph.facebook.com/v24.0/" + media.id);
      if (!meta.ok) return reply({ stage: "metadata", status: meta.status }, 502);
      const info = await meta.json();
      const url = new URL(info.url);
      if (url.origin !== "https://lookaside.fbsbx.com" || Number(info.file_size) > limit)
        return reply({}, 415);
      const res = await fetchMeta(url.href);
      if (!res.ok || !res.body) return reply({ stage: "download" }, 502);
      const reader = res.body.getReader(),
        parts: Uint8Array[] = [];
      let size = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.length;
        if (size > limit) {
          await reader.cancel();
          return reply({}, 413);
        }
        parts.push(value);
      }
      if (!size) return reply({}, 502);
      const bytes = new Uint8Array(size);
      let pos = 0;
      for (const part of parts) {
        bytes.set(part, pos);
        pos += part.length;
      }
      const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
      const hex = Array.from(hash, (b) => b.toString(16).padStart(2, "0")).join("");
      const expected = media.sha256 || info.sha256;
      if (expected && expected !== hex && expected !== btoa(String.fromCharCode(...hash)))
        return reply({ stage: "integrity" }, 502);
      const { error } = await storage.upload(path, bytes, { contentType: mime, upsert: false });
      if (error && !(await storage.info(path)).data) return reply({ stage: "storage" }, 502);
    }
    if (worker) return reply({ saved: true });
    const filename = "whatsapp-" + chat + "." + ext;
    const { data: signed } = await storage.createSignedUrl(path, 900);
    const { data: download } = await storage.createSignedUrl(path, 900, { download: filename });
    if (!signed || !download) return reply({}, 502);
    return reply({
      url: signed.signedUrl,
      download: download.signedUrl,
      filename,
      kind: item.kind,
      caption: media.caption || "",
    });
  } catch {
    return reply({ error: "Mídia indisponível" }, 502);
  }
});
