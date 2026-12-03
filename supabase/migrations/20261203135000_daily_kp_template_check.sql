-- GMT. Request at 04:00 Sao Paulo, collect pg_net response at 04:02,
-- within the existing five-minute interval that prevents another request.
select cron.alter_job(jobid, schedule := '0,2 7 * * *')
from cron.job
where jobname = 'kp-followup-template-approval'
  and command = 'select private.kp_sync_followup_templates()';
