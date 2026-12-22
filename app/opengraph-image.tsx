import { ImageResponse } from "next/og";

export const alt = "GUMPLE: how well do you know the value of the world?";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
const BALLS = ["#ffc62e", "#ff9257", "#4fd0cb", "#97da62", "#8db0ff", "#ff94c8", "#c39fff"];

/** Fetched once, when the site is built. Without it the picture uses a plain font. */
async function brandFont(): Promise<ArrayBuffer | null> {
  try {
    const css = await (await fetch("https://fonts.googleapis.com/css2?family=Bagel+Fat+One&text=GUMPLE$")).text();
    const url = css.match(/url\((https:[^)]+)\) format\('(?:truetype|opentype)'\)/)?.[1];
    return url ? await (await fetch(url)).arrayBuffer() : null;
  } catch {
    return null;
  }
}

export default async function Image() {
  const font = await brandFont();
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", background: "#ffb3d4", color: "#2e0a26" }}>
      <div style={{ fontSize: 250, fontFamily: "Brand", color: "#e3193b", lineHeight: 1 }}>GUMPLE</div>
      <div style={{ fontSize: 44, marginTop: 16 }}>How well do you know the value of the world?</div>
      <div style={{ display: "flex", gap: 22, marginTop: 56 }}>
        {BALLS.map((c) => (
          <div key={c} style={{ width: 96, height: 96, borderRadius: 48, background: c, border: "5px solid #2e0a26", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "Brand", fontSize: 52 }}>$</div>
        ))}
      </div>
    </div>, { ...size, fonts: font ? [{ name: "Brand", data: font }] : undefined });
}
