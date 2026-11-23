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
    <div className="space-y-5">
      {/* Top Query Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedIdx}
            onChange={(e) => setSelectedIdx(Number(e.target.value))}
            className="min-w-[240px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-[#09090B]"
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
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-[#09090B] transition hover:border-[#09090B] hover:bg-slate-50"
          >
            Use GPS
          </button>

          <button
            type="button"
            onClick={handleLookup}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0038FF] px-4 py-2 text-xs font-extrabold text-white transition hover:bg-[#0029CC] disabled:opacity-45"
          >
            <MapPin className="h-3.5 w-3.5" />
            {loading ? "Searching Pharmacies…" : "Find Verified Pharmacies"}
          </button>
        </div>

        <div className="flex items-center gap-2 font-mono-code text-xs text-slate-500">
          {geoStatus && <span>{geoStatus} ·</span>}
          <span>Data © Google Maps · Informational lookup only</span>
        </div>
      </div>

      {output ? (
        <div className="grid items-start gap-6 lg:grid-cols-12">
          {/* Left 7 Columns: Spacious Interactive Embedded Google Map + Summary */}
          <div className="space-y-4 lg:col-span-7">
            {isCloudGrounded ? (
              <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
                <div className="flex items-center justify-between gap-2 bg-[#09090B] px-4 py-2.5 text-white">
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
                      Open in Maps
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
                <iframe
                  title="Grounded Pharmacy Map"
                  src={mapEmbedUrl}
                  className="h-[360px] w-full border-0"
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                />
              </div>
            ) : (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-xs text-amber-950">
                <div className="font-mono-code font-bold uppercase">
                  {output.provenance} · {output.inferenceSource} · {output.latencyMs} ms
                </div>
                <p className="mt-1.5 leading-relaxed">
                  {output.notice ??
                    "Google Maps embed is skipped offline or on free tier so zero remote map tiles are loaded. Use the official pharmacy licensing portals on the right."}
                </p>
              </div>
            )}

            {output.summary && (
              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
                <div className="mb-1.5 font-mono-code text-[11px] font-bold uppercase text-slate-400">
                  {output.provenance} · {output.inferenceSource} · {output.latencyMs} ms
                </div>
                <div className="max-h-40 overflow-auto whitespace-pre-line text-xs leading-relaxed text-slate-700">
                  {output.summary}
                </div>
              </div>
            )}
          </div>

          {/* Right 5 Columns: Clickable Pharmacy Place Cards + Official Regulators */}
          <div className="space-y-4 lg:col-span-5">
            {output.mapChunks.length > 0 && (
              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
                <h3 className="mb-3 text-xs font-extrabold uppercase tracking-wider text-[#09090B]">
                  Grounded Pharmacies ({Math.min(5, output.mapChunks.length)}) — Click to Focus Map
                </h3>
                <div className="space-y-2">
                  {output.mapChunks.slice(0, 5).map((chunk, i) => {
                    const selected = i === selectedPlaceIdx;
                    return (
                      <div
                        key={`${chunk.placeId ?? chunk.uri}-${i}`}
                        className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs transition ${
                          selected
                            ? "border-[#0038FF] bg-blue-50/70 ring-1 ring-[#0038FF]"
                            : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedPlaceIdx(i)}
                          className="flex min-w-0 flex-1 items-center gap-2 text-left font-bold text-[#09090B]"
                        >
                          <MapPin
                            className={`h-3.5 w-3.5 shrink-0 ${
                              selected ? "text-[#0038FF]" : "text-slate-400"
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
              </div>
            )}

            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
              <h3 className="mb-2.5 text-xs font-extrabold uppercase tracking-wider text-slate-500">
                Official Regulatory Pharmacy Directories
              </h3>
              <div className="grid gap-2">
                {output.fallbackDirectories.slice(0, 4).map((dir) => (
                  <a
                    key={dir.url}
                    href={dir.url}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center justify-between rounded-lg border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs text-[#09090B] transition hover:border-[#09090B]"
                  >
                    <span className="truncate font-semibold">{dir.name}</span>
                    <ExternalLink className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                  </a>
                ))}
              </div>
              {output.notice && (
                <div className="mt-3 border-t border-slate-100 pt-2.5 font-mono-code text-[11px] text-slate-500">
                  {output.notice}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-xs text-slate-500">
          Choose a hub or click <strong>Use GPS</strong> + <strong>Find Verified Pharmacies</strong>{" "}
          to query Google Maps Grounding (`groundingChunks`) and display an interactive pharmacy map
          card alongside PCN/NAFDAC directories.
        </div>
      )}
    </div>
  );
}
