import { useEffect, useRef } from "react";
import { ExternalLink, Globe, Search } from "lucide-react";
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
    <section className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
            <Globe className="h-4 w-4 text-blue-600" />
            4. Live Recall Verification{" "}
            <span className="font-mono-code text-xs font-normal text-slate-500">
              (ONLY_IN_CLOUD + googleSearch)
            </span>
          </h2>
          <p className="mt-0.5 text-xs text-slate-600">
            Checks NAFDAC, WHO SF alerts, and FDA enforcement reports when online, with clean free-tier / local fallback.
          </p>
        </div>

        <button
          type="button"
          onClick={onCheckRecalls}
          disabled={!hasPack || loading}
          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-45"
        >
          <Search className="h-3.5 w-3.5" />
          {loading ? "Checking Recalls…" : "Check Live Recalls"}
        </button>
      </div>

      {output && (
        <div className="mt-4 space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
            <span className="font-mono-code text-[11px] font-bold text-slate-800">
              {output.provenance} · {output.inferenceSource} · {output.latencyMs} ms
            </span>
            {output.notice && <span className="text-[11px] text-slate-500">{output.notice}</span>}
          </div>

          <p className="whitespace-pre-line leading-relaxed text-slate-800">{output.summary}</p>

          {output.searchEntryPointHtml && (
            <SearchEntrypointShadow html={output.searchEntryPointHtml} />
          )}

          {output.links.length > 0 && (
            <div>
              <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Verification Links &amp; Official Alert Portals
              </div>
              <div className="flex flex-wrap gap-2">
                {output.links.map((link) => (
                  <a
                    key={link.uri}
                    href={link.uri}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-blue-700 hover:bg-slate-50"
                  >
                    {link.title}
                    <ExternalLink className="h-3 w-3" />
                  </a>
                ))}
              </div>
            </div>
          )}

          {output.localMatches.length > 0 && (
            <div>
              <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Bundled Ongoing OpenFDA Enforcement Snapshots ({output.localMatches.length})
              </div>
              <div className="space-y-1.5">
                {output.localMatches.slice(0, 3).map((rec) => (
                  <div key={rec.recallNumber} className="rounded-lg border border-slate-200 bg-slate-50/70 p-2.5">
                    <div className="flex items-center justify-between gap-2 font-mono-code text-[11px]">
                      <strong className="text-slate-900">{rec.recallNumber}</strong>
                      <span className="text-slate-500">
                        {rec.status} · {rec.reportDate}
                      </span>
                    </div>
                    <div className="mt-1 line-clamp-2 text-slate-700">{rec.productDescription}</div>
                    <div className="mt-0.5 text-[11px] text-amber-800">Reason: {rec.reasonForRecall}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
