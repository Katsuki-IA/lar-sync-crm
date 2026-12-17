do $patch$
declare f text; old text;
begin
 old:=pg_get_functiondef('private.kp_rehearse(jsonb,bigint,text)'::regprocedure);
 f:=replace(old,'replace(t.body,''[Nome]'',op.display_name)','replace(replace(t.body,''[Empresa]'',''Empresa Teste''),''[Nome]'',op.display_name)');
 if f=old then raise exception 'Unexpected rehearsal opening'; end if;
 execute f;
 update private.kp_templates set name='katsuki_confirmar_nome_empresa_v1',
 body='Olá, eu falo com [Nome] da [Empresa], certo?',variables=array['name','company'],approved=true
 where id_empresa=35 and step=0 and name='katsuki_ana_confirmar_nome_v2';
 if not found then raise exception 'Unexpected template'; end if;
end $patch$;
