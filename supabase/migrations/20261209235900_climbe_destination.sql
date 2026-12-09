CREATE OR REPLACE FUNCTION private.hub_crm_required(v text)
 RETURNS text[]
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
 select case v when 'cv' then array['cv_crm_url','cv_crm_token','cv_crm_email'] when 'c2s' then array['c2s_crm_url','c2s_crm_token'] when 'climbe' then array['climbe_crm_url','climbe_crm_token','pipeline_id'] when 'kommo' then array['cv_crm_url','cv_crm_token','pipeline_id'] when 'rd' then array['rd_hub_access_token'] when 'loft' then array['loft_crm_url','loft_crm_token','loft_corretor_id'] when 'facilita' then array['facilita_crm_url','facilita_crm_token','facilita_crm_api','facilita_crm_instance'] else '{}'::text[] end
$function$
;
CREATE OR REPLACE FUNCTION private.hub_integration_overview_native(p_company bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare actor public.crm_users;e jsonb;c jsonb:='{}';m jsonb;provider text;k text;
 fields jsonb:='{}';missing text[]:='{}';n integer;ev text;cv text:='none';
begin
 select * into actor from public.crm_users where auth_user_id=auth.uid() and active;
 if auth.uid() is null or actor.id is null or actor.role not in ('super_admin','manager','gestor','agent','corretor')
 or not private.crm_can_access_empresa(p_company) then raise exception 'Sem permissão' using errcode='42501';end if;
 m:=public.hub_get_company_modules(p_company);
 select to_jsonb(x),x.xmin::text into e,ev from public.empresa_dados x where id=p_company;
 select count(*) into n from public.credentials where id_empresa=p_company;
 if n=1 then select to_jsonb(x),x.xmin::text into c,cv from public.credentials x where id_empresa=p_company;end if;
 provider:=private.hub_crm_provider(coalesce(nullif(trim(e->>'default_crm'),''),nullif(trim(c->>'default_crm'),'')));
 if provider='hub' then provider:=null;end if;
 if provider is null and coalesce((m->>'crm')::boolean,false) then provider:='katsuki';end if;
 foreach k in array private.hub_crm_required(provider) loop
 fields:=fields||jsonb_build_object(k,coalesce(length(trim(c->>k)),0)>0);
 if coalesce(length(trim(c->>k)),0)=0 then missing:=array_append(missing,k);end if;
 end loop;
 if provider='rd' and coalesce(length(trim(c->>'rd_crm_access_token')),0)>0 then missing:='{}';fields:=fields||jsonb_build_object('rd_hub_access_token',true);end if;
 return jsonb_build_object('provider',provider,'companyCrm',e->>'default_crm','hubMembership',c->>'default_crm',
 'credentialCount',n,'revision',ev||':'||cv,'crmModule',(m->>'crm')::boolean,'iaModule',(m->>'atendimento_ia')::boolean,
 'fields',fields,'missing',missing,'configured',coalesce(provider in ('katsuki','cv','c2s','kommo','climbe','rd','loft') and cardinality(missing)=0 and n<=1 and (provider<>'katsuki' or (m->>'crm')::boolean) and (provider='katsuki' or n=1),false),
 'externalDeliveryEnabled',false,'secretary',(select jsonb_build_object('provider',ch.provider,'instance',ch.instance,'enabled',ch.enabled,'autoSend',ch.auto_send) from public.hub_whatsapp_channels ch where ch.id_empresa=p_company),'history','[]'::jsonb,
 'officialWhatsapp',jsonb_build_object('phoneConfigured',nullif(trim(e->>'id_phone_number'),'') is not null,'accessTokenConfigured',coalesce(length(c->>'whatsapp_access_token'),0)>0));
end $function$
;
CREATE OR REPLACE FUNCTION private.hub_save_crm_connection_native(p_company bigint, p_provider text, p_values jsonb, p_revision text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare actor public.crm_users;ev text;cv text:='none';n integer;k text;allowed text[];changed text[]:='{}';patch jsonb:='{}';assignments text;
begin
 actor:=private.hub_admin_admin_actor(p_company);
 if actor.role<>'super_admin' then raise exception 'Somente administrador pode configurar integrações' using errcode='42501';end if;
 if p_provider is null or p_provider not in ('katsuki','cv','c2s','kommo','climbe','rd','loft') or jsonb_typeof(p_values) is distinct from 'object' or octet_length(p_values::text)>20000 then raise exception 'Configuração inválida' using errcode='22023';end if;
 select xmin::text into ev from public.empresa_dados where id=p_company for update;
 perform 1 from public.credentials where id_empresa=p_company for update;
 select count(*) into n from public.credentials where id_empresa=p_company;
 if n>1 then raise exception 'Reconcilie as credenciais duplicadas';end if;
 if n=1 then select xmin::text into cv from public.credentials where id_empresa=p_company;end if;
 if p_revision is distinct from ev||':'||cv then raise exception 'Configuração alterada. Atualize.' using errcode='PT409';end if;
 if p_provider='katsuki' and not coalesce((public.hub_get_company_modules(p_company)->>'crm')::boolean,false) then raise exception 'Habilite o módulo CRM';end if;
 if p_provider<>'katsuki' and n<>1 then raise exception 'Cadastre a credencial da empresa antes de configurar o conector';end if;
 if p_provider='climbe' then
   p_values:=p_values||jsonb_build_object('climbe_crm_url','https://api.wts.chat');
   if not exists (select 1 from public.credentials c where c.id_empresa=p_company
     and coalesce(nullif(trim(p_values->>'pipeline_id'),''),c.pipeline_id::text) ~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}private.hub_crm_required(p_provider);
 if p_provider='rd' then allowed:=allowed||array['rd_crm_access_token','rd_user_id','rd_hub_client_id','rd_hub_client_secret','rd_hub_refresh_token'];end if;
 for k in select jsonb_object_keys(p_values) loop
 if not k=any(allowed) or jsonb_typeof(p_values->k) is distinct from 'string' or length(p_values->>k)>4000 then raise exception 'Campo inválido' using errcode='22023';end if;
 if length(trim(p_values->>k))>0 then
 if k like '%_url' and p_values->>k !~ '^https://[^/?#@:[:space:]]+([/][^?#[:space:]]*)?$' then raise exception 'Use URL HTTPS sem senha ou parâmetros';end if;
 patch:=patch||jsonb_build_object(k,trim(p_values->>k));changed:=array_append(changed,k);
 end if;end loop;
 if cardinality(changed)>0 then
 -- Identifiers come only from the fixed provider allowlist; values are bound.
 select string_agg(format('%I=(jsonb_populate_record(null::public.credentials,$1)).%I',x,x),',') into assignments from unnest(changed)x;
 execute format('update public.credentials set %s where id_empresa=$2',assignments) using patch,p_company;
 end if;
 update public.empresa_dados set default_crm=p_provider,updated_at=now() where id=p_company;
 insert into private.hub_connection_audit(id_empresa,actor_id,provider,changed_fields) values(p_company,actor.id,p_provider,changed);
 return private.hub_integration_overview_native(p_company);
end $function$

     and coalesce(nullif(trim(p_values->>'climbe_crm_token'),''),nullif(trim(c.climbe_crm_token),'')) is not null)
   then raise exception 'Informe o token e o UUID do painel Climbe'; end if;
 end if;
 allowed:=private.hub_crm_required(p_provider);
 if p_provider='rd' then allowed:=allowed||array['rd_crm_access_token','rd_user_id','rd_hub_client_id','rd_hub_client_secret','rd_hub_refresh_token'];end if;
 for k in select jsonb_object_keys(p_values) loop
 if not k=any(allowed) or jsonb_typeof(p_values->k) is distinct from 'string' or length(p_values->>k)>4000 then raise exception 'Campo inválido' using errcode='22023';end if;
 if length(trim(p_values->>k))>0 then
 if k like '%_url' and p_values->>k !~ '^https://[^/?#@:[:space:]]+([/][^?#[:space:]]*)?$' then raise exception 'Use URL HTTPS sem senha ou parâmetros';end if;
 patch:=patch||jsonb_build_object(k,trim(p_values->>k));changed:=array_append(changed,k);
 end if;end loop;
 if cardinality(changed)>0 then
 -- Identifiers come only from the fixed provider allowlist; values are bound.
 select string_agg(format('%I=(jsonb_populate_record(null::public.credentials,$1)).%I',x,x),',') into assignments from unnest(changed)x;
 execute format('update public.credentials set %s where id_empresa=$2',assignments) using patch,p_company;
 end if;
 update public.empresa_dados set default_crm=p_provider,updated_at=now() where id=p_company;
 insert into private.hub_connection_audit(id_empresa,actor_id,provider,changed_fields) values(p_company,actor.id,p_provider,changed);
 return private.hub_integration_overview_native(p_company);
end $function$
;
