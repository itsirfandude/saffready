"use client";

import Link from "next/link";

export default function MasjidDetailError({ retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <main className="mx-auto flex min-h-[70vh] max-w-xl flex-col items-center justify-center px-5 py-12 text-center">
      <section className="ink-card w-full rounded-2xl p-6 sm:p-8">
        <p className="mb-2 text-sm font-semibold text-[var(--accent)]">Timetable temporarily unavailable</p>
        <h1 className="text-xl font-bold">We couldn’t load this masjid’s timetable.</h1>
        <p className="mt-3 text-sm leading-6 text-[var(--text-muted)]">
          The timetable source is currently unavailable, and this masjid isn’t in the saved copy. Please try again shortly.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={retry}
            className="min-h-11 rounded-lg bg-[var(--accent)] px-5 font-semibold text-[var(--bg)]"
          >
            Try again
          </button>
          <Link href="/" className="ink-card inline-flex min-h-11 items-center rounded-lg px-5 font-semibold">
            Back to prayer times
          </Link>
        </div>
      </section>
    </main>
  );
}
