import type { Metadata } from "next";
import DottedMap from "dotted-map";
import { Theme } from "@astryxdesign/core/theme";
import { TopNav, TopNavHeading, TopNavItem } from "@astryxdesign/core/TopNav";
import { themes, defaultThemeSlug } from "@/astryx-themes";
import "./globals.css";

export const metadata: Metadata = {
  title: "Veritas",
  description: "Check whether a news story is reliable",
};

// Built once per server start (a few seconds at this density). currentColor lets the CSS tint it for light and dark themes.
const worldMap = new DottedMap({ height: 110, grid: "diagonal" }).getSVG({
  radius: 0.28,
  color: "currentColor",
  shape: "circle",
  backgroundColor: "transparent",
});

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>
        <Theme theme={themes[defaultThemeSlug]}>
          <div className="world-map" aria-hidden dangerouslySetInnerHTML={{ __html: worldMap }} />
          <TopNav
            label="Main"
            heading={<TopNavHeading heading="Veritas" headingHref="/" />}
            startContent={
              <>
                <TopNavItem label="How it works" href="/#how-it-works" />
                <TopNavItem label="Limits" href="/#limits" />
                <TopNavItem label="Privacy" href="/privacy" />
              </>
            }
          />
          {children}
        </Theme>
      </body>
    </html>
  );
}
