create or replace function public.gloria_conciliacao(p_inicio date, p_fim date)
returns json language sql stable security definer set search_path to 'public' as $$
with b as (
  select (p_inicio::timestamp at time zone 'America/Sao_Paulo') ini,
         ((p_fim + 1)::timestamp at time zone 'America/Sao_Paulo') fim
), base as (
  select c.id, c.id_empresa, c.id_empreendimento, c.created_at, c.wa_identity_id, c.conversation_key,
    coalesce(nullif(regexp_replace(coalesce(c.telefone,''),'[^0-9]','','g'),''), 'lead:'||c.id) chave,
    nullif(regexp_replace(coalesce(c.telefone,''),'[^0-9]','','g'),'') fone,
    (c.origem='FB' or exists(select 1 from crm_meta_leads m where m.crm_lead_id=c.id)
      or exists(select 1 from crm_lead_attribution a where a.crm_lead_id=c.id and a.meta_leadgen_id is not null)) form,
    (c.origem='WA') wa,
    exists(select 1 from crm_lead_attribution a where a.crm_lead_id=c.id and a.ctwa_clid is not null) ctwa
  from crm_leads c, b where c.created_at>=b.ini and c.created_at<b.fim
), cls as (
  select x.*, case when form then 'form' when wa or ctwa then 'wa' else 'outra' end cat,
    (form and exists(select 1 from wa_messages w where w.tenant_id=x.id_empresa and w.direction='outbound'
      and w.timestamp_meta>=x.created_at - interval '1 hour'
      and ((x.wa_identity_id is not null and w.wa_identity_id=x.wa_identity_id)
        or (x.conversation_key is not null and w.conversation_key=x.conversation_key)
        or (x.fone is not null and w.to_wa_id=x.fone)))) ia_form
  from base x
), m as (
  select id_empresa, id_empreendimento,
    count(distinct chave) filter (where cat='form' and ia_form) f_ia,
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
  select distinct mm.id_empresa, mm.id_empreendimento, coalesce(en.nome, 'Sem empreendimento')
  from cls mm left join empreendimento en on en.id=mm.id_empreendimento
  where mm.id_empresa in (select id from emp)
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
    from ept p left join m q on q.id_empresa=p.id_empresa and q.id_empreendimento is not distinct from p.id
      and exists(select 1 from cls z where z.id_empresa=q.id_empresa and z.id_empreendimento is not distinct from q.id_empreendimento)
    where p.id_empresa=emp.id), '[]'::json)
) order by emp.nome), '[]'::json)
from emp left join m t on t.id_empresa=emp.id and t.id_empreendimento is null
  and not exists(select 1 from cls z where z.id_empresa=t.id_empresa and z.id_empreendimento is null and false);
$$;
revoke all on function public.gloria_conciliacao(date, date) from public, anon, authenticated;
grant execute on function public.gloria_conciliacao(date, date) to service_role;