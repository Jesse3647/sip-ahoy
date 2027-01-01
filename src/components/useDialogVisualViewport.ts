import { useLayoutEffect, type RefObject } from "react";

/** Fits a fixed dialog inside the visible area while the software keyboard is up. */
export function useDialogVisualViewport(
  ref: RefObject<HTMLDialogElement | null>,
  enabled: boolean,
) {
  useLayoutEffect(() => {
    const dialog = ref.current;
    const viewport = window.visualViewport;
    if (!enabled || !dialog || !viewport) return;

    let frame = 0;
    const reset = () => {
      dialog.removeAttribute("data-keyboard");
      dialog.style.removeProperty("--log-viewport-top");
      dialog.style.removeProperty("--log-viewport-bottom");
    };

    const update = () => {
      frame = 0;
      // Ignore pinch zoom and the height change from Safari's browser controls.
      if (
        viewport.scale !== 1 ||
        document.documentElement.clientHeight - viewport.height <= 120
      ) {
        reset();
        return;
      }
      dialog.style.setProperty("--log-viewport-top", `${viewport.offsetTop}px`);
      dialog.style.setProperty(
        "--log-viewport-bottom",
        `${viewport.offsetTop + viewport.height}px`,
      );
      dialog.setAttribute("data-keyboard", "");
    };

    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    viewport.addEventListener("resize", schedule);
    viewport.addEventListener("scroll", schedule);
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      viewport.removeEventListener("resize", schedule);
      viewport.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      reset();
    };
  }, [enabled, ref]);
}
