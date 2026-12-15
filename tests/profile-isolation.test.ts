import { describe, expect, it } from "bun:test";
import { Elysia } from "elysia";
import type { HostServices } from "@vibecontrols/plugin-sdk";
import { createPlugin } from "../src/index.js";

function makeHostServices(): HostServices {
  return {
    logger: {
      info() {},
      warn() {},
      error() {},
      debug() {},
    },
    telemetry: {
      emit() {},
    },
  } as unknown as HostServices;
}

describe("vibe-plugin-tool-code-server per-profile API key isolation (BOFF-17650)", () => {
  it("does not allow Profile B onServerStart to overwrite Profile A fallback API key", async () => {
    const pluginA = createPlugin({ name: "profile-a", dataDir: "/tmp/cs-a" });
    const pluginB = createPlugin({ name: "profile-b", dataDir: "/tmp/cs-b" });

    const appA = new Elysia().decorate("apiKey", "synth-key-profile-a");
    const appB = new Elysia().decorate("apiKey", "synth-key-profile-b");

    await pluginA.onServerStart?.(appA, makeHostServices());
    await pluginB.onServerStart?.(appB, makeHostServices());

    // Request to Profile A with Profile B's key MUST be rejected (401)
    const crossResp = await appA.handle(
      new Request("http://localhost/code-server/?apiKey=synth-key-profile-b"),
    );
    expect(crossResp.status).toBe(401);

    // Request to Profile A with Profile A's key passes auth (503 since code-server is not started)
    const validRespA = await appA.handle(
      new Request("http://localhost/code-server/?apiKey=synth-key-profile-a"),
    );
    expect(validRespA.status).not.toBe(401);

    // Request to Profile B with Profile A's key MUST be rejected (401)
    const crossRespB = await appB.handle(
      new Request("http://localhost/code-server/?apiKey=synth-key-profile-a"),
    );
    expect(crossRespB.status).toBe(401);
  });
});
