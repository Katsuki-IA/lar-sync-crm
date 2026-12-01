export type Attendance = {
  code: string;
  lead: string;
  owner: string;
  email: string;
  stage: string;
  detail: string;
  status: string;
  lastDate: string;
  activity: string;
  converted: string;
  closed: string;
};
export type Teams = Record<string, string>;
export type Snapshot = { records: Attendance[]; teams: Teams; source_date: string | null };
export function assignment(row: Attendance, teams: Teams) {
  if (!row.owner) return { broker: "Sem responsável", manager: "A confirmar" };
  const key = row.owner
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  if (/^recepcao(?:\s|$)/.test(key))
    return { broker: "Recepção — corretor a confirmar", manager: "A confirmar" };
  const manager = Object.hasOwn(teams, row.email || row.owner) ? teams[row.email || row.owner] : "";
  return { broker: row.owner, manager: manager || "Gerente a confirmar" };
}
export function report(snapshot: Snapshot) {
  const groups = new Map<string, Map<string, number>>();
  const stages = new Map<string, number>();
  let stale = 0;
  let unknown = 0;
  for (const row of snapshot.records) {
    const stage = row.stage || "Sem fase";
    stages.set(stage, (stages.get(stage) ?? 0) + 1);
    const { manager, broker } = assignment(row, snapshot.teams);
    const counts = groups.get(manager) ?? new Map<string, number>();
    counts.set(broker, (counts.get(broker) ?? 0) + 1);
    groups.set(manager, counts);
    if (
      row.closed ||
      /encerrado|concluído/i.test(row.status) ||
      row.converted.toUpperCase() === "CONVERTIDO"
    )
      continue;
    if (!row.lastDate) unknown++;
    else if (
      snapshot.source_date &&
      Date.parse(snapshot.source_date) - Date.parse(row.lastDate) >= 7 * 86400000
    )
      stale++;
  }
  const lines = [...groups]
    .sort(([a], [b]) => a.localeCompare(b, "pt-BR"))
    .map(([name, brokers]) => {
      return (
        name + " — " + [...brokers].map(([broker, count]) => broker + " (" + count + ")").join(", ")
      );
    });
  const header = [
    "JMF · Carteira em " +
      (snapshot.source_date?.split("-").reverse().join("/") ?? "data pendente"),
    snapshot.records.length + " atendimentos",
    [...stages].map(([s, n]) => s + " (" + n + ")").join(", "),
    stale + " em aberto com última atividade registrada há 7 dias ou mais.",
    unknown + " em aberto sem data da última atividade.",
  ].join("\n");
  const message = [header, ...lines].join("\n");
  return message.length <= 9500
    ? message
    : message.slice(0, 9400) + "…\nDetalhamento completo no Hub.";
}
