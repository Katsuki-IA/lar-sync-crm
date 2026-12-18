import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

// Apply to a fresh workflow export without storing credentials in Git.
// A Code node in per-item mode must drop empty Postgres results as well.
export function withVisitGuard(workflow) {
  const copy = structuredClone(workflow);
  const external = copy.name.startsWith('Qualificados externos');
  const gate = copy.nodes.find(n => n.name === 'Resumo - Revalidar envio');
  const prepare = copy.nodes.find(n => n.name === (external ? 'Preparar alerta externo' : 'Preparar alerta'));
  assert.equal(gate.type, 'n8n-nodes-base.postgres');
  assert.equal(prepare.parameters.mode, 'runOnceForEachItem');
  assert.equal(copy.connections[gate.name].main[0][0].node, prepare.name);
  assert.ok(gate.parameters.query.includes(external ? 'external_qualification_context' : 'qualified_whatsapp_alerts'));
  gate.parameters.query = readFileSync(new URL(
    external ? './qualified-visit-external.sql' : './qualified-visit-hub.sql', import.meta.url
  ), 'utf8').replaceAll('\r\n','\n').trim();
  const guard = 'if ($input.item.json.allow_alert !== true) return null;\n';
  if (!prepare.parameters.jsCode.startsWith(guard)) prepare.parameters.jsCode = guard + prepare.parameters.jsCode;
  return copy;
}
