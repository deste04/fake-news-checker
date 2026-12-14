import DottedMap from "dotted-map";

// Built once per server start (a few seconds at this density). currentColor lets the CSS tint it for light and dark themes.
export const worldMap = new DottedMap({ height: 75, grid: "diagonal" }).getSVG({
  radius: 0.22,
  color: "currentColor",
  shape: "circle",
  backgroundColor: "transparent",
});
