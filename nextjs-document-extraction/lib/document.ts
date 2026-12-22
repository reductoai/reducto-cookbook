export const maxFileBytes = 4_000_000;
export const maxSchemaBytes = 16_000;
export const documentTypes = ["application/pdf", "image/png", "image/jpeg", "image/webp"];

export const invoiceSchema = {
  type: "object",
  properties: {
    invoice_number: { type: "string" },
    vendor: { type: "string" },
    issue_date: { type: "string", description: "Date in YYYY-MM-DD format" },
    total_amount: { type: "number" },
    currency: { type: "string", description: "Three-letter currency code" },
  },
  required: ["invoice_number", "vendor", "issue_date", "total_amount", "currency"],
  additionalProperties: false,
};

export type DocumentResult = {
  parse: { jobId: string; chunks: string[] };
  extract: { jobId: string | null; data: unknown } | null;
  extractError?: string;
};

export function readSchema(source: string) {
  if (new TextEncoder().encode(source).length > maxSchemaBytes) {
    throw new Error("Use a schema smaller than 16 KB.");
  }
  let schema;
  try {
    schema = JSON.parse(source);
  } catch {
    throw new Error("Enter valid JSON for the extraction schema.");
  }
  if (!schema || schema.type !== "object" || !schema.properties ||
      typeof schema.properties !== "object" || Array.isArray(schema.properties)) {
    throw new Error('Use a JSON Schema with type "object" and a properties object.');
  }
  return schema;
}

export function validateFile(file: File) {
  if (!documentTypes.includes(file.type)) return "Choose a PDF, PNG, JPEG, or WebP.";
  if (file.size === 0) return "Choose a file that isn’t empty.";
  if (file.size > maxFileBytes) return "Choose a file no larger than 4 MB.";
}
