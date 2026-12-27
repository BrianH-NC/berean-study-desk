// Deploy path: supabase/functions/theology-check/index.ts
//
// Deploy from the repository with the Supabase CLI so _shared modules are bundled.
// Apply the reviewed assessment_details migration before releasing the frontend.
//
// Before it works, set the secret:
//   Edge Functions > Secrets > add ANTHROPIC_API_KEY
// or via CLI: supabase secrets set ANTHROPIC_API_KEY=sk-ant-...

import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { FRAMEWORK, evidenceInput, normalizeAssessment, normalizeFollowup } from "../_shared/doctrineFramework.js";
import { evidencePrompt, followupPrompt } from "../_shared/doctrinePrompts.js";

const ANTHROPIC_API_KEY = Deno.env.get("ANTHROPIC_API_KEY");
const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
// Only SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are reliably auto-injected
// into every Edge Function -- SUPABASE_ANON_KEY is not guaranteed, so the
// service role key is used here purely to construct a client capable of
// verifying the caller's JWT via auth.getUser(). This does not grant the
// caller any service-role privileges; it only validates their own token.
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

// The anon key alone (verify_jwt's minimum bar) isn't enough to call this --
// it's public, embedded in the deployed site's JS bundle. This checks that
// the caller sent a real signed-in user's access token, so a stranger who
// finds the site can't run up the Claude API bill without an account.
async function getAuthedUser(req: Request) {
  const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  if (!token || !SUPABASE_URL || !SERVICE_ROLE_KEY) return null;
  const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);
  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data?.user) return null;
  return data.user;
}

async function callClaude(prompt: string, maxTokens: number) {
  const anthropicRes = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": ANTHROPIC_API_KEY as string,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: "claude-sonnet-4-6",
      max_tokens: maxTokens,
      messages: [{ role: "user", content: prompt }],
    }),
  });

  if (!anthropicRes.ok) {
    const errText = await anthropicRes.text();
    throw new Error(`Anthropic API error: ${errText}`);
  }

  const data = await anthropicRes.json();
  const textBlocks = (data.content || [])
    .filter((b: { type: string }) => b.type === "text")
    .map((b: { text: string }) => b.text);
  return textBlocks.join("\n").trim();
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: CORS_HEADERS });
  }

  if (!ANTHROPIC_API_KEY) {
    return new Response(
      JSON.stringify({ error: "ANTHROPIC_API_KEY secret is not set on this function." }),
      { status: 500, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
    );
  }

  const user = await getAuthedUser(req);
  if (!user) {
    return new Response(JSON.stringify({ error: "Sign in required." }), {
      status: 401,
      headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
    });
  }

  try {
    const body = await req.json();
    const action = body.action || "assess";

    // New version is explicit so older frontend clients cannot save a new
    // verdict without recording its framework. Deploy function before frontend.
    if ((action === "assess" || action === "compareConfession") && body.framework === FRAMEWORK) {
      const { kind, title, authors, name, description } = body;
      if (kind !== "book" && kind !== "person") {
        return new Response(JSON.stringify({ error: "kind must be 'book' or 'person'" }), { status: 400, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } });
      }
      const material = evidenceInput(body.evidence);
      const comparison = action === "compareConfession" ? { name: String(body.confessionName || "1689 London Baptist Confession").slice(0, 200), wideScope: body.wideScope !== false } : null;
      const prompt = evidencePrompt({ kind, title, authors, name, description }, material, comparison);
      const raw = await callClaude(prompt, 5000);
      let result;
      try { result = JSON.parse(raw.replace(/^```json\s*|```$/g, "").trim()); }
      catch { return new Response(JSON.stringify({ error: "Could not parse evidence assessment; no report was saved." }), { status: 502, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } }); }
      if (!Array.isArray(result?.findings)) return new Response(JSON.stringify({ error: "Invalid evidence assessment; no report was saved." }), { status: 502, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } });
      return new Response(JSON.stringify(normalizeAssessment(result, material, { comparisonName: comparison?.name || "" })), { headers: { ...CORS_HEADERS, "Content-Type": "application/json" } });
    }

    // A stale frontend cannot persist the framework/evidence metadata.
    // Fail closed rather than saving a new assessment with a historical label.
    if (action === "assess" || action === "compareConfession") {
      return new Response(JSON.stringify({ error: "Refresh Berean Study Desk to use the evidence-based assessment framework." }), {
        status: 409, headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      });
    }

    // ── Follow-up question about an existing check ──
    if (action === "followup") {
      const { checkContext, question } = body;
      if (!checkContext || !question) {
        return new Response(JSON.stringify({ error: "checkContext and question are required" }), {
          status: 400,
          headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
        });
      }

      const prompt = followupPrompt(checkContext, question);

      const raw = await callClaude(prompt, 1000);
      let answer;
      try { answer = normalizeFollowup(JSON.parse(raw.replace(/^```json\s*|```$/g, "").trim()), checkContext); }
      catch { return new Response(JSON.stringify({ error: "Could not parse evidence-aware follow-up; no answer was saved." }), { status: 502, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } }); }
      return new Response(JSON.stringify(answer), { headers: { ...CORS_HEADERS, "Content-Type": "application/json" } });
    }

    return new Response(JSON.stringify({ error: `Unknown action: ${action}` }), {
      status: 400,
      headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500,
      headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
    });
  }
});
