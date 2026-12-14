"use client";

import { useState } from "react";
import { Button } from "@astryxdesign/core/Button";
import { Check, Share2 } from "lucide-react";

// Native share sheet where available (mobile), otherwise copy the link.
export function ShareButton() {
  const [copied, setCopied] = useState(false);

  async function share() {
    // The current address: on a result it carries ?url=, so the check itself is shared.
    const url = location.href;
    if (navigator.share) {
      await navigator.share({ title: "Veritas", text: "Does this article read like fake news?", url }).catch(() => {});
      return;
    }
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <Button
      label={copied ? "Link copied" : "Share"}
      tooltip={copied ? "Link copied" : "Share Veritas"}
      variant="ghost"
      isIconOnly
      icon={copied ? <Check size={20} /> : <Share2 size={20} />}
      onClick={share}
      style={{ color: "var(--color-text-primary)" }}
    />
  );
}
