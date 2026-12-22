import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';

// Usage: node scripts/visit-status-by-id.mjs <ignored n8n backup> [--apply]
const original=JSON.parse(readFileSync(process.argv[2],'utf8'));
const sql=readFileSync(new URL('./visit-status-by-id.sql',import.meta.url),'utf8').trim();
const flow=structuredClone(original);
const {id,name,nodes,connections,settings}=flow;
const lookup='Recarrega Lead', update='Atualiza Status', fallback='Fallback tipo_agendamento';
const check='Conferir gravação do agendamento', found='Conferir cadastro carregado';
const node=key=>nodes.find(n=>n.name===key);
const wire=key=>({main:[[{node:key,type:'main',index:0}]]});
assert.equal(id,'EYvXhZTBgM9qi2pp');
assert(original.active && original.activeVersionId===original.versionId && settings.errorWorkflow);
const guardLookup=function($json){
  if (!$json.id || !$json.id_empresa) {
    const start=$('Start Service Agent').first().json;
    throw new Error('Cadastro não localizado. Empresa '+Number(start.Empresa?.id || start.Lead?.id_empresa || 0)+' / lead '+Number(start.Lead?.id || 0));
  }
  return {json:$json};
};
// n8n allows $('node'), but rejects passing the bare $ helper as an argument.
const parameters=function(){
  const lead=$('Recarrega Lead').first().json;
  const start=$('Start Service Agent').first().json;
  const company=Number(lead.id_empresa), key=Number(lead.id);
  const valid=value=>Number.isSafeInteger(value) && value>0;
  if(!valid(company)||!valid(key)||
     [start.Empresa?.id,start.Empresa_id,start.Lead?.id_empresa].some(v=>v!=null && v!=='' && Number(v)!==company)||
     (Number(start.Lead?.id)>0 && Number(start.Lead.id)!==key)){
    throw new Error('Agendamento com identificação divergente. Empresa '+company+' / lead '+key);
  }
  return [key,company];
};
const confirm=function($json){
  const {expected_id,expected_company,id,id_empresa,status,tipo_agendamento}=$json;
  if(!id || !id_empresa || String(id)!==String(expected_id) || String(id_empresa)!==String(expected_company)
    || !['agendando','Visita Agendada'].includes(status) || tipo_agendamento==null){
    throw new Error('Atualização de agendamento não confirmada. Empresa '+expected_company+' / lead '+expected_id);
  }
  return {json:$json};
};
const codeNode=(name,id,position,fn)=>({name,id,position,type:'n8n-nodes-base.code',typeVersion:2,
  parameters:{mode:'runOnceForEachItem',jsCode:'return ('+fn.toString()+')($json);'}});
