import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

type Issue = {
  company_id: number;
  lead_id: number;
  lead_name: string | null;
  company_name: string;
  job_id: string | null;
  can_retry: boolean;
  occurred_at: string;
  reason: string;
};

export function QualificationInbox({
  userId,
  company,
}: {
  userId: string;
  company: { id: number; nome: string | null };
}) {
  const companyLabel = company.nome || `Empresa #${company.id}`;
  const [showAll, setShowAll] = useState(false);
  const [filter, setFilter] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const inbox = useQuery({
    queryKey: ["qualified-delivery", userId],
    refetchInterval: 60000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("hub_qualification_inbox", {});
      if (error) throw error;
      return (data ?? []) as Issue[];
    },
  });
  const retry = useMutation({
    retry: false,
    mutationFn: async (id: string) => {
      const { error } = await supabase.rpc("hub_recover_qualification_silently", { p_job: id });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Envio agendado para o CRM sem alerta no grupo.");
    },
    onError: () => {
      toast.error(
        "Não foi possível confirmar a solicitação. Confira o histórico antes de tentar novamente.",
      );
    },
    onSettled: async () => {
      setSelected(null);
      await inbox.refetch();
    },
  });
  const allIssues = inbox.data ?? [];
  const issues = allIssues.filter((i) => i.company_id === company.id);
  const visible = (showAll ? allIssues : issues).filter((i) =>
    [i.company_name, i.lead_name, i.lead_id, i.reason]
      .join(" ")
      .toLocaleLowerCase()
      .includes(filter.trim().toLocaleLowerCase()),
  );
  return (
    <Dialog
      onOpenChange={() => {
        setShowAll(false);
        setSelected(null);
        setFilter("");
      }}
    >
      <DialogTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative h-11 w-11 shrink-0"
          title={`Envios de qualificados · ${companyLabel}`}
          aria-label={`Envios de qualificados, ${issues.length} pendências`}
        >
          <AlertTriangle
            className={issues.length || inbox.isError ? "h-4 w-4 text-amber-600" : "h-4 w-4"}
          />
          {(issues.length > 0 || inbox.isError) && (
            <span className="absolute top-0 right-0 rounded-full bg-destructive px-1 text-[10px] text-white">
              {inbox.isError ? "!" : issues.length}
            </span>
          )}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-xl">
        <DialogTitle>Qualificados sem confirmação no CRM</DialogTitle>
        <DialogDescription>
          Falhas atualizadas a cada minuto. Conferência diária às 8h de Brasília.
        </DialogDescription>
        <div role="group" aria-label="Empresas" className="flex flex-wrap gap-2">
          {[false, true].map((global) => (
            <Button
              key={String(global)}
              variant={showAll === global ? "default" : "outline"}
              aria-pressed={showAll === global}
              size="sm"
              className="max-w-full"
              onClick={() => {
                setSelected(null);
                setFilter("");
                setShowAll(global);
              }}
            >
              <span className="truncate">{global ? "Todas as empresas" : companyLabel}</span>
              {!inbox.isPending && !inbox.isError && (
                <span>({global ? allIssues.length : issues.length})</span>
              )}
            </Button>
          ))}
        </div>
        <Input
          aria-label="Filtrar pendências"
          placeholder="Empresa, nome, ID ou motivo"
          value={filter}
          onChange={(e) => {
            setFilter(e.target.value);
            setSelected(null);
          }}
        />
        {inbox.isError ? (
          <Button variant="outline" onClick={() => inbox.refetch()}>
            Falha na consulta. Tentar novamente
          </Button>
        ) : inbox.isPending ? (
          <p>Consultando…</p>
        ) : (
          <div className="max-h-[55dvh] overflow-y-auto divide-y text-sm">
            {!visible.length && (
              <p className="py-5 text-muted-foreground">Nenhuma pendência encontrada.</p>
            )}
            {visible.map((i) => (
              <div key={i.lead_id} className="py-3 space-y-1">
                <div className="text-xs text-muted-foreground">
                  {i.company_name} ·{" "}
                  {new Date(i.occurred_at).toLocaleString("pt-BR", {
                    timeZone: "America/Sao_Paulo",
                  })}
                </div>
                <p className="font-semibold">
                  #{i.lead_id} · {i.lead_name || "Sem nome"}
                </p>
                <p>{i.reason}</p>
                {i.can_retry && i.job_id ? (
                  selected === i.job_id ? (
                    <div className="rounded-md bg-muted p-3 space-y-2">
                      <p>
                        Confira se o lead já existe no CRM. Esta ação agenda uma tentativa para #
                        {i.lead_id} da empresa {i.company_name}, sem aviso ao grupo.
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          size="sm"
                          disabled={retry.isPending}
                          onClick={() => retry.mutate(i.job_id!)}
                        >
                          Confirmar envio ao CRM
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={retry.isPending}
                          onClick={() => setSelected(null)}
                        >
                          Cancelar
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={retry.isPending}
                      onClick={() => setSelected(i.job_id)}
                    >
                      Recuperar sem avisar o grupo
                    </Button>
                  )
                ) : (
                  <p className="text-xs text-muted-foreground">Requer revisão manual</p>
                )}
              </div>
            ))}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
