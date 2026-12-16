alter table private.ar_review add column provider_error text;
create or replace function private.ar_review_preview(tok uuid,result text,action text) returns void language plpgsql
set search_path=pg_catalog,private as $$
declare a ar_review; label text; followup text;
begin
 if not ar_review_enabled() then return;end if;
 select * into a from ar_review where ticket=tok and phase='think' and expires>now() for update;
 if not found then return;end if;
 label:=case result when 'interesse' then 'Demonstrou interesse' when 'analise' then 'Em avaliação'
 when 'sem_resposta' then 'Sem resposta' when 'recusa' then 'Sem interesse'
 when 'contato' then 'Contato realizado' when 'visita' then 'Visita realizada' end;
 followup:=case action when 'retorno' then 'Retomar contato' when 'material' then 'Enviar informações'
 when 'visita' then 'Combinar ou acompanhar visita' when 'nenhum' then 'Sem ação combinada' end;
 if result ~ '^erro_[0-9]{0,3}$' then
  update ar_review set phase='ask',ticket=gen_random_uuid(),relato=null,provider_error=result where singleton;
  perform ar_review_say('Não consegui consultar a IA agora. Tente mais tarde. Nada foi gravado no CV.');
  return;
 end if;
 update ar_review set provider_error=null where singleton;
 if label is null or followup is null then
  update ar_review set phase='ask',ticket=gen_random_uuid(),relato=null where singleton;
  perform ar_review_say('Fiquei em dúvida sobre #'||a.lead||'. Conte o que aconteceu com esse cliente e se combinaram algum próximo passo.');
  return;
 end if;
 update ar_review set phase='confirm',expires=now()+interval '20 minutes',relato=null where singleton;
 perform ar_review_say(concat_ws(chr(10),'*Prévia do lead #'||a.lead||'*','📝 '||a.relato,
 'Situação relatada · '||label,'Próximo passo · '||followup,'',
 'Digite SIM para confirmar a simulação, CORRIGIR ou CANCELAR. Nada será gravado ou agendado no CV.'));
end $$;
