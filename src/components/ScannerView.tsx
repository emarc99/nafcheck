import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { Camera, Crop, FileSearch, Play, RotateCcw, StopCircle, Upload } from "lucide-react";
import samplePacksJson from "../data/sample-packs.json";
import type { PackExtraction, RoutingMode, SamplePackSpec } from "../types/verification";

interface CropBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface ScannerViewProps {
  scanning: boolean;
  scanError: string | null;
  routingMode: RoutingMode;
  activeExtraction: PackExtraction;
  selectedSampleId: string | null;
  onSelectSample: (sample: SamplePackSpec) => void;
  onRunHybridScan: (payload: { base64Data: string; mimeType: "image/jpeg" | "image/png" }) => void;
  onRunManualInspect: (extraction: PackExtraction) => void;
}

const samples = samplePacksJson as SamplePackSpec[];
const MAX_FULL_FRAME_DIM = 768;

export function ScannerView({
  scanning,
  scanError,
  routingMode,
  activeExtraction,
  selectedSampleId,
  onSelectSample,
  onRunHybridScan,
  onRunManualInspect
}: ScannerViewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);

  const [imageLabel, setImageLabel] = useState<string>("No pack image loaded yet");
  const [imageLoaded, setImageLoaded] = useState(false);
  const [cropBox, setCropBox] = useState<CropBox | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState<{ x: number; y: number } | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [manualOpen, setManualOpen] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);

  const [draft, setDraft] = useState<PackExtraction>(activeExtraction);

  useEffect(() => {
    setDraft(activeExtraction);
  }, [activeExtraction]);

  useEffect(() => {
    if (!scanning) {
      setElapsedMs(0);
      return;
    }
    const start = performance.now();
    const timer = window.setInterval(() => {
      setElapsedMs(Math.round(performance.now() - start));
    }, 100);
    return () => window.clearInterval(timer);
  }, [scanning]);

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  function drawCanvas() {
    const canvas = canvasRef.current;
    const img = imageRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    if (!img) {
      canvas.width = 640;
      canvas.height = 360;
      ctx.fillStyle = "#09090B";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = "#94A3B8";
      ctx.font = "14px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(
        "Select a sample pack below, upload a photo, or capture via webcam",
        canvas.width / 2,
        canvas.height / 2
      );
      return;
    }

    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    ctx.drawImage(img, 0, 0);

    if (cropBox && cropBox.w > 12 && cropBox.h > 12) {
      ctx.save();
      ctx.fillStyle = "rgba(9, 9, 11, 0.58)";
      ctx.fillRect(0, 0, canvas.width, cropBox.y);
      ctx.fillRect(0, cropBox.y + cropBox.h, canvas.width, canvas.height - (cropBox.y + cropBox.h));
      ctx.fillRect(0, cropBox.y, cropBox.x, cropBox.h);
      ctx.fillRect(cropBox.x + cropBox.w, cropBox.y, canvas.width - (cropBox.x + cropBox.w), cropBox.h);
      ctx.strokeStyle = "#00E676";
      ctx.lineWidth = Math.max(4, Math.round(canvas.width / 220));
      ctx.strokeRect(cropBox.x, cropBox.y, cropBox.w, cropBox.h);
      ctx.restore();
    }
  }

  useEffect(() => {
    drawCanvas();
  }, [cropBox, imageLoaded]);

  function loadImageUrl(url: string, label: string, revokeAfter = false) {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      imageRef.current = img;
      setCropBox(null);
      setImageLoaded(true);
      setImageLabel(`${label} (${img.naturalWidth}×${img.naturalHeight})`);
      drawCanvas();
      if (revokeAfter) URL.revokeObjectURL(url);
    };
    img.src = url;
  }

  // Keep canvas synced when a sample pack is preselected via Landing CTA
  useEffect(() => {
    if (!selectedSampleId) return;
    const found = samples.find((s) => s.id === selectedSampleId);
    if (found && !imageLabel.includes(found.title)) {
      loadImageUrl(found.imagePath, found.title, false);
    }
  }, [selectedSampleId]);

  function handleSampleClick(sample: SamplePackSpec) {
    stopCamera();
    loadImageUrl(sample.imagePath, sample.title, false);
    onSelectSample(sample);
  }

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    stopCamera();
    const url = URL.createObjectURL(file);
    loadImageUrl(url, file.name, true);
  }

  async function startCamera() {
    setCameraError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError("Webcam capture is not supported in this browser context.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 720 } }
      });
      streamRef.current = stream;
      setCameraActive(true);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
    } catch (err) {
      setCameraError(err instanceof Error ? err.message : "Could not access camera.");
    }
  }

  function stopCamera() {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCameraActive(false);
  }

  function captureWebcamFrame() {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const temp = document.createElement("canvas");
    temp.width = video.videoWidth;
    temp.height = video.videoHeight;
    temp.getContext("2d")?.drawImage(video, 0, 0);
    const dataUrl = temp.toDataURL("image/jpeg", 0.92);
    stopCamera();
    loadImageUrl(dataUrl, "Webcam Capture", false);
  }

  function toCanvasCoords(clientX: number, clientY: number) {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: Math.max(0, Math.min(canvas.width, (clientX - rect.left) * scaleX)),
      y: Math.max(0, Math.min(canvas.height, (clientY - rect.top) * scaleY))
    };
  }

  function exportCroppedJpeg(): { base64Data: string; mimeType: "image/jpeg" } | null {
    const img = imageRef.current;
    if (!img) return null;
    const useCrop = Boolean(cropBox && cropBox.w > 12 && cropBox.h > 12);
    const sx = useCrop ? Math.round(cropBox!.x) : 0;
    const sy = useCrop ? Math.round(cropBox!.y) : 0;
    const sw = useCrop ? Math.round(cropBox!.w) : img.naturalWidth;
    const sh = useCrop ? Math.round(cropBox!.h) : img.naturalHeight;

    // Auto-scale uncropped full frames to max 768px to speed up local Nano vision tokens;
    // preserve tight user ROI crop pixels untouched for crisp 5-6pt expiry/NRN text.
    let targetW = sw;
    let targetH = sh;
    if (!useCrop && Math.max(sw, sh) > MAX_FULL_FRAME_DIM) {
      const ratio = MAX_FULL_FRAME_DIM / Math.max(sw, sh);
      targetW = Math.round(sw * ratio);
      targetH = Math.round(sh * ratio);
    }

    const out = document.createElement("canvas");
    out.width = targetW;
    out.height = targetH;
    out.getContext("2d")?.drawImage(img, sx, sy, sw, sh, 0, 0, targetW, targetH);

    // ChromeAdapterImpl only accepts image/jpeg or image/png
    const dataUrl = out.toDataURL("image/jpeg", 0.88);
    const base64Data = dataUrl.split(",")[1] ?? "";
    return { base64Data, mimeType: "image/jpeg" };
  }

  function handleRunScan() {
    const exported = exportCroppedJpeg();
    if (!exported) return;
    onRunHybridScan(exported);
  }

  const scanButtonLabel = (() => {
    if (!scanning) {
      return routingMode === "cloud"
        ? "Run Pack Scan (Force Cloud Fallback)"
        : routingMode === "blackout"
          ? "Run Pack Scan (Blackout · ONLY_ON_DEVICE)"
          : "Run Hybrid Pack Scan (PREFER_ON_DEVICE)";
    }
    const secs = (elapsedMs / 1000).toFixed(1);
    return routingMode === "cloud"
      ? `Scanning in Cloud… ${secs}s`
      : `Scanning On-Device… ${secs}s · 0 KB sent`;
  })();

  return (
    <section id="step-scanner" className="rounded-xl border-[1.5px] border-[#09090B] bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-extrabold uppercase tracking-wider text-[#09090B]">
            01 · Optical Pack Scanner
          </h2>
          <p className="text-xs text-slate-600">
            Drag to crop tiny NAFDAC/EXP stamps, or scan full frame (auto-scaled 768px JPG).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#09090B] bg-white px-2.5 py-1.5 text-xs font-bold text-[#09090B] hover:bg-slate-100">
            <Upload className="h-3.5 w-3.5" />
            Upload
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={handleFileChange}
            />
          </label>

          {!cameraActive ? (
            <button
              type="button"
              onClick={startCamera}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#09090B] bg-white px-2.5 py-1.5 text-xs font-bold text-[#09090B] hover:bg-slate-100"
            >
              <Camera className="h-3.5 w-3.5" />
              Webcam
            </button>
          ) : (
            <button
              type="button"
              onClick={stopCamera}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E60023] bg-red-50 px-2.5 py-1.5 text-xs font-bold text-[#E60023]"
            >
              <StopCircle className="h-3.5 w-3.5" />
              Stop
            </button>
          )}
        </div>
      </div>

      {cameraError && (
        <div className="mt-3 rounded-lg border border-[#E60023] bg-red-50 px-3 py-2 text-xs text-red-900">
          {cameraError}
        </div>
      )}

      {cameraActive && (
        <div className="mt-3 overflow-hidden rounded-lg border border-[#09090B] bg-[#09090B] p-2">
          <video ref={videoRef} className="max-h-60 w-full rounded object-contain" muted playsInline />
          <div className="mt-2 flex justify-end">
            <button
              type="button"
              onClick={captureWebcamFrame}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#00B85C] px-3 py-1.5 text-xs font-bold text-white"
            >
              <Camera className="h-3.5 w-3.5" />
              Capture Frame
            </button>
          </div>
        </div>
      )}

      {/* Inspection Canvas */}
      <div className="mt-3 overflow-hidden rounded-lg border border-[#09090B] bg-[#09090B]">
        <canvas
          ref={canvasRef}
          onMouseDown={(e) => {
            if (!imageLoaded) return;
            const pt = toCanvasCoords(e.clientX, e.clientY);
            setIsDragging(true);
            setDragStart(pt);
            setCropBox({ x: pt.x, y: pt.y, w: 0, h: 0 });
          }}
          onMouseMove={(e) => {
            if (!isDragging || !dragStart) return;
            const pt = toCanvasCoords(e.clientX, e.clientY);
            setCropBox({
              x: Math.min(dragStart.x, pt.x),
              y: Math.min(dragStart.y, pt.y),
              w: Math.abs(pt.x - dragStart.x),
              h: Math.abs(pt.y - dragStart.y)
            });
          }}
          onMouseUp={() => setIsDragging(false)}
          onMouseLeave={() => setIsDragging(false)}
          className="block max-h-64 w-full cursor-crosshair object-contain"
        />
      </div>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
        <span className="inline-flex items-center gap-1.5 font-mono-code text-xs">
          <Crop className="h-3.5 w-3.5 text-[#00B85C]" />
          {imageLoaded
            ? cropBox && cropBox.w > 12
              ? `ROI Crop: ${Math.round(cropBox.w)}×${Math.round(cropBox.h)} px`
              : `Full Frame (auto-scaled ≤768px) · ${imageLabel}`
            : imageLabel}
        </span>
        {cropBox && (
          <button
            type="button"
            onClick={() => setCropBox(null)}
            className="inline-flex items-center gap-1 text-xs font-bold text-[#09090B] underline"
          >
            <RotateCcw className="h-3 w-3" /> Reset Crop
          </button>
        )}
      </div>

      {/* 4 Compact Sample Chips */}
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {samples.map((sample) => {
          const active = selectedSampleId === sample.id;
          const dotCls =
            sample.expectedVerdict === "CLONED_NUMBER_SUSPECTED"
              ? "bg-[#E60023]"
              : sample.expectedVerdict === "REGISTRY_VERIFIED"
                ? "bg-[#00B85C]"
                : "bg-amber-500";
          const shortTag =
            sample.expectedVerdict === "CLONED_NUMBER_SUSPECTED"
              ? "CLONED"
              : sample.expectedVerdict === "REGISTRY_VERIFIED"
                ? "VERIFIED"
                : "EXPIRED";
          return (
            <button
              key={sample.id}
              type="button"
              onClick={() => handleSampleClick(sample)}
              className={`rounded-lg border p-2 text-left transition ${
                active
                  ? "border-[#0038FF] bg-blue-50/70 ring-1 ring-[#0038FF]"
                  : "border-slate-300 bg-white hover:border-[#09090B]"
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className={`inline-block h-2 w-2 rounded-full ${dotCls}`} />
                <span className="font-mono-code text-xs font-bold text-[#09090B]">{shortTag}</span>
              </div>
              <div className="mt-1 truncate font-mono-code text-xs text-slate-600">
                {sample.referenceExtraction.nafdacRegNumber}
              </div>
            </button>
          );
        })}
      </div>

      {/* Primary Action Strip */}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handleRunScan}
          disabled={!imageLoaded || scanning}
          className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-[#0038FF] px-4 py-2.5 text-xs font-extrabold text-white transition hover:bg-[#0029CC] disabled:opacity-45"
        >
          <Play className="h-3.5 w-3.5" />
          {scanButtonLabel}
        </button>

        <button
          type="button"
          onClick={() => onRunManualInspect(draft)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#09090B] bg-white px-3 py-2.5 text-xs font-bold text-[#09090B] hover:bg-slate-100"
        >
          <FileSearch className="h-3.5 w-3.5" />
          Verify Fields
        </button>

        <button
          type="button"
          onClick={() => setManualOpen((v) => !v)}
          className="text-xs font-bold text-slate-600 underline hover:text-[#09090B]"
        >
          {manualOpen ? "Hide Fields" : "Edit Fields"}
        </button>
      </div>

      {scanError && (
        <div className="mt-3 rounded-lg border border-amber-400 bg-amber-50 px-3 py-2 text-xs text-amber-950">
          <strong>Extraction Notice:</strong> {scanError}{" "}
          <span className="text-amber-900">Use <strong>Verify Fields</strong> to run the Code Guard directly.</span>
        </div>
      )}

      {manualOpen && (
        <div className="mt-3 rounded-lg border border-slate-300 bg-[#F8FAFC] p-3">
          <div className="mb-2 text-xs font-bold text-[#09090B]">
            Manual / Reference Inspector <span className="font-mono-code font-normal text-slate-500">(MANUAL_INSPECTOR)</span>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <label className="text-xs">
              <span className="font-semibold text-slate-600">NAFDAC / US NDC</span>
              <input
                type="text"
                value={draft.nafdacRegNumber}
                onChange={(e) => setDraft({ ...draft, nafdacRegNumber: e.target.value })}
                className="mt-1 w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 font-mono-code text-xs"
              />
            </label>
            <label className="text-xs">
              <span className="font-semibold text-slate-600">Brand Name</span>
              <input
                type="text"
                value={draft.brandName}
                onChange={(e) => setDraft({ ...draft, brandName: e.target.value })}
                className="mt-1 w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
              />
            </label>
            <label className="text-xs">
              <span className="font-semibold text-slate-600">Active Ingredients (comma-separated)</span>
              <input
                type="text"
                value={draft.genericIngredients.join(", ")}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    genericIngredients: e.target.value
                      .split(",")
                      .map((s) => s.trim())
                      .filter(Boolean)
                  })
                }
                className="mt-1 w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
              />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="text-xs">
                <span className="font-semibold text-slate-600">MFG</span>
                <input
                  type="text"
                  value={draft.manufacturingDate ?? ""}
                  onChange={(e) => setDraft({ ...draft, manufacturingDate: e.target.value })}
                  className="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1.5 font-mono-code text-xs"
                />
              </label>
              <label className="text-xs">
                <span className="font-semibold text-slate-600">EXP</span>
                <input
                  type="text"
                  value={draft.expiryDate}
                  onChange={(e) => setDraft({ ...draft, expiryDate: e.target.value })}
                  className="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1.5 font-mono-code text-xs"
                />
              </label>
            </div>
          </div>
          <div className="mt-2.5 flex justify-end">
            <button
              type="button"
              onClick={() => onRunManualInspect(draft)}
              className="rounded-lg bg-[#09090B] px-3 py-1.5 text-xs font-bold text-white"
            >
              Run Code Verification
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
