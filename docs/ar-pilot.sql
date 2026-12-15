-- Pilot only. No destination, broker or message is accepted from the webhook.
create table private.ar_pilot (
 singleton boolean primary key default true check(singleton),
 enabled boolean not null default false, destination text not null check(destination ~ '^55[1-9]{2}9[0-9]{8}$')
);
create table private.ar_owner(lead bigint primary key, broker int);
create table private.ar_event(
 lead bigint primary key, received timestamptz default now(), due timestamptz default now(),
 request_id bigint, attempts int default 0, dirty boolean default false, failed boolean default false
);
create table private.ar_alert(
 request_id bigint primary key, lead bigint, broker int, sent timestamptz default now(), status int
);
revoke all on private.ar_pilot,private.ar_owner,private.ar_event,private.ar_alert from public,anon,authenticated;
insert into private.ar_owner select lead,broker from private.ar_cv_portfolio;

create function private.ar_receive(lid bigint) returns boolean language plpgsql
set search_path=pg_catalog,private as $$
begin
 if lid is null or lid not between 1 and 2147483647 or not exists(select from ar_pilot where enabled)
 then return false; end if;
 insert into ar_event(lead) values(lid) on conflict(lead) do update set
 received=now(), dirty=ar_event.request_id is not null,failed=false,attempts=0,due=now();
 return true;
end $$;

create function private.ar_process() returns text language plpgsql
set search_path=pg_catalog,private as $$
declare e ar_event; r net._http_response; l jsonb; b int; old_b int; who text; dest text;
 req bigint; msg text; phone text; project text;
begin
 if not pg_try_advisory_xact_lock(19121504) then return 'busy';end if;
 select destination into dest from ar_pilot where enabled for share;
 if dest is null or not exists(select from public.hub_company_modules where id_empresa=19 and crm)
 then return 'off'; end if;
 update ar_alert a set status=coalesce(h.status_code,0) from net._http_response h
 where h.id=a.request_id and a.status is null;
 delete from ar_alert where sent<now()-interval '30 days';
 for e in select * from ar_event where not failed and due<=now() order by received limit 20 for update skip locked loop
  if e.received<now()-interval '20 minutes' then
   update ar_event set failed=true where lead=e.lead; continue;
  end if;
  if e.request_id is not null then
   select * into r from net._http_response where id=e.request_id;
   if not found and e.due>now()-interval '60 seconds' then continue;end if;
   l:=null;
   if r.status_code=200 and not e.dirty then
    begin
     l:=r.content::jsonb#>'{leads,0}';
     if l->>'idlead' is distinct from e.lead::text or (r.content::jsonb->>'total') is distinct from '1'
      or (l#>>'{situacao,id}') is null then l:=null;end if;
    exception when others then l:=null;end;
   end if;
   delete from net._http_response where id=e.request_id;
   if l is not null then
    b:=nullif(l#>>'{corretor,id}','')::int;
    if b is not null or e.attempts>=4 then
     select broker into old_b from ar_owner where lead=e.lead;
     select label into who from ar_cv_broker where broker=b;
     if who is not null and b is distinct from old_b and l#>>'{situacao,id}' not in ('3','6') then
      phone:=regexp_replace(l->>'telefone','[[:space:]().-]','','g');
      project:=l#>>'{empreendimento,0,nome}';
      msg:=concat_ws(chr(10),'🧪 *TESTE | Andrade Ribeiro*','🔔 Novo lead para '||who||' — #'||e.lead,
       '👤 '||left(regexp_replace(l->>'nome','[[:cntrl:]]',' ','g'),90),
       '🏢 '||left(project,100),'📲 Origem — '||left(l->>'origem',50),
       '📍 '||left(l#>>'{situacao,nome}',65),
       case when phone ~ '^([+]?55)?[1-9]{2}(9[0-9]{8}|[2-5][0-9]{7})$'
        then '💬 https://wa.me/55'||regexp_replace(phone,'^[+]?55([0-9]{10,11})$','\1')
        else 'Telefone indisponível ou inválido no CV.' end);
      select net.http_post(url:=t.base_url||'/send/text',
       headers:=jsonb_build_object('Content-Type','application/json','token',v.decrypted_secret),
       body:=jsonb_build_object('number',dest,'text',msg,'linkPreview',false),timeout_milliseconds:=20000)
       into strict req from private.hub_whatsapp_transport t join public.hub_whatsapp_channels c using(id_empresa)
       join vault.decrypted_secrets v on v.id=t.api_key_secret
       where t.id_empresa=19 and c.instance='secretaria-andrade-ribeiro' and c.enabled and not c.auto_send
       and t.base_url='https://katsuki-prod.uazapi.com';
      insert into ar_alert(request_id,lead,broker) values(req,e.lead,b);
     end if;
     insert into ar_owner values(e.lead,b) on conflict(lead) do update set broker=excluded.broker;
     delete from ar_event where lead=e.lead; continue;
    end if;
   end if;
  end if;
  if e.attempts>=4 then update ar_event set failed=true where lead=e.lead;continue;end if;
  select net.http_get(url:='https://ar.cvcrm.com.br/api/v1/comercial/leads',
   params:=jsonb_build_object('idlead',e.lead::text,'limit','1'),
   headers:=jsonb_build_object('email',cv_crm_email,'token',cv_crm_token),timeout_milliseconds:=20000)
   into strict req from public.credentials where id_empresa=19 and rtrim(cv_crm_url,'/')='https://ar.cvcrm.com.br';
  update ar_event set request_id=req,dirty=false,attempts=attempts+1,due=now() where lead=e.lead;
 end loop;
 return 'ok';
end $$;
revoke all on function private.ar_receive(bigint),private.ar_process() from public,anon,authenticated;
