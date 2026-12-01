import { createClient } from "npm:@supabase/supabase-js@2.118.0";
import { createSecretaryWorker } from "../_shared/secretary-worker.ts";
import type { Snapshot } from "../_shared/anapro-report.ts";
import { weeklyMessage } from "../_shared/anapro-weekly.ts";

Deno.serve(async (req: Request) => {
  const url = Deno.env.get("SUPABASE_URL");
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) return new Response(null, { status: 503 });
  const client = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const rpc = async (name: string, args: Record<string, unknown>) => {
    const { data, error } = await client.rpc(name, args);
    if (error) throw new Error("Database operation failed");
    return data;
  };
  let weeklyId: string | undefined;
  return createSecretaryWorker({
    load: (token) => rpc("hub_secretary_runtime", { p_kind: "worker", p_token: token }),
    call: async (token, operation, args) => {
      if (operation === "finish" && weeklyId && args.p_id === weeklyId) {
        return rpc("hub_anapro_weekly", {
          p_token: token,
          p_job: weeklyId,
          p_lease: args.p_lease,
          p_state: args.p_status,
          p_provider: args.p_provider_id,
        });
      }
      const existing = await rpc("hub_secretary_call", {
        p_kind: "worker",
        p_token: token,
        p_operation: operation,
        p_args: args,
      });
      if (operation !== "claim" || existing) return existing;
      const { data, error } = await client.rpc("hub_anapro_weekly", { p_token: token });
      if (error && error.code !== "PGRST202") throw new Error("Falha ao consultar resumo semanal");
      if (!data) return null;
      weeklyId = data.id;
      const snapshot = data as Snapshot;
      const message = weeklyMessage(
        snapshot,
        { kind: "gestor" },
        snapshot.records.some((row) => row.code.startsWith("DEMO-JMF-")),
      );
      return {
        id: data.id,
        lease: data.lease,
        instance: data.instance,
        phone: data.phone,
        body:
          message.length <= 9500
            ? message
            : message.slice(0, 9400) + "\nDetalhamento completo no Hub.",
      };
    },
  })(req);
});
