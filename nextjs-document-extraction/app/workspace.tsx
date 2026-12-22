"use client";

import { ArrowUpRight, Braces, Check, Code2, Copy, FileText, Upload } from "lucide-react";
import { useState, type FormEvent } from "react";
import { documentTypes, invoiceSchema, readSchema, validateFile, type DocumentResult } from "../lib/document";

type View = "markdown" | "chunks" | "json";
const defaultSchema = JSON.stringify(invoiceSchema, null, 2);
const views: { id: View; label: string }[] = [
  { id: "markdown", label: "Markdown" },
  { id: "chunks", label: "Chunks" },
  { id: "json", label: "Extracted JSON" },
];

export function Workspace({ live }: { live: boolean }) {
  const [source, setSource] = useState<"sample" | "upload">("sample");
  const [extract, setExtract] = useState(true);
  const [schema, setSchema] = useState(defaultSchema);
  const [result, setResult] = useState<DocumentResult | null>(null);
  const [view, setView] = useState<View>("markdown");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState("");
  const output = view === "json"
    ? (result?.extract ? JSON.stringify(result.extract.data, null, 2) : "")
    : (result?.parse.chunks.join("\n\n") ?? "");

  async function run(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setResult(null);
    setCopied(false);
    setCopyError("");
    try {
      if (!live) {
        const response = await fetch("/sample-result.json");
        if (!response.ok) throw new Error("Could not load the sample result.");
        setResult(await response.json());
        setView("markdown");
        return;
      }
      if (extract) readSchema(schema);
      let input: File;
      if (source === "sample") {
        const sample = await fetch("/sample-invoice.png");
        if (!sample.ok) throw new Error("Could not load the sample document.");
        input = new File([await sample.blob()], "sample-invoice.png", { type: "image/png" });
      } else {
        const selected = new FormData(event.currentTarget).get("file");
        if (!(selected instanceof File) || !selected.name) throw new Error("Choose a document to upload.");
        input = selected;
      }
      const issue = validateFile(input);
      if (issue) throw new Error(issue);
      const data = new FormData();
      data.set("file", input);
      if (extract) data.set("schema", schema);
      const response = await fetch("/api/document", { method: "POST", body: data });
      if (response.status === 413) throw new Error("Choose a file no larger than 4 MB.");
      const payload = await response.json().catch(() => null);
      if (!response.ok || !payload) throw new Error(payload?.error ?? "The request did not complete. Try a smaller document.");
      setResult(payload);
      setView("markdown");
    } catch (error) {
      setError(error instanceof Error ? error.message : "The request did not complete.");
    } finally {
      setBusy(false);
    }
  }

  async function copy() {
    setCopyError("");
    try {
      await navigator.clipboard.writeText(view === "chunks" ? JSON.stringify(result?.parse.chunks, null, 2) : output);
      setCopied(true);
    } catch {
      setCopyError("Could not copy the result. Select the text to copy it.");
    }
  }

  return (
    <>
      <header className="masthead">
        <div className="shell flex h-full items-center justify-between gap-4">
          <a className="wordmark flex items-center gap-2" href="https://reducto.ai">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logomark.svg" alt="" width={24} height={24} />
            <span>Reducto</span>
          </a>
          <a className="text-link" href="https://docs.reducto.ai">API docs <ArrowUpRight size={14} /></a>
        </div>
      </header>
      <main className="shell">
        <section className="intro">
          <p className="eyebrow">Reducto cookbook / Next.js</p>
          <h1>Document extraction</h1>
          <p className="lede">Turn a PDF or image into markdown and structured JSON with the Reducto API.</p>
        </section>

        <div className="workspace grid items-start gap-5 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
          <form className="panel min-w-0" onSubmit={run}>
            <div className="panel-head">
              <span className="step">01</span>
              <div><h2>Document</h2><p>Choose an input and define the fields to extract.</p></div>
            </div>
            <div className="panel-body space-y-4">
              <fieldset className="source">
                <legend className="sr-only">Document source</legend>
                <label><input type="radio" name="source" checked={source === "sample"} onChange={() => { setSource("sample"); setError(""); }} disabled={busy} /> <FileText size={16} /> Sample invoice</label>
                <label title={live ? undefined : "Deploy with an API key to upload files"}><input type="radio" name="source" checked={source === "upload"} onChange={() => setSource("upload")} disabled={!live || busy} /> <Upload size={16} /> Upload a file</label>
              </fieldset>
              {source === "sample" ? (
                <a className="document-card" href="/sample-invoice.png" target="_blank" rel="noreferrer">
                  <FileText className="document-icon" size={20} />
                  <span><strong>sample-invoice.png</strong><small>Synthetic invoice · 1 page</small></span>
                  <ArrowUpRight className="ml-auto shrink-0" size={16} aria-label="Opens in a new tab" />
                </a>
              ) : (
                <div className="space-y-2">
                  <label className="field-label" htmlFor="document-file">Document file</label>
                  <input id="document-file" name="file" type="file" accept={documentTypes.join(",")} aria-describedby="file-help" disabled={busy} onChange={(event) => {
                    const selected = event.target.files?.[0] ?? null;
                    setError(selected ? (validateFile(selected) ?? "") : "");
                  }} />
                  <p className="quiet" id="file-help">PDF, PNG, JPEG, or WebP. Up to 4 MB.</p>
                </div>
              )}
              <div className="schema-heading">
                {extract ? <label htmlFor="schema" className="field-label"><Braces size={16} /> Extraction schema</label>
                  : <span className="field-label"><Braces size={16} /> Extraction schema</span>}
                {live && <label className="quiet flex items-center gap-2"><input type="checkbox" checked={extract} onChange={(event) => setExtract(event.target.checked)} disabled={busy} /> Run Extract</label>}
              </div>
              {extract && <textarea id="schema" className="schema" value={schema} onChange={(event) => setSchema(event.target.value)} readOnly={!live} disabled={busy} spellCheck={false} rows={7} />}
              {error && <p role="alert" className="error">{error}</p>}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <button type="submit" className="primary" disabled={busy}>{busy ? "Processing document…" : live ? (extract ? "Run Parse and Extract" : "Run Parse") : "View sample results"}</button>
                <span className="quiet">{live ? "Files are sent to Reducto." : "Sample mode · no API key needed"}</span>
              </div>
            </div>
          </form>

          <section className="panel result-panel min-w-0" aria-labelledby="results" aria-busy={busy}>
            <div className="panel-head">
              <span className="step">02</span>
              <div><h2 id="results">Results</h2><p>Inspect what Reducto returns for this document.</p></div>
            </div>
            <div className="output-bar flex flex-wrap items-center justify-between gap-2">
              <div className="views flex flex-wrap gap-1" role="group" aria-label="Result format">
                {views.map(({ id, label }) => <button key={id} type="button" aria-pressed={view === id} onClick={() => { setView(id); setCopied(false); setCopyError(""); }}>{label}</button>)}
              </div>
              <button type="button" className="copy" disabled={!result || (view === "json" && !result.extract)} onClick={copy}>
                {copied ? <Check size={14} /> : <Copy size={14} />} {copied ? "Copied" : "Copy"}
              </button>
            </div>
            <div className="result-body">
              {!result ? (
                <div className="empty"><Code2 size={24} aria-hidden="true" /><strong>{busy ? "Processing document" : "Results will appear here"}</strong><p>{busy ? "This may take a moment." : "Run a document to see its text and extracted fields."}</p></div>
              ) : view === "chunks" ? (
                result.parse.chunks.length ? result.parse.chunks.map((chunk, index) => (
                  <article className="chunk" key={index}><h3>Chunk {index + 1}</h3><pre>{chunk}</pre></article>
                )) : <p className="quiet">Parse returned no chunks.</p>
              ) : view === "json" && !result.extract ? (
                <p className={result.extractError ? "error" : "quiet"}>{result.extractError ?? "Run Extract to get structured JSON."}</p>
              ) : <pre>{output || "Parse returned no text."}</pre>}
            </div>
            <div className="result-foot" role="status">
              {copyError || (result ? (view === "json"
                ? (result.extract?.jobId ? `Extract job: ${result.extract.jobId}` : result.extractError ?? "No Extract job")
                : `${result.parse.chunks.length} chunks · Parse job: ${result.parse.jobId}`)
                : busy ? "Processing" : "Waiting for input")}
            </div>
          </section>
        </div>
        <footer className="quiet">A Next.js starter using the Reducto Node SDK. {!live && "Deploy your own copy to upload files and edit the schema."}</footer>
      </main>
    </>
  );
}
