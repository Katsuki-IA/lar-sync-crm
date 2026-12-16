import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { afterAll, afterEach, beforeAll, beforeEach, expect, it } from "vitest";

const db = new PGlite();
const candidate = readFileSync("docs/hub-followup-v2-candidato.sql", "utf8");
const complete = "update followup_crm_events_v2 set status='completed'";
async function rows(sql: string) {
  return (await db.query(sql)).rows;
}
async function prepare() {
  await db.exec("update crm_external_dispatch_queue set status='processing'");
  return rows("select hub_prepare_followup_dispatch(id) result from crm_external_dispatch_queue");
}

beforeAll(async () => {
  await db.exec(`
    create schema private;
    create role anon; create role authenticated; create role service_role;
    create table empresa_dados(id bigint primary key, default_crm text);
    create table credentials(id_empresa bigint,default_crm text);
    create table private.hub_internal_crm_settings(id_empresa bigint,enabled boolean);
    create table crm_lead_dispatch_settings(id_empresa bigint,stage_without_contact_id bigint,
      stage_with_contact_id bigint,dispatch_delay_minutes int,updated_at timestamptz);
    create table followup_crm_events_v2(id bigint,id_empresa bigint,lead_id bigint,dispatch_id bigint,
      event_type text,status text,crm_provider text,crm_stage_id text,created_at timestamptz);
    create table followup_dispatches_v2(id bigint,id_empresa bigint,lead_id bigint,sequence_id bigint,
      step_id bigint,status text,conversation_context text,dry_run boolean,sent_to_meta_at timestamptz,failed_at timestamptz);
    alter table followup_dispatches_v2 add column enrollment_id bigint default 7,
      add column cancellation_reason text, add column completed_at timestamptz, add column updated_at timestamptz;
    create table followup_enrollments_v2(id bigint,lead_id bigint,sequence_id bigint,status text,
      cancellation_reason text,cancelled_at timestamptz,updated_at timestamptz);
    create table followup_steps_v2(id bigint,sequence_id bigint,step_order int,is_active boolean);
    create table followup_sequences_v2(id bigint,id_empresa bigint);
    create table followup_completion_events_v2(id_empresa bigint,lead_id bigint,final_dispatch_id bigint);
    create table lead(id bigint,id_empresa bigint,id_crm text,status text,atendimento_humano boolean);
    create table crm_leads(id bigint,id_empresa bigint,lead_id bigint,crm_stage_id bigint);
    create table crm_stages(id bigint,id_empresa bigint,nome text,ativo boolean);
    create table crm_external_crm_send_logs(id_empresa bigint,lead_id bigint,status text);
    create table crm_external_dispatch_queue(id uuid default gen_random_uuid(),id_empresa bigint,
      crm_lead_id bigint,scheduled_at timestamptz,trigger_type text,trigger_reference text,
      payload jsonb,status text default 'pending',processed_at timestamptz,locked_at timestamptz,last_error text);
    create function crm_enqueue_external_dispatch(bigint,bigint,timestamptz,text,text,jsonb,int)
    returns crm_external_dispatch_queue language sql as $$
      insert into public.crm_external_dispatch_queue(id_empresa,crm_lead_id,scheduled_at,trigger_type,trigger_reference,payload)
      values ($1,$2,$3,$4,$5,$6) returning *;
    $$;
  `);
  await db.exec(candidate);
  await db.exec(candidate);
  const continuity = readFileSync("docs/hub-followup-continuity.sql", "utf8");
  await db.exec(continuity);
  await db.exec(continuity);
  await db.exec(`
    alter table crm_leads add column qualificado smallint default 0;
    alter table lead add column last_message_timestamp text, add column updated_at timestamptz;
    alter table crm_stages add column module text default 'ia';
    create table hub_company_modules(id_empresa bigint,crm boolean,atendimento_ia boolean);
    create function private.hub_dispatch_internal_crm(bigint,bigint,text) returns jsonb language sql as $$
      select jsonb_build_object('handled',$3='followup','opportunity_id',$2);
    $$;`);
  await db.exec(
    readFileSync("supabase/migrations/20261216150100_internal_crm_followup.sql", "utf8"),
  );
  await db.exec(
    readFileSync("supabase/migrations/20261216160000_internal_crm_company_rules.sql", "utf8"),
  );
}, 30000);
afterAll(async () => {
  await db.close();
});
beforeEach(async () => {
  await db.exec(`
    begin;
    insert into empresa_dados values (32,'cv');
    insert into credentials values (32,'hub');
    insert into private.hub_followup_rollout values(32,true,now()-interval '2 hours');
    insert into crm_lead_dispatch_settings values (32,136,141,30,now()-interval '1 day','8',null,true);
    insert into lead values (11,32,'22','ativo',false);
    insert into crm_leads values (22,32,11,136);
    insert into crm_stages values (136,32,'Follow Up 1',true);
    insert into followup_sequences_v2 values (114,32);
    insert into followup_enrollments_v2 values (7,11,114,'active'),(8,11,115,'active');
    insert into followup_steps_v2 values (4,114,1,true);
    insert into followup_dispatches_v2 values (5,32,11,114,4,'delivered','no_reply',false,now(),null);
    insert into followup_crm_events_v2 values (6,32,11,5,'sent','processing','hub','136',now()-interval '1 hour');
  `);
});
afterEach(async () => {
  await db.exec("rollback");
});

