type ClimbeInput = {
  token: string; url: string; companyId: number; panel: string; stage: string;
  phone: string; name: string; email: string; tags: string[]; summary?: string;
  dueDate?: string; existingId?: string;
};

export async function dispatchClimbe(input: ClimbeInput, request = fetch) {
  const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
  const phone = input.phone.replace(/\D/g, "");
  if (!phone || !input.token.trim() || !uuid.test(input.panel) || !uuid.test(input.stage)) {
    throw new Error("Climbe: confira telefone, token, painel e etapa.");
  }
  if (input.url.replace(/\/+$/, "") !== "https://api.wts.chat") throw new Error("Climbe: URL da API inválida.");
  async function api(path: string, method = "GET", body?: Record<string, unknown>) {
    const response = await request("https://api.wts.chat" + path, {
      method, redirect: "error", signal: AbortSignal.timeout(20000),
      headers: { Authorization: "Bearer " + input.token, "Content-Type": "application/json" },
      ...(body && { body: JSON.stringify(body) }),
    });
    if (!response.ok) throw new Error(`Climbe: ${method} ${path.split("?")[0]} retornou HTTP ${response.status}.`);
    const raw = await response.text();
    return raw ? JSON.parse(raw) : null;
  }
  const metadata = { origem: "katsuki_ia", lead_externo_id: `katsuki_${input.companyId}_${phone}` };
  const email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email) && !/^provisorio\+/i.test(input.email) ? input.email : "";
  const name = input.name.trim() || "Lead WhatsApp";
  const contact = await api("/core/v1/contact", "POST", {
    name, phoneNumber: phone, metadata, tagNames: [...new Set(["Atendimento IA", ...input.tags])],
    ...(email && { email }), options: { upsert: true, upsertFields: ["Tags", "Metadata", ...(email ? ["Email"] : [])], upsertTagOperation: "INSERTIFNOTEXISTS" },
  });
  if (!uuid.test(contact?.id || "")) throw new Error("Climbe: contato sem ID válido.");
  const path = "/crm/v2/panel/card";
  const query = new URLSearchParams({ PanelId: input.panel, ContactId: contact.id, Statuses: "OPEN", PageSize: "2" });
  const list = await api(path + "?" + query);
  if (!Array.isArray(list?.items)) throw new Error("Climbe: resposta inválida ao consultar cards.");
  if (!input.existingId && list.items.length > 1) throw new Error("Climbe: mais de um card aberto para o contato neste painel.");
  let card = input.existingId ? list.items.find((c: { id: string }) => c.id === input.existingId) : list.items[0];
  if (input.existingId && !card) throw new Error("Climbe: card enviado anteriormente não localizado entre os cards abertos do painel.");
  const created = !card;
  if (created) {
    const result = await api(path, "POST", { stepId: input.stage, title: name + " | WhatsApp IA", contactIds: [contact.id], metadata, ...(input.dueDate && { dueDate: input.dueDate }) });
    card = result?.card || result;
  }
  if (!uuid.test(card?.id || "")) throw new Error("Climbe: card sem ID válido.");
  if (!created && (card.stepId !== input.stage || input.dueDate)) {
    await api("/crm/v3/panel/card/" + card.id, "PUT", { fields: ["StepId", ...(input.dueDate ? ["DueDate"] : [])], stepId: input.stage, ...(input.dueDate && { dueDate: input.dueDate }) });
  }
  let summarySynced = false;
  let summaryError: string | null = null;
  if (input.summary) {
    try {
      await api("/crm/v1/panel/card/" + card.id + "/note", "POST", { text: input.summary.slice(0, 8000) });
      summarySynced = true;
    } catch { summaryError = "Climbe: falha ao gravar a nota do atendimento."; }
  }
  return { externalId: String(card.id), requestPayload: { panel: input.panel, stage: input.stage },
    responsePayload: { card_id: card.id, contact_id: contact.id, created }, summarySynced, summaryError };
}
