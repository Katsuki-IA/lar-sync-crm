-- Isolated pilot after ar-review.sql and before ar-review-pause.sql. Roll back all pg_net calls.
begin;
do $$
declare dest text; a record; t uuid;
begin
 select destination into strict dest from private.ar_pilot;
 update private.ar_dialog set phase='done';
 insert into private.ar_stale_run(day,requests,highlights,sent_id,sent_at)
 values(current_date+1,'{}',array[9000111],-91011,now()) ;
 perform private.ar_answer('5511999900000','fb0','1');
 perform private.ar_answer(dest,'fb1','feedback 222');
 if exists(select from private.ar_review) then raise exception 'scope';end if;
 perform private.ar_answer(dest,'fb2','feedback 9000111');
 perform private.ar_answer(dest,'fb3','Não atendeu');
 perform private.ar_answer(dest,'fb3','Não atendeu');
 select * into strict a from private.ar_review_tick();
 perform private.ar_answer(dest,'fb4','corrigir');
 perform private.ar_review_preview(a.tok,'contato','nenhum');
 if not exists(select from private.ar_review where phase='ask') then raise exception 'late';end if;
 perform private.ar_review_input('','audio-test');
 insert into net._http_response(id,status_code,content) values(-3181234,200,jsonb_build_object('base64Data','SUQz'||repeat('A',120))::text);
 update private.ar_review set audio_id=-3181234;
 select * into strict a from private.ar_review_tick();
 if a.mp3 is null then raise exception 'audio';end if;
 perform private.ar_review_transcript(a.tok,'Pediu retorno na sexta-feira.');
 select * into strict a from private.ar_review_tick();
 perform private.ar_review_preview(a.tok,'contato','retorno');
 if not exists(select from private.ar_review where phase='confirm') then raise exception 'preview';end if;
 perform private.ar_answer(dest,'fb5','sim');
 if exists(select from private.ar_review) or not exists(select from private.ar_dialog where phase='done') then raise exception 'confirmation';end if;
end $$;
select true passed;
rollback;
