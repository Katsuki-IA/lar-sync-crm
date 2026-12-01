import { assignment, type Snapshot } from "./anapro-report.ts";

type Counts = {
  active: number;
  recent: number;
  overdue: number;
  long: number;
  unknown: number;
  advanced: number;
};
const blank = (): Counts => ({
  active: 0,
  recent: 0,
  overdue: 0,
  long: 0,
  unknown: 0,
  advanced: 0,
});
type Broker = { key: string; name: string; manager: string; counts: Counts };
export function weeklyRoster(snapshot: Snapshot) {
  const roster = new Map<string, Broker>();
  for (const [key, manager] of Object.entries(snapshot.teams))
    roster.set(key, { key, name: key, manager, counts: blank() });
  for (const row of snapshot.records) {
    const { broker: name, manager } = assignment(row, snapshot.teams);
    const key = row.email || row.owner || name;
    const broker = roster.get(key) ?? { key, name, manager, counts: blank() };
    broker.name = name;
    broker.manager = manager;
    roster.set(key, broker);
    if (
      row.closed ||
      /encerrado|concluído/i.test(row.status) ||
      row.converted.toUpperCase() === "CONVERTIDO"
    )
      continue;
    const c = broker.counts;
    c.active++;
    if (/^(visita|proposta|venda)\b/i.test(row.stage.trim())) c.advanced++;
    const days = (Date.parse(snapshot.source_date ?? "") - Date.parse(row.lastDate)) / 86400000;
    if (!Number.isFinite(days) || days < 0) c.unknown++;
    else if (days <= 7) c.recent++;
    else {
      c.overdue++;
      if (days > 30) c.long++;
    }
  }
  return [...roster.values()].sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
}
function total(group: Broker[]) {
  const result = blank();
  for (const { counts } of group)
    for (const key of Object.keys(result) as (keyof Counts)[]) result[key] += counts[key];
  return result;
}
function icon(c: Counts) {
  return !c.active ? "⚪" : c.long ? "🔴" : c.overdue ? "🟡" : c.unknown ? "❔" : "🟢";
}
function line(name: string, c: Counts) {
  return [
    icon(c) + " " + name + ": " + c.active + " em atendimento",
    c.recent + " em dia",
    c.overdue && c.overdue + " sem interação há mais de 7 dias",
    c.long && c.long + " há mais de 30 dias",
    c.advanced && c.advanced + " em visita ou além",
    c.unknown && c.unknown + " sem data",
  ]
    .filter(Boolean)
    .join(" · ");
}
export type Audience = { kind: "gestor" } | { kind: "gerente" | "corretor"; key: string };
export function weeklyMessage(snapshot: Snapshot, audience: Audience, simulated = false) {
  const roster = weeklyRoster(snapshot);
  const group = roster.filter(
    (b) =>
      audience.kind === "gestor" ||
      (audience.kind === "gerente" ? b.manager === audience.key : b.key === audience.key),
  );
  if (!group.length && audience.kind !== "gestor") return "";
  const c = total(group);
  const date = snapshot.source_date?.split("-").reverse().join("/") ?? "pendente";
  const names = [...new Set(group.map((b) => b.manager))].sort((a, b) =>
    a.localeCompare(b, "pt-BR"),
  );
  const pct = (v: number) => (c.active ? Math.round((100 * v) / c.active) + "%" : "0%");
  const individual = audience.kind === "corretor";
  const lines = simulated ? ["DEMONSTRAÇÃO · dados simulados", ""] : [];
  if (individual) {
    lines.push(
      "Seu resumo semanal | Leads JMF",
      "Leitura de " + date,
      "",
      "Oi, " + group[0].name + "! Aqui é a Secretária com o resumo da sua carteira de leads JMF.",
      "",
      "Status: " +
        icon(c) +
        " " +
        (!c.active
          ? "sem leads em atendimento"
          : c.long
            ? "há leads com mais de 30 dias sem interação"
            : c.overdue
              ? "alguns leads aguardando retorno"
              : c.unknown
                ? "há leads sem data de interação"
                : "carteira em dia"),
    );
  } else {
    lines.push(
      "Relatório semanal de atendimento | JMF",
      (audience.kind === "gerente" ? "Equipe " + audience.key : "Consolidado do gestor") +
        " · leitura de " +
        date,
      "",
      audience.kind === "gerente"
        ? "Olá, " + audience.key + "! Segue o status da sua equipe nos leads JMF."
        : "Segue o status das equipes e dos corretores da JMF.",
      "",
      audience.kind === "gerente" ? "Resumo da equipe" : "Resumo geral",
      "👥 Corretores: " + group.length,
    );
  }
  lines.push(
    "📥 Leads em atendimento: " + c.active,
    "✅ Com interação em até 7 dias: " +
      c.recent +
      (individual ? "" : " de " + c.active + " (" + pct(c.recent) + ")"),
    "⏳ Mais de 7 dias sem interação: " + c.overdue,
    "📍 Em visita, proposta ou venda: " +
      c.advanced +
      (individual ? "" : " (" + pct(c.advanced) + " dos leads em atendimento)"),
  );
  if (c.unknown) lines.push("❔ Sem data de interação: " + c.unknown);
  if (!individual) {
    for (const name of names) {
      const team = group.filter((b) => b.manager === name);
      lines.push(
        "",
        audience.kind === "gestor"
          ? line(name, total(team)) + " · " + team.length + " corretores"
          : "Status por corretor",
        ...team.map((b) => line(b.name, b.counts)),
      );
    }
    const best = [...group].sort((a, b) => b.counts.advanced - a.counts.advanced)[0];
    if (best?.counts.advanced)
      lines.push(
        "",
        "🏆 Destaque: " +
          best.name +
          ", com " +
          best.counts.advanced +
          " em visita, proposta ou venda.",
      );
  } else if (c.advanced)
    lines.push("", "👏 Muito bom! Você já tem " + c.advanced + " em visita, proposta ou venda.");
  lines.push(
    "",
    "🎯 Foco da semana: " +
      (c.overdue
        ? "retomar contato com " +
          c.overdue +
          " em atraso" +
          (c.long ? ", começando pelos " + c.long + " há mais de 30 dias" : "") +
          "."
        : c.unknown
          ? "conferir os registros sem data de interação."
          : c.active
            ? "manter os retornos em dia."
            : "acompanhar a entrada de novos leads."),
  );
  if (individual) lines.push("", "Bons negócios! 🚀");
  else
    lines.push(
      "",
      "🟢 em dia · 🟡 8 a 30 dias · 🔴 mais de 30 dias · ⚪ sem leads ativos · ❔ sem data",
    );
  return lines.join("\n");
}
