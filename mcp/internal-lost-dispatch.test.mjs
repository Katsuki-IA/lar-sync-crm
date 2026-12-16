import test from "node:test";
import assert from "node:assert/strict";
import { patchLost } from "./internal-lost-dispatch.mjs";

test("only external destinations reach the original HTTP node", () => {
  const from = "Grava Msg Lead HUB",
    external = "Enviar Lead ao CRM Externo HUB";
  const w = {
    name: "sem_interesse",
    nodes: [
      {
        name: from,
        credentials: { postgres: {} },
        parameters: { query: "lead_no_interest_stage_change" },
      },
      { name: external },
      { name: "sucesso" },
    ],
    connections: { [from]: { main: [[{ node: external, type: "main", index: 0 }]] } },
  };
  const next = patchLost(w);
  const [pg, gate] = next.nodes.slice(-2);
  assert.deepEqual(next.nodes.slice(0, 3), w.nodes);
  assert.equal(next.connections[from].main[0][0].node, pg.name);
  assert.equal(next.connections[pg.name].main[0][0].node, gate.name);
  assert.equal(pg.retryOnFail, true);
  assert.equal(pg.onError, undefined);
  assert.deepEqual(
    next.connections[gate.name].main.map((a) => a[0].node),
    [external, "sucesso"],
  );
  const check = new Function(
    "$json",
    "return " + gate.parameters.conditions.conditions[0].leftValue.slice(3, -2),
  );
  assert.equal(check({ dispatch: { handled: false } }), true);
  for (const dispatch of [{ handled: true }, { handled: true, skipped: "lead_changed" }, {}])
    assert.equal(check({ dispatch }), false);
  assert.throws(() => patchLost(next));
  pg.parameters.query = "select $1::bigint <> 46";
  const global = patchLost(next);
  assert.deepEqual(global.connections, next.connections);
  assert.equal(global.nodes.length, next.nodes.length);
  assert.ok(!global.nodes.at(-2).parameters.query.includes("<> 46"));
  assert.ok(global.nodes.at(-2).parameters.query.includes("m.enabled"));
});
