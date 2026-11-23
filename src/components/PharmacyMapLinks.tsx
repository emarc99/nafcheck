import { useEffect, useState } from "react";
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
  const [selectedPlaceIdx, setSelectedPlaceIdx] = useState(0);
  const [geoStatus, setGeoStatus] = useState<string | null>(null);

  useEffect(() => {
    setSelectedPlaceIdx(0);
  }, [output]);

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

  const isCloudGrounded = output?.provenance === "CLOUD_GROUNDED";
  const focused = isCloudGrounded ? output.mapChunks[selectedPlaceIdx] ?? null : null;
  const lat = output?.queryCoords?.latitude ?? PRESET_COORDS[selectedIdx].lat;
  const lng = output?.queryCoords?.longitude ?? PRESET_COORDS[selectedIdx].lng;
  const queryText = focused
    ? `${focused.title} ${lat.toFixed(4)},${lng.toFixed(4)}`
    : `pharmacy ${lat.toFixed(4)},${lng.toFixed(4)}`;
  const mapEmbedUrl = `https://maps.google.com/maps?q=${encodeURIComponent(queryText)}&z=15&output=embed`;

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

            {isCloudGrounded && (
              <div className="overflow-hidden rounded-lg border-[1.5px] border-[#09090B] bg-white">
                <div className="flex items-center justify-between gap-2 border-b border-[#09090B] bg-[#09090B] px-2.5 py-1.5 text-white">
                  <span className="truncate font-mono-code text-xs font-bold">
                    {focused?.title ?? "Grounded Area Map"}
                  </span>
                  {focused?.uri && (
                    <a
                      href={focused.uri}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex shrink-0 items-center gap-1 font-mono-code text-xs font-bold text-blue-300 hover:text-white"
                    >
                      Open
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
                <iframe
                  title="Grounded Pharmacy Map"
                  src={mapEmbedUrl}
                  className="h-44 w-full border-0"
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                />
              </div>
            )}

            {output.mapChunks.length > 0 && (
              <div className="space-y-1.5">
                {output.mapChunks.slice(0, 5).map((chunk, i) => {
                  const selected = i === selectedPlaceIdx;
                  return (
                    <div
                      key={`${chunk.placeId ?? chunk.uri}-${i}`}
                      className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-xs transition ${
                        selected
                          ? "border-[#0038FF] bg-blue-50/70 ring-1 ring-[#0038FF]"
                          : "border-[#09090B] bg-white hover:bg-slate-50"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedPlaceIdx(i)}
                        className="flex min-w-0 flex-1 items-center gap-1.5 text-left font-semibold text-[#09090B]"
                      >
                        <MapPin
                          className={`h-3.5 w-3.5 shrink-0 ${
                            selected ? "text-[#0038FF]" : "text-slate-500"
                          }`}
                        />
                        <span className="truncate">{chunk.title}</span>
                      </button>
                      <a
                        href={chunk.uri}
                        target="_blank"
                        rel="noreferrer"
                        title={`Open ${chunk.title} in Google Maps`}
                        className="shrink-0 rounded p-1 text-[#0038FF] hover:bg-blue-100"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    </div>
                  );
                })}
              </div>
            )}

            {output.summary && (
              <div className="max-h-24 overflow-auto whitespace-pre-line rounded-lg border border-slate-200 bg-[#F8FAFC] p-2.5 text-xs leading-relaxed text-slate-700">
                {output.summary}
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
            Informational licensed-pharmacy verification only (not emergency triage). Uses Google Maps Grounding place cards + interactive map embed online, and official PCN/NAFDAC directories offline.
          </div>
        )}
      </div>

      <div className="border-t border-slate-200 pt-2 font-mono-code text-xs text-slate-500">
        {output?.notice ? `${output.notice} · ` : ""}Data © Google Maps · Informational pharmacy lookup only
      </div>
    </div>
  );
}
