# Etapas de leads da Andrade Ribeiro

Consulta de 16/12/2026 com a credencial de leitura da empresa 19. Os destinos abaixo são os que o [workflow do CV](https://desenvolvedor.cvcrm.com.br/reference/retornarsituacoesedisponiveis) marcou como disponíveis. A tabela serve para conferência e não autoriza escrita.

| ID | Etapa atual | Destinos disponíveis |
|---:|---|---|
| 1 | Aguardando Atendimento | Aguardando Atendimento Corretor, Em atendimento - IA |
| 2 | Aguardando Atendimento Corretor | Aguardando Atendimento, Descartado, Em Atendimento |
| 3 | Descartado | Aguardando Atendimento Corretor |
| 4 | Em Atendimento | Descartado, Visita Agendada, Follow-Up 15 Dias, Leads Vencidos do Corretor |
| 5 | Reserva | Descartado, Venda Realizada, Análise de Crédito |
| 6 | Venda Realizada | Aguardando Atendimento |
| 7 | Análise de Crédito | Descartado, Reserva |
| 8 | Visita Realizada | Descartado, Venda Realizada, Em Negociação |
| 9 | Visita Agendada | Descartado, Visita Realizada |
| 12 | Follow-Up 15 Dias | Descartado, Visita Agendada |
| 13 | Em atendimento - IA | Aguardando Atendimento Corretor, Descartado, Qualificado - IA |
| 14 | Qualificado - IA | Aguardando Atendimento Corretor, Em Atendimento |
| 15 | Simulação | Descartado, Visita Realizada, Em Negociação |
| 16 | Em Negociação | Simulação |
| 17 | Leads Vencidos do Corretor | Em Atendimento SDR |
| 18 | Em Atendimento SDR | Descartado, Visita Agendada |

## Uso no piloto

Instalar ar-stages.sql depois de ar-tasks.sql e ar-unified.sql. O comando “Etapas do teste” usa o fluxo de consultas existente. Cada consulta relê a ficha #41074 e as opções da etapa atual. O acesso é limitado ao número do piloto. A consulta não cria compromissos ou altera a etapa. Rodar ar-stages.test.sql com a fila ociosa em transação revertida.

## Cuidados para a futura edição

- A flag proposta pertence a Reserva. Um pedido de proposta não comprova reserva.
- A partir de Visita Agendada, o fluxo não oferece Em Negociação diretamente. Visita Realizada requer confirmação de que a visita ocorreu.
- [Alterar a situação](https://desenvolvedor.cvcrm.com.br/reference/atualizarleadsituacao) exige autorização própria do perfil gestor. Conferir novamente as opções antes de qualquer escrita. Para descartar, consultar motivo, submotivo e descrição exigidos. Não executar etapas intermediárias em sequência automática.
- O andamento do lead e a situação de uma tarefa de visita são campos distintos.
