import {
  buildEmbedUrl,
  hostReferrer,
  resolveBaseUrl,
  type EmbedAuth,
  type EmbedLocation,
  type EmbedMode,
  type EmbedPage,
  type EmbedView,
} from "./embed.ts";
import {
  isEmbedToHostMessage,
  isPaddleMessage,
  MessageType,
  PROTOCOL_VERSION,
  type AnyPaddleMessage,
  type ErrorPayload,
  type HostToEmbedMessage,
  type ResizePayload,
  type ThemePayload,
  type UpdatedPayload,
} from "./protocol.ts";
import { ModalContainer, type ModalOptions } from "./modal.ts";

export interface EmbedHandlers {
  /** The embed has loaded its content (`paddle:ready`). */
  onReady?: () => void;
  /** The embed asked to close (dialog mode). */
  onClose?: () => void;
  /** Something the embed shows changed; refetch balances. */
  onUpdated?: (payload: UpdatedPayload) => void;
  onResize?: (payload: ResizePayload) => void;
  /** The embed reported an error, or didn't load within `readyTimeoutMs` (`ready_timeout`). */
  onError?: (payload: ErrorPayload) => void;
  /** Every valid `paddle:` message from the embed, including ones this package doesn't handle. */
  onMessage?: (message: AnyPaddleMessage) => void;
}

/** The tokens go in the URL hash, for the embed's gateway calls. */
export interface MountEmbedOptions extends EmbedHandlers, EmbedLocation, EmbedAuth {
  page: EmbedPage;
  view?: EmbedView;
  mode?: EmbedMode;
  /** Sent to the embed once it's ready. */
  theme?: ThemePayload;
  /** How long to wait for `paddle:ready` before reporting a `ready_timeout` error. 0 waits forever. */
  readyTimeoutMs?: number;
  title?: string;
  /** Class for the iframe, for your own styles. */
  className?: string;
  /** Height in px until the embed reports its own. */
  initialHeight?: number;
  /**
   * Keep the iframe invisible, holding its space, until `paddle:ready`, so its loading state
   * never shows. Show your own placeholder until `onReady`. Defaults to true.
   */
  hideUntilReady?: boolean;
}

export interface EmbedInstance {
  iframe: HTMLIFrameElement;
  /** Sends a message to the embed, such as a theme change. */
  send: (message: HostToEmbedMessage) => void;
  /** Removes the iframe and its message listener. Safe to call more than once. */
  destroy: () => void;
}

const MIN_HEIGHT = 120;
const MAX_HEIGHT = 10_000;
const DEFAULT_READY_TIMEOUT_MS = 10_000;

