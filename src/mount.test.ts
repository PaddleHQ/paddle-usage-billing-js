import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { decodePayload } from "./embed.ts";
import { mountEmbed, openEmbedDialog, type MountEmbedOptions } from "./mount.ts";
import { PROTOCOL_VERSION } from "./protocol.ts";

const EMBED_ORIGIN = "https://embed.example";
const auth = { customerAuthToken: "pca_xyz" };

function post(iframe: HTMLIFrameElement, data: unknown, { origin = EMBED_ORIGIN, source = iframe.contentWindow } = {}) {
  window.dispatchEvent(new MessageEvent("message", { data, origin, source }));
}
const msg = (type: string, payload?: unknown) => ({ type, version: PROTOCOL_VERSION, payload });

function mount(options: Partial<MountEmbedOptions> = {}) {
  const container = document.createElement("div");
  document.body.append(container);
  const instance = mountEmbed(container, { _baseUrl: EMBED_ORIGIN, page: "billing", view: "top-up", ...auth, ...options });
  return { container, ...instance };
}

afterEach(() => {
  document.body.innerHTML = "";
  document.documentElement.style.overflow = "";
  vi.useRealTimers();
});

describe("mountEmbed", () => {
  it("creates a sandboxed iframe with the token and the rest in the hash", () => {
    const { iframe } = mount();
    const url = new URL(iframe.src);
    expect(url.origin + url.pathname + url.search).toBe(`${EMBED_ORIGIN}/embed/billing`);
    expect(decodePayload(url.hash)).toEqual({ ...auth, referrer: window.location.origin, view: "top-up", mode: "inline" });
    expect(iframe.getAttribute("sandbox")).toBe(
      "allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox",
    );
    expect(iframe.referrerPolicy).toBe("strict-origin");
  });

  it("stays hidden until ready, then shows and sends the theme", () => {
    const onReady = vi.fn();
    const { iframe } = mount({ onReady, theme: { mode: "dark" } });
    const send = vi.spyOn(iframe.contentWindow!, "postMessage");
    expect(iframe.style.visibility).toBe("hidden");

    post(iframe, msg("paddle:ready"));

    expect(iframe.style.visibility).toBe("");
    expect(onReady).toHaveBeenCalledOnce();
    expect(send).toHaveBeenCalledWith(msg("paddle:theme", { mode: "dark" }), EMBED_ORIGIN);
  });

  it("can stay visible while loading", () => {
    expect(mount({ hideUntilReady: false }).iframe.style.visibility).toBe("");
  });

  it("routes updates, closes and errors", () => {
    const onUpdated = vi.fn();
    const onClose = vi.fn();
    const onError = vi.fn();
    const onMessage = vi.fn();
    const { iframe } = mount({ onUpdated, onClose, onError, onMessage });

    post(iframe, msg("paddle:updated", { reason: "top-up" }));
    post(iframe, msg("paddle:close"));
    post(iframe, msg("paddle:error", { code: "gateway_error", message: "No" }));

    expect(onUpdated).toHaveBeenCalledWith({ reason: "top-up" });
    expect(onClose).toHaveBeenCalledOnce();
    expect(onError).toHaveBeenCalledWith({ code: "gateway_error", message: "No" });
    expect(onMessage).toHaveBeenCalledTimes(3);
  });

  it("sizes the iframe within limits", () => {
    const onResize = vi.fn();
    const { iframe } = mount({ onResize });

    post(iframe, msg("paddle:resize", { height: 480.2 }));
    expect(iframe.style.height).toBe("481px");
    post(iframe, msg("paddle:resize", { height: 10 }));
    expect(iframe.style.height).toBe("120px");
    post(iframe, msg("paddle:resize", { height: 99_999 }));
    expect(iframe.style.height).toBe("10000px");
    expect(onResize).toHaveBeenLastCalledWith({ height: 10_000 });
  });

  it.each([
    ["another origin", (iframe: HTMLIFrameElement) => post(iframe, msg("paddle:close"), { origin: "https://evil.example" })],
    ["another window", (iframe: HTMLIFrameElement) => post(iframe, msg("paddle:close"), { source: window })],
    ["another protocol version", (iframe: HTMLIFrameElement) => post(iframe, { type: "paddle:close", version: "2.0" })],
    ["the old paddle-ubb messages", (iframe: HTMLIFrameElement) => post(iframe, { type: "paddle-ubb:close" })],
  ])("ignores messages from %s", (_, send) => {
    const onClose = vi.fn();
    const onMessage = vi.fn();
    const { iframe } = mount({ onClose, onMessage });
    send(iframe);
    expect(onClose).not.toHaveBeenCalled();
    expect(onMessage).not.toHaveBeenCalled();
  });

  it("reports ready_timeout when the embed never answers", () => {
    vi.useFakeTimers();
    const onError = vi.fn();
    mount({ onError, readyTimeoutMs: 1000 });
    vi.advanceTimersByTime(999);
    expect(onError).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(onError).toHaveBeenCalledWith({ code: "ready_timeout", message: "The embed did not load within 1000ms." });
  });

  it("stops the timeout once the embed says anything", () => {
    vi.useFakeTimers();
    const onError = vi.fn();
    const { iframe } = mount({ onError, readyTimeoutMs: 1000 });
    post(iframe, msg("paddle:resize", { height: 300 }));
    vi.advanceTimersByTime(5000);
    expect(onError).not.toHaveBeenCalled();
  });

  it("removes the iframe and stops listening on destroy", () => {
    const onClose = vi.fn();
    const { iframe, container, destroy } = mount({ onClose });
    destroy();
    destroy();
    expect(container.querySelector("iframe")).toBeNull();
    post(iframe, msg("paddle:close"));
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe("openEmbedDialog", () => {
  // jsdom has <dialog> but not its modal methods.
  beforeAll(() => {
    HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
      this.open = true;
    };
    HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
      this.open = false;
    };
  });

  const host = () => [...document.body.children].find((el) => el.shadowRoot) as HTMLElement | undefined;
  const dialogOf = (el: HTMLElement | undefined) => el?.shadowRoot?.querySelector("dialog") ?? null;
  const iframeOf = (el: HTMLElement | undefined) => el!.shadowRoot!.querySelector("iframe")!;

  it("stays hidden until ready, then opens as a modal and locks scrolling", () => {
    const onReady = vi.fn();
    openEmbedDialog({ _baseUrl: EMBED_ORIGIN, view: "top-up", ...auth, onReady });
    const dialog = dialogOf(host())!;
    expect(dialog.getAttribute("aria-label")).toBe("Billing");
    expect(dialog.classList.contains("pending")).toBe(true);
    expect(dialog.open).toBe(false);

    post(iframeOf(host()), msg("paddle:ready"));

    expect(dialog.classList.contains("pending")).toBe(false);
    expect(dialog.open).toBe(true);
    expect(document.documentElement.style.overflow).toBe("hidden");
    expect(onReady).toHaveBeenCalledOnce();
  });

  it("closes on the embed's close message and restores scrolling", () => {
    const onClose = vi.fn();
    openEmbedDialog({ _baseUrl: EMBED_ORIGIN, ...auth, onClose });
    const iframe = iframeOf(host());
    post(iframe, msg("paddle:ready"));
    post(iframe, msg("paddle:close"));
    expect(host()).toBeUndefined();
    expect(document.documentElement.style.overflow).toBe("");
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("closes on Escape unless turned off", () => {
    const onClose = vi.fn();
    openEmbedDialog({ _baseUrl: EMBED_ORIGIN, ...auth, onClose, closeOnEsc: false });
    dialogOf(host())!.dispatchEvent(new Event("cancel", { cancelable: true }));
    expect(onClose).not.toHaveBeenCalled();

    document.body.innerHTML = "";
    openEmbedDialog({ _baseUrl: EMBED_ORIGIN, ...auth, onClose });
    dialogOf(host())!.dispatchEvent(new Event("cancel", { cancelable: true }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("closes on a backdrop click, not a click on the panel", () => {
    const onClose = vi.fn();
    openEmbedDialog({ _baseUrl: EMBED_ORIGIN, ...auth, onClose });
    const dialog = dialogOf(host())!;
    dialog.querySelector(".panel")!.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    expect(onClose).not.toHaveBeenCalled();
    dialog.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("removes itself on ready_timeout without calling onClose", () => {
    vi.useFakeTimers();
    const onClose = vi.fn();
    const onError = vi.fn();
    openEmbedDialog({ _baseUrl: EMBED_ORIGIN, ...auth, onClose, onError, readyTimeoutMs: 500 });
    vi.advanceTimersByTime(500);
    expect(host()).toBeUndefined();
    expect(onError).toHaveBeenCalledWith(expect.objectContaining({ code: "ready_timeout" }));
    expect(onClose).not.toHaveBeenCalled();
  });
});
