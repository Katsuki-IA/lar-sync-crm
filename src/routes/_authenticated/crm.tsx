import { ArPortfolio } from "@/hml/ar-cv";
import { loadFunnels, moveLead, attendanceStage } from "@/hml/unified-stages";
import { useCompanyModules } from "@/hml/modules";
import { availableContacts, loadStagePage, pageSize, type BoardCard } from "@/hml/commercial-board";
import { AttendanceColumn } from "@/components/attendance-column";
import { OpportunityDetail } from "@/components/opportunity-detail";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useQueries, useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  DndContext,
  PointerSensor,
  useSensor,
  useSensors,
  useDraggable,
  useDroppable,
  type DragEndEvent,
} from "@dnd-kit/core";
import { Flame, Plus, UserRound, GripVertical } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { useActiveEmpresa } from "@/hooks/use-active-empresa";
import { useCrmUser } from "@/hooks/use-crm-user";

import {
  db,
  one,
  Notice,
  inputClass,
  actionClass,
  secondaryClass,
  type Funnel,
  type Stage,
  type Opportunity,
  type Contact,
  type Member,
} from "@/hml/modules";

export const Route = createFileRoute("/_authenticated/crm")({
  validateSearch: (search: Record<string, unknown>): { oportunidade?: string } =>
    typeof search.oportunidade === "string" ? { oportunidade: search.oportunidade } : {},
  component: CommercialPage,
});
function CommercialPage() {
  const { activeEmpresaId } = useActiveEmpresa();
  const { oportunidade } = Route.useSearch();
  if (activeEmpresaId && oportunidade)
    return (
      <OpportunityDetail
        key={activeEmpresaId + ":" + oportunidade}
        companyId={activeEmpresaId}
        id={oportunidade}
      />
    );
  return activeEmpresaId ? (
    <>
      {activeEmpresaId === 19 && <ArPortfolio />}
      <CommercialWorkspace key={activeEmpresaId} companyId={activeEmpresaId} />
    </>
  ) : null;
}

