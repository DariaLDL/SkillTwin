// VisualViewport distinguishes the keyboard from Safari's collapsible browser chrome.
export function installIPhoneLayout() {
  const viewport = window.visualViewport;
  if (!viewport) return;
  const update = () => {
    const editable = document.activeElement?.matches(
      "input:not([type=checkbox]):not([type=radio]):not([type=range]),textarea,select",
    );
    const inset = Math.max(
      0,
      window.innerHeight - viewport.height - viewport.offsetTop,
    );
    document.documentElement.dataset.keyboardOpen = String(
      !!editable && inset > 120,
    );
  };
  const events = ["resize", "scroll"];
  for (const name of events)
    viewport.addEventListener(name, update, { passive: true });
  document.addEventListener("focusin", update);
  document.addEventListener("focusout", update);
  update();
}
