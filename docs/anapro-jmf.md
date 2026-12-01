# Carteira Anapro da JMF

O gestor usa o login normal do Hub. O vínculo da carteira é com o UUID do usuário autenticado e com a empresa. Gerentes e corretores são dimensões do relatório. A habilitação desta tela não concede outros papéis nem altera as permissões dos demais módulos do Hub.

## Ativação

1. Instale `docs/anapro-jmf.sql` no banco do Hub após a instalação da Secretária. Publique a versão correspondente de `hub-secretary-worker` e do frontend.
2. No cadastro de usuários do Hub, associe o gestor confirmado à empresa JMF com o papel de gestor ativo. Confira o ID da empresa e o e-mail antes do provisionamento. Execute a instrução parametrizada abaixo com acesso administrativo. O telefone usa DDI + DDD + número, só dígitos. Pode ficar nulo até a confirmação do destinatário.

```sql
insert into public.hub_anapro_portfolios(company_id,manager_uid,phone)
select u.id_empresa,u.auth_user_id,$3
from public.crm_users u
where u.id_empresa=$1 and lower(u.email)=lower($2)
  and u.auth_user_id is not null and u.active and u.role::text in ('manager','gestor')
returning company_id;
```

3. Confirme uma linha retornada. Ao entrar no Hub, o gestor verá a demonstração até a primeira carga. Importe o ZIP original ou o XLSX de uma exportação completa da JMF, confira a quantidade e informe a data da extração. A confirmação substitui a posição anterior numa única atualização. Vínculos de equipe persistem. O arquivo original e os dados de contato dos leads não são armazenados por este módulo.
4. Cadastre os gerentes de cada corretor. Quando disponível, o e-mail do usuário atendendo identifica o corretor nas próximas cargas. Contas de recepção e responsáveis vazios ficam pendentes de atribuição.
5. Confira a prévia com o gestor. Para envio, valide o canal e o agendamento periódico do worker da Secretária para a empresa. O canal deve estar habilitado na configuração do Hub. Apenas então habilite o resumo semanal. A semana começa segunda às 9h em São Paulo, com envio no próximo processamento elegível dessa semana e uma carga de no máximo seis dias anteriores à data do processamento.

## Operação

O resumo registra o estado das fases na data da exportação. O alerta de inatividade usa a última atividade informada pela Anapro, inclusive criação ou log de sistema. Atendimentos com data de conclusão, status encerrado ou conversão confirmada ficam fora desse alerta. A opção de envio vem desativada.

O processamento utiliza o canal e as credenciais do transporte existente. As entregas da carteira são auditadas em `private.anapro_dispatch` por empresa e semana. Respostas de limitação de taxa podem ser tentadas novamente após uma hora. Em caso de falha incerta ou interrupção, confira o provedor antes de qualquer reenvio manual. O piloto não exige token da Anapro.
