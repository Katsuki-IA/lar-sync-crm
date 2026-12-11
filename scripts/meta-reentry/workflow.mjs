import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';

export function prepare(row) {
  if (!/^[0-9]+(-[0-9]+)?@g\.us$/.test(row.group_id)) throw new Error('Grupo inválido');
  const clean = value => String(value ?? '').replace(/[\r\n\t]/g, ' ').trim().slice(0, 180);
  const lines = [
    '🔔 Lead voltou a preencher o formulário da Meta',
    '',
    'Nome: ' + (clean(row.lead_name) || 'Não informado'),
    'Telefone: ' + (clean(row.lead_phone) || 'Não informado'),
    '',
    'O contato já está no Hub e demonstrou interesse novamente.',
  ];
  if (/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(row.history_token ?? '')) {
    lines.push('Histórico: https://myhub.katsuki.com.br/historico/' + row.history_token);
    if (/^\d{4}$/.test(row.company_access_code ?? '')) lines.push('Código de acesso: ' + row.company_access_code);
  }
  return {...row, number:row.group_id, text:lines.join('\n')};
}

export function build(reference) {
  const nodes = structuredClone(reference.nodes);
  const [, claim, format, send, receipt, finish, check] = nodes;
  assert.deepEqual(nodes.map(n => n.type.split('.').pop()), ['scheduleTrigger','postgres','code','httpRequest','code','postgres','code']);
  assert.equal(format.name,'Preparar alerta');
  assert.equal(receipt.name,'Conferir recibo Evolution');
  for (const n of nodes) n.id=randomUUID();
  claim.parameters.query='select * from private.claim_meta_reentry_notice()';
  format.parameters.jsCode='const prepare = '+prepare.toString()+'; return {json:prepare($json)};';
  send.name='Evolution - Reentrada Meta';
  send.retryOnFail=false;
  finish.parameters.query=`with finished as (
    update private.meta_reentry_notices set status=$3::text,message_id=nullif($4::text,''),detail=nullif($5::text,'')
    where meta_id=$1::uuid and claim_token=$2::uuid and status='processing'
      and $3::text in ('failed','uncertain','sent') and ($3::text<>'sent' or nullif($4::text,'') is not null)
    returning meta_id
  ) select exists(select 1 from finished) as recorded`;
  check.parameters.jsCode=check.parameters.jsCode.replace('bloqueio de envio','reentrada Meta');
  const connections=Object.fromEntries(nodes.slice(0,-1).map((n,i)=>[n.name,{main:[[{node:nodes[i+1].name,type:'main',index:0}]]}]));
  return {name:'Meta - Aviso de reentrada no grupo da empresa',nodes,connections,
    settings:{executionOrder:'v1',timezone:'America/Sao_Paulo',executionTimeout:300,saveDataSuccessExecution:'none',saveDataErrorExecution:'all',errorWorkflow:reference.settings.errorWorkflow}};
}

if (process.argv.includes('--publish')) {
  const base='https://n8n2.katsuki.com.br/api/v1';
  assert(process.env.N8N_API_KEY);
  async function api(path,method='GET',body) {
    const r=await fetch(base+path,{method,headers:{'X-N8N-API-KEY':process.env.N8N_API_KEY,'Content-Type':'application/json'},body:body && JSON.stringify(body)});
    assert(r.ok,'n8n '+method+' '+path+': '+r.status);
    return r.json();
  }
  const candidate=build(await api('/workflows/GoWLlhIG9XwxjSWu'));
  const matches=await api('/workflows?name='+encodeURIComponent(candidate.name));
  assert(matches.data.length<=1);
  const workflow=matches.data[0] ?? await api('/workflows','POST',candidate);
  function verify(current) {
    const comparable=nodes=>nodes.map(({id,...n})=>n);
    assert(isDeepStrictEqual(comparable(current.nodes),comparable(candidate.nodes)),'Definição de nós divergente');
    assert.deepEqual(current.connections,candidate.connections);
  }
  verify(await api('/workflows/'+workflow.id));
  if (!workflow.active) await api('/workflows/'+workflow.id+'/activate','POST',{});
  const live=await api('/workflows/'+workflow.id);
  verify(live); assert(live.active && live.activeVersionId===live.versionId);
  console.log('Workflow ativo e verificado:',live.id);
}
