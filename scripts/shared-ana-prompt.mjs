import { randomUUID } from "node:crypto";
const code = (name) => `const context=$('${name}').item.json.context;
let result={action:'error',text:''};
try{
 const choice=($json.body??$json).choices[0];
 if(choice.finish_reason!=='stop')throw Error('incomplete');
 const r=JSON.parse(choice.message.content);
 if(['reply','handoff','declined','opt_out'].includes(r.action)&&typeof r.text==='string'&&r.text.length<=3500&&(r.action!=='reply'||r.text.trim()))result=r;
}catch{}
return {json:{context,decision:JSON.stringify(result)}};`;
function model(node, source) {
  const credentials = source.nodes.find(
    (n) => n.name === "Transcrever resposta em áudio",
  ).credentials;
  if (!credentials.openAiApi) throw Error("Missing existing provider");
  Object.assign(node, {
    type: "n8n-nodes-base.httpRequest",
    typeVersion: 4.2,
    credentials,
    parameters: {
      method: "POST",
      url: "https://api.openai.com/v1/chat/completions",
      authentication: "predefinedCredentialType",
      nodeCredentialType: "openAiApi",
      sendBody: true,
      specifyBody: "json",
      jsonBody: "={{ $json.context.request }}",
      options: {
        timeout: 45000,
        response: { response: { neverError: true, responseFormat: "json" } },
      },
    },
    onError: "continueRegularOutput",
    retryOnFail: false,
  });
}
export function rehearsal(h, p) {
  const get = (name) => h.nodes.find((n) => n.name === name);
  if (h.connections["Contexto simulado"].main[0][0].node !== "Preparar decisão")
    throw Error("Unexpected rehearsal");
  get("Preparar decisão").parameters.jsCode = "return {json:{context:$json.context}};";
  const m = get("Interpretar com Jev");
  model(m, p);
  m.name = "Gerar resposta da Ana";
  h.connections["Preparar decisão"].main[0][0].node = m.name;
  h.connections[m.name] = h.connections["Interpretar com Jev"];
  delete h.connections["Interpretar com Jev"];
  get("Validar decisão").parameters.jsCode = code("Preparar decisão");
  return h;
}
