O cron das 9h usa America/Sao_Paulo. O modelo de hoje precisa de aprovação. A reserva por empresa, lead, visita, data e hora impede repetição. Uma recusa explícita libera a reserva. Se meta_id estiver vazio após falha ambígua, conferir a Meta antes de liberar manualmente.

A fila private.visit_delivery consulta o CV a cada dois minutos, um item por vez. Consultas falhas têm até cinco tentativas. Para repetir somente o CRM, após confirmar que não há interação no CV, atualizar a linha específica para cv_state='pending', attempts=0, next_try=now(). O estado review exige conferência do POST. Verificar também pendências sem vínculo ou credenciais. legacy identifica avisos anteriores à implantação.

O teste SQL usa a visita 1649 como referência e executa rollback. Aplicar a migração antes de publicar o workflow existente Mv0eUkTI8WspBnOR. Não criar outro webhook.
