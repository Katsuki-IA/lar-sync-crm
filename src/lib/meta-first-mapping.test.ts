import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { test, expect } from "vitest";

test("a janela da Meta é definida no primeiro mapeamento e sobrevive à edição", async () => {
  const db = new PGlite();
  try {
    const migration = readFileSync(
      "supabase/migrations/20261223130051_meta_form_recovery_start.sql",
      "utf8",
    );
    await db.exec(`
      create schema private;
      create table crm_meta_forms (
        id_empresa int, form_id text, id_empreendimento int, id_funnel int,
        unique(id_empresa,form_id)
      );
      create table crm_meta_field_mapping(id_empresa int, form_id text, created_at timestamptz);
      insert into crm_meta_forms values (1,'legacy',1,1),(1,'new',null,null),(2,'new',null,null);
    `);
    await db.exec(migration.split("-- Odd UTC")[0]);
    await db.exec(`
      update crm_meta_forms set id_empreendimento=1 where form_id='new';
      update crm_meta_forms set id_funnel=1, recover_previous_leads=(id_empresa=2) where form_id='new';
      update crm_meta_forms set id_funnel=2, recover_previous_leads=false, recovery_start_at=null;
      insert into crm_meta_forms(id_empresa,form_id) values(1,'new')
        on conflict(id_empresa,form_id) do update set id_empresa=excluded.id_empresa;
    `);
    const { rows } = await db.query(`
      select form_id, recover_previous_leads,
        round(extract(epoch from now()-recovery_start_at)/3600)::int as hours
      from crm_meta_forms order by form_id,id_empresa
    `);
    expect(rows).toEqual([
      { form_id: "legacy", recover_previous_leads: false, hours: null },
      { form_id: "new", recover_previous_leads: false, hours: 0 },
      { form_id: "new", recover_previous_leads: true, hours: 72 },
    ]);
  } finally {
    await db.close();
  }
}, 30000);
