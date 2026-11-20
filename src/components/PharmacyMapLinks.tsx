import { useState } from "react";
import { ExternalLink, MapPin } from "lucide-react";
import type { PharmacySearchOutput } from "../types/verification";

interface PharmacyMapLinksProps {
  output: PharmacySearchOutput | null;
  loading: boolean;
  onFindPharmacies: (lat: number, lng: number) => void;
}

const PRESET_COORDS = [
  { label: "Lagos · Idumota / Mainland (6.458, 3.387)", lat: 6.4584, lng: 3.3869 },
  { label: "Abuja · Central District (9.077, 7.399)", lat: 9.0765, lng: 7.3986 },
  { label: "Mountain View, CA · Demo Judge Test (37.422, -122.084)", lat: 37.422, lng: -122.0841 }
];

export function PharmacyMapLinks({ output, loading, onFindPharmacies }: PharmacyMapLinksProps) {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [geoStatus, setGeoStatus] = useState<string | null>(null);

  function handleLookup() {
    const preset = PRESET_COORDS[selectedIdx];
    onFindPharmacies(preset.lat, preset.lng);
  }

  function handleBrowserGps() {
    if (!navigator.geolocation) {
      setGeoStatus("Browser Geolocation API unavailable.");
      return;
    }
    setGeoStatus("Requesting browser coordinates…");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGeoStatus(
          `Using live GPS (${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)})`
        );
        onFindPharmacies(pos.coords.latitude, pos.coords.longitude);
      },
      (err) => {
        setGeoStatus(`GPS denied (${err.message}); use a preset hub instead.`);
      }
    );
  }

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
            <MapPin className="h-4 w-4 text-emerald-600" />
            5. Licensed Pharmacy Verification Lookup{" "}
            <span className="font-mono-code text-xs font-normal text-slate-500">
              (ONLY_IN_CLOUD + googleMaps)
            </span>
          </h2>
          <p className="mt-0.5 text-xs text-slate-600">
            Informational licensed pharmacy &amp; regulator directory lookup only — not an emergency dispatch service.
          </p>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <select
          value={selectedIdx}
          onChange={(e) => setSelectedIdx(Number(e.target.value))}
          className="min-w-[240px] flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
        >
          {PRESET_COORDS.map((c, idx) => (
            <option key={c.label} value={idx}>
              {c.label}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={handleBrowserGps}
          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          Use My GPS
        </button>

        <button
          type="button"
          onClick={handleLookup}
          disabled={loading}
          className="rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-45"
        >
          {loading ? "Looking Up…" : "Find Licensed Pharmacies"}
        </button>
      </div>

      {geoStatus && <div className="mt-2 font-mono-code text-[11px] text-slate-500">{geoStatus}</div>}

      {output && (
        <div className="mt-4 space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
            <span className="font-mono-code text-[11px] font-bold text-slate-800">
              {output.provenance} · {output.inferenceSource} · {output.latencyMs} ms
            </span>
            {output.notice && <span className="text-[11px] text-slate-500">{output.notice}</span>}
          </div>

          <p className="whitespace-pre-line leading-relaxed text-slate-800">{output.summary}</p>

          {output.mapChunks.length > 0 && (
            <div>
              <div className="mb-1.5 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <span>Grounded Place Links</span>
                <span className="font-normal">Data © Google Maps</span>
              </div>
              <div className="grid gap-1.5 sm:grid-cols-2">
                {output.mapChunks.map((chunk, i) => (
                  <a
                    key={`${chunk.uri}-${i}`}
                    href={chunk.uri}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-blue-700 hover:bg-slate-100"
                  >
                    <span className="truncate">{chunk.title}</span>
                    <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                  </a>
                ))}
              </div>
            </div>
          )}

          <div>
            <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Official Pharmacy Licensing &amp; Regulator Directories
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              {output.fallbackDirectories.map((dir) => (
                <a
                  key={dir.url}
                  href={dir.url}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-lg border border-slate-200 bg-white p-2.5 hover:border-slate-300 hover:bg-slate-50"
                >
                  <div className="flex items-center justify-between gap-2 font-semibold text-slate-900">
                    <span className="truncate">{dir.name}</span>
                    <ExternalLink className="h-3 w-3 shrink-0 text-slate-400" />
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-500">
                    {dir.region} · {dir.category}
                  </div>
                </a>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
