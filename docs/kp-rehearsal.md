# Simulação da Prospecção 1
A autorização depende do canal e do número configurado em private.kp_test_operator e no roteador do webhook. Cadastre os dois juntos. Não versione números pessoais.
Use /iniciar ou /reiniciar para abrir uma sessão de texto de 24 horas. /sair encerra a sessão e apaga o contexto da simulação. Fora da sessão o fluxo normal permanece ativo.
A abertura usa o texto atual da etapa zero. As três etapas de classificação são copiadas do fluxo de respostas na implantação. Sincronize essas etapas se a classificação mudar. A transferência e a parada são simuladas. Não há follow-ups automáticos, aviso à equipe ou criação de lead de teste.
Para conferir falhas do provedor, consulte o código HTTP de net._http_response pelo last_request. Não repita um envio incerto. O teste SQL substitui o envio por uma operação local e executa em transação revertida.
