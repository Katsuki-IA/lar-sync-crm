# Carteiras da Andrade Ribeiro

Empresa 19, CRM Comercial, visão do superadministrador. A lista aprovada de cinco equipes está em private.ar_cv_team e private.ar_cv_broker. São vínculos do relatório, independentes de contas de acesso e destinatários de WhatsApp. A seleção é explícita. Revisar afastamentos e mudanças de equipe no CV antes de liberar envios.

O fluxo n8n XLMpgzPhWOSoTqvD chama private.ar_cv_tick a cada minuto. A função inicia outra leitura uma hora após concluir a anterior. A duração depende da paginação. Mantém a última versão completa até validar todas as páginas, inclusive responsáveis e contagens. Falhas repetidas adiam a próxima tentativa por 30 minutos. A primeira carga e as atualizações não geram notificações.

A consulta v1 usa as credenciais já cadastradas para a empresa 19. O n8n recebe apenas o estado da operação. O pg_net mantém respostas transitórias até o processamento ou a limpeza normal. O painel recebe agregados e calcula prévias locais. Etapas 3 e 6 ficam fora da carteira ativa. Os prazos usam o dia da publicação em São Paulo e o maior data_cad das interações fornecidas pelo CV, incluindo anotações. Datas ausentes ou futuras ficam separadas. O indicador não prova contato humano.

Instalação inicial já realizada no projeto do Hub. Para outro ambiente compatível, aplicar ar-cv-sync.sql e ar-cv-summary.sql uma vez e revisar a credencial PostgreSQL antes de importar o fluxo. Não duplicar o agendamento. Consultar private.ar_cv_state para conferir published, failure e next_run. Para pausar, desativar o fluxo ou definir paused=true nessa tabela. Isso preserva a leitura publicada e não altera o CV.
