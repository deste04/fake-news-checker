import type { Metadata } from "next";
import DottedMap from "dotted-map";
import NextTopLoader from "nextjs-toploader";
import { NextLinks } from "./NextLinks";
import { ScrollFlag } from "./ScrollFlag";
import { ShareButton } from "./ShareButton";
import { Theme } from "@astryxdesign/core/theme";
import { TopNav, TopNavHeading, TopNavItem } from "@astryxdesign/core/TopNav";
import { themes, defaultThemeSlug } from "@/astryx-themes";
import { ChartRadar } from "lucide-react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Veritas",
  description: "Check whether a news story is reliable",
};

// Built once per server start (a few seconds at this density). currentColor lets the CSS tint it for light and dark themes.
const worldMap = new DottedMap({ height: 75, grid: "diagonal" }).getSVG({
  radius: 0.22,
  color: "currentColor",
  shape: "circle",
  backgroundColor: "transparent",
});

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>
        <Theme theme={themes[defaultThemeSlug]}>
          <NextLinks>
          <NextTopLoader color="var(--color-accent)" showSpinner={false} />
          <div className="world-map" aria-hidden dangerouslySetInnerHTML={{ __html: worldMap }} />
          <ScrollFlag />
          <TopNav
            className="site-nav"
            style={{ backdropFilter: "var(--nav-blur, none)", WebkitBackdropFilter: "var(--nav-blur, none)" }}
            label="Main"
            heading={
              <TopNavHeading
                heading="Veritas"
                headingHref="/"
                logo={<ChartRadar size={22} aria-hidden />}
              />
            }
            startContent={
              <>
                <TopNavItem label="How it works" href="/#how-it-works" className="nav-anchor" />
                <TopNavItem label="Limits" href="/#limits" className="nav-anchor" />
                <TopNavItem label="Privacy" href="/privacy" />
              </>
            }
            endContent={
              <>
              <ShareButton />
              <TopNavItem
                label="Source code on GitHub"
                href="https://github.com/deste04/fake-news-checker"
                target="_blank"
                rel="noopener noreferrer"
                isIconOnly
                style={{ color: "var(--color-text-primary)" }}
                icon={
                  // GitHub mark: no brand icons in lucide or Astryx.
                  <svg width={20} height={20} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                    <path d="M12 .3a12 12 0 0 0-3.8 23.4c.6.1.8-.3.8-.6v-2.2c-3.3.7-4-1.4-4-1.4-.6-1.4-1.4-1.8-1.4-1.8-1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1 1.8 2.8 1.3 3.5 1 .1-.8.4-1.3.7-1.6-2.7-.3-5.5-1.3-5.5-6 0-1.2.5-2.3 1.3-3.1-.2-.4-.6-1.6 0-3.2 0 0 1-.3 3.4 1.2a11.5 11.5 0 0 1 6 0c2.3-1.5 3.3-1.2 3.3-1.2.6 1.6.2 2.8.1 3.2.8.8 1.3 1.9 1.3 3.2 0 4.6-2.8 5.6-5.5 5.9.5.4.9 1.1.9 2.2v3.3c0 .3.1.7.8.6A12 12 0 0 0 12 .3" />
                  </svg>
                }
              />
              </>
            }
          />
          {children}
          </NextLinks>
        </Theme>
      </body>
    </html>
  );
}
