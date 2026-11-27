import { useEffect, useState } from "react";
import { ArrowLeft, ExternalLink, MapPin } from "lucide-react";
import type { PharmacySearchOutput } from "../types/verification";

interface PharmacyMapLinksProps {
  output: PharmacySearchOutput | null;
  loading: boolean;
  onFindPharmacies: (lat: number, lng: number) => void;
  onBack?: () => void;
}

const PRESET_COORDS = [
  { id: "lagos", shortLabel: "Lagos", label: "Lagos (Idumota / Ikeja)", lat: 6.4584, lng: 3.3869 },
  { id: "abuja", shortLabel: "Abuja", label: "Abuja (Central District)", lat: 9.0765, lng: 7.3986 },
  { id: "mv", shortLabel: "Mountain View", label: "Mountain View, CA (Judge desk)", lat: 37.422, lng: -122.0841 }
];

export function PharmacyMapLinks({
  output,
  loading,
  onFindPharmacies,
  onBack
}: PharmacyMapLinksProps) {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [selectedPlaceIdx, setSelectedPlaceIdx] = useState(0);
  const [geoStatus, setGeoStatus] = useState<string | null>(null);

  useEffect(() => {
    setSelectedPlaceIdx(0);
  }, [output]);

  function handleSelectCity(idx: number) {
    setSelectedIdx(idx);
    const preset = PRESET_COORDS[idx];
    onFindPharmacies(preset.lat, preset.lng);
  }

  function handleBrowserGps() {
    if (!navigator.geolocation) {
      setGeoStatus("Browser location unavailable.");
      return;
    }
    setGeoStatus("Requesting location...");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGeoStatus(`Location (${pos.coords.latitude.toFixed(3)}, ${pos.coords.longitude.toFixed(3)})`);
        onFindPharmacies(pos.coords.latitude, pos.coords.longitude);
      },
      () => {
        setGeoStatus("Location permission denied; using selected city.");
        onFindPharmacies(PRESET_COORDS[selectedIdx].lat, PRESET_COORDS[selectedIdx].lng);
      }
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
    <div className="mx-auto max-w-4xl space-y-8">
      {onBack && (
        <div>
          <button
            type="button"
            onClick={onBack}
            className="inline-flex cursor-pointer items-center gap-1.5 t-sm font-medium hover:underline"
            style={{ color: "var(--ink-muted)" }}
          >
            <ArrowLeft className="h-4 w-4" />
            Back to check pack
          </button>
        </div>
      )}

      <div className="space-y-2.5">
        <h1 className="font-display t-h1 font-normal" style={{ color: "var(--ink)" }}>
          Find a licensed pharmacy nearby
        </h1>
        <p className="max-w-[60ch] t-body" style={{ color: "var(--ink-muted)" }}>
          Optional backup when a medicine pack fails verification at a market stall.
        </p>
      </div>

      {/* Controls: 1 primary CTA + connected city segmented control */}
      <div className="flex flex-wrap items-center gap-4">
        <button
          type="button"
          onClick={handleBrowserGps}
          disabled={loading}
          className="nc-btn-primary nc-ui-shift inline-flex cursor-pointer items-center gap-2 px-4 py-2.5 t-body disabled:opacity-50"
        >
          <MapPin className="h-4 w-4" />
          {loading ? "Searching pharmacies..." : "Use my location"}
        </button>

        <div className="nc-segment t-sm" role="group" aria-label="Select city hub">
          {PRESET_COORDS.map((c, idx) => {
            const active = selectedIdx === idx;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => handleSelectCity(idx)}
                className="nc-ui-shift cursor-pointer px-3.5 py-2"
                style={{
                  backgroundColor: active ? "var(--wash)" : "transparent",
                  color: active ? "var(--ink)" : "var(--ink-muted)",
                  fontWeight: active ? 600 : 400
                }}
              >
                {c.shortLabel}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => onFindPharmacies(PRESET_COORDS[selectedIdx].lat, PRESET_COORDS[selectedIdx].lng)}
          disabled={loading}
          className="cursor-pointer t-sm font-semibold underline disabled:opacity-50"
          style={{ color: "var(--pop)" }}
        >
          Search {PRESET_COORDS[selectedIdx].shortLabel}
        </button>
      </div>

      {geoStatus && (
        <div className="t-sm" style={{ color: "var(--ink-muted)" }}>
          {geoStatus}
        </div>
      )}

      {output ? (
        <div className="space-y-6 border-t pt-6" style={{ borderColor: "var(--line)" }}>
          <div className="flex flex-wrap items-baseline justify-between gap-2 t-sm">
            <strong style={{ color: "var(--ink)" }}>{PRESET_COORDS[selectedIdx].label}</strong>
            <div
              className="inline-flex items-center gap-2 font-semibold"
              style={{ color: isCloudGrounded ? "var(--cloud)" : "var(--warn)" }}
            >
              <span
                className="inline-block h-2 w-2 rounded-full"
                style={{ backgroundColor: isCloudGrounded ? "var(--cloud)" : "var(--warn)" }}
              />
              <span>
                {isCloudGrounded
                  ? "Live map via Cloud."
                  : "Offline or free tier fallback. Zero remote map tiles loaded (0 KB)."}
              </span>
            </div>
          </div>

          {isCloudGrounded ? (
            <div
              className="overflow-hidden rounded-lg border"
              style={{ borderColor: "var(--line)", backgroundColor: "var(--surface)" }}
            >
              <div
                className="flex items-center justify-between gap-2 border-b px-4 py-2.5 t-sm"
                style={{ backgroundColor: "var(--wash)", borderColor: "var(--line)" }}
              >
                <span className="truncate font-semibold" style={{ color: "var(--ink)" }}>
                  {focused?.title ?? "Grounded pharmacy area map"}
                </span>
                {focused?.uri && (
                  <a
                    href={focused.uri}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex shrink-0 items-center gap-1 font-semibold underline"
                    style={{ color: "var(--pop)" }}
                  >
                    Open in Google Maps
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>
              <iframe
                title="Grounded Pharmacy Map"
                src={mapEmbedUrl}
                className="h-[340px] w-full border-0"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
            </div>
          ) : (
            <p className="max-w-[65ch] t-body" style={{ color: "var(--ink-muted)" }}>
              {output.notice ??
                "Maps embed is skipped offline so zero remote map tiles leave this device. Use the official licensing portals below."}
            </p>
          )}

          {output.summary && (
            <p className="max-w-[65ch] whitespace-pre-line t-body" style={{ color: "var(--ink)" }}>
              {output.summary}
            </p>
          )}

          {output.mapChunks.length > 0 && (
            <div className="space-y-2">
              <div className="t-sm font-semibold" style={{ color: "var(--ink-muted)" }}>
                Grounded pharmacies ({Math.min(5, output.mapChunks.length)})
              </div>
              <div className="divide-y border-y" style={{ borderColor: "var(--line)" }}>
                {output.mapChunks.slice(0, 5).map((chunk, i) => {
                  const selected = i === selectedPlaceIdx;
                  return (
                    <div
                      key={`${chunk.placeId ?? chunk.uri}-${i}`}
                      className="flex items-center justify-between gap-3 py-3 t-body"
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedPlaceIdx(i)}
                        className="cursor-pointer text-left font-semibold hover:underline"
                        style={{ color: selected ? "var(--pop)" : "var(--ink)" }}
                      >
                        {chunk.title}
                      </button>
                      <a
                        href={chunk.uri}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex shrink-0 items-center gap-1 t-sm font-semibold underline"
                        style={{ color: "var(--pop)" }}
                      >
                        Directions
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="space-y-2">
            <div className="t-sm font-semibold" style={{ color: "var(--ink-muted)" }}>
              Official regulatory directories
            </div>
            <div className="divide-y border-y" style={{ borderColor: "var(--line)" }}>
              {output.fallbackDirectories.slice(0, 4).map((dir) => (
                <a
                  key={dir.url}
                  href={dir.url}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-between py-3 t-body font-medium hover:underline"
                  style={{ color: "var(--pop)" }}
                >
                  <span className="truncate">{dir.name}</span>
                  <ExternalLink className="h-4 w-4 shrink-0" />
                </a>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div
          className="border-t pt-6 t-body"
          style={{ borderColor: "var(--line)", color: "var(--ink-muted)" }}
        >
          Choose a city above or tap <strong style={{ color: "var(--ink)" }}>Use my location</strong> to
          check licensed pharmacies and official PCN or NAFDAC directories.
        </div>
      )}
    </div>
  );
}