const db=node(lookup);
const replacement='={{ ('+parameters.toString()+')() }}';
const tool=node('save_tipo_agendamento');
if(node(check)){
  assert.equal(node(update).parameters.query.trim().replaceAll('\r',''),sql.replaceAll('\r',''));
  assert.deepEqual(connections[update],wire(check));
  assert.deepEqual(connections[check],wire('Get Rules'));
  node(update).parameters.options.queryReplacement=replacement;
  node(found).parameters=codeNode(found,null,null,guardLookup).parameters;
  node(check).parameters=codeNode(check,null,null,confirm).parameters;
}else{
assert.equal(node(update).parameters.tableId,'lead');
assert.deepEqual(connections[update],wire(fallback));
assert.deepEqual(connections[fallback],wire('Get Rules'));
assert(!nodes.some(n=>JSON.stringify(n.parameters).includes(fallback)));
assert(!node(found));
assert(db.credentials.postgres);
db.alwaysOutputData=true;
nodes.push(codeNode(found,randomUUID(),[db.position[0]+110,db.position[1]-160],guardLookup));
connections[found]=connections[lookup];
connections[lookup]=wire(found);
const status=node(update);
nodes[nodes.indexOf(status)]={name:update,id:status.id,position:status.position,
  type:db.type,typeVersion:db.typeVersion,credentials:db.credentials,alwaysOutputData:true,
  parameters:{operation:'executeQuery',query:sql,options:{queryReplacement:replacement}}};
const old=node(fallback);
nodes[nodes.indexOf(old)]=codeNode(check,old.id,old.position,confirm);
connections[update]=wire(check);
connections[check]=connections[fallback];
delete connections[fallback];
assert.equal(tool.parameters.filters.conditions[0].keyName,'id');
tool.parameters.matchType='allFilters';
tool.parameters.filters.conditions.push({keyName:'id_empresa',condition:'eq',keyValue:"={{ $('Recarrega Lead').first().json.id_empresa }}"});

}
function verify(w){
  const find=k=>w.nodes.find(n=>n.name===k);
  for(const n of nodes) assert.deepEqual(find(n.name)?.parameters,n.parameters,n.name);
  assert.deepEqual(w.connections,connections);
  assert.equal(find(update).alwaysOutputData,true);
  assert.equal(find(lookup).alwaysOutputData,true);
  assert.equal(find(update).credentials.postgres.id,db.credentials.postgres.id);
  for(const n of original.nodes.filter(n=>![lookup,update,fallback,tool.name,found,check].includes(n.name)))
    assert.deepEqual(find(n.name).parameters,n.parameters,n.name);
  assert.doesNotMatch(find(update).parameters.options.queryReplacement,/\$(?!\()/);
  const args=Function('$','return '+find(update).parameters.options.queryReplacement.slice(3,-2));
  const load=Function('$json','$',find(found).parameters.jsCode);
  const validate=Function('$json','$',find(check).parameters.jsCode);
  for (const id of [36704,37071]){
    const lead={id,id_empresa:45};
    const start={Lead:lead,Empresa:{id:45},DadosLead:{numero:'different'}};
    const ref=k=>({first:()=>({json:k===lookup?lead:start})});
    assert.throws(()=>load({},ref),/não localizado/);
    assert.equal(load(lead,ref).json.id,id);
    assert.deepEqual(args(ref),[id,45]);
    start.Empresa.id=9;
    assert.throws(()=>args(ref),/divergente/);
    const ok={expected_id:id,expected_company:45,id:String(id),id_empresa:'45',status:'agendando',tipo_agendamento:'Presencial'};
    assert.equal(validate(ok,ref).json.status,'agendando');
    assert.equal(validate({...ok,status:'Visita Agendada',tipo_agendamento:'Online'},ref).json.tipo_agendamento,'Online');
    for(const bad of [{},{...ok,id:null},{...ok,id_empresa:9},{...ok,status:'ativo'}])
      assert.throws(()=>validate(bad,ref),/não confirmada/);
  }
}
verify(flow);
console.log('Validated lookup, tenant, status and downstream connections',flow.versionId);
// Exercise n8n's own expression parser and Postgres parameter binding. Only
// synthetic constants enter this flow. The query touches no application table.
if(process.argv.includes('--smoke')){
  const base=process.env.N8N_API_URL;
  assert.equal(base,'https://n8n2.katsuki.com.br');
  const path='visit-expression-'+randomUUID();
  const call=async(method,suffix='',body)=>{
    const res=await fetch(base+'/api/v1/workflows'+suffix,{method,redirect:'error',
      headers:{'X-N8N-API-KEY':process.env.N8N_API_KEY,'Content-Type':'application/json'},body:JSON.stringify(body)});
    assert(res.ok,method+' '+res.status);
    return res.json();
  };
  const testNodes=[
    {name:'Probe',id:randomUUID(),webhookId:randomUUID(),position:[0,0],type:'n8n-nodes-base.webhook',typeVersion:2,
      parameters:{httpMethod:'POST',path,responseMode:'lastNode',options:{}}},
    codeNode('Start Service Agent',randomUUID(),[200,0],function(){return {json:{Empresa:{id:901},Lead:{id:99001,id_empresa:901}}}}),
    codeNode(lookup,randomUUID(),[400,0],function($json){return {json:$json.Lead}}),
    structuredClone(node(found)),structuredClone(node(update)),structuredClone(node(check))
  ];
  testNodes[4].parameters.query="select $1::bigint as expected_id,$2::bigint as expected_company,$1::bigint as id,$2::bigint as id_empresa,'agendando' as status,'Presencial' as tipo_agendamento";
  const links=Object.fromEntries(testNodes.slice(1).map((n,i)=>[testNodes[i].name,wire(n.name)]));
  const test=await call('POST','',{name:path,nodes:testNodes,connections:links,settings:{executionOrder:'v1'}});
  assert(test.id && test.name===path && test.id!==id);
  try{
    await call('POST','/'+test.id+'/activate',{});
    const response=await fetch(base+'/webhook/'+path,{method:'POST',redirect:'error',headers:{'Content-Type':'application/json'},body:'{}'});
    const result=await response.json();
    assert.equal(Number(result.id),99001);
    assert.equal(Number(result.id_empresa),901);
    assert.equal(result.status,'agendando');
    console.log('n8n expression and read-only Postgres probe passed',test.id);
  }finally{
    await call('POST','/'+test.id+'/deactivate',{});
    await call('DELETE','/'+test.id);
    console.log('Probe removed',test.id);
  }
}
if(process.argv.includes('--apply')){
  assert.equal(process.env.N8N_API_URL,'https://n8n2.katsuki.com.br');
  async function api(method='GET',suffix='',body){
    const res=await fetch(process.env.N8N_API_URL+'/api/v1/workflows/'+id+suffix,{method,redirect:'error',
      headers:{'X-N8N-API-KEY':process.env.N8N_API_KEY,'Content-Type':'application/json'},body:JSON.stringify(body)});
    if(!res.ok) throw Error(method+' '+res.status);
    return res.json();
  }
  const live=await api();
  assert.equal(live.versionId,original.versionId);
  assert.equal(live.activeVersionId,live.versionId);
  const {executionOrder,errorWorkflow,availableInMCP}=settings;
  const saved=await api('PUT','',{name,nodes,connections,settings:{executionOrder,errorWorkflow,availableInMCP}});
  let current=await api();
  assert.equal(current.versionId,saved.versionId);
  if(current.activeVersionId!==saved.versionId){
    await api('POST','/activate',{versionId:saved.versionId});
    current=await api();
  }
  assert(current.active && current.activeVersionId===saved.versionId);
  assert.equal(current.settings.errorWorkflow,errorWorkflow);
  verify(current.activeVersion);
  console.log('Active',current.activeVersionId);
}
