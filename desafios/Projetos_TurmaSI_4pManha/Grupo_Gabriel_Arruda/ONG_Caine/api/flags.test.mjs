import assert from "node:assert/strict";
import test from "node:test";

import { DEFAULT_FLAGS, evaluateAppFlags, GET } from "./flags.ts";

test("GET /api/flags returns fallback defaults and no-store when OIDC/FLAGS are absent", async () => {
  const prevFlags = process.env.FLAGS;
  const prevOidc = process.env.VERCEL_OIDC_TOKEN;
  delete process.env.FLAGS;
  delete process.env.VERCEL_OIDC_TOKEN;

  try {
    const response = await GET(new Request("http://localhost:3000/api/flags"));
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("cache-control"), "no-store");

    const body = await response.json();
    assert.deepEqual(body, {
      flags: {
        "publications-page": true,
        "food-donation-email": true,
        "asaas-pix-enabled": true,
      },
      source: "fallback",
    });
  } finally {
    if (prevFlags !== undefined) process.env.FLAGS = prevFlags;
    if (prevOidc !== undefined) process.env.VERCEL_OIDC_TOKEN = prevOidc;
  }
});

test("evaluateAppFlags returns vercel-flags values when remote evaluation succeeds", async () => {
  const mockClient = {
    async bulkEvaluate() {
      return {
        "publications-page": { value: false, reason: "static" },
        "food-donation-email": { value: true, reason: "static" },
        "asaas-pix-enabled": { value: false, reason: "rule" },
      };
    },
  };

  const result = await evaluateAppFlags(mockClient);
  assert.deepEqual(result, {
    flags: {
      "publications-page": false,
      "food-donation-email": true,
      "asaas-pix-enabled": false,
    },
    source: "vercel-flags",
  });
});

test("evaluateAppFlags falls back to defaults when bulkEvaluate throws", async () => {
  const failingClient = {
    async bulkEvaluate() {
      throw new Error("Network timeout");
    },
  };

  const result = await evaluateAppFlags(failingClient);
  assert.deepEqual(result, {
    flags: { ...DEFAULT_FLAGS },
    source: "fallback",
  });
});
