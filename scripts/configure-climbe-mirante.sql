do $$
begin
  if not exists (select 1 from public.empresa_dados e join public.credentials c on c.id_empresa=e.id
    where e.id=42 and e.nome='Andrade Júnior - Mirante' and c.default_crm='hub'
      and coalesce(e.default_crm,'climbe')='climbe' and c.pipeline_id='64c02eae-d584-4ea4-8769-67bb836c8cee'
      and nullif(trim(c.climbe_crm_token),'') is not null) then
    raise exception 'Confira a empresa e as credenciais da Mirante';
  end if;
  insert into public.crm_lead_dispatch_settings (id_empresa,stage_without_contact_id,stage_with_contact_id,
    external_stage_unqualified_id,external_stage_qualified_id,external_stage_visit_scheduled_id,
    external_stage_lost_id,external_stage_blocked_send_id,external_stage_without_whatsapp_id,dispatch_delay_minutes)
  values (42, (select id from public.crm_stages where id_empresa=42 and module='ia' and ativo and nome='Follow Up 4'),
    (select id from public.crm_stages where id_empresa=42 and module='ia' and ativo and nome='Visita Agendada'),
    '7479ba53-97a8-4f61-b978-fa566a65bb45','8a0e90b8-0511-49de-899c-1d77935b5666','51ce6e9e-76ce-4b05-9316-bb59ce0933ab',
    '07875b4c-f9ba-494b-bdbb-ae92a2a7d66e','7479ba53-97a8-4f61-b978-fa566a65bb45','7479ba53-97a8-4f61-b978-fa566a65bb45',60)
  on conflict (id_empresa) do nothing;
  update public.empresa_dados set default_crm='climbe' where id=42 and default_crm is null;
end $$;
