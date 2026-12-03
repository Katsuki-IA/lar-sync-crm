export function protect(w) {
 const source='Descarta se msg e antiga', target='Número de Teste?';
 const claim='Reservar mensagem recebida', gate='Continuar somente mensagem nova';
 const pg=w.nodes.find(n=>n.name==='Atualiza HUB');
 const call=w.nodes.find(n=>n.name==='Call Fluxo Desmembrado');
 const edge=node=>({main:[[{node,type:'main',index:0}]]});
 if(w.connections[source].main[0][0].node!==target || !pg.credentials.postgres || !call) throw Error('Unexpected workflow');
 w.nodes.push({id:'83252118-89c8-41d6-948a-c7089083f182',name:claim,type:pg.type,typeVersion:2.6,credentials:pg.credentials,position:[2032,640],parameters:{operation:'executeQuery',query:`with claimed as (
 insert into private.wa_inbound_claim(phone_number_id,message_id,execution_id)
 values ($1,$2,$3) on conflict do nothing returning 1
) select exists(select 1 from claimed) as acquired`,options:{queryBatching:'independently',queryReplacement:'={{ [$json.phone_number_id, $json.message_id, String($execution.id)] }}'}}},
 {id:'938155a1-e831-4e46-baa7-6c213cd9258e',name:gate,type:'n8n-nodes-base.code',typeVersion:2,position:[2240,640],parameters:{mode:'runOnceForEachItem',jsCode:"if ($json.acquired !== true) return null;\nreturn {json: $('Descarta se msg e antiga').item.json};"}});
 w.connections[source]=edge(claim);w.connections[claim]=edge(gate);w.connections[gate]=edge(target);
 call.retryOnFail=false;
 return w;
}
