function whatsapp(phone?: string | null) {
  const value = (phone ?? "").replace(/[\s().-]/g, "");
  const match = /^(?:\+?55)?([1-9][1-9](?:9\d{8}|[2-5]\d{7}))$/.exec(value);
  return match ? "https://wa.me/55" + match[1] : "Telefone indisponível ou inválido no CV.";
}
export type Row = {
  priorities?: { id: number; days: number; date: string; phone?: string | null }[];
  broker: number;
  label: string;
  team: string;
  manager: string;
  manager_id: number;
  stage: number | null;
  stage_name: string | null;
  total: number;
  recent: number;
  overdue: number;
  critical: number;
  unknown: number;
};
export type Snapshot = {
  published: string | null;
  stale: boolean;
  refreshing: boolean;
  rows: Row[];
};
export function totals(rows: Row[]) {
  const t = {
    active: 0,
    recent: 0,
    overdue: 0,
    critical: 0,
    unknown: 0,
    sold: 0,
    discarded: 0,
    stages: new Map<string, number>(),
  };
  for (const r of rows) {
    if (r.stage === 3) {
      t.discarded += r.total;
      continue;
    }
    if (r.stage === 6) {
      t.sold += r.total;
      continue;
    }
    if (!r.total) continue;
    t.active += r.total;
    for (const key of ["recent", "overdue", "critical", "unknown"] as const) t[key] += r[key];
    const name = r.stage_name || "Sem etapa";
    t.stages.set(name, (t.stages.get(name) || 0) + r.total);
  }
  return t;
}
export function preview(rows: Row[], day: string, broker?: number) {
  const selected = rows.filter((r) => broker === undefined || r.broker === broker);
  const first = selected[0];
  if (!first || selected.some((r) => r.manager_id !== first.manager_id)) return "";
  const t = totals(selected);
  const people = [...new Set(selected.map((r) => r.broker))];
  const lines = [
    "*Resumo diário | Andrade Ribeiro*",
    first.team + " · " + day,
    "",
    "Olá, " +
      (broker === undefined ? first.manager : first.label) +
      "! Aqui é a Secretária com o resumo " +
      (broker === undefined ? "da sua equipe." : "da sua carteira."),
    "",
    "Carteira ativa: " + t.active,
    "Registro há até 7 dias: " + t.recent,
    "De 8 a 30 dias: " + t.overdue,
    "Mais de 30 dias: " + t.critical,
    "Sem data válida: " + t.unknown,
  ];
  if (t.active)
    lines.push("", "*Etapas atuais*", ...[...t.stages].map(([name, n]) => name + ": " + n));
  if (broker === undefined)
    lines.push(
      "",
      "*Por corretor*",
      ...people.map((id) => {
        const own = selected.filter((r) => r.broker === id),
          s = totals(own);
        return (
          own[0].label +
          ": " +
          s.active +
          " ativos · " +
          s.recent +
          " recentes · " +
          s.overdue +
          " de 8 a 30 dias · " +
          s.critical +
          " acima de 30 · " +
          s.unknown +
          " sem data"
        );
      }),
    );
  lines.push(
    "",
    "Fora da carteira ativa, " +
      t.sold +
      " em Venda realizada e " +
      t.discarded +
      " em Descartado.",
  );
  if (t.critical) {
    lines.push(
      "",
      "Prioridade de hoje: revisar " +
        (t.critical === 1 ? "o único caso" : "os " + t.critical + " casos") +
        " com mais de 30 dias sem registro.",
    );
    {
      const cases = selected
        .filter((r) => r.stage !== 3 && r.stage !== 6)
        .flatMap((r) =>
          (r.priorities ?? []).map((item) => ({ ...item, stage: r.stage_name, owner: r.label })),
        )
        .filter((item) => item.days > 30 && Number.isSafeInteger(item.id) && item.id > 0)
        .sort((a, b) => b.days - a.days || a.id - b.id);
      if (cases.length === t.critical) {
        for (const item of cases.slice(0, 5))
          lines.push(
            "",
            "Lead #" + item.id + " · " + item.days + " dias · " + item.stage,
            "Último registro em " + item.date,
            broker === undefined ? "Corretor: " + item.owner : whatsapp(item.phone),
          );
        const remaining = cases.length - 5;
        if (remaining > 0)
          lines.push(
            "",
            (remaining === 1
              ? "Ainda resta 1 lead."
              : "Ainda restam outros " + remaining + " leads.") + " Acesse o CRM para conferir.",
          );
      } else lines.push("Lista indisponível nesta leitura. Consulte a carteira no CV.");
    }
  } else lines.push("", "Nenhum caso com mais de 30 dias sem registro.");
  return lines.join("\n");
}
