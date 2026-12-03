# Entrada do WhatsApp

Aplicar a migração antes de usar protect(w) de scripts/protect-inbound.mjs na versão ativa do Webhook Whats. Não versionar a definição completa. A chave é o número da empresa e o ID da mensagem. A reserva permanece após falhas para impedir reenvio parcial.

## Recuperação manual

Localizar a execução pelo execution_id em private.wa_inbound_claim. Conferir as execuções filhas, os registros de saída e as confirmações da Meta. Se houve envio parcial ou incerto, manter a reserva e reconciliar apenas as partes pendentes. Se nenhuma saída ocorreu e todas as execuções terminaram, retomar uma única vez a partir da etapa posterior à reserva com os dados originais, respeitando a janela e o atendimento humano. Registrar a intervenção. Não apagar reservas em lote. Uma nova entrega antiga pode ser descartada pela janela já existente de 200 segundos.
