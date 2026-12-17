import {randomUUID} from 'node:crypto';
export function install(w,source,phone){
 if(!/^55(31|41)9\d{8}$/.test(phone))throw Error('Invalid tester');
 const find=name=>w.nodes.find(n=>n.name===name);
 const old=w.connections.Normaliza;
 if(old.main[0][0].node!=='dedupe_key1'||find('Teste autorizado?'))throw Error('Unexpected route');
 const add=(name,type,version,parameters,x,y,extra={})=>w.nodes.push({id:randomUUID(),name,type:'n8n-nodes-base.'+type,typeVersion:version,parameters,position:[x,y],...extra});
 const edge=name=>({node:name,type:'main',index:0});
 const link=(name,...next)=>w.connections[name]={main:next.map(n=>n?[edge(n)]:[])};
 const code=(name,js,x,y)=>add(name,'code',2,{mode:'runOnceForEachItem',jsCode:js},x,y);
 const branch=(name,expr,x,y)=>add(name,'if',2.3,{conditions:{options:{caseSensitive:true,leftValue:'',typeValidation:'strict',version:3},conditions:[{id:randomUUID(),leftValue:'={{ '+expr+' }}',rightValue:'',operator:{type:'boolean',operation:'true',singleValue:true}}],combinator:'and'},options:{}},x,y);
 const db=(name,query,values,x,y)=>add(name,'postgres',2.6,{operation:'executeQuery',query,options:{queryBatching:'independently',queryReplacement:'={{ '+values+' }}'}},x,y,{credentials:find('Reservar mensagem recebida').credentials});
 const channel="$json.phone_number_id === '1436339762890531'";
 const phones=JSON.stringify([phone,phone.slice(0,4)+phone.slice(5)]);
 branch('Teste autorizado?',channel+" && (($json.kind === 'message' && "+phones+".includes($json.from)) || ($json.kind === 'status' && $json.raw.status.biz_opaque_callback_data === 'kp35-rehearsal'))",800,380);
 code('Entrada do teste',"if ($json.kind !== 'message') return null; const m=$json.raw.message; return {json:{event:{sender:$json.from,channel:$json.phone_number_id,id:m.id,ts:m.timestamp,body:m.text?.body ?? m.button?.text ?? ''}}};",1000,40);
 db('Sessão de teste','select private.kp_rehearse($1::jsonb) as result','[JSON.stringify($json.event)]',1220,40);
 branch('Fora da simulação?',"$json.result.route === 'normal'",1440,40);
 code('Restaurar mensagem normal',"return {json:$('Normaliza').item.json};",1440,340);
 code('Contexto simulado',"return $json.result.route==='classify'?{json:{context:$json.result.context}}:null;",1640,40);
 const names=['Preparar decisão','Interpretar com Jev','Validar decisão'];
 names.forEach((name,i)=>{
   if(find(name))throw Error('Name collision');
   const n=source.nodes.find(n=>n.name===name);
   if(!n)throw Error('Missing classifier');
   w.nodes.push({...n,id:randomUUID(),position:[1840+i*220,40]});
 });
 db('Encaminhamento simulado','select private.kp_rehearse($1::jsonb,$2::bigint,$3::text) as result','[JSON.stringify($json.context.event),$json.context.generation,$json.decision]',2520,40);
 link('Normaliza','Teste autorizado?');
 link('Teste autorizado?','Entrada do teste','dedupe_key1');
 link('Entrada do teste','Sessão de teste');
 link('Sessão de teste','Fora da simulação?');
 link('Fora da simulação?','Restaurar mensagem normal','Contexto simulado');
 link('Restaurar mensagem normal','dedupe_key1');
 link('Contexto simulado',names[0]);link(names[0],names[1]);link(names[1],names[2]);link(names[2],'Encaminhamento simulado');
 return w;
}
