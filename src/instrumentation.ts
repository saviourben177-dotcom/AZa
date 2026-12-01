import { SeverityNumber } from "@opentelemetry/api-logs";
import { OTLPLogExporter } from "@opentelemetry/exporter-logs-otlp-http";
import { resourceFromAttributes } from "@opentelemetry/resources";
import { BatchLogRecordProcessor, LoggerProvider } from "@opentelemetry/sdk-logs";

const token = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN;
const host = process.env.NEXT_PUBLIC_POSTHOG_HOST;

function createLoggerProvider(): LoggerProvider | null {
  if (!token) {
    if (process.env.NODE_ENV !== "production") {
      console.warn(
        "NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN is configured"
      );
    }
    return null;
  }

  if (!host) {
    if (process.env.NODE_ENV !== "production") {
      console.warn(
        "NEXT_PUBLIC_POSTHOG_HOST variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once NEXT_PUBLIC_POSTHOG_HOST is configured"
      );
    }
    return null;
  }

  const logsUrl = new URL("/i/v1/logs", host).toString();

  return new LoggerProvider({
    resource: resourceFromAttributes({
      "service.name": "aza-nextjs",
      "deployment.environment": process.env.NODE_ENV ?? "development",
    }),
    processors: [
      new BatchLogRecordProcessor({
        exporter: new OTLPLogExporter({
          url: logsUrl,
          timeoutMillis: 2000,
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
        }),
      }),
    ],
  });
}

// This provider is deliberately not registered as the global provider: only
// records emitted through this module leave the application for PostHog.
export const loggerProvider = createLoggerProvider();
const logger = loggerProvider?.getLogger("aza-posthog-log-capture");

export function register() {
  // Next.js invokes this hook for the Node.js runtime. The provider is created
  // at module scope so route handlers can use and flush the same instance.
}

export function emitIngestLog(
  body: string,
  attributes: Record<string, string | number | boolean | undefined>
) {
  logger?.emit({
    body,
    severityNumber: SeverityNumber.INFO,
    attributes,
  });
}

export async function flushPostHogLogs() {
  try {
    await loggerProvider?.forceFlush();
  } catch {
    // Log delivery must not change the outcome of an ingestion request.
  }
}
