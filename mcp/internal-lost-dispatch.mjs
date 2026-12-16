import assert from "node:assert/strict";

export const lostSQL = `
select case
  when not exists (
    select 1 from private.hub_internal_crm_settings m
    join public.empresa_dados e on e.id=m.id_empresa
    where m.id_empresa=$1::bigint and m.enabled and e.default_crm in ('katsuki','katsuki_crm')
  ) then jsonb_build_object('handled',false)
  when not exists (
    select 1 from public.hub_company_modules where id_empresa=$1::bigint and crm and atendimento_ia
  ) then jsonb_build_object('handled',true,'skipped','inactive_modules')
  when exists (
    select 1 from public.crm_leads l
    join public.crm_stages s on s.id=l.crm_stage_id and s.id_empresa=l.id_empresa
    where l.id_empresa=$1::bigint and l.id=$2::bigint
      and s.module='ia' and s.ativo and s.nome='Perdido'
  ) then public.hub_dispatch_internal_crm($1::bigint,$2::bigint,'lost')
  else jsonb_build_object('handled',true,'skipped','lead_changed')
end as dispatch`;

export function patchLost(original) {
  const w = structuredClone(original);
  const from = "Grava Msg Lead HUB";
  const external = "Enviar Lead ao CRM Externo HUB";
  const dispatch = "Desistência - CRM interno";
  const gate = "Desistência - CRM externo?";
  const link = (node) => [{ node, type: "main", index: 0 }];
  const pg = w.nodes.find((n) => n.name === from);
  assert.equal(w.name, "sem_interesse");
  assert.ok(
    pg?.credentials?.postgres && pg.parameters.query.includes("lead_no_interest_stage_change"),
  );
  assert.ok(w.nodes.some((n) => n.name === "sucesso"));
  const installed = w.nodes.find((n) => n.name === dispatch);
  if (installed) {
    assert.equal(installed.id, "da7fc2f9-e7c3-4b34-95b6-cc0177597ea1");
    assert.ok(installed.parameters.query.includes("$1::bigint <> 46"));
    assert.deepEqual(w.connections[from].main, [link(dispatch)]);
    assert.deepEqual(w.connections[dispatch].main, [link(gate)]);
    assert.deepEqual(w.connections[gate].main, [link(external), link("sucesso")]);
    installed.parameters.query = lostSQL;
    return w;
  }
  assert.ok(!w.nodes.some((n) => [dispatch, gate].includes(n.name)));
  assert.deepEqual(w.connections[from].main, [link(external)]);
  w.nodes.push(
    {
      id: "da7fc2f9-e7c3-4b34-95b6-cc0177597ea1",
      name: dispatch,
      type: pg.type,
      typeVersion: pg.typeVersion,
      credentials: pg.credentials,
      position: [550, 1376],
      retryOnFail: true,
      maxTries: 3,
      waitBetweenTries: 1500,
      parameters: {
        operation: "executeQuery",
        query: lostSQL,
        options: {
          queryBatching: "independently",
          queryReplacement:
            "={{ [ $('Sem Interesse').item.json.empresa, $('Marca como descartado').item.json.id_crm ] }}",
        },
      },
    },
    {
      id: "d415afd5-1669-4e4c-9ef1-a797acfcf48a",
      name: gate,
      type: "n8n-nodes-base.if",
      typeVersion: 2.2,
      position: [800, 1376],
      parameters: {
        conditions: {
          options: { caseSensitive: true, leftValue: "", typeValidation: "strict", version: 2 },
          conditions: [
            {
              id: "cbea27c2-aca6-4d60-83ad-450f1066433a",
              leftValue: "={{ $json.dispatch.handled === false }}",
              rightValue: true,
              operator: { type: "boolean", operation: "true", singleValue: true },
            },
          ],
          combinator: "and",
        },
        options: {},
      },
    },
  );
  w.connections[from] = { main: [link(dispatch)] };
  w.connections[dispatch] = { main: [link(gate)] };
  w.connections[gate] = { main: [link(external), link("sucesso")] };
  return w;
}
