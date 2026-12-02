alter table private.kp_companies
  drop constraint kp_companies_daily_limit_check,
  add constraint kp_companies_daily_limit_check check (daily_limit between 1 and 40);

update private.kp_companies set enabled = false where id_empresa = 35 and operation = 1;
update private.kp_companies set daily_limit = 40 where id_empresa = 36 and operation = 2;
