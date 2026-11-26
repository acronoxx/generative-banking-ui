import { useEffect, useState } from "react";

// Scroll spy: returns the id of the section the user is reading.
// A section becomes active once its top has passed 40% of the window height;
// at the very bottom of the page the last section wins (it may be too short to reach that line).
// The URL hash is not changed: App would treat it as a navigation and scroll back to the top.
export function useActiveSection(ids: string[], enabled: boolean) {
  const [active, setActive] = useState(ids[0]);

  useEffect(() => {
    if (!enabled) return;

    function update() {
      const line = window.innerHeight * 0.4;
      const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
      let current = ids[0];
      for (const id of ids) {
        const element = document.getElementById(id);
        if (element && element.getBoundingClientRect().top <= line) current = id;
      }
      setActive(atBottom ? ids[ids.length - 1] : current);
    }

    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
    // ids must be a constant (defined outside the component), otherwise the listeners are re-added on every render
  }, [ids, enabled]);

  return active;
}
