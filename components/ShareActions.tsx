"use client";

import { useState } from "react";
import { PRAYER_EN, PRAYER_TA } from "@/src/constants/prayers";
import { masjidName } from "@/src/lib/masjid-name";
import { formatImmediateIqamahLabel, formatIqamahValue, isImmediateIqamah } from "@/src/lib/format-iqamah";
import { formatTime } from "@/src/lib/format-time";
import { masjidIdentityLabel } from "@/src/lib/masjid-directory";
import { copy } from "@/src/constants/strings";
import { daysSince } from "@/src/lib/freshness";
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

export function appSharePayload(url: string) {
  return { title: "Saff · Find your next Jamaat", text: "Find nearby masjids and salah times with Saff.", url };
}

function fitText(context: CanvasRenderingContext2D, text: string, maxWidth: number) {
  if (context.measureText(text).width <= maxWidth) return text;
  let value = text;
  while (value.length && context.measureText(`${value}…`).width > maxWidth) value = value.slice(0, -1);
  return `${value}…`;
}

type SharePalette = { bg: string; card: string; raised: string; text: string; muted: string; accent: string; border: string };

function getSharePalette(): SharePalette {
  const styles = getComputedStyle(document.documentElement);
  const read = (name: string, fallback: string) => styles.getPropertyValue(name).trim() || fallback;
  return {
    bg: read("--bg", "#000000"),
    card: read("--bg-card", "#0b0905"),
    raised: read("--bg-raised", "#100d07"),
    text: read("--text", "#e1ad34"),
    muted: read("--text-muted", "#b49558"),
    accent: read("--accent", "#e2ad36"),
    border: read("--border", "rgba(206, 158, 49, .18)"),
  };
}

