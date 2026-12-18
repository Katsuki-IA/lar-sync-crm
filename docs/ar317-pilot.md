# Piloto da Gabriela, corretora 317

O número e a ficha #41136 são exclusivos da segunda simulação. A carteira vem da Central de Vendas AR. As alterações exigem confirmação e só podem atingir a ficha de teste. Os alertas gerais existentes continuam no primeiro piloto. O segundo recebe apenas as novas atribuições da Gabriela.

Instalar uma vez após ar-new-lead, ar-daily-clean, ar-auth e ar-tester. Na mesma transação fornecer ar.second_phone e ar.fixture_phone em formato internacional numérico, por parâmetros locais. O SQL começa desativado. Rodar os testes em transação revertida antes de liberar. Publicar os dois fluxos ar317 no n8n vinculando a credencial Postgres privada do piloto, sem histórico de execução. Ativar ar317.ar_pilot.enabled. Para pausar, desligar essa chave e conferir operações pendentes.

As funções no esquema reservado ar317 são versões isoladas das funções privadas na instalação. Revisar mudanças de mensagens e regras em ambos os esquemas. O login CV é compartilhado. Cada piloto tem suas próprias filas, prévias, lembretes, históricos e validações de identidade.
