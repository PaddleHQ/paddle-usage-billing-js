// The postMessage protocol shared with Paddle's other embeds, as in @paddle/retain-widgets:
// `paddle:` message types, a protocol version and a `payload`.

export const PROTOCOL_VERSION = "1.0" as const;

export const MessageType = {
  // embed → host
  Ready: "paddle:ready",
  Error: "paddle:error",
  Resize: "paddle:resize",
  Close: "paddle:close",
  /** Usage billing: something the wallet shows changed, so the host refetches. */
  Updated: "paddle:updated",
  // host → embed
  Theme: "paddle:theme",
} as const;

export interface ErrorPayload {
  code: string;
  message: string;
}

export interface ResizePayload {
  height: number;
}

export interface UpdatedPayload {
  /** What changed, such as `top-up` or `plan-change`. */
  reason?: string;
}

export interface ThemePayload {
  mode: "light" | "dark";
}

type MessageFromMap<Map> = {
  [K in keyof Map & string]: { type: K; version: typeof PROTOCOL_VERSION } & (Map[K] extends undefined
    ? { payload?: undefined }
    : { payload: Map[K] });
}[keyof Map & string];

interface EmbedToHostPayloadMap {
  [MessageType.Ready]: undefined;
  [MessageType.Close]: undefined;
  [MessageType.Error]: ErrorPayload;
  [MessageType.Resize]: ResizePayload;
  [MessageType.Updated]: UpdatedPayload;
}

interface HostToEmbedPayloadMap {
  [MessageType.Theme]: ThemePayload;
}

export type EmbedToHostMessage = MessageFromMap<EmbedToHostPayloadMap>;
export type HostToEmbedMessage = MessageFromMap<HostToEmbedPayloadMap>;

/** Any `paddle:` message on the current protocol version, before its payload is checked. */
export interface AnyPaddleMessage {
  type: string;
  version: typeof PROTOCOL_VERSION;
  payload?: unknown;
}

export function isPaddleMessage(data: unknown): data is AnyPaddleMessage {
  if (!data || typeof data !== "object") return false;
  const { type, version } = data as { type?: unknown; version?: unknown };
  return typeof type === "string" && type.startsWith("paddle:") && version === PROTOCOL_VERSION;
}

const isObject = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === "object";

export function isEmbedToHostMessage(message: AnyPaddleMessage): message is EmbedToHostMessage {
  const { payload } = message;
  switch (message.type) {
    case MessageType.Ready:
    case MessageType.Close:
      return true;
    case MessageType.Error:
      return isObject(payload) && typeof payload.code === "string" && typeof payload.message === "string";
    case MessageType.Resize:
      return isObject(payload) && Number.isFinite(payload.height);
    case MessageType.Updated:
      return payload === undefined || (isObject(payload) && (payload.reason === undefined || typeof payload.reason === "string"));
    default:
      return false;
  }
}

export function isHostToEmbedMessage(message: AnyPaddleMessage): message is HostToEmbedMessage {
  return (
    message.type === MessageType.Theme &&
    isObject(message.payload) &&
    (message.payload.mode === "light" || message.payload.mode === "dark")
  );
}
