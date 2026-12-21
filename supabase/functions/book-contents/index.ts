// Deploy path: supabase/functions/book-contents/index.ts
//
// Reads photos of a book's table of contents and returns its chapters with
// their starting pages, for building a book reading plan. Deploy via
// dashboard (Edge Functions > Deploy a new function > Via Editor, name it
// "book-contents") or the Supabase CLI. Uses the same ANTHROPIC_API_KEY
// secret as the other functions.

import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import Anthropic from "npm:@anthropic-ai/sdk@1.23.0";
import { betaZodOutputFormat } from "npm:@anthropic-ai/sdk@1.23.0/helpers/beta/zod";
import { z } from "npm:zod@4.6.7";

const ANTHROPIC_API_KEY = Deno.env.get("ANTHROPIC_API_KEY");
const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
// Used only to verify the caller's own access token (see identify-book-image).
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"] as const;
const MAX_IMAGES = 4;

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } });
}

async function getAuthedUser(req: Request) {
  const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  if (!token || !SUPABASE_URL || !SERVICE_ROLE_KEY) return null;
  const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);
  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data?.user) return null;
  return data.user;
}

const Contents = z.object({
  readable: z.boolean().describe("False when the photos do not show a readable table of contents."),
  entries: z.array(z.object({
    title: z.string().describe("The entry's title as printed, with its number if it has one, e.g. \"3. The Trauma of Holiness\"."),
    start_page: z.number().int().nullable().describe("The page number printed beside the entry, as an integer. Null if none is printed or it is a roman numeral."),
    kind: z.enum(["front", "part", "chapter", "back"]).describe("front: foreword, preface, acknowledgments and similar before the main text. part: a heading that groups chapters. chapter: main reading, including the introduction and conclusion. back: notes, bibliography, index, appendices and similar after the main text."),
  })),
  last_page: z.number().int().nullable().describe("The page where the main text ends if the contents shows it (the start page of the first back-matter entry minus one), else null."),
  note: z.string().describe("One short sentence for the reader if anything was hard to read or missing; empty otherwise."),
});

const PROMPT = `These photos show the table of contents of a book, in page order (a contents list can run over several pages). List every entry in the order printed, with the page number printed beside it.

- Read page numbers exactly as printed. Do not guess a number you cannot read; use null.
- Keep sub-sections that sit under a chapter out of the list unless they have their own page numbers and no chapter headings exist.
- Mark each entry's kind so the reader can choose what to read.`;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS_HEADERS });
  if (!ANTHROPIC_API_KEY) return json({ error: "ANTHROPIC_API_KEY secret is not set on this function." }, 500);
  if (!(await getAuthedUser(req))) return json({ error: "Sign in required." }, 401);

  try {
    const { images } = await req.json();
    if (!Array.isArray(images) || !images.length || images.length > MAX_IMAGES) {
      return json({ error: `Send 1 to ${MAX_IMAGES} photos of the contents pages.` }, 400);
    }
    const blocks: Anthropic.Beta.BetaContentBlockParam[] = [];
    for (const image of images) {
      if (!image?.image_base64 || !IMAGE_TYPES.includes(image.media_type)) return json({ error: "Each photo needs image_base64 and a JPEG, PNG, WebP or GIF media_type." }, 400);
      blocks.push({ type: "image", source: { type: "base64", media_type: image.media_type, data: image.image_base64 } });
    }
    blocks.push({ type: "text", text: PROMPT });

    const client = new Anthropic({ apiKey: ANTHROPIC_API_KEY });
    const response = await client.beta.messages.parse({
      model: "claude-opus-5-5",
      max_tokens: 16000,
      output_config: { effort: "low", format: betaZodOutputFormat(Contents) },
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      messages: [{ role: "user", content: blocks }],
    });
    if (response.stop_reason === "refusal") return json({ error: "The photos could not be read. Try a clearer photo of the contents page." }, 422);
    if (response.stop_reason === "max_tokens" || !response.parsed_output) return json({ error: "The contents could not be read in full. Try fewer pages per photo." }, 502);
    return json(response.parsed_output);
  } catch (err) {
    if (err instanceof Anthropic.RateLimitError) return json({ error: "Too many requests right now. Try again in a minute." }, 429);
    if (err instanceof Anthropic.BadRequestError) return json({ error: `The photo request was refused: ${err.message}` }, 400);
    if (err instanceof Anthropic.APIError) return json({ error: `Claude API error ${err.status}: ${err.message}` }, 502);
    return json({ error: String(err) }, 500);
  }
});
