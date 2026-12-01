import { randomUUID } from "node:crypto";
import { PostHog } from "posthog-node";

export type AiGenerationContext = {
  distinctId?: string;
  sessionId?: string | null;
  traceId?: string;
  spanName?: string;
};

type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

const AI_ID_PATTERN = /^[A-Za-z0-9_~.@()!'|:-]+$/;

let client: PostHog | null | undefined;

function getPostHogClient(): PostHog | null {
  if (client !== undefined) return client;

  const token = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN;
  if (!token) {
    if (process.env.NODE_ENV !== "production") {
      console.warn(
        "NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN is configured"
      );
    }
    client = null;
    return client;
  }

  const host = process.env.NEXT_PUBLIC_POSTHOG_HOST;
  if (!host) {
    if (process.env.NODE_ENV !== "production") {
      console.warn(
        "NEXT_PUBLIC_POSTHOG_HOST variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once NEXT_PUBLIC_POSTHOG_HOST is configured"
      );
    }
    client = null;
    return client;
  }

  client = new PostHog(token, {
    host,
    flushAt: 1,
    flushInterval: 0,
    requestTimeout: 2000,
    fetchRetryCount: 0,
    privacyMode: false,
  });
  return client;
}

function asJsonValue(value: unknown): JsonValue {
  return JSON.parse(JSON.stringify(value)) as JsonValue;
}

export async function captureAiGeneration(
  context: AiGenerationContext,
  generation: {
    model: string;
    provider: string;
    input: unknown;
    output: string;
    inputTokens?: number;
    outputTokens?: number;
    latencySeconds: number;
    temperature?: number;
    maxTokens?: number;
    requestUrl: string;
  }
) {
  try {
    const posthog = getPostHogClient();
    if (!posthog) return;

    const sessionId = context.sessionId && AI_ID_PATTERN.test(context.sessionId) ? context.sessionId : null;

    posthog.capture({
      distinctId: context.distinctId ?? sessionId ?? randomUUID(),
      event: "$ai_generation",
      properties: {
        $ai_trace_id: context.traceId && AI_ID_PATTERN.test(context.traceId) ? context.traceId : randomUUID(),
        $ai_session_id: sessionId,
        $ai_span_name: context.spanName ?? "groq_chat_completion",
        $ai_model: generation.model,
        $ai_provider: generation.provider,
        $ai_input: asJsonValue(generation.input),
        $ai_output_choices: [{ role: "assistant", content: generation.output }],
        ...(generation.inputTokens === undefined ? {} : { $ai_input_tokens: generation.inputTokens }),
        ...(generation.outputTokens === undefined ? {} : { $ai_output_tokens: generation.outputTokens }),
        $ai_latency: generation.latencySeconds,
        $ai_http_status: 200,
        ...(generation.temperature === undefined ? {} : { $ai_temperature: generation.temperature }),
        ...(generation.maxTokens === undefined ? {} : { $ai_max_tokens: generation.maxTokens }),
        $ai_request_url: generation.requestUrl,
      },
    });

    await posthog.flush().catch(() => {});
  } catch {
    // AI observability must not affect a successful model response.
  }
}
