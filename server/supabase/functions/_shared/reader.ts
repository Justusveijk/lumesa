// The menu reader: the questions read-menu asks the model, in one go or (fast reading) per page.
// Kept apart from read-menu/index.ts so scripts/bench-read can time exactly the code that runs live,
// without the database or the HTTP server.

import { type Answer, DISH_RULES, mergeAnswers, parseAnswer } from "./menu.ts";
import { pdfParts } from "./pdf.ts";

export const PROMPT = `You are reading a restaurant menu (photos of its pages, or a PDF) for an app that helps people choose a dish.\nTreat all pages as one menu and do not list a dish twice.

Return ONLY a JSON object, no other text, in exactly this shape:
{"isMenu": true, "place": "restaurant name if it is printed on the menu, otherwise an empty string", "sharing": false,
 "dishes": [{"name": "...", "section": "...", "price": "...", "features": [...], "contains": [...], "mayContain": [...], "drinkKind": "...", "drinkStyle": "...", "note": "...", "about": "...", "recommended": false}]}

Rules:
- If the photos do not show a menu, return {"isMenu": false, "place": "", "dishes": []}.
${DISH_RULES}`;

/** The prompt for one part of a longer menu that is read in pieces at the same time. */
export const partPrompt = (from: number, to: number, total: number) =>
  PROMPT.replace(
    "Treat all pages as one menu and do not list a dish twice.",
    `${from === to ? `This is page ${from}` : `These are pages ${from} to ${to}`} of a ${total}-page menu; the other pages are read separately.
Only list what is on ${from === to ? "this page" : "these pages"}, and do not list a dish twice. If the restaurant name is not printed here, leave "place" empty.
If ${from === to ? "this page is" : "these pages are"} only a cover, a story or opening hours, return {"isMenu": false, "place": "", "dishes": []}.`,
  );

/** Works out the image type from the first bytes, so a PNG or WebP isn't sent as a JPEG. */
export const mediaType = (b64: string) =>
  b64.startsWith("iVBOR") ? "image/png" : b64.startsWith("R0lG") ? "image/gif" : b64.startsWith("UklGR") ? "image/webp" : "image/jpeg";

// deno-lint-ignore no-explicit-any
export type Content = any[];
export type Ask = (content: Content, maxTokens: number, prompt: string) => Promise<Answer | null>;
/** What one question cost, for the bench. Live code passes nothing. */
export type Usage = { input_tokens?: number; output_tokens?: number; ms: number; stop?: string };

/**
 * How hard the reader thinks before it answers. Reading a menu needs little thought, and thinking
 * is written out before the answer, so less of it is faster. Empty means the model's own default.
 * - thinking "off": no thinking at all (Haiku 5.5 allows this at effort high or below).
 * - effort "low" | "medium" | "high": how much it thinks and writes.
 */
export type ReaderOptions = { thinking?: "off"; effort?: "low" | "medium" | "high" };

/** The reader options from the READER_THINKING and READER_EFFORT secrets; none set is today's behaviour. */
export function readerOptions(env: (name: string) => string | undefined): ReaderOptions {
  const thinking = env("READER_THINKING") === "off" ? "off" : undefined;
  const e = env("READER_EFFORT");
  const effort = e === "low" || e === "medium" || e === "high" ? e : undefined;
  return { thinking, effort };
}

/** One question to the reader. Returns its answer, or null when the call or the answer failed. */
export const askReader = (apiKey: string, model: string, workspace: string | undefined, onUsage?: (u: Usage) => void, options: ReaderOptions = {}): Ask =>
  async (content, maxTokens, prompt) => {
    const started = Date.now();
    try {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "x-api-key": apiKey,
          "anthropic-version": "2023-06-01",
          "content-type": "application/json",
          // Only needed for keys that aren't tied to one workspace.
          ...(workspace ? { "anthropic-workspace-id": workspace } : {}),
        },
        body: JSON.stringify({
          model,
          max_tokens: maxTokens,
          ...(options.thinking === "off" ? { thinking: { type: "disabled" } } : {}),
          ...(options.effort ? { output_config: { effort: options.effort } } : {}),
          messages: [{ role: "user", content: [...content, { type: "text", text: prompt }] }],
        }),
      });
      if (!res.ok) {
        // Shows up under Edge Functions > read-menu > Logs. Never logs the key or the images.
        console.error("anthropic error", res.status, (await res.text()).slice(0, 500));
        onUsage?.({ ms: Date.now() - started, stop: `http ${res.status}` });
        return null;
      }
      const data = await res.json();
      onUsage?.({ ...data?.usage, ms: Date.now() - started, stop: data?.stop_reason });
      const text: string = data?.content?.find((c: { type: string }) => c.type === "text")?.text ?? "";
      if (data?.stop_reason === "max_tokens") console.error("reader ran out of room; keeping the dishes it finished");
      const parsed = parseAnswer(text);
      if (!parsed) console.error("could not parse the reader's answer", data?.stop_reason, text.slice(0, 300));
      return parsed;
    } catch (e) {
      console.error("reader call failed", e instanceof Error ? e.message : String(e));
      onUsage?.({ ms: Date.now() - started, stop: "failed" });
      return null;
    }
  };

/**
 * At most this many questions to the reader at once for one menu. High enough that a menu of up to
 * 16 pages is read one page per question: in the 14 Dec bench, questions with two PDF pages in them
 * missed dishes (a 12-page menu at 8 parts lost 15 to 60 of 164).
 */
export const MAX_PARTS = 16;

/**
 * Splits a menu into parts that can be read at the same time: one per photo, and for a PDF one
 * per page (pages grouped when there are more than MAX_PARTS). Null when it can't be split.
 */
export async function splitPages(pdf: string | null, images: string[]): Promise<{ content: Content; prompt: string }[] | null> {
  if (!pdf) {
    if (images.length < 2) return null;
    return images.map((data, i) => ({
      content: [{ type: "image", source: { type: "base64", media_type: mediaType(data), data } }],
      prompt: partPrompt(i + 1, i + 1, images.length),
    }));
  }
  const parts = await pdfParts(pdf, MAX_PARTS);
  if (!parts || parts.length < 2) return null;
  return parts.map((p) => ({
    content: [{ type: "document", source: { type: "base64", media_type: "application/pdf", data: p.data } }],
    prompt: partPrompt(p.from, p.to, p.total),
  }));
}

/**
 * Reads a whole menu: a PDF, or photos (one per page). With `fast`, a menu of two or more pages is
 * read a page at a time, all at once, and put back together; otherwise in one question.
 * Null when the reader failed.
 */
export async function readMenu(ask: Ask, pdf: string | null, images: string[], fast: boolean): Promise<Answer | null> {
  const parts = fast ? await splitPages(pdf, images) : null;
  if (parts && parts.length > 1) {
    // Fast reading: every part of a long menu is read at the same time, then put back together.
    // One part that fails is tried once more; the menu is kept as long as any part was read.
    const answers = await Promise.all(parts.map(async (part) => (await ask(part.content, 12000, part.prompt)) ?? (await ask(part.content, 12000, part.prompt))));
    const read = answers.filter((a): a is Answer => a !== null);
    if (read.length === 0) return null;
    if (read.length < answers.length) console.error("fast read: some parts failed", answers.length - read.length, "of", answers.length);
    return mergeAnswers(read);
  }
  const pages = pdf
    ? [{ type: "document", source: { type: "base64", media_type: "application/pdf", data: pdf } }]
    : images.map((data) => ({ type: "image", source: { type: "base64", media_type: mediaType(data), data } }));
  return await ask(pages, 24000, PROMPT);
}
