import { ImageResponse } from "next/og";
import { worldMap } from "./worldMap";

export const alt = "Veritas: fake news checker for any article link";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// Same look as the page in the dark theme: body background, secondary-text dots at 0.35 with the hero's fade from the top right.
const map = `data:image/svg+xml;utf8,${encodeURIComponent(worldMap.replaceAll("currentColor", "#9e9e9e"))}`;

export default function Image() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 80, background: "#1b1b1b", color: "#fff", position: "relative" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={map}
          width={900}
          height={450}
          style={{ position: "absolute", top: 0, right: 0, opacity: 0.35, maskImage: "radial-gradient(ellipse 100% 100% at 100% 0%, #000 45%, transparent 90%)" }}
          alt=""
        />
        <div style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 40, fontWeight: 600 }}>
          <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 2v10" />
            <path d="m16 18 3.085-8.125L12 4.103 3.473 9.442l3.196 10.554z" />
            <path d="m2 9 10 3 6 9" />
            <path d="m6 21 6-9 10-3" />
          </svg>
          Veritas
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div style={{ fontSize: 72, fontWeight: 700, lineHeight: 1.1, maxWidth: 900 }}>Does this article read like fake news?</div>
          <div style={{ fontSize: 32, color: "#9e9e9e" }}>Paste a news link. Veritas scores its writing style against 72,000 labelled news articles.</div>
        </div>
      </div>
    ),
    size,
  );
}
