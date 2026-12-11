const assert = require('node:assert/strict');
const {nodes} = require('./workflow.json');
const send = nodes.find(n => n.name === 'Envia Aviso Agendamento');
assert.equal(send.parameters.jsonBody, '={{ $json.payload }}');
const build = new Function('$input', '$', nodes.find(n => n.name === 'Somente visita reservada').parameters.jsCode);
const data = {nome:'João "Silva"', hora_formatada:'14h00', numero:'5500000000000'};
const run = json => build({first:()=>({json})},()=>({first:()=>({json:data})}));
assert.deepEqual(run({success:true}), []);
for(const template_name of ['lembrete_agendamento','lembrete_agendamento_hoje']){
  const payload = run({id:1,template_name})[0].json.payload;
  assert.equal(payload.template.name, template_name);
  assert.equal(payload.to, data.numero);
  assert.deepEqual(payload.template.components[0].parameters.map(p=>p.text),[data.nome,data.hora_formatada]);
}
