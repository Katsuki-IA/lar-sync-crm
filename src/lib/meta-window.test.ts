import { describe, expect, it } from "vitest";
import { recoverySince, withinFormWindow } from "../../supabase/functions/_shared/meta-window";

const start = "2026-12-23T13:13:22.732Z";
const time = Date.parse(start);
const hour = 3600000;

describe("Primeiro mapeamento Meta", () => {
  it("não recua antes da conexão, nem na segunda recuperação", () => {
    expect(recoverySince(null, start).getTime()).toBe(time);
    expect(recoverySince(new Date(time + hour).toISOString(), start).getTime()).toBe(time);
    expect(recoverySince(new Date(time + 5 * hour).toISOString(), start).getTime()).toBe(
      time + 3 * hour,
    );
  });
  it("mantém as 72h opcionais mesmo se a primeira verificação atrasar", () => {
    const previous = new Date(time - 72 * hour).toISOString();
    expect(recoverySince(null, previous, time + hour).toISOString()).toBe(previous);
    expect(recoverySince(null, null, time).toISOString()).toBe(previous);
  });
  it("ignora eventos antigos ou sem data e mantém os formulários legados", () => {
    expect(withinFormWindow(start, new Date(time - 1).toISOString())).toBe(false);
    expect(withinFormWindow(start, start)).toBe(true);
    expect(withinFormWindow(start, undefined, Math.ceil(time / 1000))).toBe(true);
    expect(withinFormWindow(start)).toBe(false);
    expect(withinFormWindow(null)).toBe(true);
  });
});
