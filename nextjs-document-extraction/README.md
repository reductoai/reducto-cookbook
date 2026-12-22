# Document extraction with Reducto

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Freductoai%2Freducto-cookbook%2Ftree%2Fmain%2Fnextjs-document-extraction&env=REDUCTO_API_KEY&envDescription=Server-side%20Reducto%20API%20key%20for%20live%20document%20processing&envLink=https%3A%2F%2Fstudio.reducto.ai%2Fapi-keys)

Upload a PDF or image to get markdown from [Parse](https://docs.reducto.ai/parse). Add a JSON Schema to get structured fields from [Extract](https://docs.reducto.ai/extract/overview). This starter uses the Next.js App Router and the [Reducto Node SDK](https://www.npmjs.com/package/reductoai).

![The sample invoice and schema alongside extracted JSON](docs/template-preview.png)

## 1. Run locally

Use Node.js 22.18 or later. From the `nextjs-document-extraction` directory, run:

```sh
npm ci
npm run dev
```

Open [http://localhost:3000](http://localhost:3000), then select **View sample results**. This mode displays a previous Reducto run against a synthetic invoice. It does not make an API call.

For live processing, copy `.env.example` to `.env.local`. Create a key on the [Reducto Studio API keys page](https://studio.reducto.ai/api-keys). Set `REDUCTO_API_KEY` in `.env.local` and restart the server. Do not commit that file.

Choose the sample invoice or upload a PDF, PNG, JPEG, or WebP up to 4 MB. Edit the schema or turn off **Run Extract** for Parse only.

## 2. Deploy to Vercel

Use the deploy button above. If you import the cookbook manually, set **Root Directory** to `nextjs-document-extraction` and use the Next.js preset.

- For a public sample demo, leave `REDUCTO_API_KEY` unset. The upload endpoint rejects live requests and the sample uses the saved results.
- For live processing, add `REDUCTO_API_KEY` as a server-side environment variable. Protect the deployment before adding the key. The starter has no user authentication or rate limiting. Visitors with access to the deployment can use your Reducto credits.

Uploaded documents go to Reducto for processing. Use synthetic or non-sensitive files while testing.

## 3. How requests work

1. The browser sends a multipart form to `POST /api/document`.
2. The route checks the file and schema, uploads the file to Reducto, then calls Parse.
3. If a schema is present, the route passes the Parse job ID to Extract to reuse the parsed document.
4. The UI displays Markdown source, individual chunks, and the Extract JSON. If Extract fails, the Parse result stays available.

Run `npm test`, `npm run lint`, and `npm run build` to check your changes.
