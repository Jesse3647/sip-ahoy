import { useEffect } from "react";
import { isIOS } from "./useInstallApp";

export function useIOSKeyboardRecovery() {
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!isIOS() || !viewport) return;

    let usedTextInput = false;
    let canRecover = false;
    let frame = 0;

    const recover = () => {
      if (!usedTextInput || frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        // Let WebKit pan to the field while typing. The app scrolls inside
        // its content area, so any root offset after dismissal is incidental.
        if (viewport.scale !== 1) return;
        // Safari's toolbars can also reduce the visual viewport. Wait for
        // the larger keyboard inset to clear before resetting the root.
        if (document.documentElement.clientHeight - viewport.height > 120) {
          canRecover = true;
          return;
        }
        if (canRecover && (window.scrollY !== 0 || viewport.offsetTop !== 0)) {
          window.scrollTo({ top: 0, behavior: "instant" });
        }
      });
    };

    function onFocus(event: FocusEvent) {
      const field = event.target;
      if (
        field instanceof HTMLElement &&
        (field.isContentEditable ||
          field.matches(
            'textarea, input:not([type]), input:is([type="text"], [type="search"], [type="email"], [type="tel"], [type="url"], [type="password"], [type="number"])',
          ))
      ) {
        usedTextInput = true;
        canRecover = false;
      }
    }

    function onBlur() {
      canRecover = true;
      recover();
    }

    document.addEventListener("focusin", onFocus);
    document.addEventListener("focusout", onBlur);
    viewport.addEventListener("resize", recover);
    viewport.addEventListener("scroll", recover);
    window.addEventListener("scroll", recover);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("focusin", onFocus);
      document.removeEventListener("focusout", onBlur);
      viewport.removeEventListener("resize", recover);
      viewport.removeEventListener("scroll", recover);
      window.removeEventListener("scroll", recover);
    };
  }, []);
}
