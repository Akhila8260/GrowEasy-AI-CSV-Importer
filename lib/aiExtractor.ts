import { GoogleGenAI, Type } from "@google/genai";
import { buildSystemPrompt, buildUserMessage } from "@/lib/prompt";
import { sanitizeCrmRecord, rowHasContactInfo } from "@/lib/validators";
import { CrmRecord, SkippedRecord } from "@/types/crm";

const MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";

let client: GoogleGenAI | null = null;
function getClient(): GoogleGenAI {
  if (!client) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error(
        "GEMINI_API_KEY is not set. Add it to your .env.local (see .env.example)."
      );
    }
    client = new GoogleGenAI({ apiKey });
  }
  return client;
}

// A strict response schema forces Gemini into a fixed JSON shape — far
// more reliable than asking it to "return JSON" in prose, and avoids
// markdown-fence parsing issues entirely.
const RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    records: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          sourceIndex: { type: Type.NUMBER },
          created_at: { type: Type.STRING },
          name: { type: Type.STRING },
          email: { type: Type.STRING },
          country_code: { type: Type.STRING },
          mobile_without_country_code: { type: Type.STRING },
          company: { type: Type.STRING },
          city: { type: Type.STRING },
          state: { type: Type.STRING },
          country: { type: Type.STRING },
          lead_owner: { type: Type.STRING },
          crm_status: { type: Type.STRING },
          crm_note: { type: Type.STRING },
          data_source: { type: Type.STRING },
          possession_time: { type: Type.STRING },
          description: { type: Type.STRING },
        },
        required: ["sourceIndex"],
      },
    },
    skipped: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          sourceIndex: { type: Type.NUMBER },
          reason: { type: Type.STRING },
        },
        required: ["sourceIndex", "reason"],
      },
    },
  },
  required: ["records", "skipped"],
};

export interface BatchResult {
  imported: CrmRecord[];
  skipped: SkippedRecord[];
}

/**
 * Sends one batch of raw CSV rows to Gemini and returns sanitized,
 * schema-validated CRM records. Retries on transient failures or
 * malformed responses before giving up on the whole batch.
 */
export async function extractBatch(
  batchRows: Record<string, string>[],
  startIndex: number,
  maxRetries = 3
): Promise<BatchResult> {
  const ai = getClient();
  const userMessage = buildUserMessage(batchRows, startIndex);

  let lastError: unknown = null;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model: MODEL,
        contents: userMessage,
        config: {
          systemInstruction: buildSystemPrompt(),
          responseMimeType: "application/json",
          responseSchema: RESPONSE_SCHEMA,
          temperature: 0.1,
          maxOutputTokens: 32768,
          // Structured extraction doesn't need Gemini's internal reasoning
          // pass — disabling it avoids the model's "thinking" tokens eating
          // into the output budget and truncating the JSON response.
          thinkingConfig: { thinkingBudget: 0 },
        },
      });

      const text = response.text;
      if (!text) throw new Error("Gemini returned an empty response");

      const parsed = JSON.parse(text) as {
        records?: Record<string, unknown>[];
        skipped?: { sourceIndex: number; reason: string }[];
      };

      const rowByIndex = new Map(batchRows.map((row, i) => [startIndex + i, row]));

      const imported: CrmRecord[] = [];
      const skipped: SkippedRecord[] = [];

      for (const rec of parsed.records ?? []) {
        const sourceIndex = Number(rec.sourceIndex);
        const originalRow = rowByIndex.get(sourceIndex);
        // Ground-truth safety net: never import a row that genuinely has
        // no email/phone, even if the model kept it.
        if (originalRow && !rowHasContactInfo(originalRow)) {
          skipped.push({
            rowIndex: sourceIndex,
            originalRow,
            reason: "No email or mobile number found in source row",
          });
          continue;
        }
        imported.push(sanitizeCrmRecord(rec));
      }

      for (const s of parsed.skipped ?? []) {
        const originalRow = rowByIndex.get(Number(s.sourceIndex));
        if (originalRow) {
          skipped.push({
            rowIndex: Number(s.sourceIndex),
            originalRow,
            reason: s.reason || "Skipped by AI mapping",
          });
        }
      }

      return { imported, skipped };
    } catch (err) {
      lastError = err;
      console.error(
        `[aiExtractor] Batch starting at row ${startIndex}, attempt ${attempt}/${maxRetries} failed:`,
        err
      );
      // Exponential backoff before retrying a failed batch.
      if (attempt < maxRetries) {
        await new Promise((r) => setTimeout(r, attempt * 800));
      }
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("Unknown error during AI extraction");
}
