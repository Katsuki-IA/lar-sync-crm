import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useActiveEmpresa } from "@/hooks/use-active-empresa";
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
  can_alert: boolean;
  review_hint: string | null;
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
  const [selected, setSelected] = useState<{ id: string; notify: boolean } | null>(null);
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const { empresas, setActiveEmpresaId } = useActiveEmpresa();
  function openLead(issue: Issue) {
    if (!empresas.some((e) => e.id === issue.company_id)) {
      toast.error("Empresa indisponível para o seu perfil.");
      return;
    }
    setSelected(null);
    setOpen(false);
    if (company.id !== issue.company_id) setActiveEmpresaId(issue.company_id);
    void navigate({ to: "/leads/$id", params: { id: String(issue.lead_id) } });
  }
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
    mutationFn: async ({ id, notify }: { id: string; notify: boolean }) => {
      const { error } = await supabase.rpc(
        notify ? "hub_recover_qualification_with_alert" : "hub_recover_qualification_silently",
        { p_job: id },
      );
      if (error) throw error;
    },
    onSuccess: (_, { notify }) => {
      toast.success(
        notify
          ? "Envio solicitado. O aviso ao grupo depende da confirmação do CRM."
          : "Envio agendado para o CRM sem alerta no grupo.",
      );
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
      open={open}
      onOpenChange={(value) => {
        setOpen(value);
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
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold">
                    #{i.lead_id} · {i.lead_name || "Sem nome"}
                  </p>
                  <Button
                    size="sm"
                    variant="link"
                    className="h-auto p-0"
                    onClick={() => openLead(i)}
                  >
                    Abrir lead
                  </Button>
                </div>
                <p>{i.reason}</p>
                {i.can_retry && i.job_id ? (
                  selected?.id === i.job_id && (!selected.notify || i.can_alert) ? (
                    <div className="rounded-md bg-muted p-3 space-y-2">
                      <p>
                        Confira se o lead já existe no CRM. Esta ação agenda uma tentativa para #
                        {i.lead_id} da empresa {i.company_name}.{" "}
                        <strong>
                          {selected.notify
                            ? "Após a confirmação do CRM, o grupo da empresa receberá o alerta de qualificação."
                            : "O grupo não será avisado."}
                        </strong>
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          size="sm"
                          disabled={retry.isPending}
                          onClick={() => retry.mutate(selected)}
                        >
                          {selected.notify
                            ? "Confirmar CRM e aviso ao grupo"
                            : "Confirmar envio só ao CRM"}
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
                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={retry.isPending}
                        onClick={() => setSelected({ id: i.job_id!, notify: false })}
                      >
                        Recuperar sem avisar o grupo
                      </Button>
                      {i.can_alert && (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={retry.isPending}
                          onClick={() => setSelected({ id: i.job_id!, notify: true })}
                        >
                          Recuperar e avisar o grupo
                        </Button>
                      )}
                    </div>
                  )
                ) : (
                  <p className="text-xs text-muted-foreground">
                    Requer revisão manual.{" "}
                    {i.review_hint || "Abra o lead e confira o histórico e o CRM antes de enviar."}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
