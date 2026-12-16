begin;
-- Isolated pilot. pg_net requests are rolled back before dispatch.
do $$
declare dest text; tok uuid:=gen_random_uuid(); req bigint;
begin
 select destination into strict dest from private.ar_pilot;
 if exists(select from private.ar_review) or not exists(select from private.ar_dialog where phase='done') then raise exception 'busy';end if;
 update private.ar_dialog set phase='thinking',ticket=tok,feedback='teste',expires=now()+interval '5 minutes';
 perform private.ar_preview(tok,'nota');
 select prompt_request into strict req from private.ar_dialog where phase='confirm';
 if req is null then raise exception 'missing prompt';end if;
 insert into net._http_response(id,status_code,content) values(req,200,jsonb_build_object(
  'chatid',dest||'@s.whatsapp.net','fromMe',true,'isGroup',false,'messageid','thumbtest','id','owner:thumbtest')::text);
 if private.ar_thumb('5511999900000','evt1','thumbtest') or private.ar_thumb(dest,'evt2','old') then raise exception 'scope';end if;
 update private.ar_dialog set expires=now()-interval '1 minute';
 if private.ar_thumb(dest,'evt3','thumbtest') then raise exception 'expired';end if;
 update private.ar_dialog set expires=now()+interval '5 minutes';
 if not private.ar_thumb(dest,'evt4','owner:thumbtest') then raise exception 'rejected';end if;
 if not exists(select from private.ar_dialog where phase='read') then raise exception 'dialog';end if;
 if private.ar_thumb(dest,'evt4','thumbtest') then raise exception 'duplicate';end if;
 update private.ar_dialog set phase='done';
 tok:=gen_random_uuid();
 insert into private.ar_review(lead,phase,ticket,relato) values(9000123,'think',tok,'sem resposta');
 perform private.ar_review_preview(tok,'sem_resposta','nenhum');
 select prompt_request into strict req from private.ar_review where phase='confirm';
 insert into net._http_response(id,status_code,content) values(req,200,jsonb_build_object(
  'chatid',dest||'@s.whatsapp.net','fromMe',true,'isGroup',false,'messageid','simtest')::text);
 if private.ar_thumb(dest,'evt5','thumbtest') or not private.ar_thumb(dest,'evt6','simtest') then raise exception 'review';end if;
 if exists(select from private.ar_review) or not exists(select from private.ar_dialog where phase='done') then raise exception 'simulation';end if;
 tok:=gen_random_uuid();
 insert into private.ar_review(lead,phase,ticket,relato,test_booking) values(41074,'think',tok,'ligar amanhã às 15h',true);
 perform private.ar_review_preview(tok,'contato','retorno');
 select prompt_request into strict req from private.ar_review where phase='confirm';
 insert into net._http_response(id,status_code,content) values(req,200,jsonb_build_object(
  'chatid',dest||'@s.whatsapp.net','fromMe',true,'isGroup',false,'messageid','bookingtest')::text);
 if not private.ar_thumb(dest,'evt7','bookingtest') then raise exception 'rejected';end if;
 if not exists(select from private.ar_dialog where phase='read' and due is not null) then raise exception 'booking';end if;
end $$;
select true passed;
rollback;
