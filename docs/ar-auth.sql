-- AR only. Login lives in n8n Custom Auth. Only a verified short-lived JWT goes to Vault.
create table private.ar_cv_session (
 singleton boolean primary key default true check(singleton),
 enabled boolean not null default false,
 online boolean not null default false,
 secret_id uuid, valid_until timestamptz, next_try timestamptz default now(),
 lease uuid, last_try timestamptz, last_ok timestamptz, last_code int,
 failures integer not null default 0
);
alter table private.ar_cv_session enable row level security;
revoke all on private.ar_cv_session from public,anon,authenticated;
insert into private.ar_cv_session default values;

create function private.ar_auth_claim() returns table(ticket uuid)
language sql set search_path=pg_catalog,private as $$
 update ar_cv_session set lease=gen_random_uuid(),last_try=now(),next_try=now()+interval '10 minutes'
 where singleton and enabled and next_try<=now() and ar_review_enabled()
 and exists(select from ar_task_control where sample is null)
 returning lease
$$;

create function private.ar_auth_finish(t uuid,code int,bearer text,ttl int)
returns boolean language plpgsql set search_path=pg_catalog,private as $$
declare s ar_cv_session; until_at timestamptz; sid uuid;
begin
 select * into s from ar_cv_session where enabled and lease=t and last_try>now()-interval '3 minutes' for update;
 if not found then return false;end if;
 if code is distinct from 200 or coalesce(ttl,0)<3600 or coalesce(bearer,'') !~ '^[A-Za-z0-9_-]+[.][A-Za-z0-9_-]+[.][A-Za-z0-9_-]+$' then
  update ar_cv_session set failures=failures+1,last_code=coalesce(code,0),lease=null,
    next_try=now()+case when code in (400,401,403) then interval '6 hours'
      when failures<2 then interval '5 minutes' else interval '30 minutes' end where singleton;
  return false;
 end if;
 until_at:=s.last_try+make_interval(secs=>least(ttl,21600))-interval '2 minutes';
 sid:=s.secret_id;
 if sid is null then sid:=vault.create_secret(bearer,'ar_19_cv_v4_session','AR pilot JWT');
 else perform vault.update_secret(sid,bearer);end if;
 update ar_cv_session set secret_id=sid,valid_until=until_at,next_try=until_at-interval '30 minutes',
  last_ok=now(),failures=0,last_code=200,lease=null where singleton;
 if s.online then
  update ar_task_control set enabled_until=until_at where singleton and sample is null and enabled_until is not null;
 end if;
 return true;
end $$;

create function private.ar_auth_token() returns text language sql stable set search_path=pg_catalog,private as $$
 select v.decrypted_secret from ar_cv_session s join vault.decrypted_secrets v on v.id=s.secret_id
 where s.enabled and s.valid_until>now()+interval '1 minute' and ar_review_enabled()
$$;
revoke all on function private.ar_auth_token(),private.ar_auth_claim(),private.ar_auth_finish(uuid,int,text,int) from public,anon,authenticated;
alter table private.ar_cv_session add column if not exists diagnostics jsonb;
create function private.ar_auth_report(t uuid,code int,bearer text,ttl int,info jsonb)
returns boolean language plpgsql set search_path=pg_catalog,private as $$
begin
 update ar_cv_session set diagnostics=info where lease=t and enabled;
 return ar_auth_finish(t,code,bearer,ttl);
end $$;
revoke all on function private.ar_auth_report(uuid,int,text,int,jsonb) from public,anon,authenticated;
