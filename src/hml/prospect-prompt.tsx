import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { db } from "@/hml/modules";
import { toast } from "sonner";

type Draft = { text: string; version: string };
export function ProspectPrompt() {
  const [open, setOpen] = useState(false);
  const [base, setBase] = useState<Draft | null>(null);
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const dirty = !!base && base.text !== value;
  async function request(save: boolean) {
    setBusy(true);
    setError("");
    try {
      const { data, error } = await db.rpc(
        "hub_kp_prompt",
        save ? { p_text: value, p_version: base?.version } : {},
      );
      if (error || !data) throw new Error(error?.message || "Prompt indisponível.");
      const next = data as Draft;
      setBase(next);
      setValue(next.text);
      if (save) toast.success("Prompt salvo. A próxima resposta do teste usará esta versão.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível acessar o prompt.");
    } finally {
      setBusy(false);
    }
  }
  function close() {
    if (!busy && (!dirty || window.confirm("Descartar alterações não salvas?"))) setOpen(false);
  }
  return (
    <>
      <Button
        variant="outline"
        onClick={() => {
          setOpen(true);
          setBase(null);
          setValue("");
          void request(false);
        }}
      >
        Prompt de atendimento
      </Button>
      <Dialog
        open={open}
        onOpenChange={(v) => {
          if (!v) close();
        }}
      >
        <DialogContent className="max-h-[94vh] overflow-auto sm:max-w-4xl">
          <DialogHeader>
            <DialogTitle>Atendimento · Katsuki Prospecção 1</DialogTitle>
            <DialogDescription>
              Somente o teste por WhatsApp usa este prompt na Prospecção 1. O texto é compartilhado
              com o Painel Katsuki IA. A abertura e os follow-ups usam templates separados. Salvar
              mantém o estado da campanha. Use /reiniciar no WhatsApp para testar sem o histórico
              anterior.
            </DialogDescription>
          </DialogHeader>
          {base && (
            <>
              <label htmlFor="ana-prompt" className="text-sm font-medium">
                Instruções da Ana
              </label>
              <textarea
                id="ana-prompt"
                className="min-h-[48vh] w-full rounded-lg border bg-background p-4 text-sm leading-relaxed"
                maxLength={60000}
                value={value}
                disabled={busy}
                onChange={(e) => setValue(e.target.value)}
              />
            </>
          )}
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => {
                if (
                  !dirty ||
                  window.confirm("Descartar suas alterações e carregar a versão salva?")
                )
                  void request(false);
              }}
            >
              Recarregar
            </Button>
            <Button disabled={busy} variant="outline" onClick={close}>
              Fechar
            </Button>
            <Button disabled={busy || !dirty || !value.trim()} onClick={() => void request(true)}>
              {busy ? "Aguarde…" : "Salvar prompt"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
