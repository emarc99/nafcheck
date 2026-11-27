import { useEffect, useRef } from "react";
import { ExternalLink } from "lucide-react";
import type { RecallSearchOutput } from "../types/verification";

interface RecallGroundingProps {
  output: RecallSearchOutput | null;
  loading: boolean;
  activePackTitle?: string;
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

export function RecallGrounding({ output, loading, activePackTitle }: RecallGroundingProps) {
  if (!output && !loading) return null;

  const isCloud = output?.inferenceSource === "IN_CLOUD";
  const statusColor = isCloud ? "var(--cloud)" : "var(--warn)";
  const statusLabel = isCloud
    ? output?.provenance === "CLOUD_GROUNDED"
      ? "Live recall check via Cloud."
      : "Cloud recall check (free tier with local snapshot)."
    : "Offline fallback. Checked local recalls (0 KB sent).";

  return (
    <section
      className="space-y-4 border-t pt-6"
      style={{ borderColor: "var(--line)" }}
      aria-label="Live recall check results"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="t-h2 font-normal" style={{ color: "var(--ink)" }}>
          Live NAFDAC and WHO recall check
        </h2>
        {loading ? (
          <div className="t-sm font-medium" style={{ color: "var(--cloud)" }}>
            Checking live NAFDAC and WHO bulletins...
          </div>
        ) : (
          <div className="inline-flex items-center gap-2 t-sm font-semibold" style={{ color: statusColor }}>
            <span
              className="inline-block h-2 w-2 shrink-0 rounded-full"
              style={{ backgroundColor: statusColor }}
            />
            <span>{statusLabel}</span>
          </div>
        )}
      </div>

      {output && !loading && (
        <div className="space-y-4">
          {activePackTitle && (
            <div className="t-sm" style={{ color: "var(--ink-muted)" }}>
              Checked for: <strong style={{ color: "var(--ink)" }}>{activePackTitle}</strong>
            </div>
          )}

          <p className="max-w-[65ch] whitespace-pre-line t-body" style={{ color: "var(--ink)" }}>
            {output.summary}
          </p>

          {output.searchEntryPointHtml && (
            <div className="border-t pt-3" style={{ borderColor: "var(--line)" }}>
              <SearchEntrypointShadow html={output.searchEntryPointHtml} />
            </div>
          )}

          {output.links.length > 0 && (
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 t-sm">
              {output.links.slice(0, 6).map((link) => (
                <a
                  key={link.uri}
                  href={link.uri}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-semibold underline"
                  style={{ color: "var(--pop)" }}
                >
                  <span className="max-w-[240px] truncate">{link.title}</span>
                  <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                </a>
              ))}
            </div>
          )}

          {output.localMatches.length > 0 && (
            <div className="border-t pt-4 space-y-2" style={{ borderColor: "var(--line)" }}>
              <div className="t-sm font-semibold" style={{ color: "var(--ink-muted)" }}>
                Closest enforcement snapshot matches ({Math.min(3, output.localMatches.length)})
              </div>
              <div className="divide-y border-y t-sm" style={{ borderColor: "var(--line)" }}>
                {output.localMatches.slice(0, 3).map((rec) => (
                  <a
                    key={rec.recallNumber}
                    href={rec.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="block py-2.5 hover:underline"
                    style={{ color: "var(--ink)" }}
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <span className="num-tabular font-semibold">{rec.recallNumber}</span>
                      <span className="num-tabular" style={{ color: "var(--ink-muted)" }}>
                        {rec.reportDate}
                      </span>
                    </div>
                    <div className="mt-0.5 line-clamp-1" style={{ color: "var(--ink-muted)" }}>
                      {rec.productDescription}
                    </div>
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
