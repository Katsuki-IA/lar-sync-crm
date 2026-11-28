# Prospecção 35/36: sem resposta automática + sugestão de resposta no campo de digitação

## O que muda para você
- Abertura (step 0) e lembretes (steps 1 a 3) ficam iguais.
- Quando o lead responde, nenhuma mensagem sai sozinha. Os lembretes pendentes são cancelados e a conversa vai direto para atendimento humano (mesmo efeito do handoff atual, com aviso "Interessado" e etapa de interesse).
- opt_out e wrong_person continuam só parando a cadência, sem mensagem.
- Em /conversas, a resposta sugerida pelo método Meta Batida já aparece escrita no campo, com o selo "Sugestão do método" e os botões "Gerar outra" e "Limpar". Nada é enviado sem você clicar.
- Cada parágrafo separado por linha em branco sai como uma mensagem separada, na ordem. Isso é simples de fazer.

## 1. Desligar a resposta automática (banco, SQL candidato + testes)
Arquivo novo: `docs/prospect-no-auto-reply.sql`. Você aplica; o Lovable não aplica.
- `private.kp_capture_reply` (gatilho em wa_messages): continua cancelando os jobs pendentes. Quando a resposta for de contato 35/36 com status 'answered', chama a nova `private.kp_handoff_direct(contact, reply)` na mesma transação e grava a resposta como `done/decision='human_direct'`, nunca como `pending`.
- `private.kp_handoff_direct` nova: faz o que `kp_handoff_presented` faz hoje (contato 'human', `atendimento_humano=true`, `atendimento_humano_desde`, status do lead, mudança para `interested_stage_id` se estiver ativo, linha em `kp_handoffs` para o aviso), sem exigir step 4 aceito. Se a conversa já estiver com humano, só marca 'human'.
- `private.kp_apply_reply`: para 35/36, nenhuma ação cria job. identity_confirmed, automatic, interested, response_received e declined viram handoff direto ou encerramento. opt_out e wrong_person mantêm a parada sem mensagem.
- `private.kp_claim_reply`: passa a não devolver nada para 35/36. O n8n que consulta esse fluxo fica sem trabalho e não precisa ser alterado.
- `private.kp_claim(kind 'reply')` e reserva de jobs: filtro fixo `step <= 3` para 35/36. Também um gatilho de proteção `BEFORE INSERT OR UPDATE` em `kp_jobs` que rejeita step >= 4 com status pending para 35/36. Assim, nenhum caminho antigo consegue recriar esses jobs.
- Limpeza única: os jobs pendentes de steps 4/5/6 viram 'cancelled' (hoje há 1 no step 4) e as respostas em 'pending' ou 'processing' viram handoff direto.
- Pendente de conferência antes de escrever: `kp_schedule_offer_followups`, `kp_resume_followups_native` e `kp_is_fast_resume` podem agendar step >= 4. O gatilho de proteção cobre esses casos, mas vou ajustar as funções que o fizerem.
- Testes PGlite (`src/lib/prospect-no-auto-reply-sql.test.ts`, mesmo padrão dos testes de prospecção já existentes):
  - Uma resposta inbound não cria job de step >= 4, cancela os pendentes e aplica o handoff (atendimento_humano, etapa e kp_handoffs).
  - Cada ação do `kp_apply_reply` não gera job.
  - `kp_claim_reply` e `kp_claim('reply')` ficam vazios.
  - A inserção direta de um step 4 pendente é rejeitada.
  - opt_out e wrong_person param sem mensagem.
  - Steps 0 a 3 continuam sendo agendados e reservados normalmente (regressão).

## 2. Sugestão de resposta
Tabela nova `public.prospect_reply_suggestions` (no mesmo SQL candidato), com as colunas id, lead_id, id_empresa, inbound_message_id, suggestion_text, model, status (ready/used/discarded/superseded/error), created_at, used_at. Unique (inbound_message_id, id) e índice (lead_id, created_at desc). Leitura e atualização só para quem acessa o lead (`crm_can_access_lead`), com GRANTs e RLS. A gravação é feita só pelo servidor.

