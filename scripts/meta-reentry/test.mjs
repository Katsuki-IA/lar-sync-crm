import assert from 'node:assert/strict';
import fs from 'node:fs';
import {prepare,build} from './workflow.mjs';
const {PGlite}=await import(process.env.PGLITE_MODULE || '@electric-sql/pglite');
const db=new PGlite();
try {
  await db.exec(`create schema private; create role anon; create role authenticated; create role service_role;
  create table empresa_dados(id bigint primary key,id_group text,codigo_hub text);
  create table crm_leads(id bigint primary key,id_empresa bigint,nome text,telefone text,historico_token uuid default gen_random_uuid());
  create table crm_meta_leads(id uuid primary key default gen_random_uuid(),lead_id_meta text unique,id_empresa bigint,crm_lead_id bigint,created_at timestamptz default now());
  create table crm_lead_activities(lead_id bigint,tipo text,metadata jsonb);
  insert into empresa_dados values(1,'120000@g.us','1234'),(2,'551100','4321'),(3,'120003@g.us','3333');
  insert into crm_leads(id,id_empresa,nome,telefone) values(10,1,'Lead A','5511'),(20,2,'Lead B','5522'),(30,3,'Lead C','5533');
  insert into crm_meta_leads(lead_id_meta,id_empresa,crm_lead_id) values('old',1,10);
  insert into crm_lead_activities values(10,'meta_resubmission','{"source":"meta_webhook","meta_lead_id":"old"}');`);
  await db.exec(fs.readFileSync(new URL('./notice.sql',import.meta.url),'utf8'));
  const claim=async()=>(await db.query('select * from private.claim_meta_reentry_notice()')).rows;
  assert.equal((await claim()).length,0);
  await db.exec(`begin;
    insert into crm_meta_leads(lead_id_meta,id_empresa,crm_lead_id) values('first',1,10),('again',1,10),('again2',1,10),('badgroup',2,20),('other',3,30);
    insert into crm_lead_activities select crm_lead_id,case when lead_id_meta='first' then 'system' else 'meta_resubmission' end,
      jsonb_build_object('source','meta_webhook','meta_lead_id',lead_id_meta) from crm_meta_leads;
    insert into crm_lead_activities select * from crm_lead_activities where tipo='meta_resubmission';
    commit;`);
  const rows=await claim();
  assert.equal(rows.length,3);
  assert.deepEqual(rows.map(r=>prepare(r).number).sort(),['120000@g.us','120000@g.us','120003@g.us']);
  assert(rows.every(r=>prepare(r).text.includes(r.history_token)));
  assert.throws(()=>prepare({...rows[0],group_id:'5511'}));
  assert.equal((await claim()).length,0);
  assert.equal((await db.query("select count(*)::int n from private.meta_reentry_notices where status='skipped'")).rows[0].n,1);
  if (process.argv[2]) {
    const w=build(JSON.parse(fs.readFileSync(process.argv[2])));
    const finish=w.nodes[5].parameters.query;
    const args=[rows[0].alert_id,rows[0].claim_token,'sent','receipt',null];
    assert.equal((await db.query(finish,args)).rows[0].recorded,true);
    assert.equal((await db.query(finish,args)).rows[0].recorded,false);
  }
  console.log('OK: novas reentradas, repetição, histórico, isolamento por empresa, grupo inválido e recibo.');
} finally {await db.close();}
