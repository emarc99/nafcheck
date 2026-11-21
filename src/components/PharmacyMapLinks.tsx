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
  { label: "Mountain View, CA · Demo Judge (37.422, -122.084)", lat: 37.422, lng: -122.0841 }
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
      setGeoStatus("Browser Geolocation unavailable.");
      return;
    }
    setGeoStatus("Requesting GPS…");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGeoStatus(`GPS (${pos.coords.latitude.toFixed(3)}, ${pos.coords.longitude.toFixed(3)})`);
        onFindPharmacies(pos.coords.latitude, pos.coords.longitude);
      },
      () => setGeoStatus("GPS denied; using selected hub.")
    );
  }

  return (
    <div className="flex h-full flex-col justify-between gap-3">
      <div>
        <div className="flex flex-wrap items-center gap-1.5">
          <select
            value={selectedIdx}
            onChange={(e) => setSelectedIdx(Number(e.target.value))}
            className="min-w-[170px] flex-1 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs"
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
            className="rounded-lg border border-[#09090B] bg-white px-2.5 py-1.5 text-xs font-bold text-[#09090B] hover:bg-slate-100"
          >
            GPS
          </button>

          <button
            type="button"
            onClick={handleLookup}
            disabled={loading}
            className="inline-flex items-center gap-1 rounded-lg bg-[#0038FF] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#0029CC] disabled:opacity-45"
          >
            <MapPin className="h-3.5 w-3.5" />
            {loading ? "Searching…" : "Find"}
          </button>
        </div>

        {geoStatus && <div className="mt-1.5 font-mono-code text-xs text-slate-500">{geoStatus}</div>}

        {output ? (
          <div className="mt-3 space-y-2.5 text-xs">
            <div className="rounded-lg border border-slate-300 bg-[#F8FAFC] px-2.5 py-1.5 font-mono-code font-bold text-[#09090B]">
              {output.provenance} · {output.inferenceSource} · {output.latencyMs} ms
            </div>

            {output.mapChunks.length > 0 && (
              <div className="space-y-1.5">
                {output.mapChunks.slice(0, 4).map((chunk, i) => (
                  <a
                    key={`${chunk.uri}-${i}`}
                    href={chunk.uri}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center justify-between rounded-lg border border-[#09090B] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#0038FF] hover:bg-blue-50"
                  >
                    <span className="truncate">{chunk.title}</span>
                    <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                  </a>
                ))}
              </div>
            )}

            <div className="grid gap-1.5">
              {output.fallbackDirectories.slice(0, 3).map((dir) => (
                <a
                  key={dir.url}
                  href={dir.url}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-between rounded border border-slate-200 bg-[#F8FAFC] px-2.5 py-1.5 text-xs text-[#09090B] hover:border-[#09090B]"
                >
                  <span className="truncate font-semibold">{dir.name}</span>
                  <ExternalLink className="h-3 w-3 shrink-0 text-slate-500" />
                </a>
              ))}
            </div>
          </div>
        ) : (
          <div className="mt-4 rounded-lg border border-dashed border-slate-300 bg-[#F8FAFC] p-3 text-xs text-slate-500">
            Informational licensed-pharmacy verification only (not emergency triage). Uses raw <span className="font-mono-code">groundingChunks</span> Maps links + official PCN/NAFDAC directories.
          </div>
        )}
      </div>

      <div className="border-t border-slate-200 pt-2 font-mono-code text-xs text-slate-500">
        Data © Google Maps · Informational pharmacy lookup only
      </div>
    </div>
  );
}
