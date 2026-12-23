-- Legacy mapped forms keep the existing recovery window (NULL).
alter table public.crm_meta_forms
  add column if not exists recovery_start_at timestamptz,
  add column if not exists recover_previous_leads boolean not null default false;

create or replace function private.meta_first_mapping_window()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then
    if old.recovery_start_at is not null or
       (old.id_empreendimento is not null and old.id_funnel is not null) then
      new.recovery_start_at := old.recovery_start_at;
      new.recover_previous_leads := old.recover_previous_leads;
      return new;
    end if;
  end if;
  if new.id_empreendimento is not null and new.id_funnel is not null then
    new.recovery_start_at := clock_timestamp() -
      case when new.recover_previous_leads then interval '72 hours' else interval '0' end;
  else
    new.recovery_start_at := null;
    new.recover_previous_leads := false;
  end if;
  return new;
end $$;

-- Hestia mapped these forms while the change was being deployed.
update public.crm_meta_forms f
set recovery_start_at=m.mapped_at
from (select form_id,min(created_at) as mapped_at from public.crm_meta_field_mapping
  where id_empresa=47 group by form_id) m
where f.id_empresa=47 and f.form_id=m.form_id and f.recovery_start_at is null
  and f.id_empreendimento is not null and f.id_funnel is not null
  and m.mapped_at >= '2026-12-23 12:53:03+00' and m.mapped_at < '2026-12-23 13:28:19+00';

create or replace trigger meta_first_mapping_window before insert or update on public.crm_meta_forms
for each row execute function private.meta_first_mapping_window();

-- Odd UTC hours stagger recovery with the even-hour connection checks.
do $$
declare recovery_job bigint;
begin
  select jobid into recovery_job from cron.job where jobname='meta-leads-daily-recovery';
  if recovery_job is not null then
    perform cron.alter_job(recovery_job, schedule := '0 1-23/2 * * *');
  end if;
end $$;
