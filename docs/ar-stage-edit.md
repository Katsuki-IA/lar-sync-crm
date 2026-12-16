# Piloto AR, mudança de etapa do teste 41074

Instalar ar-stage-edit.sql após ar-stages-ack.sql. Vincular os nós Postgres e o cabeçalho HTTP às mesmas credenciais do fluxo privado de tarefas AR 19. Manter o histórico desativado e respeitar a validade de ar_task_control. Para pausar, desativar o fluxo de etapa e aguardar o fim de pedidos em andamento.

O comando “Visita realizada no teste” pede prévia somente para 9 → 8. Preserva o atendimento aberto. Após SIM escrito ou reação 👍 na prévia atual, consulta de novo o lead e as transições. O n8n recebe um único ticket e envia um PATCH fixo, sem reativação. O CV pode mudar entre leitura e envio. Em resposta incerta, conferir o registro antes de repetir. O fluxo não conclui a atividade de agenda.

Rodar ar-stage-edit.test.sql integralmente com rollback em ambiente de teste. Os retornos simulam 403 e 200. Nenhuma confirmação é enviada ao CV durante a simulação.
