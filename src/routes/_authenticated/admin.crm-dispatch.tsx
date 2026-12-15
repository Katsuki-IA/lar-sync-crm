import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";

import {
  listCrmDispatchEmpresas,
  getCrmDispatchSettings,
  saveCrmDispatchSettings,
} from "@/lib/admin.functions";
import { Card } from "@/components/ui/card";
import { CommercialSettings } from "@/hml/commercial-settings";
import { useCompanyModules } from "@/hml/modules";
import { commercialSettings } from "@/lib/commercial-settings.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NegotiationSettings } from "@/components/negotiation-settings";
import { KommoProjectSettings } from "@/components/kommo-project-settings";
import { useActiveEmpresa } from "@/hooks/use-active-empresa";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export const Route = createFileRoute("/_authenticated/admin/crm-dispatch")({
  component: AdminCrmDispatchPage,
});

type Empresa = {
  id: number;
  nome: string | null;
  default_crm: string | null;
};

type StageOption = {
  id: number;
  nome: string;
  ordem: number;
};

type EmpreendimentoOption = {
  id: number;
  nome: string | null;
};

type ExternalStageOverride = {
  external_stage_blocked_send_id: string;
  external_stage_qualified_id: string;
  external_stage_unqualified_id: string;
  external_stage_visit_scheduled_id: string;
  external_stage_lost_id: string;
  external_stage_without_whatsapp_id: string;
  cv_distribution_queue_without_whatsapp_id: string;
  cv_distribution_queue_blocked_send_id: string;
};

const EMPTY_VALUE = "__none__";
const WITHOUT_CONTACT_STAGE_NAMES = new Set([
  "Follow Up 1",
  "Follow Up 2",
  "Follow Up 3",
  "Follow Up 4",
]);

