create or replace function public.gloria_conciliacao(p_inicio date, p_fim date)
returns json language sql stable security definer set search_path to 'public' as $$
with b as (
  select (p_inicio::timestamp at time zone 'America/Sao_Paulo') ini,
         ((p_fim + 1)::timestamp at time zone 'America/Sao_Paulo') fim
), c0 as materialized (
  select c.id, c.id_empresa, c.id_empreendimento, c.origem, c.wa_identity_id, c.conversation_key,
    nullif(regexp_replace(coalesce(c.telefone,''),'[^0-9]','','g'),'') fone
  from crm_leads c, b where c.created_at>=b.ini and c.created_at<b.fim
), attr as materialized (
  select a.crm_lead_id, bool_or(a.meta_leadgen_id is not null) leadgen, bool_or(a.ctwa_clid is not null) ctwa
  from crm_lead_attribution a where a.crm_lead_id in (select id from c0) group by 1
), meta as materialized (
  select distinct m.crm_lead_id from crm_meta_leads m where m.crm_lead_id in (select id from c0)
), outb as materialized (
  select w.tenant_id, w.wa_identity_id, w.conversation_key, w.to_wa_id
  from wa_messages w, b where w.direction='outbound' and w.timestamp_meta>=b.ini - interval '1 hour'
), oid as materialized (select distinct tenant_id, wa_identity_id from outb where wa_identity_id is not null),
   okey as materialized (select distinct tenant_id, conversation_key from outb where conversation_key is not null),
   ofone as materialized (select distinct tenant_id, to_wa_id from outb where to_wa_id is not null),
base as (
  select c.*, coalesce(c.fone, 'lead:'||c.id) chave,
    (c.origem='FB' or mt.crm_lead_id is not null or coalesce(at.leadgen,false)) form,
    coalesce(at.ctwa,false) ctwa,
    (exists(select 1 from oid o where o.tenant_id=c.id_empresa and o.wa_identity_id=c.wa_identity_id)
      or exists(select 1 from okey o where o.tenant_id=c.id_empresa and o.conversation_key=c.conversation_key)
      or exists(select 1 from ofone o where o.tenant_id=c.id_empresa and o.to_wa_id=c.fone)) ia
  from c0 c left join attr at on at.crm_lead_id=c.id left join meta mt on mt.crm_lead_id=c.id
), cls as (
  select x.*, case when form then 'form' when origem='WA' or ctwa then 'wa' else 'outra' end cat from base x
), m as (
  select id_empresa, id_empreendimento, grouping(id_empreendimento)=1 total,
    count(distinct chave) filter (where cat='form' and ia) f_ia,
    count(distinct chave) filter (where cat='form') f_all,
    count(distinct chave) filter (where cat='wa') w_all,
    count(distinct chave) filter (where cat='wa' and ctwa) w_ctwa,
    count(distinct chave) filter (where cat='outra') outras
  from cls group by grouping sets ((id_empresa, id_empreendimento), (id_empresa))
), emp as (
  select e.id, e.nome from empresa_dados e where coalesce(e.webhook_status,false)
), ept as (
  select e.id_empresa, e.id, e.nome from empreendimento e join emp on emp.id=e.id_empresa
  where coalesce(lower(e.status),'')<>'inativo'
  union
  select q.id_empresa, q.id_empreendimento, coalesce(en.nome, 'Sem empreendimento')
  from m q left join empreendimento en on en.id=q.id_empreendimento
  where not q.total and q.id_empresa in (select id from emp)
)
select coalesce(json_agg(json_build_object(
  'empresa_id', emp.id, 'empresa_nome', emp.nome,
  'conversas_ia_formulario', coalesce(t.f_ia,0), 'leads_formulario', coalesce(t.f_all,0),
  'conversas_ia_whatsapp', coalesce(t.w_all,0), 'whatsapp_ctwa', coalesce(t.w_ctwa,0),
  'outras_origens', coalesce(t.outras,0), 'conversas_ia_total', coalesce(t.f_ia,0)+coalesce(t.w_all,0),
  'empreendimentos', coalesce((select json_agg(json_build_object(
      'empreendimento_id', p.id, 'empreendimento_nome', p.nome,
      'conversas_ia_formulario', coalesce(q.f_ia,0), 'leads_formulario', coalesce(q.f_all,0),
      'conversas_ia_whatsapp', coalesce(q.w_all,0), 'whatsapp_ctwa', coalesce(q.w_ctwa,0),
      'outras_origens', coalesce(q.outras,0), 'conversas_ia_total', coalesce(q.f_ia,0)+coalesce(q.w_all,0))
      order by p.id is null, p.nome)
    from ept p left join m q on not q.total and q.id_empresa=p.id_empresa and q.id_empreendimento is not distinct from p.id
    where p.id_empresa=emp.id), '[]'::json)
) order by emp.nome), '[]'::json)
from emp left join m t on t.id_empresa=emp.id and t.total;
$$;
revoke all on function public.gloria_conciliacao(date, date) from public, anon, authenticated;
grant execute on function public.gloria_conciliacao(date, date) to service_role;