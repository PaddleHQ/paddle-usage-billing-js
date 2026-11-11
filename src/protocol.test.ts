import { describe, expect, it } from "vitest";
import { isEmbedToHostMessage, isHostToEmbedMessage, isPaddleMessage, PROTOCOL_VERSION } from "./protocol.ts";

const msg = (type: string, payload?: unknown) => ({ type, version: PROTOCOL_VERSION, payload });

describe("isPaddleMessage", () => {
  it("accepts paddle: messages on the current version", () => {
    expect(isPaddleMessage(msg("paddle:ready"))).toBe(true);
  });

  it.each([
    ["another namespace", { type: "retain:ready", version: PROTOCOL_VERSION }],
    ["another version", { type: "paddle:ready", version: "2.0" }],
    ["no version", { type: "paddle:ready" }],
    ["not an object", "paddle:ready"],
    ["null", null],
  ])("rejects %s", (_, data) => {
    expect(isPaddleMessage(data)).toBe(false);
  });
});

describe("isEmbedToHostMessage", () => {
  it.each([
    msg("paddle:ready"),
    msg("paddle:close"),
    msg("paddle:resize", { height: 400 }),
    msg("paddle:error", { code: "ready_timeout", message: "Too slow" }),
    msg("paddle:updated"),
    msg("paddle:updated", { reason: "top-up" }),
  ])("accepts $type", (message) => {
    expect(isEmbedToHostMessage(message)).toBe(true);
  });

  it.each([
    ["a resize without a height", msg("paddle:resize", {})],
    ["a resize with NaN", msg("paddle:resize", { height: Number.NaN })],
    ["a resize with Infinity", msg("paddle:resize", { height: Number.POSITIVE_INFINITY })],
    ["an error without a message", msg("paddle:error", { code: "x" })],
    ["an update with a non-string reason", msg("paddle:updated", { reason: 1 })],
    ["a host-to-embed message", msg("paddle:theme", { mode: "dark" })],
    ["an unknown type", msg("paddle:unknown")],
  ])("rejects %s", (_, message) => {
    expect(isEmbedToHostMessage(message)).toBe(false);
  });
});

describe("isHostToEmbedMessage", () => {
  it("accepts a light or dark theme", () => {
    expect(isHostToEmbedMessage(msg("paddle:theme", { mode: "light" }))).toBe(true);
    expect(isHostToEmbedMessage(msg("paddle:theme", { mode: "dark" }))).toBe(true);
  });

  it("rejects any other theme", () => {
    expect(isHostToEmbedMessage(msg("paddle:theme", { mode: "sepia" }))).toBe(false);
  });
});
