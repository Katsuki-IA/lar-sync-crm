import { it, expect } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { weeklyMessage } from "../../supabase/functions/_shared/anapro-weekly";
import {
  report,
  assignment,
  type Attendance,
} from "../../supabase/functions/_shared/anapro-report";
const row: Attendance = {
  code: "42",
  lead: "Teste",
  owner: "Recepção JMF",
  email: "",
  stage: "Pesquisa",
  detail: "",
  status: "Em atendimento",
  activity: "Atendimento criado",
  lastDate: "2026-11-23",
  closed: "",
  converted: "",
};
it("separa a recepção, respeita o limite de sete dias e exclui encerrados dos alertas", () => {
  const rows = [
    row,
    {
      ...row,
      code: "43",
      owner: "Ana",
      email: "ana@example.com",
      lastDate: "",
      closed: "2026-11-29",
    },
  ];
  expect(assignment(rows[1], { "ana@example.com": "Marina" }).manager).toBe("Marina");
  const message = report({
    records: rows,
    source_date: "2026-11-30",
    teams: { "ana@example.com": "Marina" },
  });
  expect(message).toContain("Recepção — corretor a confirmar (1)");
  expect(message).toContain("1 em aberto com última atividade");
  expect(message).toContain("0 em aberto sem data");
});
it("restringe os textos por destinatário e aplica os limites de 7 e 30 dias", () => {
  const snapshot = {
    source_date: "2026-12-01",
    teams: { Ana: "Miguel", Bia: "Miguel", Rui: "Outro" },
    records: ["2026-11-24", "2026-11-23", "2026-11-01", "2026-10-31", ""].map((lastDate, i) => ({
      ...row,
      owner: i === 4 ? "Rui" : "Ana",
      code: String(i),
      lastDate,
      stage: "Visita",
    })),
  };
  const manager = weeklyMessage(snapshot, { kind: "gerente", key: "Miguel" }, true);
  expect(manager).toContain("Leads em atendimento: 4");
  expect(manager).toContain("1 de 4 (25%)");
  expect(manager).toContain("1 há mais de 30 dias");
  expect(manager).toContain("⚪ Bia");
  expect(manager).not.toContain("Rui");
  const broker = weeklyMessage(snapshot, { kind: "corretor", key: "Ana" });
  expect(broker).not.toContain("Bia");
  expect(weeklyMessage(snapshot, { kind: "gestor" })).toContain("Sem data de interação: 1");
});
it("isola o gestor e reserva somente um envio da carga atual por semana", async () => {
  const db = new PGlite();
  const uid = "00000000-0000-4000-8000-000000000001";
  try {
    await db.exec(`
 create schema auth;create schema private;create role anon; create role authenticated;create role service_role;
 create table auth.users(id uuid primary key);
 create function auth.uid() returns uuid language sql as $$select nullif(current_setting('test.uid',true),'')::uuid$$;
 create table empresa_dados(id bigint primary key);
 create table crm_users(auth_user_id uuid,id_empresa bigint, active boolean,role text);
 grant usage on schema auth to authenticated;grant select on crm_users to authenticated;
 create function private.hub_secretary_runtime(text,text) returns jsonb language sql as $$select case when $2='valid' then '{"company":1,"instance":"jmf"}'::jsonb end$$;
 insert into auth.users values('${uid}');insert into empresa_dados values(1),(2);
 insert into crm_users values('${uid}',1,true,'manager');`);
    await db.exec(readFileSync("docs/anapro-jmf.sql", "utf8"));
    await db.query(
      "insert into hub_anapro_portfolios(company_id,manager_uid,phone,weekly,source_date,records) values(1,$1,$2,true,current_date,$3)",
      [uid, "5511999999999", JSON.stringify([row])],
    );
    await db.exec(`set role authenticated;set test.uid='${uid}';`);
    expect((await db.query("select company_id from hub_anapro_portfolios")).rows).toHaveLength(1);
    await db.exec("update hub_anapro_portfolios set teams='{}' where revision=0");
    expect((await db.query("select revision::int as r from hub_anapro_portfolios")).rows).toEqual([
      { r: 1 },
    ]);
    await expect(
      db.exec("update hub_anapro_portfolios set phone='5511988888888'"),
    ).rejects.toThrow();
    await db.exec("set test.uid='00000000-0000-4000-8000-000000000002'");
    expect((await db.query("select * from hub_anapro_portfolios")).rows).toHaveLength(0);
    await expect(db.exec("select hub_anapro_weekly('valid')")).rejects.toThrow();
    await db.exec("reset role");
    await expect(db.exec("select hub_anapro_weekly('wrong')")).rejects.toThrow();
    // Run under a fixed mid-week business time to cover the claim on any CI day.
    const definition = await db.query<{ body: string }>(
      "select pg_get_functiondef('private.hub_anapro_weekly(text,uuid,uuid,text,text)'::regprocedure) as body",
    );
    await db.exec(
      definition.rows[0].body.replace(
        "now() at time zone 'America/Sao_Paulo'",
        "timestamp '2026-12-02 10:00'",
      ),
    );
    await db.exec(
      "alter table hub_anapro_portfolios disable trigger anapro_revision;update hub_anapro_portfolios set source_date='2026-11-20'",
    );
    expect((await db.query("select hub_anapro_weekly('valid') as j")).rows[0]).toEqual({ j: null });
    await db.exec("update hub_anapro_portfolios set source_date='2026-12-01'");
    const { rows } = await db.query<{ j: { id: string; lease: string } }>(
      "select hub_anapro_weekly('valid') as j",
    );
    expect(rows[0].j.id).toBeTruthy();
    expect((await db.query("select hub_anapro_weekly('valid') as j")).rows[0]).toEqual({ j: null });
    await db.query("select hub_anapro_weekly('valid',$1,$2,'sent','provider-id')", [
      rows[0].j.id,
      rows[0].j.lease,
    ]);
    expect((await db.query("select state from private.anapro_dispatch")).rows).toEqual([
      { state: "sent" },
    ]);
  } finally {
    await db.close();
  }
}, 30000);
