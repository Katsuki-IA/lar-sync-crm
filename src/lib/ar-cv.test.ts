import { it, expect } from "vitest";
import { preview, totals, type Row } from "./ar-cv";
const a: Row = {
  broker: 222,
  label: "Liliane",
  team: "Bravacasa",
  manager: "Liliane",
  manager_id: 222,
  stage: 4,
  stage_name: "Em atendimento",
  total: 1,
  recent: 0,
  overdue: 0,
  critical: 1,
  unknown: 0,
};
const b = { ...a, broker: 24, label: "Cláudio", critical: 0, recent: 1 };
it("usa dois-pontos nos indicadores, nas etapas e na prioridade do resumo diário", () => {
  const rows = [
    { ...a, total: 58, recent: 58, critical: 0, stage_name: "Em Atendimento" },
    { ...a, stage: 9, total: 2, recent: 2, critical: 0, stage_name: "Visita Agendada" },
    {
      ...a,
      stage: 12,
      total: 42,
      recent: 4,
      overdue: 38,
      critical: 0,
      stage_name: "Follow-Up 15 Dias",
    },
    { ...a, stage: 17, total: 2, critical: 2, stage_name: "Leads Vencidos do Corretor" },
    { ...a, stage: 6, total: 2 },
    { ...a, stage: 3, total: 858 },
  ];
  const text = preview(rows, "09/12/2026", 222);
  expect(text).not.toContain("—");
  expect(text).toContain("Carteira ativa: 104");
  expect(text).toContain("Registro há até 7 dias: 64");
  expect(text).not.toMatch(/[📥✅🟡🔴⚪💬]/u);
  expect(text).toContain("Follow-Up 15 Dias: 42");
  expect(text).toContain("Fora da carteira ativa, 2 em Venda realizada e 858 em Descartado.");
  expect(text).toContain("Prioridade de hoje: revisar os 2 casos");
});
it("lista apenas os casos ativos do corretor acima de 30 dias, do mais antigo ao mais recente", () => {
  const date = "01/10/2026";
  const rows = [
    {
      ...a,
      priorities: [
        { id: 101, days: 31, date },
        { id: 102, days: 30, date },
      ],
    },
    { ...a, stage: 8, priorities: [{ id: 103, phone: "+55 (41) 99999-1234", days: 68, date }] },
    { ...a, stage: 3, priorities: [{ id: 104, days: 60, date }] },
    { ...b, priorities: [{ id: 105, phone: "41999992222", days: 62, date }] },
  ];
  const text = preview(rows, "hoje", 222);
  expect(text).toContain("Registro há até 7 dias");
  expect(text).not.toContain("O prazo considera");
  expect(text.match(/Lead #\d+/g)).toEqual(["Lead #103", "Lead #101"]);
  expect(text.match(/https:\/\/wa\.me\/\d+/g)).toEqual(["https://wa.me/5541999991234"]);
  expect(text).toContain("Telefone indisponível");
  expect(text).not.toContain("cvcrm.com.br");
  expect(preview(rows, "hoje")).not.toContain("wa.me");
  expect(preview(rows, "hoje")).not.toContain("Lead #");
});
it("limita a cinco prioridades por resumo, inclusive na equipe inteira", () => {
  const priorities = Array.from({ length: 6 }, (_, i) => ({
    id: i + 1,
    days: 31 + i,
    date: "01/10/2026",
    phone: "41999991234",
  }));
  const rows = [
    { ...a, priorities, total: 6, critical: 6 },
    { ...b, priorities: [{ ...priorities[0], id: 7, days: 90 }], recent: 0, critical: 1 },
  ];
  const team = preview(rows, "hoje");
  const own = preview(rows, "hoje", 222);
  expect(team.match(/Lead #\d+/g)).toEqual([7, 6, 5, 4, 3].map((id) => "Lead #" + id));
  expect(team).toContain("Corretor: Cláudio");
  expect(team).not.toContain("wa.me");
  expect(team).toContain("Ainda restam outros 2 leads.");
  expect(own).toContain("Ainda resta 1 lead.");
  expect(own.match(/wa.me\//g)).toHaveLength(5);
  expect(own).not.toContain("Parte ");
});
it("separa vendas e descartes dos prazos", () =>
  expect(totals([a, b, { ...a, stage: 3 }, { ...a, stage: 6 }])).toMatchObject({
    active: 2,
    recent: 1,
    critical: 1,
    sold: 1,
    discarded: 1,
  }));
it("separa as duas funções da gestora", () => {
  expect(preview([a, b], "hoje")).toContain("Cláudio");
  expect(preview([a, b], "hoje", 222)).not.toContain("Cláudio");
  expect(preview([a, b], "hoje", 222)).toContain("ativa: 1");
});
it("recusa consolidar equipes diferentes", () =>
  expect(preview([a, { ...b, manager_id: 313 }], "hoje")).toBe(""));
it("mantém corretor sem carteira", () =>
  expect(preview([{ ...a, total: 0, critical: 0, stage: null }], "hoje")).toContain(
    "Liliane: 0 ativos",
  ));