const internal = `
  update empresa_dados set default_crm='katsuki';
  insert into private.hub_internal_crm_settings values(32,true);
  insert into hub_company_modules values(32,true,true);
  update private.hub_followup_rollout set internal_only=true;
  update followup_steps_v2 set step_order=4;
  update crm_stages set nome='Follow Up 4';`;
it.each([1, 2, 3, 4])(
  "empresa nova usa follow %i configurado mesmo com provedor do Hub em branco",
  async (step) => {
    await db.exec(`
    delete from private.hub_followup_rollout;
    update credentials set default_crm='';
    update empresa_dados set default_crm='katsuki';
    insert into hub_company_modules values(32,true,true);
    insert into private.hub_internal_crm_settings values(32,false);
    update private.hub_internal_crm_settings set enabled=true;
    update followup_steps_v2 set step_order=${step};
    update crm_stages set nome='Follow Up ${step}';
    update followup_crm_events_v2 set created_at=now();
    ${complete};`);
    expect(await rows("select live,internal_only from private.hub_followup_rollout")).toEqual([
      { live: true, internal_only: true },
    ]);
    expect(
      await rows(
        "select trigger_reference,scheduled_at=now()+interval '30 minutes' as due from crm_external_dispatch_queue",
      ),
    ).toEqual([{ trigger_reference: "FUP" + step, due: true }]);
  },
);
it("aplica etapa com contato e encerra IA quando solicitado", async () => {
  await db.exec(
    internal +
      `
    update followup_dispatches_v2 set conversation_context='engaged';
    update crm_lead_dispatch_settings set stage_with_contact_id=136,stage_without_contact_id=null,continue_ai_after_followup_dispatch=false;
    ${complete};`,
  );
  expect(await prepare()).toMatchObject([{ result: { action: "sent" } }]);
  expect(await rows("select status from lead")).toEqual([{ status: "Enviado CRM" }]);
});
it("preserva ativação externa já existente e não envia com regra vazia", async () => {
  await db.exec("insert into private.hub_internal_crm_settings values(32,true)");
  expect(await rows("select internal_only from private.hub_followup_rollout")).toEqual([
    { internal_only: false },
  ]);
  await db.exec(
    "update empresa_dados set default_crm='katsuki';update crm_lead_dispatch_settings set stage_without_contact_id=null;" +
      complete,
  );
  expect(await rows("select * from crm_external_dispatch_queue")).toEqual([]);
});
it("registra envio interno e recibo após o prazo, sem acionar HTTP", async () => {
  await db.exec(internal + complete);
  expect(
    await rows(
      "select status,trigger_reference,scheduled_at=now()-interval '30 min' as due from crm_external_dispatch_queue",
    ),
  ).toEqual([{ status: "pending", trigger_reference: "FUP4", due: true }]);
  expect(await prepare()).toEqual([{ result: { action: "sent", opportunity_id: "22" } }]);
  expect(
    await rows(
      "select status,payload->>'internalOpportunityId' as op from crm_external_dispatch_queue",
    ),
  ).toEqual([{ status: "sent", op: "22" }]);
});
it.each([
  "update crm_leads set crm_stage_id=141",
  "update lead set atendimento_humano=true",
  "update lead set last_message_timestamp=ceil(extract(epoch from now())+40)::text",
  "update private.hub_internal_crm_settings set enabled=false",
  "update empresa_dados set default_crm='cv'",
  "update hub_company_modules set crm=false",
  "update crm_leads set qualificado=2",
])("cancela envio interno na revalidação de %s", async (sql) => {
  await db.exec(internal + complete + ";" + sql);
  expect(await prepare()).toMatchObject([{ result: { action: "cancelled" } }]);
});
it.each([
  "update followup_dispatches_v2 set dry_run=true",
  "update followup_dispatches_v2 set conversation_context='engaged'",
  "update followup_steps_v2 set step_order=3",
  "insert into followup_completion_events_v2 values(32,11,5)",
  "update private.hub_internal_crm_settings set enabled=false;update empresa_dados set default_crm='cv'",
])("não cria envio interno em %s", async (sql) => {
  await db.exec(internal + sql + ";" + complete);
  expect(await rows("select * from crm_external_dispatch_queue")).toEqual([]);
});

