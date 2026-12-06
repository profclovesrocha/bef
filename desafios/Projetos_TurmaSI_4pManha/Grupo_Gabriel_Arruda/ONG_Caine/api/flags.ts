// Responsabilidade da pasta: implementa os endpoints serverless e feature flags executados na Vercel.
// Responsabilidade deste arquivo: avalia e expõe feature flags via função serverless da Vercel.

import { createClient } from "@vercel/flags-core";

export const DEFAULT_FLAGS = {
  "publications-page": true,
  "food-donation-email": true,
  "asaas-pix-enabled": true,
} as const;

export type FlagKey = keyof typeof DEFAULT_FLAGS;
export type AppFlags = Record<FlagKey, boolean>;

export type FlagsResponsePayload = {
  flags: AppFlags;
  source: "vercel-flags" | "fallback";
};

type FlagDefinition = {
  key: FlagKey;
  defaultValue: boolean;
};

type BulkResultEntry = {
  value?: unknown;
  reason?: string;
};

type FlagsClientLike = {
  bulkEvaluate: (
    flags: FlagDefinition[],
  ) => Promise<Record<string, BulkResultEntry>>;
};

const FLAG_DEFINITIONS: FlagDefinition[] = [
  { key: "publications-page", defaultValue: DEFAULT_FLAGS["publications-page"] },
  { key: "food-donation-email", defaultValue: DEFAULT_FLAGS["food-donation-email"] },
  { key: "asaas-pix-enabled", defaultValue: DEFAULT_FLAGS["asaas-pix-enabled"] },
];

// Create client at module scope; evaluation runs only inside request handlers.
const client = createClient();

/**
 * Evaluate Vercel feature flags with a safe all-enabled fallback when
 * OIDC/SDK credentials are absent or remote evaluation fails.
 */
// Consulta flags do provedor e aplica valores padrão quando necessário.
export async function evaluateAppFlags(
  flagsClient: FlagsClientLike = client,
): Promise<FlagsResponsePayload> {
  try {
    const results = await flagsClient.bulkEvaluate([...FLAG_DEFINITIONS]);
    const flags: AppFlags = { ...DEFAULT_FLAGS };
    let hasRemoteEvaluation = false;

    for (const def of FLAG_DEFINITIONS) {
      const entry = results?.[def.key];
      if (entry && entry.reason !== "error" && typeof entry.value === "boolean") {
        flags[def.key] = entry.value;
        hasRemoteEvaluation = true;
      }
    }

    return {
      flags,
      source: hasRemoteEvaluation ? "vercel-flags" : "fallback",
    };
  } catch {
    return {
      flags: { ...DEFAULT_FLAGS },
      source: "fallback",
    };
  }
}

// Trata GET /api/flags e responde com os flags avaliados ou erro HTTP apropriado.
export async function GET(_request?: Request): Promise<Response> {
  const payload = await evaluateAppFlags(client);
  return Response.json(payload, {
    status: 200,
    headers: {
      "Cache-Control": "no-store",
    },
  });
}
