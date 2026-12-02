import assert from "node:assert/strict";
import test from "node:test";
import { dispatchClimbe } from "../supabase/functions/external-crms-dispatch/climbe.ts";

const id = n => "00000000-0000-4000-8000-" + String(n).padStart(12, "0");
const input = { token: "test", url: "https://api.wts.chat", companyId: 42, panel: id(1), stage: id(2),
  name: "Teste", phone: "+55 (11) 99999-0000", email: "provisorio+42@gmail.com", tags: [], summary: "Resumo" };
function server(responses) {
  const calls = [];
  async function fetch(url, options) {
    calls.push({ url: new URL(url), method: options.method, body: options.body && JSON.parse(options.body) });
    assert.ok(responses.length, "requisição inesperada");
    const response = responses.shift();
    return response instanceof Response ? response : Response.json(response);
  }
  return { calls, fetch };
}
test("cria um card no painel e registra o resumo", async () => {
  const s = server([{ id: id(3) }, { items: [] }, { id: id(4) }, {}]);
  const result = await dispatchClimbe(input, s.fetch);
  assert.equal(result.externalId, id(4));
  assert.equal(result.summarySynced, true);
  assert.equal(s.calls[0].body.email, undefined);
  assert.equal(s.calls[1].url.searchParams.get("PanelId"), id(1));
  assert.deepEqual(s.calls[2].body.contactIds, [id(3)]);
});
test("atualiza a visita no card existente e preserva o ID diante de falha na nota", async () => {
  const s = server([{ id: id(3) }, { items: [{ id: id(4) }] }, {}, new Response(null, { status: 503 })]);
  const dueDate = "2026-12-10T10:00:00-03:00";
  const result = await dispatchClimbe({ ...input, existingId: id(4), dueDate }, s.fetch);
  assert.equal(result.externalId, id(4));
  assert.equal(result.summarySynced, false);
  assert.equal(s.calls[2].method, "PUT");
  assert.equal(s.calls[2].body.dueDate, dueDate);
});
test("falha antes da criação diante de resposta incompleta ou resultado ambíguo", async () => {
  for (const response of [{}, { items: [{ id: id(4) }, { id: id(5) }] }]) {
    const s = server([{ id: id(3) }, response]);
    await assert.rejects(dispatchClimbe(input, s.fetch), /Climbe/);
    assert.equal(s.calls.length, 2);
  }
});
