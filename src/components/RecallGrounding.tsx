import { useEffect, useRef } from "react";
import { ArrowLeft, ExternalLink, Search } from "lucide-react";
import type { RecallSearchOutput } from "../types/verification";

interface RecallGroundingProps {
  output: RecallSearchOutput | null;
  loading: boolean;
  hasPack: boolean;
  activePackTitle?: string;
  onCheckRecalls: () => void;
  onOpenScanner?: () => void;
}

function SearchEntrypointShadow({ html }: { html: string }) {
  const hostRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;
    const shadow = el.shadowRoot ?? el.attachShadow({ mode: "open" });
    shadow.innerHTML = html;
  }, [html]);

  return <div ref={hostRef} className="mt-2" />;
}

export function RecallGrounding({
  output,
  loading,
  hasPack,
  activePackTitle,
  onCheckRecalls,
  onOpenScanner
}: RecallGroundingProps) {
  return (
    <div className="space-y-5">
      {/* Top Query Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div>
          <div className="text-xs font-extrabold uppercase tracking-wider text-[#09090B]">
            Live NAFDAC · WHO SF Alerts · FDA Enforcement Search
          </div>
          <p className="mt-0.5 text-xs text-slate-600">
            {hasPack
              ? `Querying live recalls for ${activePackTitle || "active medicine"} via Google Search Grounding (ONLY_IN_CLOUD).`
              : "Pick or scan a pack first to run live post-cutoff recall grounding."}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {!hasPack && onOpenScanner && (
            <button
              type="button"
              onClick={onOpenScanner}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-[#09090B] hover:border-[#09090B]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Pick Pack
            </button>
          )}
          <button
            type="button"
            onClick={onCheckRecalls}
            disabled={!hasPack || loading}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0038FF] px-4 py-2 text-xs font-extrabold text-white transition hover:bg-[#0029CC] disabled:opacity-45"
          >
            <Search className="h-3.5 w-3.5" />
            {loading ? "Searching Recalls…" : "Check Live Recalls"}
          </button>
        </div>
      </div>

      {output ? (
        <div className="grid items-start gap-6 lg:grid-cols-12">
          {/* Left 7 Columns: Grounded Summary + Search Entrypoint Widget + Citations */}
          <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <span className="font-mono-code text-xs font-bold text-[#09090B]">
                {output.provenance} · {output.inferenceSource} · {output.latencyMs} ms
              </span>
              <span className="font-mono-code text-[11px] text-slate-500">
                {output.notice ?? "ONLY_IN_CLOUD · googleSearch"}
              </span>
            </div>

            <div className="max-h-72 overflow-auto whitespace-pre-line text-xs leading-relaxed text-slate-800 sm:text-sm">
              {output.summary}
            </div>

            {output.searchEntryPointHtml && (
              <div className="border-t border-slate-100 pt-3">
                <SearchEntrypointShadow html={output.searchEntryPointHtml} />
              </div>
            )}

            {output.links.length > 0 && (
              <div className="border-t border-slate-100 pt-3">
                <div className="mb-2 font-mono-code text-[11px] font-bold uppercase text-slate-400">
                  Grounded Citations ({output.links.length})
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {output.links.slice(0, 6).map((link) => (
                    <a
                      key={link.uri}
                      href={link.uri}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-[#F8FAFC] px-2.5 py-1 text-xs font-semibold text-[#0038FF] transition hover:border-[#0038FF] hover:bg-blue-50"
                    >
                      <span className="max-w-[180px] truncate">{link.title}</span>
                      <ExternalLink className="h-3 w-3 shrink-0" />
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right 5 Columns: Bundled Verifiable OpenFDA Recall Snapshots */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-5">
            <h3 className="mb-3 text-xs font-extrabold uppercase tracking-wider text-slate-500">
              Offline Enforcement Snapshot Matches ({output.localMatches.length})
            </h3>
            <div className="space-y-2.5">
              {output.localMatches.slice(0, 4).map((rec) => (
                <a
                  key={rec.recallNumber}
                  href={rec.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="block rounded-lg border border-slate-200 bg-[#F8FAFC] p-3 text-xs transition hover:border-[#09090B]"
                >
                  <div className="flex items-center justify-between font-mono-code font-bold text-[#09090B]">
                    <span>{rec.recallNumber}</span>
                    <span className="text-slate-500">{rec.reportDate}</span>
                  </div>
                  <div className="mt-1 line-clamp-2 font-medium text-slate-700">
                    {rec.productDescription}
                  </div>
                  <div className="mt-1 line-clamp-2 text-[11px] text-slate-500">
                    {rec.reasonForRecall}
                  </div>
                </a>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-xs text-slate-500">
          Click <strong>Check Live Recalls</strong> above to query real-time NAFDAC / WHO SF / FDA
          recalls via Google Search Grounding (or fall back automatically offline to the 25
          ongoing OpenFDA recall snapshots).
        </div>
      )}
    </div>
  );
}
