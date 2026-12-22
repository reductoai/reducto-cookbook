import Reducto from "reductoai";
import { maxFileBytes, maxSchemaBytes, readSchema, validateFile, type DocumentResult } from "../../../lib/document.ts";

export const maxDuration = 120;
export const runtime = "nodejs";

function failure(error: string, status: number) {
  return Response.json({ error }, { status });
}

function upstreamMessage(error: unknown) {
  if (error instanceof Reducto.APIConnectionTimeoutError) return "Reducto timed out. Try a smaller document.";
  if (error instanceof Reducto.APIError) {
    if (error.status === 401 || error.status === 403) return "Reducto rejected the server API key. Check your project settings.";
    if (error.status === 402) return "The Reducto account is out of credits.";
    if (error.status === 429) return "Reducto is rate limiting requests. Try again shortly.";
    if (error.status === 400 || error.status === 422) return "Reducto could not process the document or schema. Check the input and try again.";
  }
  return "Reducto could not complete the request. Try again.";
}

export async function POST(request: Request) {
  const apiKey = process.env.REDUCTO_API_KEY;
  if (!apiKey) return failure("Set REDUCTO_API_KEY on the server to process a document.", 503);
  if (Number(request.headers.get("content-length")) > maxFileBytes + maxSchemaBytes + 8_192) {
    return failure("The upload is too large. Choose a file no larger than 4 MB.", 413);
  }

  const form = await request.formData().catch(() => null);
  if (!form) return failure("Send a multipart form with a document.", 400);
  const file = form.get("file");
  if (!(file instanceof File)) return failure("Choose a document to upload.", 400);
  const fileError = validateFile(file);
  if (fileError) return failure(fileError, file.size > maxFileBytes ? 413 : 400);

  const source = form.get("schema");
  if (source !== null && typeof source !== "string") return failure("Send the schema as JSON text.", 400);
  let schema: unknown;
  if (typeof source === "string") {
    try {
      schema = readSchema(source);
    } catch (error) {
      return failure((error as Error).message, 400);
    }
  }

  const client = new Reducto({ apiKey, maxRetries: 0, timeout: 50_000 });
  try {
    const upload = await client.upload({ file }, { timeout: 10_000 });
    const parsed = await client.parse.run({ input: upload });
    if (!("result" in parsed)) return failure("Reducto did not return a synchronous Parse result.", 502);
    let result = parsed.result;
    if (result.type === "url") {
      const response = await fetch(result.url, { signal: AbortSignal.timeout(8_000), cache: "no-store" });
      if (!response.ok) return failure("Could not load the Parse result from Reducto.", 502);
      result = await response.json();
    }
    if (result.type !== "full") return failure("Reducto did not return Parse chunks.", 502);
    const output: DocumentResult = {
      parse: { jobId: parsed.job_id, chunks: result.chunks.map(({ content }) => content) },
      extract: null,
    };

    if (schema) {
      try {
        const extracted = await client.extract.run({
          input: `jobid://${parsed.job_id}`,
          instructions: { schema },
        });
        if (!("result" in extracted)) throw new Error("Expected a synchronous Extract result.");
        output.extract = { jobId: extracted.job_id ?? null, data: extracted.result };
      } catch (error) {
        output.extractError = upstreamMessage(error);
      }
    }

    const body = JSON.stringify(output);
    if (new TextEncoder().encode(body).length > maxFileBytes) {
      return failure("The result is too large for this demo. Try a document with fewer pages.", 422);
    }
    return new Response(body, { headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
  } catch (error) {
    return failure(upstreamMessage(error), 502);
  }
}