Como a sugestão é gerada (sem trigger + edge function, já que o projeto não usa edge functions):
- Sob demanda, por uma server function autenticada `getProspectSuggestion(leadId)`. Ao abrir a conversa, ou quando chega uma nova inbound pelo polling atual da tela:
  - se já existe sugestão para a última inbound, a função a devolve;
  - se não existe, ela gera a sugestão e salva.
- "Gerar outra" usa `regenerateProspectSuggestion`, que marca a anterior como superseded.
- Isso evita gastar com leads que ninguém abre e não depende do n8n. A limitação é que a geração acontece ao abrir a conversa, com 3 a 6 segundos de espera e o selo "Gerando sugestão…".
- Alternativa, se você preferir pronta antes de abrir: um job no banco disparado pelo gatilho e consumido por uma rota agendada. Isso é mais complexo e custa em todas as respostas.
- A sugestão só é mostrada quando é mais recente que a última mensagem humana enviada e a lead pertence às empresas 35/36.
- Contexto: histórico completo de `wa_messages` da conversa, em ordem, com papéis certos. Áudio entra com a transcrição, se a coluna já existir (vou conferir). Se não existir, entra "[áudio sem transcrição]". Também entram o nome da empresa do lead e o nome do lead.
- Prompt: arquivo `src/lib/prospect-suggestion-prompt.ts` com o playbook Meta Batida completo, fácil de editar. Opcionalmente, uma linha em `prompt_especifico` por empresa pode substituir o arquivo.
- Pós-processamento obrigatório no servidor:
  - remover travessões (— e –) e emojis;
  - bloquear "faz sentido?", "fico à disposição", "rapidinho" e "30 minutos" usados como justificativa;
  - no máximo 3 balões;
  - se algo bloqueado aparecer, o servidor gera de novo uma vez; se continuar, a frase é removida.
- Envio: o botão Enviar divide o texto por linha em branco e manda as mensagens em sequência pela rota de envio atual, esperando cada uma terminar. Se uma falhar, as seguintes não são enviadas e o texto que faltou volta para o campo. Ao enviar, a sugestão fica como `used`.

## Modelo e custo
- O projeto já usa OpenAI do lado do servidor (`OPENAI_API_KEY`, Secretária e Clara). A sugestão de base é gpt-4.1, igual à Clara.
- Custo estimado por sugestão, com cerca de 4 mil tokens de entrada (playbook + histórico) e 200 de saída: aproximadamente US$ 0,01, ou cerca de R$ 0,06. Um "Gerar outra" custa o mesmo.
- Se preferir Lovable AI (Gemini 2.5 Flash ou GPT-5 mini), fica em cerca de US$ 0,002 por sugestão, sem chave para gerenciar.

## Riscos
- O n8n pode ter um caminho próprio de envio fora de `kp_claim`. O gatilho de proteção em kp_jobs bloqueia step >= 4, mas um envio direto pela API do WhatsApp fora do banco não passa por ele. Preciso que você confirme se o fluxo de resposta do n8n só usa `kp_claim_reply`/`kp_apply_reply`.
- Todas as respostas viram humano, inclusive "ok" ou mensagens automáticas de ausência. O aviso "Interessado" vai disparar mais.
- A IA pode errar o degrau. Por isso ela nunca envia nada sozinha.
- O preço (R$ 1.247 + R$ 2.500) fica escrito no prompt. Se mudar, é preciso editar o arquivo.
- Steps 4/5 já aceitos e o histórico continuam como estão.

## Arquivos
- Novos:
  - `docs/prospect-no-auto-reply.sql`
  - `src/lib/prospect-no-auto-reply-sql.test.ts`
  - `src/lib/prospect-suggestion-prompt.ts`
  - `src/lib/prospect-suggestion.ts` (limpeza e divisão em balões, com testes)
  - `src/lib/prospect-suggestion.server.ts`
  - `src/lib/prospect-suggestion.functions.ts`
- Alterado: `src/routes/_authenticated/conversas.tsx` (campo preenchido, selo, botões e envio em sequência).
- `AGENTS.md`: uma regra nova para este fluxo.
- Nada é publicado e nenhum SQL é aplicado pelo Lovable.
