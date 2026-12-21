import { createClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import { availableContacts, loadStagePage } from "./commercial-board";

vi.mock("./modules", () => ({}));

function fixture() {
  const requests: URLSearchParams[] = [];
  const db = createClient("https://example.invalid", "test-key", {
    global: {
      fetch: async (url) => {
        requests.push(new URL(String(url)).searchParams);
        return new Response("[]", { headers: { "content-range": "*/2683" } });
      },
    },
  });
  return { db, requests };
}

describe("Quadro comercial", () => {
  it("pagina a etapa selecionada e conserva o total da coluna", async () => {
    const { db, requests } = fixture();
    const result = await loadStagePage(db, 46, 49, 320, 1);
    expect(result.total).toBe(2683);
    expect(requests).toHaveLength(1);
    expect(Object.fromEntries(requests[0])).toMatchObject({
      id_empresa: "eq.46",
      funnel_id: "eq.49",
      stage_id: "eq.320",
      order: "created_at.desc,id.asc",
      offset: "40",
      limit: "40",
      "contact.crm_lead_tags.crm_tags.nome": "ilike.Qualificado",
    });
    expect(requests[0].get("select")).not.toMatch(/telefone|email|\*/);
  });
  it("exclui vínculos de qualquer funil no atendimento e respeita o corretor", async () => {
    const { db, requests } = fixture();
    await availableContacts(db, 46, undefined, "agent-id");
    expect(requests[0].get("linked")).toBe("is.null");
    expect(requests[0].has("linked.funnel_id")).toBe(false);
    expect(requests[0].get("crm_assigned_to")).toBe("eq.agent-id");
  });
  it("permite criar em Vendas mesmo com vínculo no histórico", async () => {
    const { db, requests } = fixture();
    await availableContacts(db, 46, 37);
    expect(requests[0].get("linked")).toBe("is.null");
    expect(requests[0].get("linked.funnel_id")).toBe("eq.37");
  });
});