it("por padrão encerra os próximos follows só após a confirmação, sem desligar a IA", async () => {
  await db.exec(`
    insert into followup_dispatches_v2(id,id_empresa,lead_id,sequence_id,step_id,status,dry_run,enrollment_id)
      values (9,32,11,114,8,'queued',false,7),(10,32,11,115,12,'queued',false,8);
    ${complete};
  `);
  await prepare();
  expect(await rows("select status from followup_enrollments_v2 where id=7")).toEqual([
    { status: "active" },
  ]);
  await db.exec("update crm_external_dispatch_queue set status='sent'");
  expect(
    await rows("select status,cancellation_reason from followup_enrollments_v2 where id=7"),
  ).toEqual([{ status: "cancelled", cancellation_reason: "hub_followup_exported" }]);
  expect(await rows("select status from followup_enrollments_v2 where id=8")).toEqual([
    { status: "active" },
  ]);
  expect(await rows("select status from followup_dispatches_v2 order by id")).toEqual([
    { status: "delivered" },
    { status: "cancelled" },
    { status: "queued" },
  ]);
  expect(await rows("select status,atendimento_humano from lead")).toEqual([
    { status: "ativo", atendimento_humano: false },
  ]);
});

it.each([
  "update crm_external_dispatch_queue set status='failed'",
  "update crm_external_dispatch_queue set status='cancelled'",
  "update crm_external_dispatch_queue set trigger_type='qualified',status='sent'",
  "update crm_external_dispatch_queue set id_empresa=9,status='sent'",
  "update crm_external_dispatch_queue set payload='{}',status='sent'",
  "update crm_lead_dispatch_settings set continue_cadence_after_followup_dispatch=true; update crm_external_dispatch_queue set status='sent'",
])("preserva a cadência em %s", async (sql) => {
  await db.exec(complete);
  await prepare();
  await db.exec(sql);
  expect(await rows("select status from followup_enrollments_v2 where id=7")).toEqual([
    { status: "active" },
  ]);
});

it("aplica o atraso e reprocessar o mesmo evento não duplica o pedido", async () => {
  await db.exec(complete + ";update followup_crm_events_v2 set status='processing';" + complete);
  expect(await rows("select reason from private.hub_followup_decisions")).toEqual([
    { reason: "queued" },
  ]);
  expect(
    await rows(
      "select trigger_reference,scheduled_at=now()-interval '30 minutes' ok from crm_external_dispatch_queue",
    ),
  ).toEqual([{ trigger_reference: "FUP1", ok: true }]);
  expect(await prepare()).toMatchObject([
    {
      result: {
        action: "send",
        payload: {
          leadId: 22,
          idEmpresa: 32,
          cvDistributionQueueId: "8",
          continueFollowupAI: true,
        },
      },
    },
  ]);
});