/** Creates the embed iframe inside `container`, keeps its height in sync and routes its messages. */
export function mountEmbed(container: HTMLElement, options: MountEmbedOptions): EmbedInstance {
  const {
    page,
    view,
    mode = "inline",
    customerAuthToken,
    theme,
    readyTimeoutMs = DEFAULT_READY_TIMEOUT_MS,
    title = "Billing",
    className,
    initialHeight = 320,
    hideUntilReady = true,
  } = options;
  const url = buildEmbedUrl(resolveBaseUrl(options), page, { customerAuthToken, referrer: hostReferrer(), view, mode });

  const iframe = document.createElement("iframe");
  iframe.title = title;
  if (className) iframe.className = className;
  iframe.style.cssText = `display: block; width: 100%; border: none; background: transparent; color-scheme: normal; height: ${initialHeight}px;`;
  if (hideUntilReady) iframe.style.visibility = "hidden";
  // Same sandbox as @paddle/retain-widgets. Popups escape it, so invoice PDFs open in a normal tab.
  iframe.setAttribute(
    "sandbox",
    "allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox",
  );
  // The embed sees a bare origin as its referrer, even when it's on the same origin as the host.
  iframe.referrerPolicy = "strict-origin";

  const send = (message: HostToEmbedMessage) => iframe.contentWindow?.postMessage(message, url.origin);

  // A blocked or unreachable embed posts nothing back, so ready never arriving is the only sign it failed.
  let readyTimer =
    readyTimeoutMs > 0
      ? setTimeout(() => {
          readyTimer = undefined;
          options.onError?.({ code: "ready_timeout", message: `The embed did not load within ${readyTimeoutMs}ms.` });
        }, readyTimeoutMs)
      : undefined;
  const clearReadyTimer = () => {
    clearTimeout(readyTimer);
    readyTimer = undefined;
  };

  function onMessage(event: MessageEvent) {
    // Only trust messages from this iframe on the embed's origin.
    if (event.origin !== url.origin || event.source !== iframe.contentWindow) return;
    const message: unknown = event.data;
    if (!isPaddleMessage(message)) return;
    // Any message proves the embed loaded.
    clearReadyTimer();

    if (isEmbedToHostMessage(message)) {
      switch (message.type) {
        case MessageType.Ready:
          iframe.style.visibility = "";
          options.onReady?.();
          if (theme) send({ type: MessageType.Theme, version: PROTOCOL_VERSION, payload: theme });
          break;
        case MessageType.Close:
          options.onClose?.();
          break;
        case MessageType.Updated:
          options.onUpdated?.(message.payload);
          break;
        case MessageType.Resize: {
          const height = Math.min(MAX_HEIGHT, Math.max(MIN_HEIGHT, Math.ceil(message.payload.height)));
          iframe.style.height = `${height}px`;
          options.onResize?.({ height });
          break;
        }
        case MessageType.Error:
          options.onError?.(message.payload);
          break;
      }
    }
    options.onMessage?.(message);
  }

  // Listen before the iframe can post anything, and set its src once it's in the document.
  window.addEventListener("message", onMessage);
  container.appendChild(iframe);
  iframe.src = url.toString();

  let destroyed = false;
  return {
    iframe,
    send,
    destroy() {
      if (destroyed) return;
      destroyed = true;
      clearReadyTimer();
      window.removeEventListener("message", onMessage);
      iframe.remove();
    },
  };
}

export interface OpenEmbedDialogOptions
  extends Omit<MountEmbedOptions, "page" | "mode" | "className" | "hideUntilReady">,
    Pick<ModalOptions, "maxWidth" | "closeOnEsc" | "closeOnClickOutside" | "showCloseButton"> {
  page?: EmbedPage;
  /** Accessible name for the dialog. */
  label?: string;
}

export interface EmbedDialogInstance {
  send: (message: HostToEmbedMessage) => void;
  /** Tears the dialog down without calling `onClose`. */
  destroy: () => void;
}

/**
 * Opens an embed page in a modal dialog. It stays hidden until the embed posts `paddle:ready`, and
 * closes on Escape, a backdrop click or the embed's close message (the first two can be turned off),
 * then calls `onClose`. If the embed doesn't load within `readyTimeoutMs`, it's removed and `onError`
 * gets `ready_timeout`.
 */
export function openEmbedDialog(options: OpenEmbedDialogOptions): EmbedDialogInstance {
  const {
    page = "billing",
    label = "Billing",
    initialHeight = 640,
    maxWidth,
    closeOnEsc,
    closeOnClickOutside,
    showCloseButton,
    ...rest
  } = options;

  let open = true;
  const teardown = () => {
    if (!open) return;
    open = false;
    embed.destroy();
    modal.destroy();
  };
  const close = () => {
    if (!open) return;
    teardown();
    options.onClose?.();
  };

  const modal = new ModalContainer({ label, maxWidth, closeOnEsc, closeOnClickOutside, showCloseButton, onClose: close });
  const embed = mountEmbed(modal.content, {
    ...rest,
    page,
    mode: "dialog",
    initialHeight,
    onClose: close,
    onReady: () => {
      modal.show();
      rest.onReady?.();
    },
    onError: (error) => {
      // Nothing loaded, so there's nothing to show or close.
      if (error.code === "ready_timeout") teardown();
      rest.onError?.(error);
    },
  });

  return { send: embed.send, destroy: teardown };
}
