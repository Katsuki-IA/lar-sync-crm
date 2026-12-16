import test from 'node:test';
import assert from 'node:assert/strict';
import { patchSchedule } from './internal-visit-dispatch.mjs';

test('only explicit external routing continues to the original request', () => {
  const start = 'Grava Msg Lead HUB1';
  const failure = 'Visita confirmada - CRM pendente';
  const original = {
    name: 'Service Agent -> Schedule',
    nodes: [
      { name: start, type: 'n8n-nodes-base.postgres', credentials: { postgres: { id: 'test' } } },
      { name: 'HTTP Request', parameters: { jsonBody: 'enforceScheduledRule' } },
      { name: failure },
    ],
    connections: { [start]: { main: [[{ node: 'HTTP Request', type: 'main', index: 0 }]] } },
  };
  const w = patchSchedule(original);
  assert.deepEqual(w.nodes.slice(0, 3), original.nodes);
  const [sql, gate] = w.nodes.slice(-2);
  assert.equal(w.connections[start].main[0][0].node, sql.name);
  assert.deepEqual(w.connections[sql.name].main.map(branch => branch[0].node), [gate.name, failure]);
  assert.deepEqual(w.connections[gate.name].main, [original.connections[start].main[0], []]);
  const expression = gate.parameters.conditions.conditions[0].leftValue.slice(3, -2);
  const route = new Function('$json', 'return ' + expression);
  for (const dispatch of [{ handled: true }, { handled: true, skipped: true }, {}, { handled: 'false' }]) {
    assert.equal(route({ dispatch }), false);
  }
  assert.equal(route({ dispatch: { handled: false } }), true);
  assert.throws(() => patchSchedule(w));
});
