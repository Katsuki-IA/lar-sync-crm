# Simulação da Prospecção 1

O operador autorizado usa /iniciar, /reiniciar e /sair. A abertura reproduz o texto do template zero. A sessão de texto dura 24 horas. Reiniciar ou sair limpa o contexto e invalida respostas pendentes. A simulação não agenda reuniões, cria oportunidades ou envia avisos à equipe.

O cadastro Atendimento do Painel Katsuki IA e o editor de superadministradores no Hub compartilham prompt_especifico da empresa 35. Cada turno relê o texto. A simulação usa GPT-4.1 mini com saída estruturada. O histórico anterior continua no contexto até reiniciar. Os templates e as regras da campanha real permanecem separados.

Aplique a migração de prompt e a transformação rehearsal de scripts/shared-ana-prompt.mjs apenas sobre o fluxo de teste original instalado por scripts/kp-rehearsal.mjs. Não versione a definição completa do webhook. O script SQL test-ana-prompt.sql usa rollback e substitui o transporte para testar sem enviar mensagens.
