-- Keep the intake closed until the operator approves external processing and the worker is active.
create table private.ar_review_settings(
 singleton boolean primary key default true check(singleton), enabled boolean not null default false
);
alter table private.ar_review_settings enable row level security;
revoke all on private.ar_review_settings from public,anon,authenticated;
insert into private.ar_review_settings default values;
create or replace function private.ar_review_enabled() returns boolean language sql stable set search_path=pg_catalog,private as $$
 select exists(select from ar_review_settings where enabled) and exists(select from ar_pilot p join public.hub_whatsapp_channels c on c.id_empresa=19
 join public.hub_company_modules m using(id_empresa)
 where p.enabled and md5(p.destination)='39cc167081477904995fa08adf70d4fa'
 and c.enabled and not c.auto_send and c.instance='secretaria-andrade-ribeiro' and m.crm)
 and exists(select from ar_cv_broker where broker=318 and manager_id=313 and label='Priscila')
$$;


do $$
declare fn text; anchor text:='Para simular um feedback, envie FEEDBACK e o número do lead. Depois envie texto ou áudio. Nada será gravado no CV.';
begin
 select pg_get_functiondef(oid) into strict fn from pg_proc where proname='ar_stale_summary' and pronamespace='private'::regnamespace and strpos(prosrc,anchor)>0;
 execute replace(fn,quote_literal(anchor),'case when ar_review_enabled() then '||quote_literal(anchor)||' else ''Piloto privado. Nenhum cliente foi avisado. Respostas a este lembrete não atualizam o CV.'' end');
end $$;
