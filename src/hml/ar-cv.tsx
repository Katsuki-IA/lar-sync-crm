import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useCrmUser } from "@/hooks/use-crm-user";
import { db } from "@/hml/modules";
import { preview, totals, type Snapshot } from "@/lib/ar-cv";
import { toast } from "sonner";
export function ArPortfolio() {
  const { data: me } = useCrmUser();
  const allowed = me?.role === "super_admin";
  const [manager, setManager] = useState(0),
    [person, setPerson] = useState(0);
  const q = useQuery({
    queryKey: ["ar-cv", 19, me?.id],
    enabled: allowed,
    refetchInterval: 60000,
    queryFn: async () => {
      const { data, error } = await db.rpc("hub_ar_cv_summary");
      if (error || !data) throw new Error("Carteira indisponível");
      return data as Snapshot;
    },
  });
  if (!allowed) return null;
  const d = q.data;
  const title = <h2 className="text-xl font-semibold">Carteiras do CV · Andrade Ribeiro</h2>;
  if (!d?.published)
    return (
      <section className="m-4 rounded-xl border p-5">
        {title}
        <p>
          {q.isError
            ? "Não foi possível consultar o CV."
            : d?.stale
              ? "Primeira carga incompleta. Aguardando nova tentativa."
              : "Aguardando a primeira leitura completa."}
        </p>
      </section>
    );
  const date = new Date(d.published),
    zone = { timeZone: "America/Sao_Paulo" };
  const day = date.toLocaleDateString("pt-BR", zone);
  const teams = new Map(d.rows.map((r) => [r.manager_id, r.team + " · " + r.manager] as const));
  const rows = d.rows.filter((r) => !manager || r.manager_id === manager);
  const people = [...new Map(rows.map((r) => [r.broker, r] as const)).values()];
  const t = totals(rows);
  const msg = manager ? preview(rows, day, person || undefined) : "";
  return (
    <section className="m-4 space-y-4 rounded-xl border bg-card p-5">
      {title}
      <p className="text-sm">
        Leitura de {date.toLocaleString("pt-BR", zone)} · Brasília{" "}
        {d.refreshing ? "· Atualizando" : ""}
      </p>
      {(q.isError || d.stale || Date.now() - date.getTime() > 3 * 3600000) && (
        <p role="alert">
          Confira a data antes de usar o relatório. A atualização pode estar atrasada.
        </p>
      )}
      <label>
        Equipe{" "}
        <select
          className="rounded border bg-background p-2"
          value={manager}
          onChange={(e) => {
            setManager(+e.target.value);
            setPerson(0);
          }}
        >
          <option value={0}>Todas as equipes</option>
          {[...teams].map(([id, name]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
      </label>
      <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-5">
        {[
          ["Ativos", t.active],
          ["Até 7 dias", t.recent],
          ["8 a 30 dias", t.overdue],
          ["Mais de 30 dias", t.critical],
          ["Sem data válida", t.unknown],
        ].map(([label, n]) => (
          <div key={label} className="rounded-lg bg-muted p-3">
            {label}
            <strong className="block text-2xl">{n}</strong>
          </div>
        ))}
      </div>
      <p className="text-sm">
        Dias desde o último registro, inclusive anotações. Fora da carteira ativa há {t.sold} em
        Venda realizada e {t.discarded} em Descartado.
      </p>
      <details>
        <summary className="cursor-pointer">Etapas da carteira ativa</summary>
        {[...t.stages].map(([name, n]) => (
          <p key={name}>
            {name} · {n}
          </p>
        ))}
      </details>
      <details open={!!manager}>
        <summary className="cursor-pointer">Por corretor ({people.length})</summary>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr>
                {["Equipe", "Corretor", "Ativos", "Até 7", "8 a 30", "Acima de 30", "Sem data"].map(
                  (x) => (
                    <th key={x} className="p-2">
                      {x}
                    </th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {people.map((r) => {
                const s = totals(rows.filter((x) => x.broker === r.broker));
                return (
                  <tr key={r.broker} className="border-t">
                    {[r.team, r.label, s.active, s.recent, s.overdue, s.critical, s.unknown].map(
                      (x, i) => (
                        <td key={i} className="p-2">
                          {x}
                        </td>
                      ),
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </details>
      {manager ? (
        <>
          <label>
            Prévia do WhatsApp{" "}
            <select
              className="rounded border bg-background p-2"
              value={person}
              onChange={(e) => setPerson(+e.target.value)}
            >
              <option value={0}>Gestão · {rows[0]?.manager}</option>
              {people.map((r) => (
                <option key={r.broker} value={r.broker}>
                  Carteira · {r.label}
                </option>
              ))}
            </select>
          </label>
          <pre className="mt-3 whitespace-pre-wrap rounded-lg bg-muted p-4 font-sans text-sm">
            {msg.split(/(https:\/\/ar\.cvcrm\.com\.br\/[^\s]+)/g).map((part, i) =>
              i % 2 ? (
                <a
                  key={i}
                  className="break-all underline text-primary"
                  href={part}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {part}
                </a>
              ) : (
                part
              ),
            )}
          </pre>
          <button
            type="button"
            className="rounded bg-primary px-4 py-2 text-primary-foreground"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(msg);
                toast.success("Texto copiado. Nenhuma mensagem enviada.");
              } catch {
                toast.error("Selecione o texto e copie manualmente.");
              }
            }}
          >
            Copiar texto da prévia
          </button>
        </>
      ) : (
        <p>Selecione uma equipe para ver as prévias individuais e da gestão.</p>
      )}
    </section>
  );
}
