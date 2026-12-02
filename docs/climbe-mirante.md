# Climbe Sales — Andrade Júnior · Mirante

A empresa 42 opera no HUB e envia leads ao painel Mirante da Climbe. A fila do HUB atende aos follow-ups. O dispatch também atende ao envio manual e à visita agendada. O token fica em `credentials.climbe_crm_token`. O painel é definido por `credentials.pipeline_id`. [Manual oficial da API](https://climbe-sales.readme.io/reference) · [CRM da Mirante](https://climbesales.wts.chat/)

| Operação | API | Uso |
|---|---|---|
| Criar ou localizar contato | POST /core/v1/contact | Upsert pelo telefone, com tags e e-mail válido quando disponível |
| Localizar oportunidade | GET /crm/v2/panel/card | Busca por painel, contato e status OPEN |
| Criar oportunidade | POST /crm/v2/panel/card | Associa contato e etapa ao novo card |
| Atualizar oportunidade | PUT /crm/v3/panel/card/{id} | Atualiza a etapa e, quando disponível, o vencimento da visita |
| Gravar resumo | POST /crm/v1/panel/card/{id}/note | Acrescenta uma nota ao card |

O HUB registra o UUID do card em `crm_external_crm_send_logs.external_id`. Na configuração inicial, o envio sem contato ocorre no Follow Up 4, com atraso de 60 minutos. Com contato, o gatilho é Visita Agendada. A etapa padrão é Aguardando atendimento, os qualificados vão para Qualificado / Consultor, as visitas para Visita ao decorado e os perdidos para Sem interesse / Perdido.

O fluxo de referência também contém ações manuais para gravar conversa, marcar resposta, cancelar visita e transferir ao consultor. O cancelamento limpa o vencimento. A transferência pode atribuir um usuário quando o responsável é configurado. [Fluxo de referência](https://n8n2.katsuki.com.br/workflow/qNiC07x86pYP6yqu)

[Contatos](https://climbe-sales.readme.io/reference/post_v1-contact) · [Consulta de cards](https://climbe-sales.readme.io/reference/get_v2-panel-card) · [Criação de card](https://climbe-sales.readme.io/reference/post_v2-panel-card) · [Edição de card](https://climbe-sales.readme.io/reference/put_v3-panel-card-id) · [Notas](https://climbe-sales.readme.io/reference/post_v1-panel-card-cardid-note)