function AdminCrmDispatchPage() {
  const qc = useQueryClient();
  const { activeEmpresaId } = useActiveEmpresa();
  const listCrmDispatchEmpresasFn = useServerFn(listCrmDispatchEmpresas);
  const getSettingsFn = useServerFn(getCrmDispatchSettings);
  const saveSettingsFn = useServerFn(saveCrmDispatchSettings);
  const readCommercialSettings = useServerFn(commercialSettings);

  const [selectedCompanyId, setSelectedCompanyId] = useState("");
  const selectedModules = useCompanyModules(selectedCompanyId ? Number(selectedCompanyId) : null);
  const hasInternalCrmModule = selectedModules.data?.crm === true;
  const internalConfig = useQuery({
    queryKey: ["commercial-settings", Number(selectedCompanyId)],
    enabled: !!selectedCompanyId && hasInternalCrmModule,
    queryFn: () =>
      readCommercialSettings({ data: { action: "read", companyId: Number(selectedCompanyId) } }),
  });
  const usesInternalCrm =
    hasInternalCrmModule && (internalConfig.data as { settings?: { enabled?: boolean } } | undefined)?.settings?.enabled ===
    true;
  const [withoutContactStageId, setWithoutContactStageId] = useState<string>(EMPTY_VALUE);
  const [withContactStageId, setWithContactStageId] = useState<string>(EMPTY_VALUE);
  const [dispatchDelayMinutes, setDispatchDelayMinutes] = useState("60");
  const [sendWhenQualified, setSendWhenQualified] = useState(false);
  const [continueQualifiedAttendance, setContinueQualifiedAttendance] = useState(false);
  const [qualificationWaitHours, setQualificationWaitHours] = useState("24");
  const [followupQueueId, setFollowupQueueId] = useState("");
  const [visitQueueId, setVisitQueueId] = useState("");
  const [continueFollowupAI, setContinueFollowupAI] = useState(true);
  const [continueCadence, setContinueCadence] = useState(false);
  const [qualifiedQueueId, setQualifiedQueueId] = useState("");
  const [blockedSendExternalStageId, setBlockedSendExternalStageId] = useState("");
  const [qualifiedExternalStageId, setQualifiedExternalStageId] = useState("");
  const [unqualifiedExternalStageId, setUnqualifiedExternalStageId] = useState("");
  const [visitScheduledExternalStageId, setVisitScheduledExternalStageId] = useState("");
  const [lostExternalStageId, setLostExternalStageId] = useState("");
  const [withoutWhatsappExternalStageId, setWithoutWhatsappExternalStageId] = useState("");
  const [withoutWhatsappQueueId, setWithoutWhatsappQueueId] = useState("");
  const [blockedSendQueueId, setBlockedSendQueueId] = useState("");
  const [stageOverrides, setStageOverrides] = useState<Record<number, ExternalStageOverride>>({});

  const { data: companies = [], isLoading: companiesLoading } = useQuery({
    queryKey: ["admin_crm_dispatch_empresas"],
    queryFn: () => listCrmDispatchEmpresasFn(),
  });

  useEffect(() => {
    if (!selectedCompanyId && companies.length > 0) {
      const activeCompany = companies.find((company: Empresa) => company.id === activeEmpresaId);
      setSelectedCompanyId(String((activeCompany ?? companies[0]).id));
    }
  }, [companies, selectedCompanyId, activeEmpresaId]);

  const { data: configData, isLoading: configLoading } = useQuery({
    queryKey: ["admin_crm_dispatch_settings", selectedCompanyId],
    enabled: !!selectedCompanyId,
    queryFn: () => getSettingsFn({ data: { id_empresa: Number(selectedCompanyId) } }),
  });

  useEffect(() => {
    if (!configData) return;
    setWithoutContactStageId(
      configData.settings.stage_without_contact_id != null
        ? String(configData.settings.stage_without_contact_id)
        : EMPTY_VALUE,
    );
    setWithContactStageId(
      configData.settings.stage_with_contact_id != null
        ? String(configData.settings.stage_with_contact_id)
        : EMPTY_VALUE,
    );
    setDispatchDelayMinutes(String(configData.settings.dispatch_delay_minutes ?? 60));
    setSendWhenQualified(configData.settings.send_when_qualified ?? false);
    setContinueQualifiedAttendance(
      configData.settings.continue_ai_after_qualified_dispatch ?? false,
    );
    setQualificationWaitHours(String(configData.settings.qualification_wait_hours ?? 24));
    setFollowupQueueId(configData.settings.cv_distribution_queue_followup_id ?? "");
    setVisitQueueId(configData.settings.cv_distribution_queue_visit_id ?? "");
    setContinueFollowupAI(configData.settings.continue_ai_after_followup_dispatch ?? true);
    setContinueCadence(configData.settings.continue_cadence_after_followup_dispatch ?? false);
    setQualifiedQueueId(configData.settings.cv_distribution_queue_qualified_id ?? "");
    setBlockedSendExternalStageId(configData.settings.external_stage_blocked_send_id ?? "");
    setQualifiedExternalStageId(configData.settings.external_stage_qualified_id ?? "");
    setUnqualifiedExternalStageId(configData.settings.external_stage_unqualified_id ?? "");
    setVisitScheduledExternalStageId(configData.settings.external_stage_visit_scheduled_id ?? "");
    setLostExternalStageId(configData.settings.external_stage_lost_id ?? "");
    setWithoutWhatsappExternalStageId(configData.settings.external_stage_without_whatsapp_id ?? "");
    setWithoutWhatsappQueueId(configData.settings.cv_distribution_queue_without_whatsapp_id ?? "");
    setBlockedSendQueueId(configData.settings.cv_distribution_queue_blocked_send_id ?? "");
    setStageOverrides(
      Object.fromEntries(
        (configData.stage_overrides ?? []).map((override: any) => [
          Number(override.id_empreendimento),
          {
            external_stage_blocked_send_id: override.external_stage_blocked_send_id ?? "",
            external_stage_qualified_id: override.external_stage_qualified_id ?? "",
            external_stage_unqualified_id: override.external_stage_unqualified_id ?? "",
            external_stage_visit_scheduled_id: override.external_stage_visit_scheduled_id ?? "",
            external_stage_lost_id: override.external_stage_lost_id ?? "",
            external_stage_without_whatsapp_id: override.external_stage_without_whatsapp_id ?? "",
            cv_distribution_queue_without_whatsapp_id:
              override.cv_distribution_queue_without_whatsapp_id ?? "",
            cv_distribution_queue_blocked_send_id:
              override.cv_distribution_queue_blocked_send_id ?? "",
          },
        ]),
      ),
    );
  }, [configData]);

  const updateStageOverride = (
    idEmpreendimento: number,
    field: keyof ExternalStageOverride,
    value: string,
  ) => {
    const emptyOverride: ExternalStageOverride = {
      external_stage_blocked_send_id: "",
      external_stage_qualified_id: "",
      external_stage_unqualified_id: "",
      external_stage_visit_scheduled_id: "",
      external_stage_lost_id: "",
      external_stage_without_whatsapp_id: "",
      cv_distribution_queue_without_whatsapp_id: "",
      cv_distribution_queue_blocked_send_id: "",
    };
    setStageOverrides((current) => ({
      ...current,
      [idEmpreendimento]: {
        ...emptyOverride,
        ...current[idEmpreendimento],
        [field]: value,
      },
    }));
  };

  const selectedCompany = useMemo(
    () => companies.find((company: Empresa) => String(company.id) === selectedCompanyId) ?? null,
    [companies, selectedCompanyId],
  );

  const isCvCrm = ["cv", "cv_crm"].includes(
    selectedCompany?.default_crm?.trim().toLowerCase() ?? "",
  );
  const supportsContinuedAttendance = ["kommo", "kommo_crm"].includes(
    selectedCompany?.default_crm?.trim().toLowerCase() ?? "",
  );

  const saveMutation = useMutation({
    mutationFn: async () =>
      saveSettingsFn({
        data: {
          id_empresa: Number(selectedCompanyId),
          stage_without_contact_id:
            withoutContactStageId === EMPTY_VALUE ? null : Number(withoutContactStageId),
          stage_with_contact_id:
            withContactStageId === EMPTY_VALUE ? null : Number(withContactStageId),
          dispatch_delay_minutes: Number(dispatchDelayMinutes),
          send_when_qualified: sendWhenQualified,
          continue_ai_after_qualified_dispatch: continueQualifiedAttendance,
          qualification_wait_hours: Number(qualificationWaitHours),
          cv_distribution_queue_followup_id: followupQueueId.trim() || null,
          cv_distribution_queue_visit_id: visitQueueId.trim() || null,
          continue_ai_after_followup_dispatch: continueFollowupAI,
          continue_cadence_after_followup_dispatch: continueFollowupAI && continueCadence,
          cv_distribution_queue_qualified_id: qualifiedQueueId.trim() || null,
          external_stage_blocked_send_id: blockedSendExternalStageId.trim() || null,
          external_stage_qualified_id: qualifiedExternalStageId.trim() || null,
          external_stage_unqualified_id: unqualifiedExternalStageId.trim() || null,
          external_stage_visit_scheduled_id: visitScheduledExternalStageId.trim() || null,
          external_stage_lost_id: lostExternalStageId.trim() || null,
          external_stage_without_whatsapp_id: withoutWhatsappExternalStageId.trim() || null,
          cv_distribution_queue_without_whatsapp_id: withoutWhatsappQueueId.trim() || null,
          cv_distribution_queue_blocked_send_id: blockedSendQueueId.trim() || null,
          stage_overrides: ((configData?.empreendimentos ?? []) as EmpreendimentoOption[]).map(
            (project) => {
              const override = stageOverrides[project.id];
              return {
                id_empreendimento: project.id,
                external_stage_blocked_send_id:
                  override?.external_stage_blocked_send_id.trim() || null,
                external_stage_qualified_id: override?.external_stage_qualified_id.trim() || null,
                external_stage_unqualified_id:
                  override?.external_stage_unqualified_id.trim() || null,
                external_stage_visit_scheduled_id:
                  override?.external_stage_visit_scheduled_id.trim() || null,
                external_stage_lost_id: override?.external_stage_lost_id.trim() || null,
                external_stage_without_whatsapp_id:
                  override?.external_stage_without_whatsapp_id.trim() || null,
                cv_distribution_queue_without_whatsapp_id:
                  override?.cv_distribution_queue_without_whatsapp_id.trim() || null,
                cv_distribution_queue_blocked_send_id:
                  override?.cv_distribution_queue_blocked_send_id.trim() || null,
              };
            },
          ),
        },
      }),
    onSuccess: async () => {
      toast.success("Configuração de envio ao CRM salva");
      await qc.invalidateQueries({ queryKey: ["admin_crm_dispatch_settings", selectedCompanyId] });
    },
    onError: (error: any) => {
      toast.error(error?.message ?? "Falha ao salvar configuração");
    },
  });

  const stages = (configData?.stages ?? []) as StageOption[];
  const empreendimentos = (configData?.empreendimentos ?? []) as EmpreendimentoOption[];
  const withoutContactStages = stages.filter((stage) =>
    WITHOUT_CONTACT_STAGE_NAMES.has(stage.nome),
  );
  const isLoading = companiesLoading || (!!selectedCompanyId && configLoading);
  const parsedDispatchDelayMinutes = Number(dispatchDelayMinutes);
  const qualificationWaitIsValid =
    Number.isInteger(Number(qualificationWaitHours)) &&
    Number(qualificationWaitHours) >= 1 &&
    Number(qualificationWaitHours) <= 168;
  const dispatchDelayIsValid =
    Number.isInteger(parsedDispatchDelayMinutes) &&
    parsedDispatchDelayMinutes >= 0 &&
    parsedDispatchDelayMinutes <= 10080;

  return (
    <Card className="p-4 space-y-5">
      <div className="space-y-1">
        <h2 className="text-lg font-medium">Envio ao CRM</h2>
        <p className="text-sm text-muted-foreground">
          Defina em qual etapa o lead passa a ficar elegível para envio ao CRM externo da empresa.
          Selecione a empresa e abra a seção que deseja configurar.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-[320px_1fr] md:items-start">
        <div className="space-y-1.5">
          <Label htmlFor="dispatch-company">Empresa</Label>
          <Select value={selectedCompanyId} onValueChange={setSelectedCompanyId}>
            <SelectTrigger id="dispatch-company" className="bg-white">
              <SelectValue placeholder="Selecionar empresa" />
            </SelectTrigger>
            <SelectContent>
              {companies.map((company: Empresa) => (
                <SelectItem key={company.id} value={String(company.id)}>
                  {company.nome ?? `Empresa ${company.id}`}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {!selectedCompany && (
          <div className="rounded-lg border border-border bg-muted/20 p-3 text-sm text-muted-foreground">
            Selecione uma empresa para configurar.
          </div>
        )}
      </div>

      {selectedCompanyId && selectedModules.isError && (
        <p role="alert">
          Não foi possível verificar os módulos desta empresa. As regras de envio ao CRM externo estão abaixo.{" "}
          <Button onClick={() => selectedModules.refetch()}>Tentar novamente</Button>
        </p>
      )}
      {selectedCompanyId && hasInternalCrmModule && (
        <CommercialSettings
          key={`internal-${selectedCompanyId}`}
          companyId={Number(selectedCompanyId)}
          destinationOnly
        />
      )}
      {selectedCompanyId && (
        <details className="rounded-lg border p-4" key={selectedCompanyId}>
          <summary className="cursor-pointer font-medium">
            Venda e locação por empreendimento
          </summary>
          <div className="mt-4">
            <NegotiationSettings companyId={Number(selectedCompanyId)} />
          </div>
        </details>
      )}

      {selectedCompanyId &&
        ["kommo", "kommo_crm"].includes(
          selectedCompany?.default_crm?.trim().toLowerCase() ?? "",
        ) && (
          <details className="rounded-lg border p-4" key={`kommo-${selectedCompanyId}`}>
            <summary className="cursor-pointer font-medium">
              Identificação do empreendimento no Kommo
            </summary>
            <div className="mt-4">
              <KommoProjectSettings companyId={Number(selectedCompanyId)} />
            </div>
          </details>
        )}

      <details className="rounded-lg border p-4">
        <summary className="cursor-pointer font-medium">
          Lead sem contato e lead com contato
        </summary>
        <div className="mt-4">
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="space-y-2 rounded-lg border border-border p-4">
              <div className="space-y-1">
                <h3 className="font-medium">Lead sem contato</h3>
                <p className="text-sm text-muted-foreground">
                  Escolha a etapa em que um lead sem interação registrada deve ser considerado
                  pronto para envio ao CRM.
                </p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="without-contact-stage">Etapa de envio</Label>
                <Select
                  value={withoutContactStageId}
                  onValueChange={setWithoutContactStageId}
                  disabled={isLoading}
                >
                  <SelectTrigger id="without-contact-stage" className="bg-white">
                    <SelectValue placeholder="Selecionar etapa" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={EMPTY_VALUE}>Não configurado</SelectItem>
                    {withoutContactStages.map((stage) => (
                      <SelectItem key={stage.id} value={String(stage.id)}>
                        {stage.nome} (ID #{stage.id})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2 rounded-lg border border-border p-4">
              <div className="space-y-1">
                <h3 className="font-medium">Lead com contato</h3>
                <p className="text-sm text-muted-foreground">
                  Escolha a etapa em que um lead que já interagiu deve ser considerado pronto para
                  envio ao CRM.
                </p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="with-contact-stage">Etapa de envio</Label>
                <Select
                  value={withContactStageId}
                  onValueChange={setWithContactStageId}
                  disabled={isLoading}
                >
                  <SelectTrigger id="with-contact-stage" className="bg-white">
                    <SelectValue placeholder="Selecionar etapa" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={EMPTY_VALUE}>Não configurado</SelectItem>
                    {stages.map((stage) => (
                      <SelectItem key={stage.id} value={String(stage.id)}>
                        {stage.nome} (ID #{stage.id})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
        </div>
      </details>

      <details className="rounded-lg border p-4">
        <summary className="cursor-pointer font-medium">Atendimento após envio por follow-up</summary>
        <div className="mt-4 space-y-4">
          <p className="text-sm text-muted-foreground">
            Estas opções valem quando o CRM externo confirma o envio do lead por uma etapa de
            follow-up. A ação de pós-cadência mantém a prioridade na última etapa, quando aplicável.
          </p>
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <Label htmlFor="continue-followup">Responder novas mensagens com a IA</Label>
              <p className="text-sm text-muted-foreground">
                A IA pode responder se o lead voltar a escrever. Ao desligar, o atendimento
                automático e os próximos follow-ups são encerrados após o envio.
              </p>
            </div>
            <Switch
              id="continue-followup"
              checked={continueFollowupAI}
              onCheckedChange={(enabled) => {
                setContinueFollowupAI(enabled);
                if (!enabled) setContinueCadence(false);
              }}
              disabled={isLoading}
            />
          </div>
          <div className="flex items-start justify-between gap-4 border-t pt-4">
            <div className="space-y-1">
              <Label htmlFor="continue-cadence">Enviar os próximos follow-ups</Label>
              <p className="text-sm text-muted-foreground">
                Desligado por padrão. Se o envio ao CRM ocorrer no Follow Up 1, a cadência
                termina ali. Ligue para manter os próximos lembretes da sequência.
              </p>
            </div>
            <Switch
              id="continue-cadence"
              checked={continueFollowupAI && continueCadence}
              onCheckedChange={setContinueCadence}
              disabled={isLoading || !continueFollowupAI}
            />
          </div>
        </div>
      </details>

      <details className="rounded-lg border p-4">
        <summary className="cursor-pointer font-medium">Envio quando qualificado</summary>
        <div className="mt-4">
          <div className="flex items-start justify-between gap-4 rounded-lg border border-border p-4">
            <div className="space-y-1">
              <Label htmlFor="send-when-qualified">Enviar ao CRM quando qualificado</Label>
              <p className="text-sm text-muted-foreground">
                Envia o lead após o prazo abaixo como Qualificado, além das regras de follow-up e
                visita. A qualificação é conferida novamente antes do envio. O alerta ao grupo vem
                após a confirmação do CRM. Leads já enviados não são cadastrados novamente. Ativar
                não envia leads antigos.
              </p>
            </div>
            <Switch
              id="send-when-qualified"
              checked={sendWhenQualified}
              onCheckedChange={setSendWhenQualified}
              disabled={isLoading}
            />
          </div>
          <div className="mt-4 flex items-start justify-between gap-4 rounded-lg border p-4">
            <div className="space-y-1">
              <Label htmlFor="continue-qualified-attendance">
                Manter IA e follow-ups após envio automático de qualificado
              </Label>
              <p className="text-sm text-muted-foreground">
                Mantém o atendimento e a cadência atual, sem reiniciar follows. Vale apenas para
                próximos envios automáticos por qualificação. Assumir a conversa no Hub continua
                interrompendo a IA e os follows. Pedidos de corretor e visitas mantêm suas regras. O
                atendimento realizado somente no CRM externo não pausa a IA. Disponível nesta etapa
                para empresas do Hub com CRM externo Kommo.
              </p>
            </div>
            <Switch
              id="continue-qualified-attendance"
              checked={continueQualifiedAttendance}
              onCheckedChange={setContinueQualifiedAttendance}
              disabled={isLoading || !supportsContinuedAttendance}
            />
          </div>
          <div className="mt-4 max-w-md space-y-2">
            <Label htmlFor="qualification-wait-hours">Espera do lead qualificado (horas)</Label>
            <Input
              id="qualification-wait-hours"
              type="number"
              min={1}
              max={168}
              step={1}
              value={qualificationWaitHours}
              disabled={isLoading}
              onChange={(event) => setQualificationWaitHours(event.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              Padrão: 24 horas. Vale somente para o envio automático de qualificados e o alerta no
              grupo. Solicitação de atendimento pelo corretor continua imediata. Alterar o prazo
              recalcula os envios pendentes desde a qualificação original.
            </p>
            {!qualificationWaitIsValid && (
              <p className="text-xs text-destructive">
                Informe um número inteiro entre 1 e 168 horas.
              </p>
            )}
          </div>
        </div>
      </details>

      <details className="rounded-lg border p-4">
        <summary className="cursor-pointer font-medium">Tempo para envio ao CRM externo</summary>
        <div className="mt-4">
          <div className="rounded-lg border border-border p-4">
            <div className="max-w-md space-y-2">
              <div className="space-y-1">
                <p className="text-sm text-muted-foreground">
                  Define quantos minutos o sistema aguarda após o gatilho dos follow-ups antes de
                  enviar o lead. Use 0 para envio imediato. O padrão é 60 minutos.
                </p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="dispatch-delay-minutes">Tempo de espera (minutos)</Label>
                <Input
                  id="dispatch-delay-minutes"
                  type="number"
                  min={0}
                  max={10080}
                  step={1}
                  value={dispatchDelayMinutes}
                  onChange={(event) => setDispatchDelayMinutes(event.target.value)}
                  disabled={isLoading}
                />
                {!dispatchDelayIsValid ? (
                  <p className="text-xs text-destructive">
                    Informe um número inteiro entre 0 e 10.080 minutos.
                  </p>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      </details>

      <div className="space-y-5">
        {!usesInternalCrm && (
          <details className="rounded-lg border p-4">
            <summary className="cursor-pointer font-medium">Etapas padrão do CRM externo</summary>
            <div className="mt-4 space-y-4">
              <div className="space-y-1">
                <p className="text-sm text-muted-foreground">
                  Configure os IDs externos usados em cada situação; campos vazios usam o ID Não
                  qualificado como fallback.
                </p>
              </div>

              <div className="grid gap-4 lg:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="external-stage-unqualified">ID Não qualificado</Label>
                  <Input
                    id="external-stage-unqualified"
                    value={unqualifiedExternalStageId}
                    onChange={(event) => setUnqualifiedExternalStageId(event.target.value)}
                    placeholder="Ex.: 23456"
                    disabled={isLoading}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="external-stage-qualified">ID Qualificado</Label>
                  <Input
                    id="external-stage-qualified"
                    value={qualifiedExternalStageId}
                    onChange={(event) => setQualifiedExternalStageId(event.target.value)}
                    placeholder="Ex.: 34567"
                    disabled={isLoading}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="external-stage-visit">ID Visita agendada</Label>
                  <Input
                    id="external-stage-visit"
                    value={visitScheduledExternalStageId}
                    onChange={(event) => setVisitScheduledExternalStageId(event.target.value)}
                    placeholder="Ex.: 67890"
                    disabled={isLoading}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="external-stage-lost">ID Perdido</Label>
                  <Input
                    id="external-stage-lost"
                    value={lostExternalStageId}
                    onChange={(event) => setLostExternalStageId(event.target.value)}
                    placeholder="Ex.: 99999"
                    disabled={isLoading}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="external-stage-without-whatsapp">ID Sem WhatsApp</Label>
                  <Input
                    id="external-stage-without-whatsapp"
                    value={withoutWhatsappExternalStageId}
                    onChange={(event) => setWithoutWhatsappExternalStageId(event.target.value)}
                    placeholder="Ex.: 88888"
                    disabled={isLoading}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="external-stage-blocked-send">ID Bloqueio Envio</Label>
                  <Input
                    id="external-stage-blocked-send"
                    value={blockedSendExternalStageId}
                    onChange={(event) => setBlockedSendExternalStageId(event.target.value)}
                    placeholder="Ex.: 12345"
                    disabled={isLoading}
                  />
                </div>
              </div>
            </div>
          </details>
        )}

        {isCvCrm && !usesInternalCrm && (
          <details className="rounded-lg border p-4">
            <summary className="cursor-pointer font-medium">Filas de distribuição do CV</summary>
            <div className="mt-4">
              <div className="space-y-4 border-t border-dashed pt-4">
                <div className="space-y-1">
                  <p className="text-sm text-muted-foreground">
                    Opcional. Quando preenchido, o lead também é encaminhado à fila do CV após o
                    evento correspondente. Campos vazios deixam a distribuição a cargo do CV.
                  </p>
                </div>

                <div className="grid gap-4 lg:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="cv-queue-without-whatsapp">ID da fila — Sem WhatsApp</Label>
                    <Input
                      id="cv-queue-without-whatsapp"
                      value={withoutWhatsappQueueId}
                      onChange={(event) => setWithoutWhatsappQueueId(event.target.value)}
                      placeholder="Ex.: 12345"
                      disabled={isLoading}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="cv-queue-blocked-send">ID da fila — Bloqueio IA</Label>
                    <Input
                      id="cv-queue-blocked-send"
                      value={blockedSendQueueId}
                      onChange={(event) => setBlockedSendQueueId(event.target.value)}
                      placeholder="Ex.: 12345"
                      disabled={isLoading}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="cv-queue-followup">ID da fila — Follow-up</Label>
                    <Input id="cv-queue-followup" inputMode="numeric" maxLength={15}
                      value={followupQueueId} disabled={isLoading} placeholder="Opcional"
                      onChange={(event) => setFollowupQueueId(event.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="cv-queue-visit">ID da fila — Visita agendada</Label>
                    <Input id="cv-queue-visit" inputMode="numeric" maxLength={15}
                      value={visitQueueId} disabled={isLoading} placeholder="Opcional"
                      onChange={(event) => setVisitQueueId(event.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="cv-queue-qualified">ID da fila — Qualificado</Label>
                    <Input
                      id="cv-queue-qualified"
                      value={qualifiedQueueId}
                      onChange={(event) => setQualifiedQueueId(event.target.value)}
                      placeholder="Ex.: 12345"
                      disabled={isLoading}
                    />
                    <p className="text-xs text-muted-foreground">
                      Usada no envio por qualificação quando o CRM externo é CV. Vazio envia ao CRM
                      sem distribuição automática.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </details>
        )}

        {!usesInternalCrm && (
          <details className="rounded-lg border p-4">
            <summary className="cursor-pointer font-medium">
              Etapas do CRM externo por empreendimento
            </summary>
            <div className="mt-4">
              <div className="space-y-4 border-t border-dashed pt-4">
                <div className="space-y-1">
                  <p className="text-sm text-muted-foreground">
                    Opcional. Preencha somente quando esse empreendimento usar IDs diferentes no CRM
                    externo. Campos vazios mantêm o padrão da empresa acima.
                  </p>
                </div>

                {empreendimentos.length ? (
                  <div className="space-y-3">
                    {empreendimentos.map((project) => {
                      const override = stageOverrides[project.id];
                      return (
                        <div
                          key={project.id}
                          className="space-y-3 rounded-lg border border-border p-4"
                        >
                          <h4 className="font-medium">
                            {project.nome ?? `Empreendimento ${project.id}`}
                          </h4>
                          <div className="grid gap-4 lg:grid-cols-2">
                            <div className="space-y-1.5">
                              <Label htmlFor={`project-${project.id}-unqualified`}>
                                ID: Não qualificado
                              </Label>
                              <Input
                                id={`project-${project.id}-unqualified`}
                                value={override?.external_stage_unqualified_id ?? ""}
                                onChange={(event) =>
                                  updateStageOverride(
                                    project.id,
                                    "external_stage_unqualified_id",
                                    event.target.value,
                                  )
                                }
                                placeholder={unqualifiedExternalStageId || "Usar padrão da empresa"}
                                disabled={isLoading}
                              />
                            </div>
                            <div className="space-y-1.5">
                              <Label htmlFor={`project-${project.id}-qualified`}>
                                ID: Qualificado
                              </Label>
                              <Input
                                id={`project-${project.id}-qualified`}
                                value={override?.external_stage_qualified_id ?? ""}
                                onChange={(event) =>
                                  updateStageOverride(
                                    project.id,
                                    "external_stage_qualified_id",
                                    event.target.value,
                                  )
                                }
                                placeholder={qualifiedExternalStageId || "Usar padrão da empresa"}
                                disabled={isLoading}
                              />
                            </div>
                            <div className="space-y-1.5">
                              <Label htmlFor={`project-${project.id}-visit`}>
                                ID: Visita agendada
                              </Label>
                              <Input
                                id={`project-${project.id}-visit`}
                                value={override?.external_stage_visit_scheduled_id ?? ""}
                                onChange={(event) =>
                                  updateStageOverride(
                                    project.id,
                                    "external_stage_visit_scheduled_id",
                                    event.target.value,
                                  )
                                }
                                placeholder={
                                  visitScheduledExternalStageId || "Usar padrão da empresa"
                                }
                                disabled={isLoading}
                              />
                            </div>
                            <div className="space-y-1.5">
                              <Label htmlFor={`project-${project.id}-lost`}>ID: Perdido</Label>
                              <Input
                                id={`project-${project.id}-lost`}
                                value={override?.external_stage_lost_id ?? ""}
                                onChange={(event) =>
                                  updateStageOverride(
                                    project.id,
                                    "external_stage_lost_id",
                                    event.target.value,
                                  )
                                }
                                placeholder={lostExternalStageId || "Usar padrão da empresa"}
                                disabled={isLoading}
                              />
                            </div>
                            <div className="space-y-1.5">
                              <Label htmlFor={`project-${project.id}-without-whatsapp`}>
                                ID: Sem WhatsApp
                              </Label>
                              <Input
                                id={`project-${project.id}-without-whatsapp`}
                                value={override?.external_stage_without_whatsapp_id ?? ""}
                                onChange={(event) =>
                                  updateStageOverride(
                                    project.id,
                                    "external_stage_without_whatsapp_id",
                                    event.target.value,
                                  )
                                }
                                placeholder={
                                  withoutWhatsappExternalStageId || "Usar padrão da empresa"
                                }
                                disabled={isLoading}
                              />
                            </div>
                            <div className="space-y-1.5">
                              <Label htmlFor={`project-${project.id}-blocked-send`}>
                                ID: Bloqueio Envio
                              </Label>
                              <Input
                                id={`project-${project.id}-blocked-send`}
                                value={override?.external_stage_blocked_send_id ?? ""}
                                onChange={(event) =>
                                  updateStageOverride(
                                    project.id,
                                    "external_stage_blocked_send_id",
                                    event.target.value,
                                  )
                                }
                                placeholder={blockedSendExternalStageId || "Usar padrão da empresa"}
                                disabled={isLoading}
                              />
                            </div>
                            {isCvCrm && (
                              <>
                                <div className="space-y-1.5">
                                  <Label htmlFor={`project-${project.id}-queue-without-whatsapp`}>
                                    Fila CV: Sem WhatsApp
                                  </Label>
                                  <Input
                                    id={`project-${project.id}-queue-without-whatsapp`}
                                    value={
                                      override?.cv_distribution_queue_without_whatsapp_id ?? ""
                                    }
                                    onChange={(event) =>
                                      updateStageOverride(
                                        project.id,
                                        "cv_distribution_queue_without_whatsapp_id",
                                        event.target.value,
                                      )
                                    }
                                    placeholder={withoutWhatsappQueueId || "Usar padrão da empresa"}
                                    disabled={isLoading}
                                  />
                                </div>
                                <div className="space-y-1.5">
                                  <Label htmlFor={`project-${project.id}-queue-blocked-send`}>
                                    Fila CV: Bloqueio IA
                                  </Label>
                                  <Input
                                    id={`project-${project.id}-queue-blocked-send`}
                                    value={override?.cv_distribution_queue_blocked_send_id ?? ""}
                                    onChange={(event) =>
                                      updateStageOverride(
                                        project.id,
                                        "cv_distribution_queue_blocked_send_id",
                                        event.target.value,
                                      )
                                    }
                                    placeholder={blockedSendQueueId || "Usar padrão da empresa"}
                                    disabled={isLoading}
                                  />
                                </div>
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    Nenhum empreendimento cadastrado para esta empresa.
                  </p>
                )}
              </div>
            </div>
          </details>
        )}
        <div className="flex justify-end">
          <Button
            onClick={() => saveMutation.mutate()}
            disabled={
              !selectedCompanyId ||
              saveMutation.isPending ||
              isLoading ||
              !dispatchDelayIsValid ||
              !qualificationWaitIsValid
            }
          >
            {saveMutation.isPending ? "Salvando..." : "Salvar configuração"}
          </Button>
        </div>
      </div>
    </Card>
  );
}
