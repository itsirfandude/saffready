"use client";

import { useState } from "react";
import { InstallAppSettings } from "@/components/InstallAppSettings";
import { useInstallPrompt } from "@/components/InstallPromptProvider";
import { ThemePicker } from "@/components/ThemePicker";
import { TimeFormatPicker } from "@/components/TimeFormatPicker";
import { usePreferences } from "@/components/PreferencesProvider";

export function AppHeader() {
  const [open, setOpen] = useState(false);
  const { language, setLanguage } = usePreferences();
  const { state, install } = useInstallPrompt();
  const ta = language === "ta";
  return <>
    <header className="flex items-center justify-between gap-2 py-3 sm:gap-3 sm:py-4">
      <div className="min-w-0"><h1 className="text-xl font-semibold leading-tight">SaffReady</h1><p className="truncate text-xs tracking-wide text-[var(--text-muted)]">{ta ? "உங்கள் அடுத்த Jamaat-ஐ கண்டறியுங்கள்" : "Find your next Jamaat."}</p></div>
      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
        {state === "available" || state === "prompting" ? <button type="button" disabled={state === "prompting"} onClick={() => void install()} className="ink-card min-h-11 rounded-full px-3 text-xs font-semibold text-[var(--accent)] disabled:opacity-60" aria-label={ta ? "SaffReady செயலியை நிறுவு" : "Install SaffReady app"}>
          {state === "prompting" ? (ta ? "திறக்கிறது…" : "Opening…") : (ta ? "நிறுவு" : "Install")}
        </button> : null}
        <div className="ink-card flex min-h-11 items-center rounded-full px-1 text-xs"><button aria-pressed={ta} onClick={() => setLanguage("ta")} className={`min-h-9 rounded-full px-2 ${ta ? "bg-[var(--accent)] text-[var(--bg)]" : ""}`}>தமிழ்</button><span className="text-[var(--text-muted)]">|</span><button aria-pressed={!ta} onClick={() => setLanguage("en")} className={`min-h-9 rounded-full px-2 ${!ta ? "bg-[var(--accent)] text-[var(--bg)]" : ""}`}>EN</button></div>
        <button aria-label="Open Settings" onClick={() => setOpen(true)} className="ink-card flex min-h-11 min-w-11 items-center justify-center rounded-full text-lg">☼</button>
      </div>
    </header>
    <div hidden={!open} className="fixed inset-0 z-20 bg-black/40" role="presentation" onClick={() => setOpen(false)}>
      <aside className="ink-raised absolute right-0 top-0 h-full w-full max-w-sm overflow-y-auto p-6" role="dialog" aria-modal="true" aria-labelledby="settings-title" onClick={event => event.stopPropagation()}>
        <div className="flex items-center justify-between"><h2 id="settings-title" className="font-tamil-text text-xl font-semibold">{ta ? "Settings" : "Settings"}</h2><button className="min-h-11 min-w-11 text-2xl" aria-label="Close settings" onClick={() => setOpen(false)}>×</button></div>
        <div className="gold-rule my-5"/><ThemePicker/><TimeFormatPicker/><InstallAppSettings />
      </aside>
    </div>
  </>;
}
