export function protect(w) {
 const name='Insert supabase RPC', gate='Processar status novo', n=w.nodes.find(x=>x.name===name);
 if(!n.parameters.url.endsWith('/insert_wa_status_event') || !n.parameters.jsonBody.includes('p_raw: s') ||
    w.connections[name].main[0][0].node!=='Meta recusou marketing 131050?') throw Error('Unexpected status branch');
 n.parameters.headerParameters.parameters=n.parameters.headerParameters.parameters.filter(h=>h.name.toLowerCase()!=='prefer');
 n.parameters.url=n.parameters.url.replace(/insert_wa_status_event$/, 'hub_record_wa_status');
 n.parameters.jsonBody=n.parameters.jsonBody.replace('p_raw: s','p_execution_id: String($execution.id), p_raw: s');
 w.nodes.push({id:'95d1f400-7831-420f-a3fe-b4a3e7526295',name:gate,type:'n8n-nodes-base.code',typeVersion:2,
 position:[n.position[0]+110,n.position[1]+170],parameters:{mode:'runOnceForEachItem',
 jsCode:"if (typeof $json.process_event !== 'boolean') throw Error('Resposta de status inválida'); return $json.process_event ? {json:{}} : null;"}});
 w.connections[gate]=w.connections[name];
 w.connections[name]={main:[[{node:gate,type:'main',index:0}]]};
 return w;
}
