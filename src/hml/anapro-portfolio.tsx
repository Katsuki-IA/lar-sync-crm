import { useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { db, inputClass, actionClass, Notice } from "./modules";
import { useCrmUser } from "@/hooks/use-crm-user";
import { supabase } from "@/integrations/supabase/client";
import { useActiveEmpresa } from "@/hooks/use-active-empresa";
import {
  assignment,
  type Attendance,
  type Snapshot,
} from "../../supabase/functions/_shared/anapro-report";
import {
  weeklyMessage,
  weeklyRoster,
  type Audience,
} from "../../supabase/functions/_shared/anapro-weekly";

type Portfolio = Snapshot & {
  company_id: number;
  revision: number;
  weekly: boolean;
  phone: string | null;
};
const demo: Snapshot = {
  source_date: "2026-11-30",
  teams: { Ana: "Marina", Bruno: "Rafael" },
  records: [
    ["D-101", "Cliente A", "Ana", "Visita", "Visita agendada", "2026-11-27"],
    ["D-102", "Cliente B", "Bruno", "Proposta", "Proposta enviada", "2026-11-20"],
    ["D-103", "Cliente C", "Recepção JMF", "Pesquisa", "Atendimento criado", "2026-11-30"],
  ].map(([code, lead, owner, stage, activity, lastDate]) => ({
    code,
    lead,
    owner,
    stage,
    activity,
    lastDate,
    detail: "",
    status: "Em atendimento",
    email: "",
    closed: "",
    converted: "",
  })),
};
export function AnaproDashboard({ children }: { children: ReactNode }) {
  const { activeEmpresaId, isLoading: loadingCompany } = useActiveEmpresa();
  const { data: me, isPending: loadingUser } = useCrmUser();
  const enabled = !!activeEmpresaId && me?.active === true && me.role === "manager";
  const query = useQuery({
    queryKey: ["anapro-portfolio", activeEmpresaId, me?.auth_user_id],
    enabled,
    queryFn: async () => {
      const { data, error } = await db
        .from("hub_anapro_portfolios")
        .select("*")
        .eq("company_id", activeEmpresaId!)
        .maybeSingle();
      if (error && !["PGRST205", "42P01"].includes(error.code)) throw Error(error.message);
      return data as Portfolio | null;
    },
  });
  if (loadingUser || (me?.role === "manager" && loadingCompany) || (enabled && query.isPending))
    return <p>Carregando carteira…</p>;
  if (enabled && query.isError)
    return (
      <Notice title="Erro ao consultar carteira">
        <button onClick={() => query.refetch()}>Tentar novamente</button>
      </Notice>
    );
  if (enabled && query.data) return <Workspace key={activeEmpresaId} portfolio={query.data} />;
  return <>{children}</>;
}

function Workspace({ portfolio }: { portfolio: Portfolio }) {
  const qc = useQueryClient();
  const [manager, setManager] = useState("");
  const [broker, setBroker] = useState("");
  const [sample, setSample] = useState(true);
  const [pending, setPending] = useState<Attendance[] | null>(null);
  const [date, setDate] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [selectedOwner, setSelectedOwner] = useState("");
  const [otherOwner, setOtherOwner] = useState("");
  const [newManager, setNewManager] = useState("");
  const isDemo = !portfolio.source_date && sample;
  const data = isDemo ? demo : portfolio;
  const simulated = isDemo || data.records.some((row) => row.code.startsWith("DEMO-JMF-"));
  const [recipient, setRecipient] = useState("gestor");
  const reportRoster = weeklyRoster(data);
  const audiences: { value: string; label: string; target: Audience }[] = [
    { value: "gestor", label: "Gestor · toda a JMF", target: { kind: "gestor" } },
    ...[...new Set(reportRoster.map((b) => b.manager))]
      .filter((name) => !/a confirmar/i.test(name))
      .map((name) => ({
        value: "g:" + name,
        label: "Gerente · " + name,
        target: { kind: "gerente" as const, key: name },
      })),
    ...reportRoster.map((b) => ({
      value: "c:" + b.key,
      label: "Corretor · " + b.name,
      target: { kind: "corretor" as const, key: b.key },
    })),
  ];
  const selected = audiences.find((item) => item.value === recipient) ?? audiences[0];
  const message = weeklyMessage(data, selected.target, simulated);
  const rows = data.records.map((row) => ({ ...row, ...assignment(row, data.teams) }));
  const visible = rows.filter(
    (row) => (!manager || row.manager === manager) && (!broker || row.broker === broker),
  );
  const owners = new Map(
    portfolio.records
      .filter((row) => assignment(row, {}).manager !== "A confirmar")
      .map((row) => [row.email || row.owner, row.owner]),
  );
  for (const key of Object.keys(portfolio.teams)) if (!owners.has(key)) owners.set(key, key);
  const roster = Object.entries(data.teams).map(([key, manager]) => ({
    manager,
    broker: owners.get(key) || key,
  }));
  const people = [...rows, ...roster];
  const managers = [...new Set(people.map((row) => row.manager))].sort();
  const brokers = [
    ...new Set(
      people.filter((row) => !manager || manager === row.manager).map((row) => row.broker),
    ),
  ].sort();
  const ownerKey = selectedOwner === "__new__" ? otherOwner.trim().toLowerCase() : selectedOwner;
  async function save(
    values: Partial<Pick<Portfolio, "records" | "teams" | "source_date" | "weekly">>,
  ) {
    setBusy(true);
    setNotice("");
    try {
      const { data: updated, error } = await db
        .from("hub_anapro_portfolios")
        .update(values)
        .eq("company_id", portfolio.company_id)
        .eq("revision", portfolio.revision)
        .select("revision")
        .maybeSingle();
      if (error) throw Error(error.message);
      if (!updated)
        throw Error("A carteira mudou. Confira os dados atualizados e tente novamente.");
      setPending(null);
      setBroker("");
      setManager("");
      setNotice("Alteração salva.");
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Falha ao salvar.");
    } finally {
      await qc.invalidateQueries({ queryKey: ["anapro-portfolio", portfolio.company_id] });
      setBusy(false);
    }
  }
  async function choose(file?: File) {
    if (!file) return;
    setBusy(true);
    setPending(null);
    setNotice("");
    try {
      const { importAnapro } = await import("@/lib/anapro-import");
      setPending(await importAnapro(file));
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Falha ao ler a exportação.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="mx-auto max-w-6xl space-y-5 p-4 md:p-8">
      <div className="flex items-center justify-between border-b pb-3">
        <img src="/katsuki-hub-laranja.png" alt="Katsuki Hub" width="112" />
        <button
          onClick={async () => {
            const { error } = await supabase.auth.signOut();
            if (error) {
              setNotice(error.message);
              return;
            }
            qc.clear();
            window.location.assign("/auth");
          }}
        >
          Sair
        </button>
      </div>
      <header>
        <h1 className="text-3xl font-semibold">Carteira da JMF</h1>
        <p>
          {simulated
            ? "Demonstração com dados fictícios"
            : portfolio.source_date
              ? "Posição da carteira em " + portfolio.source_date.split("-").reverse().join("/")
              : "Aguardando a primeira exportação da Anapro"}
        </p>
      </header>
      {!portfolio.source_date && (
        <label>
          <input
            type="checkbox"
            checked={sample}
            onChange={(e) => {
              setSample(e.target.checked);
              setManager("");
              setBroker("");
            }}
          />{" "}
          Mostrar demonstração
        </label>
      )}
      <div className="flex flex-wrap gap-4">
        <label>
          Gerente
          <select
            className={inputClass}
            value={manager}
            onChange={(e) => {
              setManager(e.target.value);
              setBroker("");
            }}
          >
            <option value="">Todos</option>
            {managers.map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        <label>
          Corretor
          <select className={inputClass} value={broker} onChange={(e) => setBroker(e.target.value)}>
            <option value="">Todos</option>
            {brokers.map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
      </div>
      <section className="rounded-xl border bg-card p-4">
        <h2 className="font-semibold">{visible.length} atendimentos</h2>
        <p className="text-sm text-muted-foreground">
          {Object.entries(
            visible.reduce<Record<string, number>>((acc, r) => {
              const stage = r.stage || "Sem fase";
              acc[stage] = (acc[stage] || 0) + 1;
              return acc;
            }, Object.create(null)),
          )
            .map(([k, v]) => k + " (" + v + ")")
            .join(" · ")}
        </p>
        <div className="max-h-[32rem] overflow-auto">
          <table className="mt-3 w-full text-left text-sm">
            <thead>
              <tr>
                {["Lead", "Gerente / corretor", "Fase / status", "Última atividade"].map((h) => (
                  <th key={h} className="p-2">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visible.map((r) => (
                <tr className="border-t" key={r.code}>
                  <td className="p-2">
                    {r.lead || "Sem nome"}
                    <small className="block">{r.code}</small>
                  </td>
                  <td>
                    {r.manager}
                    <small className="block">{r.broker}</small>
                  </td>
                  <td>
                    {r.detail || r.stage || "Sem fase"}
                    <small className="block">{r.status}</small>
                  </td>
                  <td>
                    {r.activity || "Sem atividade registrada"}
                    <small className="block">{r.lastDate.split("-").reverse().join("/")}</small>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section className="rounded-xl border bg-card p-4">
        <h2 className="font-semibold">Secretária · Resumo semanal</h2>
        <label>
          Relatório para
          <select
            className={inputClass}
            value={selected.value}
            onChange={(e) => setRecipient(e.target.value)}
          >
            {audiences.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        <pre className="my-3 max-h-[28rem] overflow-auto whitespace-pre-wrap font-sans">
          {message}
        </pre>
        <button
          className={actionClass}
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(message);
              setNotice("Relatório copiado.");
            } catch {
              setNotice("Selecione e copie o texto do relatório.");
            }
          }}
        >
          Copiar para WhatsApp
        </button>
        <label>
          <input
            type="checkbox"
            disabled={busy || simulated || !portfolio.phone || !portfolio.source_date}
            checked={portfolio.weekly}
            onChange={(e) => save({ weekly: e.target.checked })}
          />{" "}
          Enviar ao gestor pelo WhatsApp
        </label>
        <p className="text-sm">
          {portfolio.phone
            ? "Destino cadastrado · final " + portfolio.phone.slice(-4)
            : "WhatsApp do gestor pendente de configuração."}{" "}
          Envio a partir de segunda às 9h, horário de Brasília, com carga dos últimos 7 dias.
        </p>
      </section>
      <details className="rounded-xl border p-4">
        <summary>Importar carteira ou vincular gerente</summary>
        <div className="mt-4 space-y-3">
          <label className="block">
            Exportação completa JMF (.zip ou .xlsx)
            <input
              className={inputClass}
              type="file"
              accept=".zip,.xlsx"
              disabled={busy}
              onChange={(e) => {
                void choose(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </label>
          {pending && (
            <div>
              <p>
                {pending.length} atendimentos. A confirmação substitui a posição anterior da
                carteira.
              </p>
              <label>
                Data da exportação
                <input
                  className={inputClass}
                  type="date"
                  value={date}
                  min={portfolio.source_date ?? undefined}
                  onChange={(e) => setDate(e.target.value)}
                />
              </label>
              <button
                className={actionClass}
                disabled={busy || !date}
                onClick={() => save({ records: pending, source_date: date })}
              >
                Confirmar importação
              </button>
            </div>
          )}
          <div>
            <label>
              Corretor
              <select
                className={inputClass}
                value={selectedOwner}
                onChange={(e) => {
                  setSelectedOwner(e.target.value);
                  setNewManager(portfolio.teams[e.target.value] || "");
                }}
              >
                <option value="">Selecione</option>
                {[...owners].map(([key, name]) => (
                  <option value={key} key={key}>
                    {name}
                  </option>
                ))}
                <option value="__new__">Cadastrar pelo e-mail da Anapro</option>
              </select>
            </label>
            {selectedOwner === "__new__" && (
              <label>
                E-mail do corretor na Anapro
                <input
                  className={inputClass}
                  type="email"
                  value={otherOwner}
                  maxLength={254}
                  onChange={(e) => setOtherOwner(e.target.value)}
                />
              </label>
            )}
            <label>
              Gerente responsável
              <input
                className={inputClass}
                value={newManager}
                maxLength={100}
                onChange={(e) => setNewManager(e.target.value)}
              />
            </label>
            <button
              className={actionClass}
              disabled={
                busy ||
                !ownerKey ||
                !newManager.trim() ||
                (selectedOwner === "__new__" && !/^\S+@\S+\.\S+$/.test(ownerKey))
              }
              onClick={() => save({ teams: { ...portfolio.teams, [ownerKey]: newManager.trim() } })}
            >
              Salvar vínculo
            </button>
          </div>
        </div>
      </details>
      <p role="status">{busy ? "Processando…" : notice}</p>
    </main>
  );
}
