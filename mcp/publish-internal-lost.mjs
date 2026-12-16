import assert from "node:assert/strict";
import { isDeepStrictEqual } from "node:util";
import { patchLost } from "./internal-lost-dispatch.mjs";

const url = process.env.N8N_API_URL.replace(/\/+$/, "") + "/api/v1/workflows/vXHpYh0eIcH45Jyw";
async function request(body) {
  const response = await fetch(url, {
    method: body ? "PUT" : "GET",
    headers: { "X-N8N-API-KEY": process.env.N8N_API_KEY, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!response.ok) throw Error("n8n HTTP " + response.status);
  return response.json();
}
const original = await request();
assert.ok(original.active && original.activeVersionId === original.versionId);
const { name, nodes, connections } = patchLost(original);
const settings = {
  executionOrder: original.settings.executionOrder,
  errorWorkflow: original.settings.errorWorkflow,
};
assert.ok(settings.errorWorkflow);
if (process.argv.includes("--apply")) {
  assert.equal(
    original.versionId,
    process.argv.at(-1),
    "Review and back up the current workflow version before applying",
  );
  await request({ name, nodes, connections, settings });
  const actual = await request();
  assert.ok(isDeepStrictEqual(actual.nodes, nodes), "Unexpected workflow nodes");
  assert.ok(isDeepStrictEqual(actual.connections, connections), "Unexpected workflow connections");
  assert.ok(actual.active && actual.activeVersionId === actual.versionId);
  for (const key of ["executionOrder", "errorWorkflow", "callerPolicy", "availableInMCP"])
    assert.equal(actual.settings[key], original.settings[key]);
  console.log("Active:", actual.versionId);
} else console.log("Validated:", original.versionId, nodes.length);
