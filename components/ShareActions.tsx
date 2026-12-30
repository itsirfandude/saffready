"use client";

import { useState } from "react";
import { PRAYER_EN, PRAYER_TA } from "@/src/constants/prayers";
import { masjidName } from "@/src/lib/masjid-name";
import { formatIqamahValue } from "@/src/lib/format-iqamah";
import type { TimeFormat } from "@/src/lib/format-time";
import type { Masjid } from "@/src/types/masjid";

function canShare() {
  return typeof navigator !== "undefined" && typeof navigator.share === "function";
}

async function copyText(value: string) {
  if (!navigator.clipboard?.writeText) return false;
  try {
    await navigator.clipboard.writeText(value);
    return true;
  } catch {
    return false;
  }
}

function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function fitText(context: CanvasRenderingContext2D, text: string, maxWidth: number) {
  if (context.measureText(text).width <= maxWidth) return text;
  let value = text;
  while (value.length && context.measureText(`${value}…`).width > maxWidth) value = value.slice(0, -1);
  return `${value}…`;
}

function drawMasjidTimetable(masjid: Masjid, language: "en" | "ta", timeFormat: TimeFormat, link: string) {
  const rows = masjid.prayers.filter((record) => record.prayer !== "jumuah" || record.adhan || record.iqamah);
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 520 + rows.length * 122;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Image rendering is unavailable");

  context.fillStyle = "#000000";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = "#e2ad36";
  context.font = "700 52px Arial, sans-serif";
  context.fillText("Saff · Salah Times", 64, 88);
  context.fillStyle = "#b99a59";
  context.font = "26px Arial, sans-serif";
  context.fillText("Community prayer times · Coimbatore", 68, 132);

  const title = masjidName(masjid, language);
  context.fillStyle = "#0d0b07";
  context.strokeStyle = "#30250f";
  context.lineWidth = 2;
  context.beginPath();
  context.roundRect(48, 170, 984, 158, 24);
  context.fill();
  context.stroke();
  context.fillStyle = "#e2ad36";
  context.font = language === "ta" ? "700 38px 'Noto Sans Tamil', Arial, sans-serif" : "700 42px Arial, sans-serif";
  context.fillText(fitText(context, title, 900), 80, 238);
  context.fillStyle = "#b99a59";
  context.font = "25px Arial, sans-serif";
  context.fillText(fitText(context, masjid.locality || "Masjid prayer timetable", 900), 82, 286);

  rows.forEach((record, index) => {
    const y = 354 + index * 122;
    context.fillStyle = "#0a0906";
    context.strokeStyle = "#241c0d";
    context.beginPath();
    context.roundRect(48, y, 984, 98, 20);
    context.fill();
    context.stroke();
    context.fillStyle = "#d9a52e";
    context.font = language === "ta" ? "600 31px 'Noto Sans Tamil', Arial, sans-serif" : "600 34px Arial, sans-serif";
    context.fillText(language === "ta" ? PRAYER_TA[record.prayer] : PRAYER_EN[record.prayer], 82, y + 61);
    context.textAlign = "right";
    context.font = "700 38px Arial, sans-serif";
    context.fillText(formatIqamahValue(record.iqamah, record.adhan, language, timeFormat), 996, y + 62);
    context.textAlign = "left";
  });

  const footerY = canvas.height - 50;
  context.fillStyle = "#b99a59";
  context.font = "22px Arial, sans-serif";
  context.fillText(fitText(context, link, 940), 64, footerY);
  return canvas;
}

export function ShareAppButton({ className = "" }: { className?: string }) {
  const [message, setMessage] = useState("");
  async function share() {
    const url = window.location.origin;
    const text = `Find nearby masjids and salah times with Saff. ${url}`;
    try {
      if (canShare()) await navigator.share({ title: "Saff · Find your next Jamaat", text, url });
      else setMessage(await copyText(text) ? "App link copied" : "Copy the Saff link from your browser address bar");
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return;
      setMessage("Could not share app link");
    }
  }
  return <button type="button" className={className} onClick={() => void share()}>{message || "Share Saff"}</button>;
}

export function ShareMasjidButton({ masjid, timeFormat, language, className = "" }: { masjid: Masjid; timeFormat: TimeFormat; language: "en" | "ta"; className?: string }) {
  const [message, setMessage] = useState("");
  const [copiedLink, setCopiedLink] = useState(false);
  const [sharedUrl, setSharedUrl] = useState("");
  async function share() {
    const url = `${window.location.origin}/masjid/${encodeURIComponent(masjid.id)}`;
    setCopiedLink(false);
    setSharedUrl(url);
    try {
      const canvas = drawMasjidTimetable(masjid, language, timeFormat, url);
      const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((file) => file ? resolve(file) : reject(new Error("Could not create timetable image")), "image/png"));
      const file = new File([blob], `${masjid.id}-salah-times.png`, { type: "image/png" });
      const text = `${masjidName(masjid, language)} · Salah times\n${url}`;
      if (canShare() && navigator.canShare?.({ files: [file] })) {
        // Some share targets append `url` and the URL already present in `text`.
        await navigator.share({ title: `${masjidName(masjid, language)} · Salah times`, text, files: [file] });
        setMessage("");
        return;
      }
      downloadBlob(blob, file.name);
      setCopiedLink(await copyText(text));
      setMessage("Timetable image saved · link copied");
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return;
      setMessage("Could not create the share image");
    }
  }
  return <div className="grid gap-2">
    <button type="button" className={className} onClick={() => void share()}>{message || (language === "ta" ? "மஸ்ஜித் நேரங்களைப் பகிர்" : "Share salah times")}</button>
    {message && <a className="break-all text-xs text-[var(--text-muted)] underline underline-offset-2" href={`/masjid/${encodeURIComponent(masjid.id)}`}>{copiedLink ? sharedUrl : "Open and copy this Masjid link"}</a>}
  </div>;
}
