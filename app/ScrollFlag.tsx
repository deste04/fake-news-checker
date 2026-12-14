"use client";

import { useEffect } from "react";

// Marks <html data-scrolled> once the page leaves the top, so the header can blur only then.
export function ScrollFlag() {
  useEffect(() => {
    const update = () => document.documentElement.toggleAttribute("data-scrolled", scrollY > 0);
    update();
    addEventListener("scroll", update, { passive: true });
    return () => removeEventListener("scroll", update);
  }, []);
  return null;
}
