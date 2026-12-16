import assert from 'node:assert/strict';

export const visitSQL = `
select case
  when not exists (
    select 1 from private.hub_internal_crm_settings
    where id_empresa = $1::bigint and enabled
  ) then jsonb_build_object('handled', false)
  when exists (
    select 1 from public.crm_leads l
    join public.crm_lead_dispatch_settings d
      on d.id_empresa = l.id_empresa and d.stage_with_contact_id = l.crm_stage_id
    join public.crm_stages s on s.id = l.crm_stage_id and s.id_empresa = l.id_empresa
    where l.id_empresa = $1::bigint and l.id = $2::bigint
      and s.module = 'ia' and s.ativo and s.nome = 'Visita Agendada'
  ) then public.hub_dispatch_internal_crm($1::bigint, $2::bigint, 'visit')
  else jsonb_build_object('handled', true, 'skipped', true, 'reason', 'visit_scheduled_rule_not_enabled')
end as dispatch`;

export function patchSchedule(workflow) {
  const w = structuredClone(workflow);
  const from = 'Grava Msg Lead HUB1';
  const dispatch = 'Visita - envio ao CRM interno';
  const check = 'Visita - usar CRM externo?';
  const fail = 'Visita confirmada - CRM pendente';
  const link = node => [{ node, type: 'main', index: 0 }];
  const source = w.nodes.find(n => n.name === from);
  const http = w.nodes.find(n => n.name === 'HTTP Request');
  assert.equal(w.name, 'Service Agent -> Schedule');
  assert.ok(source?.credentials?.postgres && http?.parameters.jsonBody.includes('enforceScheduledRule'));
  assert.deepEqual(w.connections[from].main, [link(http.name)]);
  assert.ok(w.nodes.some(n => n.name === fail));
  assert.ok(!w.nodes.some(n => [dispatch, check].includes(n.name)));
  // Separate statement so the committed stage change is visible to the RPC.
  w.nodes.push({
    name: dispatch, id: '84d33989-80d0-49b5-86be-2aa79804e958',
    type: source.type, typeVersion: source.typeVersion, credentials: source.credentials,
    position: [-5568, 3552], onError: 'continueErrorOutput',
    parameters: { operation: 'executeQuery', query: visitSQL, options: {
      queryBatching: 'independently',
      queryReplacement: "={{ [ $('Start schedule').item.json.Empresa_id, $('Start schedule').item.json.Lead.id_crm ] }}"
    } }
  }, {
    name: check, id: 'a3074591-5115-4c53-ba28-2178d615eefd',
    position: [-5328, 3552], type: 'n8n-nodes-base.if', typeVersion: 2.2,
    parameters: { conditions: {
      options: { caseSensitive: true, leftValue: '', typeValidation: 'strict', version: 2 },
      conditions: [{
        id: '19776e7e-9da7-4b3a-8a0e-19f1d0edcda1',
        leftValue: '={{ $json.dispatch.handled === false }}', rightValue: true,
        operator: { type: 'boolean', operation: 'true', singleValue: true }
      }], combinator: 'and'
    }, options: {} }
  });
  w.connections[from] = { main: [link(dispatch)] };
  w.connections[dispatch] = { main: [link(check), link(fail)] };
  w.connections[check] = { main: [link(http.name), []] };
  return w;
}
