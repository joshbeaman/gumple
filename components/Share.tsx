"use client";
import { useEffect, useState } from "react";
import { MAX_TOTAL, scoreEmoji, type Category } from "@/lib/game";

type Props = { number: number; total: number; rows: { category: Category; score: number }[] };

/** Draws the square picture players share. It shows scores only, never answers. */
async function drawCard({ number, total, rows }: Props): Promise<Blob | null> {
  const css = getComputedStyle(document.documentElement);
  const color = (name: string) => css.getPropertyValue(`--${name}`).trim();
  const display = css.getPropertyValue("--font-display");
  const body = css.getPropertyValue("--font-body");
  await Promise.all([document.fonts.load(`100px ${display}`), document.fonts.load(`600 40px ${body}`)]);

  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1080;
  const c = canvas.getContext("2d");
  if (!c) return null;
  const write = (text: string, y: number, font: string, fill: string, x = 540) => {
    c.font = font; c.fillStyle = fill; c.fillText(text, x, y);
  };
  c.textAlign = "center";
  c.fillStyle = color("pink");
  c.fillRect(0, 0, 1080, 1080);
  write("GUMPLE", 190, `150px ${display}`, color("ink"));
  write(`#${number}`, 255, `600 44px ${body}`, color("ink"));
  write(String(total), 590, `360px ${display}`, color("red"));
  write(`out of ${MAX_TOTAL}`, 675, `600 48px ${body}`, color("ink"));
  rows.forEach(({ category, score }, i) => {
    const x = 126 + i * 138, y = 830, r = 60;
    c.save();
    c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.clip();
    c.fillStyle = color("paper"); c.fillRect(x - r, y - r, 2 * r, 2 * r);
    c.fillStyle = color(category); c.fillRect(x - r, y + r - (2 * r * score) / 100, 2 * r, 2 * r);
    c.fillStyle = "#fff";
    c.beginPath(); c.ellipse(x - 24, y - 34, 13, 8, -0.6, 0, Math.PI * 2); c.fill();
    c.restore();
    write(String(score), y + 17, `48px ${display}`, color("ink"), x);
  });
  write("How well do you know the value of the world?", 1000, `600 38px ${body}`, color("ink"));
  return new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
}

export function Share(props: Props) {
  const [image, setImage] = useState<File | null>(null);
  const [note, setNote] = useState("");
  const { number, total, rows } = props;

  // Draw ahead of time: phones only open the share sheet straight after a tap.
  useEffect(() => {
    drawCard(props).then((blob) => blob && setImage(new File([blob], `gumple-${number}.png`, { type: "image/png" }))).catch(() => {});
  }, [number, total]); // eslint-disable-line react-hooks/exhaustive-deps

  const text = () => `GUMPLE #${number}: ${total}/${MAX_TOTAL}\n${rows.map((r) => scoreEmoji(r.score)).join("")}\n${process.env.NEXT_PUBLIC_SITE_URL || location.origin}`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(text());
      setNote("Copied. Paste it anywhere.");
    } catch {
      setNote("Your browser blocked copying. Save the picture instead.");
    }
  }
  async function share() {
    const touch = matchMedia("(pointer: coarse)").matches;
    if (!touch || !navigator.share) return copy();
    const withImage = { text: text(), files: image ? [image] : [] };
    try {
      await navigator.share(image && navigator.canShare?.(withImage) ? withImage : { text: text() });
    } catch (error) {
      if ((error as Error).name !== "AbortError") await copy();
    }
  }
  function save() {
    if (!image) return;
    const link = document.createElement("a");
    link.href = URL.createObjectURL(image);
    link.download = image.name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
  }

  return (
    <>
      <div className="actions">
        <button className="button" onClick={share}>Share your score</button>
        <button className="link" onClick={save} disabled={!image}>Save as a picture</button>
      </div>
      <p role="status" style={{ minHeight: "1.5em", marginTop: "0.75rem", fontWeight: 500 }}>{note}</p>
    </>
  );
}
