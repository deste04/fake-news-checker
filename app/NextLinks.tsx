"use client";

import NextLink from "next/link";
import { LinkProvider } from "@astryxdesign/core/Link";

// Astryx links render through next/link, so internal pages open without a full reload.
export function NextLinks({ children }: { children: React.ReactNode }) {
  return <LinkProvider component={NextLink}>{children}</LinkProvider>;
}
