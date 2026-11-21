import { useEffect, useRef } from "react";
import { ExternalLink, Search } from "lucide-react";
import type { RecallSearchOutput } from "../types/verification";

interface RecallGroundingProps {
  output: RecallSearchOutput | null;
  loading: boolean;
  hasPack: boolean;
  onCheckRecalls: () => void;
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

export function RecallGrounding({ output, loading, hasPack, onCheckRecalls }: RecallGroundingProps) {
  return (
    <div className="flex h-full flex-col justify-between gap-3">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-slate-600">
            Live NAFDAC / WHO / FDA recalls via <span className="font-mono-code font-bold">googleSearch</span> with local fallback.
          </p>
          <button
            type="button"
            onClick={onCheckRecalls}
            disabled={!hasPack || loading}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0038FF] px-3 py-1.5 text-xs font-bold text-white transition hover:bg-[#0029CC] disabled:opacity-45"
          >
            <Search className="h-3.5 w-3.5" />
            {loading ? "Searching…" : "Check Live Recalls"}
          </button>
        </div>

        {output ? (
          <div className="mt-3 space-y-2.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-300 bg-[#F8FAFC] px-2.5 py-1.5">
              <span className="font-mono-code font-bold text-[#09090B]">
                {output.provenance} · {output.inferenceSource} · {output.latencyMs} ms
              </span>
            </div>

            <p className="max-h-32 overflow-auto whitespace-pre-line leading-relaxed text-slate-800">
              {output.summary}
            </p>

            {output.searchEntryPointHtml && (
              <SearchEntrypointShadow html={output.searchEntryPointHtml} />
            )}

            {output.links.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {output.links.slice(0, 5).map((link) => (
                  <a
                    key={link.uri}
                    href={link.uri}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded border border-[#09090B] bg-white px-2 py-1 text-xs font-semibold text-[#0038FF] hover:bg-blue-50"
                  >
                    <span className="max-w-[160px] truncate">{link.title}</span>
                    <ExternalLink className="h-3 w-3 shrink-0" />
                  </a>
                ))}
              </div>
            )}

            {output.localMatches.length > 0 && (
              <div className="space-y-1">
                {output.localMatches.slice(0, 2).map((rec) => (
                  <div
                    key={rec.recallNumber}
                    className="rounded border border-slate-200 bg-[#F8FAFC] p-2"
                  >
                    <div className="flex justify-between font-mono-code font-bold text-[#09090B]">
                      <span>{rec.recallNumber}</span>
                      <span className="text-slate-500">{rec.reportDate}</span>
                    </div>
                    <div className="mt-0.5 line-clamp-1 text-slate-600">{rec.productDescription}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="mt-4 rounded-lg border border-dashed border-slate-300 bg-[#F8FAFC] p-3 text-xs text-slate-500">
            Select or scan a pack, then click <strong>Check Live Recalls</strong> to verify post-cutoff alerts via Google Search Grounding.
          </div>
        )}
      </div>

      <div className="border-t border-slate-200 pt-2 font-mono-code text-xs text-slate-500">
        {output?.notice ?? "ONLY_IN_CLOUD · Fallback: 25 OpenFDA ongoing recalls"}
      </div>
    </div>
  );
}
