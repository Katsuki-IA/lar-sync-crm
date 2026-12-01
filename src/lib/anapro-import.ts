import { strFromU8, unzipSync } from "fflate";
import type { Attendance } from "../../supabase/functions/_shared/anapro-report";

const limit = 32 * 1024 * 1024;
function extract(bytes: Uint8Array, accept: (name: string) => boolean) {
  let total = 0;
  return unzipSync(bytes, {
    filter(entry) {
      if (!accept(entry.name)) return false;
      total += entry.originalSize;
      if (total > limit) throw Error("Exportação muito grande para este piloto.");
      return true;
    },
  });
}
function xml(bytes: Uint8Array) {
  const document = new DOMParser().parseFromString(strFromU8(bytes), "application/xml");
  if (document.querySelector("parsererror")) throw Error("XML inválido na planilha.");
  return document;
}
function dateOnly(value: string) {
  if (!value) return "";
  let iso = value.match(/^\d{4}-\d{2}-\d{2}/)?.[0];
  const local = value.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
  if (local) iso = [local[3], local[2], local[1]].join("-");
  if (!iso && /^\d+(\.\d+)?$/.test(value) && +value > 0 && +value < 100000)
    iso = new Date(Date.UTC(1899, 11, 30) + Math.floor(+value) * 86400000)
      .toISOString()
      .slice(0, 10);
  if (!iso || isNaN(Date.parse(iso))) throw Error("Data inválida na exportação.");
  return iso;
}
export async function importAnapro(file: File): Promise<Attendance[]> {
  if (file.size > limit) throw Error("Arquivo maior que 32 MB.");
  let bytes: Uint8Array = new Uint8Array(await file.arrayBuffer());
  if (/\.zip$/i.test(file.name)) {
    const books = Object.values(extract(bytes, (name) => /\.xlsx$/i.test(name)));
    if (books.length !== 1) throw Error("O ZIP deve conter exatamente uma planilha XLSX.");
    bytes = books[0];
  }
  const parts = extract(
    bytes,
    (name) => name === "xl/sharedStrings.xml" || /^xl\/worksheets\/sheet\d+\.xml$/i.test(name),
  );
  const sheets = Object.keys(parts).filter((name) => name.includes("/worksheets/"));
  if (sheets.length !== 1) throw Error("Selecione a exportação original da Anapro com uma aba.");
  const strings = parts["xl/sharedStrings.xml"]
    ? [...xml(parts["xl/sharedStrings.xml"]).querySelectorAll("si")].map((s) => s.textContent ?? "")
    : [];
  const rows = [...xml(parts[sheets[0]]).querySelectorAll("sheetData > row")].map((row) => {
    const cells: string[] = [];
    for (const cell of row.querySelectorAll("c")) {
      const col = cell.getAttribute("r")?.match(/^[A-Z]+/)?.[0];
      if (!col) continue;
      const index = [...col].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;
      const raw = cell.querySelector("v")?.textContent ?? "";
      cells[index] =
        (cell.getAttribute("t") === "s"
          ? strings[+raw]
          : (cell.querySelector("is")?.textContent ?? raw)
        )?.trim() ?? "";
    }
    return cells;
  });
  const headers = rows.shift() ?? [];
  const fields = {
    code: "Atendimento código",
    lead: "Prospect Nome",
    owner: "Usuário (Atendendo)",
    email: "Usuário Email (Atendendo)",
    stage: "Atendimento Classificação Grupo",
    detail: "Atendimento Classificação",
    status: "Atendimento Status",
    lastDate: "Interação Usuário Data (última)",
    activity: "Interação Usuário Tipo (última)",
    converted: "Atendimento convertido",
    closed: "Atendimento data de Conclusão",
  };
  for (const name of ["Grupo", ...Object.values(fields)])
    if (!headers.includes(name)) throw Error("Coluna ausente: " + name);
  const seen = new Set<string>();
  const records = rows
    .filter((row) => row.some(Boolean))
    .map((row) => {
      if (row[headers.indexOf("Grupo")]?.toUpperCase() !== "JMF")
        throw Error("A planilha contém registros fora do grupo JMF.");
      const record = Object.fromEntries(
        Object.entries(fields).map(([key, name]) => [key, row[headers.indexOf(name)] ?? ""]),
      ) as Attendance;
      if (!record.code || seen.has(record.code))
        throw Error("Código de atendimento vazio ou duplicado.");
      seen.add(record.code);
      record.email = record.email.toLowerCase();
      record.lastDate = dateOnly(record.lastDate);
      record.closed = dateOnly(record.closed);
      return record;
    });
  if (!records.length || records.length > 10000)
    throw Error("A carga deve conter de 1 a 10.000 atendimentos.");
  return records;
}