function drawMasjidTimetable(masjid: Masjid, language: "en" | "ta", timeFormat: TimeFormat, link: string, palette: SharePalette) {
  const rows = masjid.prayers;
  const detailLines: string[] = [
    masjid.locality || (language === "ta" ? "மஸ்ஜித் தொழுகை நேரங்கள்" : "Masjid prayer timetable"),
    masjid.address_ta || (language === "ta" ? "முகவரி கிடைக்கவில்லை" : "Address not available"),
  ];
  const secondaryName = language === "ta" ? masjid.name_en : masjid.name_ta;
  const source = masjid.source && masjid.source !== "noticeboard_photo" ? masjid.source : null;
  if (source) detailLines.push(source);
  const observedOn = masjid.observedOn || masjid.prayers.find((record) => record.observedOn)?.observedOn || null;
  if (observedOn) {
    const date = new Date(`${observedOn}T00:00:00+05:30`);
    const ageDays = daysSince(observedOn);
    if (Number.isFinite(date.getTime()) && ageDays !== null) {
      const displayDate = new Intl.DateTimeFormat(language === "ta" ? "ta-IN" : "en-GB", { dateStyle: "medium", timeZone: "Asia/Kolkata" }).format(date);
      detailLines.push(`${copy("observedOn", language)}: ${displayDate} · ${copy("noticeboardSource", language)} · ${copy(ageDays > 14 ? "verificationDue" : "verificationRecent", language)}`);
    } else {
      detailLines.push(copy("verificationUnavailable", language));
    }
  } else {
    detailLines.push(copy("verificationUnavailable", language));
  }
  if (masjid.notes) detailLines.push(masjid.notes);
  if (masjid.updatedAt) {
    const updated = new Date(masjid.updatedAt);
    detailLines.push(`${language === "ta" ? "புதுப்பிக்கப்பட்டது" : "Updated"}: ${Number.isFinite(updated.getTime()) ? new Intl.DateTimeFormat(language === "ta" ? "ta-IN" : "en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" }).format(updated) : (language === "ta" ? "நேரம் கிடைக்கவில்லை" : "update time unavailable")}`);
  }
  const detailBlockHeight = Math.max(240, 146 + detailLines.length * 36);
  const tableTop = 164 + detailBlockHeight + 20;
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = tableTop + 72 + rows.length * 132 + 90;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Image rendering is unavailable");

  context.fillStyle = palette.bg;
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = palette.accent;
  context.font = "700 48px Arial, sans-serif";
  context.fillText("Saff · Salah Times", 64, 88);
  context.fillStyle = palette.muted;
  context.font = "25px Arial, sans-serif";
  context.fillText(fitText(context, masjidIdentityLabel(masjid, language), 940), 68, 132);

  const title = masjidName(masjid, language);
  context.fillStyle = palette.card;
  context.strokeStyle = palette.border;
  context.lineWidth = 2;
  context.beginPath();
  context.roundRect(48, 164, 984, detailBlockHeight, 24);
  context.fill();
  context.stroke();
  context.fillStyle = palette.text;
  context.font = language === "ta" ? "700 38px 'Noto Sans Tamil', Arial, sans-serif" : "700 42px Arial, sans-serif";
  context.fillText(fitText(context, title, 900), 80, 224);
  context.fillStyle = palette.muted;
  context.font = "25px Arial, sans-serif";
  if (secondaryName) {
    context.fillText(fitText(context, secondaryName, 900), 82, 270);
    context.fillText(fitText(context, detailLines[0], 900), 82, 306);
  } else {
    context.fillText(fitText(context, detailLines[0], 900), 82, 270);
  }
  detailLines.slice(1).forEach((line, index) => context.fillText(fitText(context, line, 900), 82, (secondaryName ? 342 : 306) + index * 36));

  context.fillStyle = palette.raised;
  context.strokeStyle = palette.border;
  context.beginPath();
  context.roundRect(48, tableTop, 984, 62, 16);
  context.fill();
  context.stroke();
  context.fillStyle = palette.muted;
  context.font = "600 26px Arial, sans-serif";
  context.fillText(language === "ta" ? "தொழுகை" : "Prayer", 80, tableTop + 40);
  context.textAlign = "right";
  context.fillText(language === "ta" ? "அதான்" : "Adhan", 690, tableTop + 40);
  context.fillText(language === "ta" ? "இகாமத்" : "Iqamah", 996, tableTop + 40);
  context.textAlign = "left";

  rows.forEach((record, index) => {
    const y = tableTop + 72 + index * 132;
    context.fillStyle = palette.card;
    context.strokeStyle = palette.border;
    context.beginPath();
    context.roundRect(48, y, 984, 112, 20);
    context.fill();
    context.stroke();
    context.fillStyle = palette.text;
    context.font = language === "ta" ? "600 30px 'Noto Sans Tamil', Arial, sans-serif" : "600 32px Arial, sans-serif";
    const prayerLabel = `${language === "ta" ? PRAYER_TA[record.prayer] : PRAYER_EN[record.prayer]}${record.fixed ? "  ●" : ""}`;
    context.fillText(fitText(context, prayerLabel, 420), 82, y + 66);
    context.textAlign = "right";
    context.font = "700 38px Arial, sans-serif";
    context.fillStyle = palette.text;
    context.fillText(formatTime(record.adhan, timeFormat), 690, y + 66);
    context.fillStyle = palette.accent;
    context.fillText(formatIqamahValue(record.iqamah, record.adhan, language, timeFormat), 996, y + 66);
    if (isImmediateIqamah(record.iqamah)) {
      context.fillStyle = palette.muted;
      context.font = "20px Arial, sans-serif";
      context.fillText(formatImmediateIqamahLabel(language), 996, y + 96);
    }
    if (record.fixed) {
      context.fillStyle = palette.muted;
      context.font = "21px Arial, sans-serif";
      context.fillText(language === "ta" ? "உறுதிப்படுத்தப்பட்ட நேரம்" : "Confirmed fixed timing", 690, y + 96);
    }
    context.textAlign = "left";
  });

  const hasConfirmedFixedPrayer = rows.some((record) => record.fixed === true);
  const footerY = canvas.height - 38;
  context.fillStyle = palette.muted;
  context.font = "22px Arial, sans-serif";
  if (hasConfirmedFixedPrayer) {
    context.fillText(fitText(context, copy("fixedTimingsDisclaimer", language), 940), 64, canvas.height - 78);
  }
  context.fillText(fitText(context, link, 940), 64, footerY);
  return canvas;
}

export function ShareAppButton({ className = "" }: { className?: string }) {
  const [message, setMessage] = useState("");
  async function share() {
    const url = window.location.origin;
    const payload = appSharePayload(url);
    try {
      if (canShare()) await navigator.share(payload);
      else setMessage(await copyText(`${payload.text} ${url}`) ? "App link copied" : "Copy the Saff link from your browser address bar");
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
      const canvas = drawMasjidTimetable(masjid, language, timeFormat, url, getSharePalette());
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
