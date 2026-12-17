# Renovação do acesso v4 no piloto AR

O token v1 continua independente. A [autenticação v3+ do CV](https://desenvolvedor.cvcrm.com.br/docs/como-autenticar-nas-apis-do-cv-crm-com-bearer-token) usa o painel gestor e emite um JWT temporário. Somente o nó Login CV usa a credencial Custom Auth com email, senha e painel no objeto body. Limitar a credencial a ar.cvcrm.com.br. Não salvar dados de execução, fixar exemplos ou incluir cabeçalhos de autenticação em logs.

1. Instalar ar-auth.sql uma vez. Executar ar-auth.test.sql integralmente em banco de teste. A simulação usa transação revertida e o nome reservado da chave no Vault.
2. Importar ar-auth.n8n.json com a credencial Postgres do piloto e Custom Auth no login. Verificar as três configurações de histórico antes de ativar. Habilitar enabled em private.ar_cv_session com online falso para testar sem estender a janela dos consumidores.
3. Confirmar last_code 200, last_ok e valid_until após login e consulta de tarefas do teste 41074. Não consultar o JWT em texto aberto. A agenda consulta a fila a cada dois minutos. Um ticket só pode ser concluído uma vez. Após erro de autenticação, conferir a credencial antes de antecipar next_try. Uma tentativa normal ocorre cerca de 32 minutos antes da expiração.
4. Atualizar os fluxos de tarefas e etapa com os arquivos da mesma versão, manter as credenciais Postgres e validar uma leitura. Ativar online e sincronizar enabled_until com valid_until apenas se a agenda estiver autorizada e fora de simulação. A renovação não altera allow_patch.
5. Para suspender a renovação, desativar o fluxo de login e online. Para interromper também o acesso dos consumidores, desligar enabled e anular enabled_until. Para reversão, restaurar os dois fluxos anteriores com uma credencial temporária ainda válida e o respectivo prazo.

O nó Validar sessão aceita respostas com token na raiz ou em data. O campo exp do JWT limita a duração, mas a autorização é verificada pelo próprio CV na leitura de tarefas. diagnostics guarda apenas indicadores, duração e código HTTP. Não enviar respostas brutas para o banco. A credencial não é usada para a v1.
