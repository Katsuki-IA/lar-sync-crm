# Gestão dos retornos de teste da Andrade Ribeiro

Depois de ar-unified.sql, instalar ar-tasks.sql e ar-tasks-verify.sql. O estado inicial é desabilitado. A execução exige o piloto privado da empresa 19 ativo. O fluxo usa somente o lead 41074 e retornos com a marca do piloto. Visitas ficam fora do escopo. Vincular a mesma credencial de cabeçalho aos dois nós HTTP, de consulta e de atualização.

## Modos

- Simulação por seis horas a partir de sampled_at. A coluna sample de private.ar_task_control recebe apenas os campos idlead, idtarefa, nome técnico, data e situacao dos retornos do piloto. Nenhuma credencial deve ser colocada no SQL. Não há escrita nem confirmação.
- Operação v4 exige vincular a credencial HTTP Header Auth do n8n ao nó do CV (Authorization, Bearer temporário). Desabilitar o histórico de execuções antes de ativar e conferir a configuração publicada. Remover sample e definir enabled_until sem ultrapassar a validade da credencial. Começar com allow_patch falso e conferir a listagem antes de liberar edições.
- Para pausar, desabilitar allow_patch e limpar enabled_until. Conferir operações em curso antes de repetir pedidos.

## Teste

Rodar ar-tasks.test.sql com piloto ocioso. Os dados são fictícios e as chamadas pg_net são revertidas. O arquivo não chama PATCH real. Os comandos aceitam texto ou áudio com número da tarefa, por exemplo “reagendar tarefa 99001 para amanhã às 15h”. O usuário pode desistir com CANCELAR. No modo de edição, a confirmação por SIM escrito ou reação 👍 na prévia atual provoca nova leitura. Se a tarefa mudou, o pedido é rejeitado. O fluxo envia apenas uma alteração por ticket e confere o resultado no CV. Em falha após PATCH, conferir a ficha antes de repetir. A API v4 não oferece nesta integração uma operação atômica entre leitura e edição.
