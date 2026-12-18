import assert from 'node:assert/strict';
import test from 'node:test';
import { withVisitGuard } from './qualified-visit-guard.mjs';

for (const external of [false, true]) {
  test('Guard only the final group send: ' + (external ? 'external' : 'hub'), () => {
    const name = 'Resumo - Revalidar envio';
    const next = external ? 'Preparar alerta externo' : 'Preparar alerta';
    const source = {
      name: external ? 'Qualificados externos' : 'Qualificados',
      nodes: [
        {name, type:'n8n-nodes-base.postgres', parameters: {
          query: external ? 'external_qualification_context' : 'qualified_whatsapp_alerts'
        }},
        {name:next, parameters:{mode:'runOnceForEachItem',jsCode:'return 1;'}},
        {name:'CRM'}
      ],
      connections: {[name]:{main:[[{node:next}]]}}
    };
    const result = withVisitGuard(source);
    assert.deepEqual(withVisitGuard(result),result);
    assert.deepEqual(result.nodes[2],source.nodes[2]);
    assert.deepEqual(result.connections,source.connections);
    const prepare = new Function('$input', result.nodes[1].parameters.jsCode);
    for (const json of [{}, {success:true}, {allow_alert:false}])
      assert.equal(prepare({item:{json}}), null);
    assert.equal(prepare({item:{json:{allow_alert:true}}}),1);
  });
}
