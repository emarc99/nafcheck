import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { Camera, Crop, FileSearch, Play, RotateCcw, StopCircle, Upload } from "lucide-react";
import samplePacksJson from "../data/sample-packs.json";
import type { PackExtraction, SamplePackSpec } from "../types/verification";

interface CropBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface ScannerViewProps {
  scanning: boolean;
  scanError: string | null;
  activeExtraction: PackExtraction;
  selectedSampleId: string | null;
  onSelectSample: (sample: SamplePackSpec) => void;
  onRunHybridScan: (payload: { base64Data: string; mimeType: "image/jpeg" | "image/png" }) => void;
  onRunManualInspect: (extraction: PackExtraction) => void;
}

const samples = samplePacksJson as SamplePackSpec[];

export function ScannerView({
  scanning,
  scanError,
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

  const [draft, setDraft] = useState<PackExtraction>(activeExtraction);

  useEffect(() => {
    setDraft(activeExtraction);
  }, [activeExtraction]);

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
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = "#94a3b8";
      ctx.font = "14px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(
        "Click a sample pack above, upload a photo, or capture via webcam",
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
      ctx.fillStyle = "rgba(15, 23, 42, 0.56)";
      ctx.fillRect(0, 0, canvas.width, cropBox.y);
      ctx.fillRect(0, cropBox.y + cropBox.h, canvas.width, canvas.height - (cropBox.y + cropBox.h));
      ctx.fillRect(0, cropBox.y, cropBox.x, cropBox.h);
      ctx.fillRect(cropBox.x + cropBox.w, cropBox.y, canvas.width - (cropBox.x + cropBox.w), cropBox.h);
      ctx.strokeStyle = "#10b981";
      ctx.lineWidth = Math.max(3, Math.round(canvas.width / 240));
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
    const useCrop = cropBox && cropBox.w > 12 && cropBox.h > 12;
    const sx = useCrop ? Math.round(cropBox!.x) : 0;
    const sy = useCrop ? Math.round(cropBox!.y) : 0;
    const sw = useCrop ? Math.round(cropBox!.w) : img.naturalWidth;
    const sh = useCrop ? Math.round(cropBox!.h) : img.naturalHeight;

    const out = document.createElement("canvas");
    out.width = sw;
    out.height = sh;
    out.getContext("2d")?.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);

    // ChromeAdapterImpl only accepts image/jpeg or image/png (never WebP)
    const dataUrl = out.toDataURL("image/jpeg", 0.92);
    const base64Data = dataUrl.split(",")[1] ?? "";
    return { base64Data, mimeType: "image/jpeg" };
  }

  function handleRunScan() {
    const exported = exportCroppedJpeg();
    if (!exported) return;
    onRunHybridScan(exported);
  }

  const badgeForVerdict = (v: SamplePackSpec["expectedVerdict"]) => {
    if (v === "REGISTRY_VERIFIED") return "bg-emerald-50 text-emerald-800 border-emerald-200";
    if (v === "CLONED_NUMBER_SUSPECTED") return "bg-red-50 text-red-800 border-red-200";
    return "bg-amber-50 text-amber-800 border-amber-200";
  };

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            1. Pack Forensics Scanner <span className="font-mono-code text-xs text-slate-500">(PREFER_ON_DEVICE)</span>
          </h2>
          <p className="mt-0.5 text-xs text-slate-600">
            Load a test pack or crop the NAFDAC / EXP stamp region. Nano emits JSON; TypeScript verifies every number &amp; active ingredient.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">
            <Upload className="h-3.5 w-3.5" />
            Upload Photo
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
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Camera className="h-3.5 w-3.5" />
              Webcam
            </button>
          ) : (
            <button
              type="button"
              onClick={stopCamera}
              className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
            >
              <StopCircle className="h-3.5 w-3.5" />
              Stop Cam
            </button>
          )}
        </div>
      </div>

      {/* Counterfeit Forensics 1-Click Sample Tray */}
      <div className="mt-4">
        <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          Counterfeit Forensics Sample Tray (Real NAFDAC Greenbook &amp; OpenFDA Numbers)
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          {samples.map((sample) => {
            const active = selectedSampleId === sample.id;
            return (
              <button
                key={sample.id}
                type="button"
                onClick={() => handleSampleClick(sample)}
                className={`flex flex-col items-start rounded-lg border p-2.5 text-left transition ${
                  active
                    ? "border-slate-900 bg-slate-50 ring-1 ring-slate-900"
                    : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/70"
                }`}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-900">{sample.title}</span>
                  <span className={`rounded border px-1.5 py-0.5 font-mono-code text-[10px] font-bold ${badgeForVerdict(sample.expectedVerdict)}`}>
                    {sample.expectedVerdict === "CLONED_NUMBER_SUSPECTED"
                      ? "CLONED NRN"
                      : sample.expectedVerdict === "REGISTRY_VERIFIED"
                        ? "VERIFIED"
                        : "EXPIRED"}
                  </span>
                </div>
                <span className="mt-1 text-[11px] text-slate-500">{sample.subtitle}</span>
              </button>
            );
          })}
        </div>
      </div>

      {cameraError && (
        <div className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
          {cameraError}
        </div>
      )}

      {cameraActive && (
        <div className="mt-4 overflow-hidden rounded-lg border border-slate-300 bg-slate-950 p-2">
          <video ref={videoRef} className="max-h-72 w-full rounded object-contain" muted playsInline />
          <div className="mt-2 flex justify-end">
            <button
              type="button"
              onClick={captureWebcamFrame}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              <Camera className="h-3.5 w-3.5" />
              Capture Frame for Cropper
            </button>
          </div>
        </div>
      )}

      {/* Interactive ROI Crop Canvas */}
      <div className="mt-4 overflow-hidden rounded-lg border border-slate-200 bg-slate-950">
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
          className="block max-h-80 w-full cursor-crosshair object-contain"
        />
      </div>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
        <span className="inline-flex items-center gap-1.5 font-mono-code text-[11px]">
          <Crop className="h-3.5 w-3.5 text-emerald-600" />
          {imageLoaded
            ? cropBox && cropBox.w > 12
              ? `ROI Crop: ${Math.round(cropBox.w)}×${Math.round(cropBox.h)} px · ${imageLabel}`
              : `Full Frame · ${imageLabel} (drag box onto stamp to crop)`
            : imageLabel}
        </span>
        {cropBox && (
          <button
            type="button"
            onClick={() => setCropBox(null)}
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 underline hover:text-slate-900"
          >
            <RotateCcw className="h-3 w-3" />
            Reset Crop
          </button>
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={handleRunScan}
          disabled={!imageLoaded || scanning}
          className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-45"
        >
          <Play className="h-3.5 w-3.5" />
          {scanning ? "Running Multimodal Extraction…" : "Run Hybrid Pack Forensics (PREFER_ON_DEVICE)"}
        </button>

        <button
          type="button"
          onClick={() => onRunManualInspect(draft)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
        >
          <FileSearch className="h-3.5 w-3.5" />
          Verify Current Fields in Code Guard
        </button>

        <button
          type="button"
          onClick={() => setManualOpen((v) => !v)}
          className="text-xs font-medium text-slate-600 underline hover:text-slate-900"
        >
          {manualOpen ? "Hide Manual Inspector" : "Edit / Test Fields Manually"}
        </button>
      </div>

      {scanError && (
        <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
          <strong>AI Extraction Notice:</strong> {scanError}{" "}
          <span className="text-amber-800">
            You can still click <strong>"Verify Current Fields in Code Guard"</strong> to test the deterministic registry &amp; forensics engine.
          </span>
        </div>
      )}

      {manualOpen && (
        <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3.5">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-bold text-slate-800">
              Manual / Reference Extraction Inspector <span className="font-mono-code text-[11px] font-normal text-slate-500">(MANUAL_INSPECTOR)</span>
            </span>
          </div>
          <div className="grid gap-2.5 sm:grid-cols-2">
            <label className="text-xs">
              <span className="font-medium text-slate-600">NAFDAC / US NDC</span>
              <input
                type="text"
                value={draft.nafdacRegNumber}
                onChange={(e) => setDraft({ ...draft, nafdacRegNumber: e.target.value })}
                className="mt-1 w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 font-mono-code text-xs"
              />
            </label>
            <label className="text-xs">
              <span className="font-medium text-slate-600">Brand Name</span>
              <input
                type="text"
                value={draft.brandName}
                onChange={(e) => setDraft({ ...draft, brandName: e.target.value })}
                className="mt-1 w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
              />
            </label>
            <label className="text-xs">
              <span className="font-medium text-slate-600">Active Ingredients (comma separated)</span>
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
                <span className="font-medium text-slate-600">MFG Date</span>
                <input
                  type="text"
                  value={draft.manufacturingDate ?? ""}
                  onChange={(e) => setDraft({ ...draft, manufacturingDate: e.target.value })}
                  className="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1.5 font-mono-code text-xs"
                />
              </label>
              <label className="text-xs">
                <span className="font-medium text-slate-600">EXP Date</span>
                <input
                  type="text"
                  value={draft.expiryDate}
                  onChange={(e) => setDraft({ ...draft, expiryDate: e.target.value })}
                  className="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1.5 font-mono-code text-xs"
                />
              </label>
            </div>
          </div>
          <div className="mt-3 flex justify-end">
            <button
              type="button"
              onClick={() => onRunManualInspect(draft)}
              className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
            >
              Apply &amp; Run Code Verification
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
