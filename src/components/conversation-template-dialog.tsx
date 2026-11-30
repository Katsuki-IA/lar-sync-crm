import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Send } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  attendanceTemplateDefaults,
  templateFields,
  templatePreview,
  type ConversationTemplate,
} from "../../supabase/functions/_shared/conversation-templates";

async function invoke<T>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke<T>("whatsapp-conversation-send", {
    body,
  });
  if (error) {
    let message = error.message;
    if (error.context instanceof Response) {
      try {
        const payload = await error.context.clone().json();
        message = payload.error || message;
      } catch {
        /* Keep SDK error. */
      }
    }
    throw new Error(message);
  }
  if (!data) throw new Error("Não foi possível obter a resposta do WhatsApp");
  return data;
}

export function ConversationTemplateDialog({
  leadId,
  leadName,
  companyId,
  assume,
  disabled = false,
  label = "Assumir e enviar template",
  compactOnMobile = false,
}: {
  leadId: number;
  leadName: string | null;
  companyId: number;
  assume?: () => Promise<unknown>;
  disabled?: boolean;
  label?: string;
  compactOnMobile?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [selection, setSelection] = useState("");
  const [values, setValues] = useState<Record<string, string>>({});
  const [claimed, setClaimed] = useState(false);
  const requestId = useRef<string | null>(null);
  const queryClient = useQueryClient();
  const templatesQuery = useQuery({
    queryKey: ["conversation-attendance-templates", companyId, leadId],
    enabled: open,
    staleTime: 0,
    retry: false,
    queryFn: () =>
      invoke<{ templates: ConversationTemplate[]; marketingBlockedUntil?: string | null }>({ action: "list_templates", leadId }),
  });
  const prospecting = companyId === 35 || companyId === 36;
  const available = templatesQuery.data?.templates ?? [];
  const templates = prospecting
    ? available.filter((template) => template.name.toLowerCase().startsWith("at_"))
    : available;
  const selectedKey =
    selection || (templates.length === 1 ? `${templates[0].name}:${templates[0].language}` : "");
  const selected = templates.find((t) => `${t.name}:${t.language}` === selectedKey);
  const blockedUntil = templatesQuery.data?.marketingBlockedUntil;
  const marketingPaused = !!blockedUntil && Date.parse(blockedUntil) > Date.now();
  const selectedPaused = marketingPaused && selected?.category === "MARKETING";
  useEffect(() => {
    if (!open || !blockedUntil) return;
    const remaining = Date.parse(blockedUntil) - Date.now();
    if (remaining <= 0) return;
    const timer = window.setTimeout(() => void templatesQuery.refetch(), remaining + 100);
    return () => window.clearTimeout(timer);
  }, [open, blockedUntil, templatesQuery.refetch]);
  const form = useMemo(() => {
    if (!selected) return { fields: [], error: null };
    try {
      return { fields: templateFields(selected), error: null };
    } catch (error) {
      return { fields: [], error: error instanceof Error ? error.message : "Modelo não suportado" };
    }
  }, [selected]);
  const isCustomerNameField = (key: string) =>
    ["assumir_conversa_1", "atendimento_1", "atendimento_2", "atendimento_3"].includes(selected?.name ?? "") && key === "body:1";
  const resolvedValues: Record<string, string> = {
    ...attendanceTemplateDefaults(selected?.name ?? "", companyId, leadName),
    ...values,
  };
  const send = useMutation({
    mutationFn: async () => {
      if (!selected) throw new Error("Selecione um template");
      if (selectedPaused) throw new Error("Novos templates de marketing estão temporariamente pausados para este contato.");
      if (assume) {
        await assume();
        setClaimed(true);
      }
      requestId.current ??= crypto.randomUUID();
      return invoke<{ ok: boolean }>({
        action: "send_template",
        leadId,
        templateName: selected.name,
        templateLanguage: selected.language,
        templateValues: resolvedValues,
        clientMessageId: requestId.current,
      });
    },
    onSuccess: (result) => {
      if (!result.ok) {
        toast.error("A Meta não confirmou o envio do template");
        return;
      }
      setOpen(false);
      requestId.current = null;
      for (const key of ["conversation-lead-tags","conversation-tag-matches","conversation-tag-catalog"])
        queryClient.invalidateQueries({queryKey:[key]});
      queryClient.invalidateQueries({ queryKey: ["whatsapp-conversation-messages"] });
      queryClient.invalidateQueries({ queryKey: ["whatsapp-conversations"] });
      queryClient.invalidateQueries({ queryKey: ["whatsapp-conversation-windows"] });
      toast.success(
        "Template aceito pela Meta. Aguarde o cliente responder para enviar mensagens livres.",
      );
    },
  });
  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        if (!send.isPending) {
          setOpen(value);
          if (value) send.reset();
        }
      }}
    >
      <Button type="button" size="sm" className={compactOnMobile ? "h-9 w-9 p-0 md:h-8 md:w-auto md:px-3" : undefined} aria-label={label} title={label} disabled={disabled} onClick={() => setOpen(true)}>
        <Send className={compactOnMobile ? "h-4 w-4 md:mr-2" : "mr-2 h-4 w-4"} />
        <span className={compactOnMobile ? "sr-only md:not-sr-only" : undefined}>{label}</span>
      </Button>
      <DialogContent className="max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{label}</DialogTitle>
          <DialogDescription>
            A janela de 24 horas está fechada. Envie um template aprovado e aguarde o cliente
            responder para liberar mensagens livres.
          </DialogDescription>
        </DialogHeader>
        {marketingPaused && (
          <p role="status" className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
            A Meta restringiu temporariamente a entrega de marketing para este contato (131049),
            para proteger a experiência no WhatsApp. O HUB pausou novos templates de marketing
            por 24 horas, até {new Date(blockedUntil!).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })} (Brasília).
            A entrega após esse prazo ainda depende da Meta. Respostas normais continuam
            disponíveis quando a janela de atendimento estiver aberta.
          </p>
        )}
        {templatesQuery.isFetching ? (
          <p className="text-sm text-muted-foreground">Carregando templates...</p>
        ) : templatesQuery.error ? (
          <div className="space-y-2">
            <p role="alert" className="text-sm text-destructive">
              {templatesQuery.error.message}
            </p>
            <Button variant="outline" onClick={() => templatesQuery.refetch()}>
              Tentar novamente
            </Button>
          </div>
        ) : !templates.length ? (
          <p className="text-sm text-muted-foreground">
            {prospecting
              ? "Esta conta de WhatsApp ainda não tem templates aprovados com o prefixo at_."
              : "Nenhum template de atendimento aprovado foi encontrado nesta empresa."}
          </p>
        ) : (
          <>
            <Select
              value={selectedKey}
              disabled={send.isPending}
              onValueChange={(value) => {
                setSelection(value);
                setValues({});
                requestId.current = null;
                send.reset();
              }}
            >
              <SelectTrigger aria-label="Template de atendimento">
                <SelectValue placeholder="Selecione um template" />
              </SelectTrigger>
              <SelectContent>
                {templates.map((t) => (
                  <SelectItem key={`${t.name}:${t.language}`} value={`${t.name}:${t.language}`}>
                    {t.name} ({t.language})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {form.error ? (
              <p role="alert" className="text-sm text-destructive">
                {form.error}
              </p>
            ) : (
              form.fields.map((field) => (
                <label key={field.key} className="space-y-1 text-sm">
                  <span>{isCustomerNameField(field.key) ? "Nome do cliente" : field.label}</span>
                  <Input
                    value={resolvedValues[field.key] ?? ""}
                    placeholder={
                      isCustomerNameField(field.key) ? "Informe o nome do cliente" : undefined
                    }
                    disabled={send.isPending}
                    maxLength={1024}
                    onChange={(event) => {
                      setValues((current) => ({ ...current, [field.key]: event.target.value }));
                      requestId.current = null;
                      send.reset();
                    }}
                  />
                </label>
              ))
            )}
            {selected && (
              <div className="space-y-2">
                <p className="text-sm font-medium">Prévia da mensagem</p>
                <div className="whitespace-pre-wrap rounded-lg border bg-muted p-3 text-sm">
                  {templatePreview(selected, resolvedValues) || selected.name}
                </div>
              </div>
            )}
          </>
        )}
        {send.error && (
          <p role="alert" className="text-sm text-destructive">
            {claimed ? "A conversa foi assumida. " : ""}
            {send.error.message}
          </p>
        )}
        <DialogFooter>
          <Button variant="outline" disabled={send.isPending} onClick={() => setOpen(false)}>
            Cancelar
          </Button>
          <Button
            disabled={
              send.isPending ||
              templatesQuery.isFetching ||
              !!templatesQuery.error ||
              !selected ||
              selectedPaused ||
              !!form.error ||
              form.fields.some((f) => !resolvedValues[f.key]?.trim())
            }
            onClick={() => send.mutate()}
          >
            {send.isPending
              ? "Enviando..."
              : assume && !claimed
                ? "Assumir e enviar"
                : "Enviar template"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
