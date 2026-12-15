# Envio por etapa de follow-up no MyHub

Versão candidata de 15/12/2026. A instalação do SQL deixa a lista de empresas vazia. O painel escolhe as etapas, o atraso, a continuidade do atendimento e as filas. A liberação do envio é separada e feita por empresa no banco.

## Fluxo

O n8n já confirma o registro da etapa no Hub ao concluir o evento do CRM. A transição de processing para completed dispara a avaliação da empresa e do evento. O ID da etapa vem do evento, pois o campo id_situacao da cadência pode ser nulo ou pertencer ao sistema externo. Usamos o contexto do disparo V2 (no_reply para sem resposta, engaged ou scheduling para com contato). O evento de conclusão existente para o mesmo disparo tem prioridade, mesmo se ainda estiver aguardando ou tiver falhado.

O atraso conta desde o registro do evento de envio. A fila usa o bloqueio transacional por lead do sistema atual. A qualificação pendente mantém prioridade. O pedido de follow-up pode ser restaurado pela rotina de qualificação se esta for retirada. O worker revalida a decisão antes do envio. Trocas de configuração ou de etapa, intervenção humana, saída da cadência por mudança de status e envio externo confirmado impedem o envio. A verificação antes do POST reduz duplicidade, mas não oferece garantia de execução única na API de terceiros em falhas de rede.

A IA continua respondendo por padrão, sem alterar o status do atendimento ou mover o cartão para Enviado CRM. A opção independente de enviar os próximos follow-ups vem desligada. Quando a fila confirma o envio, o Hub encerra a inscrição de origem e cancela os lembretes ainda na fila. Desligar a IA também encerra a cadência. Envios por qualificação e pós-cadência seguem suas próprias regras. Os campos de fila do CV ficam vazios por padrão. Um pedido de visita mantém a fila explícita que já tiver. A opção de fila para visita se aplica ao fluxo de agendamento, sem alterar a regra que verifica a etapa com contato.

## Simulação de leitura em 15/12/2026, por volta das 09h41 de Brasília

Recorte móvel de 30 dias. Última correspondência por lead após a gravação da configuração, com as novas filas vazias e continuidade ligada. O cálculo consulta a etapa e o status atuais. Não reconstrói a situação histórica no segundo do envio e não autoriza recarga retroativa.

| Empresa | Elegível agora | Etapa ou atendimento mudou | Pós-cadência prioritária |
|---|---:|---:|---:|
| JCézar | 35 | 107 | 0 |
| ABCR | 81 | 3 | 0 |
| ABCR Prospecção | 8 | 0 | 0 |
| Nova SS | 5 | 1 | 0 |
| Nature | 14 | 0 | 0 |
| Inocoop | 0 | 0 | 25 |
| Inocop Prospecção | 0 | 0 | 0 |
| Andrade Júnior | 0 | 0 | 0 |

## Homologação e piloto

1. Validar docs/hub-followup-v2-candidato.sql e em seguida docs/hub-followup-continuity.sql em homologação antes das duas funções e do painel. O painel e a função de envio leem as colunas novas. Não antecipar sua publicação.
2. Atualizar external-crms-dispatch, external-crms-dispatch-worker e o painel a partir do mesmo commit. Conferir que apenas o serviço pode chamar hub_prepare_followup_dispatch. Não é preciso editar os workflows n8n.
3. Para observar novos eventos, criar apenas a entrada da empresa 32 em private.hub_followup_rollout com live falso e starts_at atual. Conferir as decisões da empresa em private.hub_followup_decisions. O resultado would_enqueue não solicita envio.
4. Conferir a fila de follow-up da JCézar e a opção de continuidade com o responsável antes de liberar envios reais. Atualizar starts_at para o instante de liberação e live para verdadeiro somente para essa empresa. Conferir trigger_reference, atraso, resposta do CV, situação e distribuição real no CV no primeiro caso. Não ampliar automaticamente para as demais empresas.
5. Para suspender, desligar live. O worker cancela pedidos ainda não preparados na revalidação. Conferir jobs já em processamento e envios externos em curso. Para desfazer o código, manter as colunas até reverter funções e painel. Nunca reverter o worker com pedidos de follow-up pendentes ou alternativas de qualificação sem antes reconciliá-los.

## Verificação

Rodar npm test -- src/lib/hub-followup-v2.test.ts no checkout. Os testes usam PostgreSQL local via PGlite com estrutura reduzida e uma função de inserção de fila de teste. Não exercitam rede, concorrência real ou a distribuição por corretores. O envio retroativo exige uma revisão independente de recibos e do estado atual no CRM externo.
