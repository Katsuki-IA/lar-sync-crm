import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Download, ZoomIn } from "lucide-react";

type Media = {
  kind: "image" | "video";
  url: string;
  download: string;
  filename: string;
  caption: string;
};
export function IncomingMedia({ leadId, chatId }: { leadId: number; chatId: string | number }) {
  const [broken, setBroken] = useState(false);
  const file = useQuery({
    queryKey: ["incoming-media", leadId, chatId],
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke<Media>(
        "conversation-incoming-media",
        { body: { leadId, chatId } },
      );
      if (error || !data?.url) throw Error("Mídia indisponível");
      setBroken(false);
      return data;
    },
    staleTime: 600000,
    gcTime: 600000,
    refetchInterval: 720000,
    retry: 1,
  });
  if (file.isPending) return <p role="status">Carregando mídia…</p>;
  const m = file.data;
  const retry = (
    <button type="button" className="underline" onClick={() => void file.refetch()}>
      Tentar novamente
    </button>
  );
  if (!m) return <p>Mídia indisponível. {retry}</p>;
  return (
    <div className="max-w-full space-y-2">
      {m.kind === "image" ? (
        <Dialog>
          <DialogTrigger asChild>
            <button
              type="button"
              aria-label="Ampliar imagem"
              className="relative block max-w-full overflow-hidden rounded-lg"
            >
              <img
                src={m.url}
                alt={m.caption || "Imagem recebida"}
                loading="lazy"
                className="max-h-64 w-64 max-w-full object-contain"
                onError={() => setBroken(true)}
              />
              <ZoomIn
                className="absolute bottom-2 right-2 rounded-full bg-black/60 p-1 text-white"
                size={28}
              />
            </button>
          </DialogTrigger>
          <DialogContent
            className="max-h-[94vh] overflow-auto sm:max-w-4xl"
            aria-describedby={undefined}
          >
            <DialogTitle>Imagem recebida</DialogTitle>
            <img
              className="mx-auto max-h-[72vh] object-contain"
              src={m.url}
              alt={m.caption || "Imagem recebida"}
            />
            <a href={m.download} download={m.filename} className="underline">
              Baixar imagem
            </a>
          </DialogContent>
        </Dialog>
      ) : (
        <video
          controls
          playsInline
          preload="metadata"
          className="max-h-96 w-80 max-w-full rounded-lg"
          src={m.url}
          onError={() => setBroken(true)}
        />
      )}
      {broken && <p>Não foi possível visualizar. {retry}</p>}
      {m.caption && <p className="whitespace-pre-wrap break-words">{m.caption}</p>}
      <a
        className="inline-flex items-center gap-1 text-xs underline"
        href={m.download}
        download={m.filename}
      >
        <Download size={14} />
        Baixar {m.kind === "image" ? "imagem" : "vídeo"}
      </a>
    </div>
  );
}
