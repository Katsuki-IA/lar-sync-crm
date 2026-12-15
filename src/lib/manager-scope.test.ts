import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";

const migration = readFileSync(
  join(__dirname, "../../supabase/migrations/20261215163000_manager_multiple_companies.sql"),
  "utf8",
);
const id = (i: number) => `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`;

it("limits extra companies to explicit grants and atomically revokes them on profile changes", async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      create schema auth;
      create schema private;
      create role anon;
      create role authenticated;
      create role service_role;
      create function auth.uid() returns uuid language sql as $$select current_setting('app.actor')::uuid$$;
      create table crm_users (id uuid primary key, auth_user_id uuid, active boolean, role text, id_empresa bigint, nome text, email text);
      create table empresa_dados (id bigint primary key);
      create table crm_user_company_access (crm_user_id uuid,id_empresa bigint,created_by uuid,primary key(crm_user_id,id_empresa));
      insert into empresa_dados values (9),(45),(24);
      insert into crm_users(id,auth_user_id,active,role,id_empresa) values
        ('${id(1)}','${id(11)}',true,'manager',9),
        ('${id(2)}','${id(12)}',true,'super_admin',null),
        ('${id(3)}','${id(13)}',true,'analyst',null),
        ('${id(4)}','${id(14)}',true,'agent',9),
        ('${id(5)}','${id(15)}',true,'manager',24);
      insert into crm_user_company_access values ('${id(3)}',45,null), ('${id(4)}',45,null);
    `);
    await db.exec(migration.split("do $migration$")[0]);
    const scope = async (i: number) => {
      await db.exec(`set app.actor = '${id(i + 10)}'`);
      return (
        await db.query<{ id: number }>(
          "select id::int from empresa_dados where private.crm_can_access_empresa(id) order by id",
        )
      ).rows.map((r) => r.id);
    };
    const save = (actor: number, role: string, ids: number[]) =>
      db.query("select hub_update_user_scope($1,$2,'Test','test@example.org',$3,9,$4)", [
        id(actor + 10),
        id(1),
        role,
        ids,
      ]);
    expect(await scope(1)).toEqual([9]);
    await expect(save(1, "manager", [45])).rejects.toThrow("Sem permissão");
    await save(2, "manager", [9, 45, 45]);
    expect(await scope(1)).toEqual([9, 45]);
    expect(await scope(2)).toEqual([9, 24, 45]);
    expect(await scope(3)).toEqual([45]);
    expect(await scope(4)).toEqual([9]);
    expect(await scope(5)).toEqual([24]);
    await expect(save(2, "manager", [999])).rejects.toThrow("Empresa inválida");
    expect(await scope(1)).toEqual([9, 45]);
    await save(2, "manager", []);
    expect(await scope(1)).toEqual([9]);
    await save(2, "manager", [45]);
    await save(2, "agent", [45]);
    expect(await scope(1)).toEqual([9]);
    await db.exec("update crm_users set active=false");
    expect(await scope(1)).toEqual([]);
    expect(await scope(2)).toEqual([]);
  } finally {
    await db.close();
  }
}, 30000);