function CommercialWorkspace({ companyId }: { companyId: number }) {
  const { data: me } = useCrmUser();
  const qc = useQueryClient();
  const [funnelId, setFunnelId] = useState<number | null>(null);
  const [creating, setCreating] = useState(false);
  const modules = useCompanyModules(companyId);
  const unified = !!(modules.data?.crm && modules.data.atendimento_ia);
  const [selectedView, setView] = useState<string | null>(null);
  const canCreate = me?.role === "manager" || me?.role === "super_admin";
  const view = selectedView ?? (canCreate ? "Vendas" : "Todos");
  const query = useQuery({
    queryKey: ["commercial-workspace", companyId, me?.id, unified],
    enabled: !!modules.data && !!me,
    queryFn: async () => {
      const [catalog, users] = await Promise.all([
        loadFunnels(companyId, unified),
        db
          .from("crm_users")
          .select("id,nome,role,active")
          .eq("id_empresa", companyId)
          .in("role", ["manager", "agent"])
          .order("nome"),
      ]);
      if (users.error) throw users.error;
      return {
        ...catalog,
        members: users.data as Member[],
      };
    },
  });
  const funnels = query.data?.funnels.filter((f) => f.module === "crm") ?? [];
  const activeFunnel =
    funnels.find((f) => f.id === funnelId) ?? funnels.find((f) => f.is_default) ?? funnels[0];
  const iaFunnels = query.data?.funnels.filter((f) => f.module === "ia") ?? [];
  const showAttendance = unified && view !== "Vendas";
  const showSales = !unified || view !== "Atendimento IA";
  const inbox = useQuery({
    queryKey: ["commercial-workspace", companyId, me?.id, "attendance", me?.role],
    enabled: showAttendance && !!me,
    queryFn: () =>
      availableContacts(db, companyId, undefined, me?.role === "agent" ? me.id : undefined),
  });
  const choices = useQuery({
    queryKey: ["commercial-workspace", companyId, me?.id, "choices", activeFunnel?.id],
    enabled: creating && canCreate && !!activeFunnel,
    queryFn: () => availableContacts(db, companyId, activeFunnel!.id),
    gcTime: 0,
  });
  const attendance = showAttendance ? (inbox.data ?? []) : [];
  const iaStages =
    query.data?.stages.filter((s) => iaFunnels.some((f) => f.id === s.id_funnel)) ?? [];
  const leadTargets =
    query.data?.stages.filter(
      (s) =>
        (me?.role === "super_admin" && iaStages.some((a) => a.id === s.id)) ||
        (canCreate && s.id_funnel === activeFunnel?.id),
    ) ?? [];
  const contactsByStage = new Map<number | undefined, Contact[]>();
  for (const contact of unified ? attendance : []) {
    const id = attendanceStage(contact.crm_stage_id, iaFunnels, iaStages)?.id;
    const group = contactsByStage.get(id);
    if (group) group.push(contact);
    else contactsByStage.set(id, [contact]);
  }
  const attendanceColumns: { stage?: Stage; funnelName?: string; contacts: Contact[] }[] =
    iaFunnels.flatMap((f) =>
      iaStages
        .filter((s) => s.id_funnel === f.id)
        .map((stage) => ({
          stage,
          funnelName: f.nome,
          contacts: contactsByStage.get(stage.id) ?? [],
        })),
    );
  if (contactsByStage.has(undefined))
    attendanceColumns.push({ contacts: contactsByStage.get(undefined)! });
  const promote = useMutation({
    mutationFn: async ({ contact, stage }: { contact: Contact; stage: Stage }) => {
      const funnel = query.data?.funnels.find((f) => f.id === stage.id_funnel);
      if (!me || !funnel || !canCreate || (funnel.module === "ia" && me.role !== "super_admin"))
        throw new Error("Movimentação indisponível para seu perfil.");
      await moveLead(
        companyId,
        contact,
        stage,
        funnel,
        me.id,
        attendanceStage(contact.crm_stage_id, query.data!.funnels, query.data!.stages)?.nome,
      );
    },
    onSuccess: () => toast.success("Etapa atualizada"),
    onError: (error: Error) => toast.error(error.message),
    onSettled: () => qc.invalidateQueries(),
  });
  const stages = query.data?.stages.filter((s) => s.id_funnel === activeFunnel?.id) ?? [];
  const [pages, setPages] = useState<Record<number, number>>({});
  const columns = useQueries({
    queries: (showSales ? stages : []).map((stage) => {
      const page = pages[stage.id] ?? 0;
      return {
        queryKey: [
          "commercial-workspace",
          companyId,
          me?.id,
          "column",
          stage.id_funnel,
          stage.id,
          page,
        ],
        queryFn: () => loadStagePage(db, companyId, stage.id_funnel, stage.id, page),
        staleTime: 15000,
      };
    }),
  });
  const total = columns.some((c) => !c.data)
    ? "…"
    : columns.reduce((sum, c) => sum + (c.data?.total ?? 0), 0);
  const move = useMutation({
    mutationFn: async ({ op, stageId }: { op: Opportunity; stageId: number }) => {
      const { data, error } = await db.rpc("hub_move_opportunity", {
        p_id: op.id,
        p_stage_id: stageId,
        p_expected_version: op.version,
      });
      if (error) throw error;
      return one<Opportunity>(data);
    },
    onSuccess: async () => {
      await qc.invalidateQueries();
      toast.success("Etapa comercial atualizada");
    },
    onError: async (e: Error) => {
      toast.error(e.message);
      await qc.invalidateQueries();
    },
  });
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 7 } }));
  const onDragEnd = (event: DragEndEvent) => {
    if (!event.over || move.isPending || promote.isPending) return;
    const contact = attendance.find((c) => "lead-" + c.id === event.active.id);
    if (unified && contact) {
      const stage = query.data?.stages.find((s) => s.id === Number(event.over?.id));
      if (stage && stage.id !== contact.crm_stage_id) promote.mutate({ contact, stage });
      return;
    }
    const op = columns.flatMap((c) => c.data?.cards ?? []).find((o) => o.id === event.active.id);
    const stageId = Number(event.over.id);
    if (op && stageId !== op.stage_id && stages.some((s) => s.id === stageId))
      move.mutate({ op, stageId });
  };
  if (query.isPending) return <p className="p-6">Carregando CRM comercial…</p>;
  if (query.isError)
    return (
      <Notice title="Não foi possível carregar o CRM">
        <p>{query.error.message}</p>
        <button className={secondaryClass} onClick={() => query.refetch()}>
          Tentar novamente
        </button>
      </Notice>
    );
  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="mb-1 text-xs font-semibold uppercase tracking-widest text-primary">
            Operação comercial
          </div>
          <h1 className="text-2xl font-bold">CRM comercial</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {showAttendance && `${inbox.data?.length ?? "…"} leads em atendimento`}
            {showAttendance && showSales && " · "}
            {showSales && `${total} oportunidades neste funil`}
          </p>
        </div>
        <div className="flex gap-3">
          <select
            aria-label="Funil comercial"
            className={inputClass}
            value={activeFunnel?.id ?? ""}
            onChange={(e) => setFunnelId(Number(e.target.value))}
          >
            {funnels.map((f) => (
              <option key={f.id} value={f.id}>
                {f.nome}
              </option>
            ))}
          </select>
          {canCreate && (
            <button
              className={actionClass + " shrink-0 flex items-center gap-2"}
              disabled={!activeFunnel || creating}
              onClick={() => setCreating(true)}
            >
              <Plus size={16} />
              {creating && choices.isPending ? "Carregando contatos…" : "Nova oportunidade"}
            </button>
          )}
        </div>
      </header>
      {unified && (
        <div className="flex flex-wrap gap-2" aria-label="Filtrar quadro">
          {["Vendas", "Atendimento IA", "Todos"].map((v) => (
            <button
              key={v}
              aria-pressed={view === v}
              className={view === v ? actionClass : secondaryClass}
              onClick={() => setView(v)}
            >
              {v}
            </button>
          ))}
          {view === "Atendimento IA" && (
            <Link className={secondaryClass} to="/kanban">
              Detalhes do atendimento
            </Link>
          )}
        </div>
      )}
      {showAttendance && inbox.isError && (
        <button className={secondaryClass} onClick={() => inbox.refetch()}>
          Falha ao carregar atendimento. Tentar novamente
        </button>
      )}
      {!activeFunnel && !unified ? (
        <Notice title="Nenhum funil comercial disponível">
          Solicite a configuração do módulo ao administrador.
        </Notice>
      ) : (
        <DndContext sensors={sensors} onDragEnd={onDragEnd}>
          <div className="flex gap-4 overflow-x-auto pb-5">
            {unified &&
              view !== "Vendas" &&
              attendanceColumns.map(({ stage, funnelName, contacts }) => (
                <AttendanceColumn
                  key={stage?.id ?? "unassigned"}
                  stage={stage}
                  funnelName={funnelName}
                  contacts={contacts}
                  draggable={canCreate && !promote.isPending}
                  targets={leadTargets}
                  funnels={query.data.funnels}
                  onMove={(contact, stage) => promote.mutate({ contact, stage })}
                />
              ))}
            {(!unified || view !== "Atendimento IA") &&
              stages.map((stage, index) => (
                <Column
                  key={stage.id}
                  group={unified ? "Vendas" : undefined}
                  stage={stage}
                  opportunities={columns[index].data?.cards ?? []}
                  total={columns[index].data?.total}
                  failed={columns[index].isError}
                  retry={() => columns[index].refetch()}
                  page={pages[stage.id] ?? 0}
                  setPage={(page) => setPages((prev) => ({ ...prev, [stage.id]: page }))}
                  members={query.data.members}
                  disabled={move.isPending}
                />
              ))}
          </div>
        </DndContext>
      )}
      {creating && choices.isError && (
        <Notice title="Falha ao carregar contatos">
          <button className={secondaryClass} onClick={() => setCreating(false)}>
            Fechar
          </button>
        </Notice>
      )}
      {canCreate && activeFunnel && creating && choices.isSuccess && (
        <NewOpportunity
          key={creating ? "open" : "closed"}
          open={creating}
          onClose={() => setCreating(false)}
          companyId={companyId}
          funnel={activeFunnel}
          contacts={choices.data}
          members={query.data.members}
          defaultAssignee={me?.id_empresa === companyId ? me.id : ""}
        />
      )}

      <p className="text-xs text-muted-foreground">
        Nesta etapa, cada lead tem uma oportunidade por funil. Oportunidades sem responsável podem
        ser distribuídas pelo menu Filas de distribuição.
      </p>
    </div>
  );
}
function Column({
  stage,
  group,
  opportunities,
  total,
  page,
  setPage,
  failed,
  retry,
  members,
  disabled,
}: {
  stage: Stage;
  group?: string;
  opportunities: BoardCard[];
  total?: number;
  page: number;
  setPage: (page: number) => void;
  failed: boolean;
  retry: () => void;
  members: Member[];
  disabled: boolean;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: stage.id });
  return (
    <section
      ref={setNodeRef}
      aria-label={stage.nome}
      className={`w-64 shrink-0 rounded-xl border bg-muted ${isOver ? "ring-2 ring-orange-300" : ""}`}
    >
      {group && <p className="px-4 pt-3 text-xs text-muted-foreground">{group}</p>}
      <header className="flex items-center justify-between border-b p-4">
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          <span className="h-2 w-2 rounded-full" style={{ background: stage.cor }} />
          {stage.nome}
        </h2>
        <span className="rounded-full bg-white px-2 text-xs">{total ?? "…"}</span>
      </header>
      <div className="min-h-52 space-y-3 p-3">
        {(page > 0 || (total ?? 0) > pageSize) && (
          <nav
            aria-label={`Páginas de ${stage.nome}`}
            className="flex items-center justify-between text-xs"
          >
            <button className={secondaryClass} disabled={!page} onClick={() => setPage(page - 1)}>
              Anterior
            </button>
            <span>{page + 1}</span>
            <button
              className={secondaryClass}
              disabled={(page + 1) * pageSize >= (total ?? 0)}
              onClick={() => setPage(page + 1)}
            >
              Próxima
            </button>
          </nav>
        )}
        {opportunities.map((op) => (
          <OpportunityCard
            key={op.id}
            op={op}
            contact={op.contact ?? undefined}
            member={members.find((m) => m.id === op.assigned_to)}
            disabled={disabled}
          />
        ))}
        {failed ? (
          <button className={secondaryClass} onClick={retry}>
            Falha ao carregar. Tentar novamente
          </button>
        ) : total == null ? (
          <p className="text-xs">Carregando…</p>
        ) : null}

        {total === 0 && (
          <p className="py-8 text-center text-xs text-slate-400">Sem oportunidades nesta etapa</p>
        )}
      </div>
    </section>
  );
}
function OpportunityCard({
  op,
  contact,
  member,
  disabled,
}: {
  op: Opportunity;
  contact?: BoardCard["contact"];
  member?: Member;
  disabled: boolean;
}) {
  const { attributes, listeners, setNodeRef, transform } = useDraggable({ id: op.id, disabled });
  const qualified =
    contact?.qualificado === 1 ||
    (contact?.qualificado !== 2 &&
      contact?.crm_lead_tags?.some(
        ({ crm_tags }) => crm_tags?.nome.trim().toLowerCase() === "qualificado",
      ));
  return (
    <article
      ref={setNodeRef}
      style={
        transform
          ? {
              transform: `translate3d(${transform.x}px,${transform.y}px,0)`,
              zIndex: 10,
              position: "relative",
            }
          : undefined
      }
      className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
    >
      <div className="flex items-start gap-2">
        <button
          aria-label={`Mover oportunidade de ${contact?.nome ?? op.title}`}
          className="touch-none text-slate-400"
          {...attributes}
          {...listeners}
        >
          <GripVertical size={16} />
        </button>
        <Link
          to="/crm"
          search={{ oportunidade: op.id }}
          className="min-w-0 break-words text-left text-sm font-semibold hover:text-primary"
        >
          {qualified && (
            <span role="img" aria-label="Lead qualificado" title="Lead qualificado">
              <Flame
                aria-hidden="true"
                size={17}
                className="mr-1 inline-block align-text-bottom fill-orange-400 text-orange-600"
              />
            </span>
          )}
          {contact?.nome ?? op.title}
        </Link>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">{op.title}</p>
      <div className="mt-4 flex items-center gap-2 border-t pt-3 text-xs text-muted-foreground">
        <UserRound size={13} />
        {member?.nome ?? "Sem responsável"}
      </div>
      <Link
        className="mt-3 inline-block text-xs font-medium text-primary"
        to="/crm"
        search={{ oportunidade: op.id }}
      >
        Abrir oportunidade →
      </Link>
    </article>
  );
}
export function NewOpportunity({
  open,
  onClose,
  companyId,
  funnel,
  contacts,
  members,
  defaultAssignee,
  existingOnly = false,
}: {
  open: boolean;
  onClose: () => void;
  companyId: number;
  funnel: Funnel;
  contacts: Contact[];
  members: Member[];
  defaultAssignee: string;
  existingOnly?: boolean;
}) {
  const qc = useQueryClient();
  const [mode, setMode] = useState<"existing" | "new">(contacts.length ? "existing" : "new");
  const [requestId] = useState(() => crypto.randomUUID());
  const [form, setForm] = useState({
    leadId: contacts[0]?.id ? String(contacts[0].id) : "",
    name: "",
    phone: "",
    email: "",
    title: "",
    assigned: defaultAssignee,
  });
  const create = useMutation({
    mutationFn: async () => {
      const params = {
        p_company_id: companyId,
        p_funnel_id: funnel.id,
        p_assigned_to: form.assigned || null,
        p_request_id: requestId,
      };
      const result =
        mode === "existing"
          ? await db.rpc("hub_create_opportunity", {
              ...params,
              p_lead_id: Number(form.leadId),
              p_title:
                form.title.trim() || contacts.find((c) => c.id === Number(form.leadId))?.nome,
            })
          : await db.rpc("hub_create_contact_opportunity", {
              ...params,
              p_name: form.name.trim(),
              p_phone: form.phone.replace(/\D/g, ""),
              p_email: form.email.trim() || null,
            });
      if (result.error) throw result.error;
      return result.data;
    },
    onSuccess: async () => {
      await qc.invalidateQueries();
      toast.success("Oportunidade criada");
      onClose();
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const field = (key: keyof typeof form, value: string) => setForm((f) => ({ ...f, [key]: value }));
  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        if (!value && !create.isPending) onClose();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {existingOnly ? "Encaminhar ao CRM interno" : "Nova oportunidade"}
          </DialogTitle>
          <DialogDescription>
            {existingOnly
              ? `Crie uma oportunidade no funil ${funnel.nome}. Depois, você pode distribuí-la aos corretores pela área Filas.`
              : `Funil ${funnel.nome}. Nenhum atendimento IA ou envio externo será iniciado.`}
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            create.mutate();
          }}
        >
          <fieldset disabled={create.isPending} className="space-y-4">
            {!existingOnly && (
              <div className="flex gap-4 text-sm">
                <label>
                  <input
                    type="radio"
                    name="contact-mode"
                    checked={mode === "existing"}
                    onChange={() => setMode("existing")}
                  />{" "}
                  Lead existente
                </label>
                <label>
                  <input
                    type="radio"
                    name="contact-mode"
                    checked={mode === "new"}
                    onChange={() => setMode("new")}
                  />{" "}
                  Novo lead
                </label>
              </div>
            )}
            {mode === "existing" ? (
              <>
                <label className="block text-sm">
                  Lead
                  <select
                    aria-label="Lead"
                    required
                    className={inputClass + " mt-1"}
                    value={form.leadId}
                    onChange={(e) => field("leadId", e.target.value)}
                  >
                    <option value="">Selecionar lead</option>
                    {contacts.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nome}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block text-sm">
                  Título da oportunidade
                  <input
                    aria-label="Título da oportunidade"
                    className={inputClass + " mt-1"}
                    maxLength={200}
                    placeholder="Opcional: usa o nome do lead"
                    value={form.title}
                    onChange={(e) => field("title", e.target.value)}
                  />
                </label>
              </>
            ) : (
              <>
                <label className="block text-sm">
                  Nome
                  <input
                    aria-label="Nome do lead"
                    required
                    minLength={2}
                    maxLength={150}
                    className={inputClass + " mt-1"}
                    value={form.name}
                    onChange={(e) => field("name", e.target.value)}
                  />
                </label>
                <label className="block text-sm">
                  Telefone com DDI
                  <input
                    aria-label="Telefone com DDI"
                    required
                    className={inputClass + " mt-1"}
                    value={form.phone}
                    onChange={(e) => field("phone", e.target.value)}
                    placeholder="Use um número fictício no teste"
                  />
                </label>
                <label className="block text-sm">
                  Email
                  <input
                    aria-label="Email do lead"
                    type="email"
                    className={inputClass + " mt-1"}
                    value={form.email}
                    onChange={(e) => field("email", e.target.value)}
                  />
                </label>
              </>
            )}
            <label className="block text-sm">
              Responsável comercial
              <select
                aria-label="Responsável comercial"
                className={inputClass + " mt-1"}
                value={form.assigned}
                onChange={(e) => field("assigned", e.target.value)}
              >
                <option value="">Sem responsável</option>
                {members
                  .filter((m) => m.active !== false)
                  .map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.nome}
                    </option>
                  ))}
              </select>
            </label>
            <div className="flex justify-end gap-2">
              <button type="button" className={secondaryClass} onClick={onClose}>
                Cancelar
              </button>
              <button
                className={actionClass}
                type="submit"
                disabled={mode === "existing" && !form.leadId}
              >
                {create.isPending ? "Salvando…" : "Criar oportunidade"}
              </button>
            </div>
          </fieldset>
        </form>
      </DialogContent>
    </Dialog>
  );
}
