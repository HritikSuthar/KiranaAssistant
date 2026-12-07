"use client";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body className="flex min-h-dvh items-center justify-center bg-slate-50 px-4 text-slate-900">
        <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-xs">
          <h1 className="text-xl font-bold">Kirana Saathi</h1>
          <p className="mt-2 text-sm text-slate-600">
            Something unexpected happened. Please reload to continue.
          </p>
          <button
            type="button"
            onClick={reset}
            className="mt-5 min-h-12 w-full rounded-xl bg-emerald-700 px-4 text-base font-semibold text-white"
          >
            Try Again
          </button>
        </div>
      </body>
    </html>
  );
}
