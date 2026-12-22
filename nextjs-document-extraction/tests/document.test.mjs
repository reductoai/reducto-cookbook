import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import Reducto from "reductoai";
import { POST } from "../app/api/document/route.ts";
import { invoiceSchema, maxFileBytes } from "../lib/document.ts";

function request(file, schema) {
  const body = new FormData();
  if (file) body.set("file", file);
  if (schema !== undefined) body.set("schema", schema);
  return new Request("http://localhost/api/document", { method: "POST", body });
}

function sample() {
  return new File(["sample"], "sample.pdf", { type: "application/pdf" });
}

function setApiKey(t, value) {
  const key = process.env.REDUCTO_API_KEY;
  if (value === undefined) delete process.env.REDUCTO_API_KEY;
  else process.env.REDUCTO_API_KEY = value;
  t.after(() => {
    if (key === undefined) delete process.env.REDUCTO_API_KEY;
    else process.env.REDUCTO_API_KEY = key;
  });
}

test("blocks live requests when the public sample mode has no key", async (t) => {
  setApiKey(t);
  const response = await POST(request(sample()));
  assert.equal(response.status, 503);
});

test("validates the file and schema before contacting Reducto", async (t) => {
  setApiKey(t, "test-key");
  const upstream = t.mock.method(Reducto.prototype, "upload", () => {
    throw new Error("Invalid requests must not upload");
  });
  const attempts = [
    [request(), 400, /choose a document/i],
    [request(new File(["text"], "file.txt", { type: "text/plain" })), 400, /choose a PDF/i],
    [request(new File([new Uint8Array(maxFileBytes + 1)], "file.pdf", { type: "application/pdf" })), 413, /4 MB/],
    [request(sample(), "{"), 400, /valid JSON/i],
    [request(sample(), "[]"), 400, /properties object/i],
  ];
  for (const [input, status, message] of attempts) {
    const response = await POST(input);
    assert.equal(response.status, status);
    assert.match((await response.json()).error, message);
  }
  assert.equal(upstream.mock.callCount(), 0);
});

test("uses the uploaded file in Parse and the Parse job in optional Extract", async (t) => {
  setApiKey(t, "test-key");
  const upload = t.mock.method(Reducto.prototype, "upload", async ({ file }) => {
    assert.equal(file.name, "sample.pdf");
    return { file_id: "reducto://file" };
  });
  const parse = t.mock.method(Reducto.Parse.prototype, "run", async (params) => {
    assert.deepEqual(params, { input: { file_id: "reducto://file" } });
    return { job_id: "parse-job", result: { type: "full", chunks: [{ content: "# Invoice" }] } };
  });
  const extract = t.mock.method(Reducto.Extract.prototype, "run", async (params) => {
    assert.deepEqual(params, { input: "jobid://parse-job", instructions: { schema: invoiceSchema } });
    return { job_id: "extract-job", result: [{ total_amount: 108 }] };
  });
  const response = await POST(request(sample(), JSON.stringify(invoiceSchema)));
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    parse: { jobId: "parse-job", chunks: ["# Invoice"] },
    extract: { jobId: "extract-job", data: [{ total_amount: 108 }] },
  });
  const parseOnly = await POST(request(sample()));
  assert.equal(parseOnly.status, 200);
  assert.equal((await parseOnly.json()).extract, null);
  assert.equal(upload.mock.callCount(), 2);
  assert.equal(parse.mock.callCount(), 2);
  assert.equal(extract.mock.callCount(), 1);
});

test("ships a captured Parse and Extract result for the synthetic invoice", async () => {
  const output = JSON.parse(await readFile(new URL("../public/sample-result.json", import.meta.url), "utf8"));
  assert.ok(output.parse.jobId);
  assert.match(output.parse.chunks.join(" "), /DEMO-1042/);
  assert.ok(output.extract.jobId);
  assert.equal(output.extract.data[0].total_amount, 108);
});
