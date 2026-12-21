import type { SupabaseClient } from "@supabase/supabase-js";
import type { Contact, Opportunity } from "@/hml/modules";
import { readPages } from "@/hml/unified-stages";

export const pageSize = 40;
type CardContact = Pick<Contact, "id" | "nome"> & {
  qualificado: number | null;
  crm_lead_tags: { crm_tags: { nome: string } | null }[];
};
export type BoardCard = Opportunity & { contact: CardContact | null };
const relation = "crm_opportunities_lead_id_id_empresa_fkey";

export async function loadStagePage(
  db: SupabaseClient,
  companyId: number,
  funnelId: number,
  stageId: number,
  page: number,
) {
  const start = page * pageSize;
  const { data, count, error } = await db
    .from("crm_opportunities")
    .select(
      `id,id_empresa,lead_id,funnel_id,stage_id,title,assigned_to,version,updated_at,contact:crm_leads!${relation}(id,nome,qualificado,crm_lead_tags(crm_tags!inner(nome)))`,
      { count: "exact" },
    )
    .eq("id_empresa", companyId)
    .eq("funnel_id", funnelId)
    .eq("stage_id", stageId)
    .eq("contact.crm_lead_tags.crm_tags.id_empresa", companyId)
    .ilike("contact.crm_lead_tags.crm_tags.nome", "Qualificado")
    .order("created_at", { ascending: false })
    .order("id")
    .range(start, start + pageSize - 1)
    .returns<BoardCard[]>();
  if (error) throw error;
  return { cards: data ?? [], total: count ?? 0 };
}

// Attendance excludes links in any visible funnel. Creation excludes only the target funnel.
export function availableContacts(
  db: SupabaseClient,
  companyId: number,
  funnelId?: number,
  agentId?: string,
) {
  return readPages<Contact>((from, to) => {
    let request = db
      .from("crm_leads")
      .select(
        `id,nome,telefone,email,crm_stage_id,crm_assigned_to,linked:crm_opportunities!${relation}()`,
      )
      .eq("id_empresa", companyId)
      .is("linked", null);
    if (funnelId != null) request = request.eq("linked.funnel_id", funnelId);
    if (agentId) request = request.eq("crm_assigned_to", agentId);
    return request.order("nome").order("id").range(from, to).returns<Contact[]>();
  });
}
