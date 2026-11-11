// After @paddle/retain-widgets' ModalContainer: a modal <dialog> handles inertness and focus, and the
// shadow root means no stylesheet to import and no page CSS leaking in.

export interface ModalOptions {
  /** Accessible name for the dialog. */
  label: string;
  /** Defaults to `460px`. */
  maxWidth?: string;
  /** Defaults to true. */
  closeOnEsc?: boolean;
  /** Defaults to true. */
  closeOnClickOutside?: boolean;
  /** A close button over the embed, for embeds without their own. Defaults to false. */
  showCloseButton?: boolean;
  onClose: () => void;
}

// The --pubb-* variables inherit through the shadow root, so the page can still theme the dialog.
const STYLES = `
dialog {
  position: fixed;
  inset: 0;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  max-width: none;
  max-height: none;
  margin: 0;
  padding: 16px;
  border: none;
  background: var(--pubb-backdrop, rgba(16, 16, 15, 0.45));
}
dialog::backdrop { background: transparent; }
/* Laid out but invisible while the embed loads, so it can measure itself before it's shown. */
dialog.pending { visibility: hidden; }
.panel {
  position: relative;
  width: 100%;
  max-height: calc(100dvh - 32px);
  overflow-y: auto;
  overscroll-behavior: contain;
  border-radius: 16px;
  box-shadow: var(--pubb-shadow, 0 8px 28px rgba(16, 16, 15, 0.12), 0 1px 3px rgba(16, 16, 15, 0.08));
  background: var(--pubb-surface, #ffffff);
}
.close {
  position: absolute;
  top: 8px;
  right: 8px;
  z-index: 1;
  padding: 4px;
  border: none;
  background: none;
  font-size: 20px;
  line-height: 1;
  cursor: pointer;
}
`;

export class ModalContainer {
  /** Where the embed goes. */
  readonly content: HTMLElement;
  private host: HTMLElement;
  private dialog: HTMLDialogElement;
  private shown = false;
  private hostOverflow = "";

  constructor(options: ModalOptions) {
    this.host = document.createElement("div");
    const shadow = this.host.attachShadow({ mode: "open" });

    this.dialog = document.createElement("dialog");
    this.dialog.className = "pending";
    this.dialog.setAttribute("aria-label", options.label);
    this.dialog.addEventListener("cancel", (event) => {
      event.preventDefault();
      if (options.closeOnEsc !== false) options.onClose();
    });
    // Chrome ignores preventDefault() on a repeated Escape and closes the dialog anyway.
    this.dialog.addEventListener("close", () => {
      if (this.shown) this.dialog.showModal();
    });
    if (options.closeOnClickOutside !== false) {
      // The dialog fills the viewport, so a click on it rather than the panel is on the backdrop.
      this.dialog.addEventListener("click", (event) => {
        if (event.target === this.dialog) options.onClose();
      });
    }

    const panel = document.createElement("div");
    panel.className = "panel";
    panel.style.maxWidth = options.maxWidth ?? "460px";
    if (options.showCloseButton) {
      const close = document.createElement("button");
      close.type = "button";
      close.className = "close";
      close.setAttribute("aria-label", "Close");
      close.textContent = "×";
      close.addEventListener("click", () => options.onClose());
      panel.appendChild(close);
    }
    this.content = document.createElement("div");
    panel.appendChild(this.content);
    this.dialog.appendChild(panel);

    const style = document.createElement("style");
    style.textContent = STYLES;
    shadow.append(style, this.dialog);
    document.body.appendChild(this.host);
  }

  show(): void {
    if (this.shown) return;
    this.shown = true;
    // A modal dialog doesn't stop the page behind it from scrolling.
    this.hostOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    this.dialog.classList.remove("pending");
    this.dialog.showModal();
  }

  /** Closes the dialog, which returns focus to where it was, and removes it from the page. */
  destroy(): void {
    if (this.shown) {
      this.shown = false;
      document.documentElement.style.overflow = this.hostOverflow;
      this.dialog.close();
    }
    this.host.remove();
  }
}
