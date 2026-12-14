import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

// iOS ignores the manifest's SVG icon and wants a PNG for the Home Screen. Same art as icon.svg, square corners: iOS rounds them itself.
export default async function AppleIcon() {
  const svg = (await readFile(path.join(process.cwd(), "app", "icon.svg"), "utf8")).replace('rx="8"', 'rx="0"');
  return new ImageResponse(
    <img src={`data:image/svg+xml;utf8,${encodeURIComponent(svg)}`} width={180} height={180} alt="" />,
    size,
  );
}
