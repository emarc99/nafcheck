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
      <div className="nc-card flex flex-wrap items-center justify-between gap-3 p-4">
        <div>
          <div className="text-xs font-semibold tracking-tight" style={{ color: "var(--ink)" }}>
            Live NAFDAC · WHO SF Alerts · FDA Enforcement Search
          </div>
          <p className="mt-0.5 text-xs" style={{ color: "var(--ink-muted)" }}>
            {hasPack
              ? `Querying live recalls for ${activePackTitle || "active medicine"} via Google Search Grounding.`
              : "Pick or scan a pack first to run live post-cutoff recall grounding."}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {!hasPack && onOpenScanner && (
            <button
              type="button"
              onClick={onOpenScanner}
              className="nc-btn-secondary inline-flex cursor-pointer items-center gap-1.5 px-3.5 py-2 text-xs"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Pick Pack
            </button>
          )}
          <button
            type="button"
            onClick={onCheckRecalls}
            disabled={!hasPack || loading}
            className="nc-btn-primary inline-flex cursor-pointer items-center gap-1.5 px-4 py-2 text-xs disabled:opacity-45"
          >
            <Search className="h-3.5 w-3.5" />
            {loading ? "Searching Recalls…" : "Check Live Recalls"}
          </button>
        </div>
      </div>

      {output ? (
        <div className="grid items-start gap-6 lg:grid-cols-12">
          {/* Left 7 Columns: Grounded Summary + Search Entrypoint Widget + Citations */}
          <div className="nc-card space-y-4 p-5 lg:col-span-7">
            <div
              className="flex flex-wrap items-center justify-between gap-2 pb-3"
              style={{ borderBottom: "1px solid var(--line)" }}
            >
              <span className="font-mono-code text-xs font-semibold" style={{ color: "var(--ink)" }}>
                {output.provenance} · {output.inferenceSource} · {output.latencyMs} ms
              </span>
              <span className="font-mono-code text-[11px]" style={{ color: "var(--ink-muted)" }}>
                {output.notice ?? "ONLY_IN_CLOUD · googleSearch"}
              </span>
            </div>

            <div
              className="max-h-72 overflow-auto whitespace-pre-line text-xs leading-relaxed sm:text-sm"
              style={{ color: "var(--ink)" }}
            >
              {output.summary}
            </div>

            {output.searchEntryPointHtml && (
              <div className="pt-3" style={{ borderTop: "1px solid var(--line)" }}>
                <SearchEntrypointShadow html={output.searchEntryPointHtml} />
              </div>
            )}

            {output.links.length > 0 && (
              <div className="pt-3" style={{ borderTop: "1px solid var(--line)" }}>
                <div
                  className="mb-2 font-mono-code text-[11px] font-semibold uppercase"
                  style={{ color: "var(--ink-muted)" }}
                >
                  Grounded Citations ({output.links.length})
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {output.links.slice(0, 6).map((link) => (
                    <a
                      key={link.uri}
                      href={link.uri}
                      target="_blank"
                      rel="noreferrer"
                      className="nc-card-alt inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold transition-opacity hover:opacity-80"
                      style={{ color: "var(--pop)" }}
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
          <div className="nc-card p-5 lg:col-span-5">
            <h3
              className="mb-3 font-mono-code text-xs font-semibold uppercase tracking-wider"
              style={{ color: "var(--ink-muted)" }}
            >
              Offline Enforcement Snapshot Matches ({output.localMatches.length})
            </h3>
            <div className="space-y-2.5">
              {output.localMatches.slice(0, 4).map((rec) => (
                <a
                  key={rec.recallNumber}
                  href={rec.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="nc-card-alt block p-3 text-xs transition-opacity hover:opacity-85"
                >
                  <div
                    className="flex items-center justify-between font-mono-code font-semibold"
                    style={{ color: "var(--ink)" }}
                  >
                    <span>{rec.recallNumber}</span>
                    <span style={{ color: "var(--ink-muted)" }}>{rec.reportDate}</span>
                  </div>
                  <div className="mt-1 line-clamp-2 font-medium" style={{ color: "var(--ink)" }}>
                    {rec.productDescription}
                  </div>
                  <div className="mt-1 line-clamp-2 text-[11px]" style={{ color: "var(--ink-muted)" }}>
                    {rec.reasonForRecall}
                  </div>
                </a>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div
          className="nc-card p-8 text-center text-xs"
          style={{ borderStyle: "dashed", color: "var(--ink-muted)" }}
        >
          Click <strong style={{ color: "var(--ink)" }}>Check Live Recalls</strong> above to query
          real-time NAFDAC / WHO SF / FDA recalls via Google Search Grounding (or fall back
          automatically offline to the 25 ongoing OpenFDA recall snapshots).
        </div>
      )}
    </div>
  );
}
