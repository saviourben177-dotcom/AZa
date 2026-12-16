// Client-callable wrappers around the ai-assistant Supabase Edge Function.
// Previously these called Groq directly with the AI provider's secret API
// key as "use server" Server Actions; in the static-export migration there
// is no Next.js server to hold that secret, so the actual Groq call now
// lives in supabase/functions/ai-assistant/index.ts (actions "askGrowthAssistantChat"
// and "generateBusinessPlan"). Function names/signatures are kept exactly
// as before so src/lib/aza/api.ts (already "use client", already using the
// browser Supabase client) needs no changes at all.
import { createClient } from "@/lib/supabase/client";

export async function askGrowthAssistant(input: { data: { question: string } } | { question: string }) {
  const question = "data" in input ? input.data.question : input.question;
  const q = String(question ?? "").trim();
  if (!q) throw new Error("Question cannot be empty");
  if (q.length > 300) throw new Error("Question is too long");

  const supabase = createClient();
  const { data, error } = await supabase.functions.invoke("ai-assistant", {
    body: { action: "askGrowthAssistantChat", payload: { question: q } },
  });
  if (error) throw new Error(error.message);
  return data as { answer: string; hasResults: boolean };
}

export async function generateBusinessPlan(input: {
  data: { name: string; industry: string; problem: string; customers: string; budget: string };
} | { name: string; industry: string; problem: string; customers: string; budget: string }) {
  const d = "data" in input ? input.data : input;
  const s = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);
  const name = s(d?.name, 100);
  const industry = s(d?.industry, 50);
  const problem = s(d?.problem, 1000);
  const customers = s(d?.customers, 600);
  const budget = s(d?.budget, 50);

  if (!name || !problem) throw new Error("Business name and problem are required");

  const supabase = createClient();
  const { data, error } = await supabase.functions.invoke("ai-assistant", {
    body: {
      action: "generateBusinessPlan",
      payload: { name, industry, problem, customers, budget },
    },
  });
  if (error) throw new Error(error.message);
  return data as { plan: string };
}