it.each([
  ["delete from private.hub_followup_rollout", "off"],
  ["update private.hub_followup_rollout set live=false", "would_enqueue"],
  ["update private.hub_followup_rollout set starts_at=now()", "off"],
  ["update followup_dispatches_v2 set conversation_context='engaged'", "other_stage"],
  ["update followup_dispatches_v2 set dry_run=true", "invalid_event"],
  ["update crm_leads set id_empresa=9", "invalid_link"],
  ["update crm_stages set id_empresa=9", "other_stage"],
  ["update empresa_dados set default_crm='katsuki'", "not_external"],
  ["insert into followup_completion_events_v2 values(32,11,5)", "completion_has_priority"],
  ["insert into crm_external_crm_send_logs values(32,22,'sent')", "already_sent"],
  [
    "insert into crm_external_dispatch_queue(id_empresa,crm_lead_id,trigger_type) values(32,22,'qualified')",
    "existing_job",
  ],
])("não cria envio indevido com %s", async (setup, reason) => {
  await db.exec(setup + ";" + complete);
  expect(
    await rows("select * from crm_external_dispatch_queue where trigger_type='followup'"),
  ).toEqual([]);
  expect(await rows("select reason from private.hub_followup_decisions")).toEqual(
    reason === "off" ? [] : [{ reason }],
  );
});

it.each([
  "update lead set atendimento_humano=true",
  "update crm_leads set crm_stage_id=141",
  "update private.hub_followup_rollout set live=false",
  "update crm_lead_dispatch_settings set updated_at=now()",
  "insert into crm_external_crm_send_logs values(32,22,'sent')",
  "insert into followup_completion_events_v2 values(32,11,5)",
])("revalida antes do envio com %s", async (sql) => {
  await db.exec(complete + ";" + sql);
  expect(await prepare()).toMatchObject([{ result: { action: "cancelled" } }]);
  expect(await rows("select status from crm_external_dispatch_queue")).toEqual([
    { status: "cancelled" },
  ]);
});

it("mantém a qualificação na frente e restaura o pedido se ela for retirada", async () => {
  await db.exec(`
    insert into crm_external_dispatch_queue(id_empresa,crm_lead_id,trigger_type,payload)
      values(32,22,'qualified','{"enforceQualificationRule":true}');
    ${complete};
  `);
  expect(
    await rows(
      "select trigger_type,payload->>'enforceQualificationRule' active from crm_external_dispatch_queue",
    ),
  ).toEqual([{ trigger_type: "qualified", active: "true" }]);
  await db.exec(`update crm_external_dispatch_queue set
    trigger_type=payload#>>'{qualificationFallback,trigger_type}',
    trigger_reference=payload#>>'{qualificationFallback,trigger_reference}',
    payload=payload#>'{qualificationFallback,payload}'`);
  expect(await prepare()).toMatchObject([{ result: { action: "send", payload: { leadId: 22 } } }]);
});

it.each([2, 3, 4])("respeita a regra no follow %i sem fila configurada", async (step) => {
  await db.exec(`
    update followup_steps_v2 set step_order=${step};
    update crm_stages set nome='Follow Up ${step}';
    update crm_lead_dispatch_settings set cv_distribution_queue_followup_id=null;
    ${complete};
  `);
  const [entry] = await prepare();
  expect(entry).toMatchObject({
    result: { action: "send", payload: { additionalTags: ["FUP" + step] } },
  });
  expect(entry).not.toHaveProperty("result.payload.cvDistributionQueueId");
});

it("respeita a etapa com contato e não herda fila CV para Kommo", async () => {
  await db.exec(`
    update followup_dispatches_v2 set conversation_context='scheduling';
    update crm_lead_dispatch_settings set stage_with_contact_id=136,continue_ai_after_followup_dispatch=false;
    update empresa_dados set default_crm='kommo';
    ${complete};
  `);
  expect(await prepare()).toEqual([
    {
      result: {
        action: "send",
        payload: {
          leadId: 22,
          idEmpresa: 32,
          hubFollowupEvent: 6,
          additionalTags: ["FUP1"],
          continueFollowupAI: false,
        },
      },
    },
  ]);
});
