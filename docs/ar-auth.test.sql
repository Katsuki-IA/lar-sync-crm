begin;
do $$
declare t uuid; old_until timestamptz;
begin
 select enabled_until into old_until from private.ar_task_control;
 update private.ar_cv_session set enabled=true,online=true,next_try=now();
 select ticket into strict t from private.ar_auth_claim();
 if exists(select from private.ar_auth_claim()) then raise exception 'duplicate';end if;
 if private.ar_auth_finish(t,401,'',0) then raise exception '401';end if;
 if exists(select from private.ar_auth_claim()) then raise exception 'backoff';end if;
 update private.ar_cv_session set next_try=now();
 select ticket into strict t from private.ar_auth_claim();
 if not private.ar_auth_finish(t,200,'fake.test.token',21600) then raise exception 'login';end if;
 if private.ar_auth_token() is distinct from 'fake.test.token' or private.ar_auth_finish(t,200,'stale.test.token',21600) then raise exception 'lease';end if;
 if not exists(select from private.ar_task_control where enabled_until=now()+interval '358 minutes') then raise exception 'expiry';end if;
 update private.ar_cv_session set next_try=now();
 select ticket into strict t from private.ar_auth_claim();
 perform private.ar_auth_report(t,200,'next.test.token',21600,'{"checked":true,"list":true}');
 if not exists(select from private.ar_cv_session where diagnostics->>'checked'='true') then raise exception 'probe';end if;
 if private.ar_auth_token() is distinct from 'next.test.token' then raise exception 'rotation';end if;
end $$;
select true passed;
rollback;
