import { useEffect, useRef, useState, type ChangeEvent } from "react";
import {
  ArrowRight,
  Camera,
  CheckCircle2,
  Crop,
  FileSearch,
  Play,
  RotateCcw,
  RotateCw,
  StopCircle,
  Sun,
  Upload,
  X
} from "lucide-react";
import realPacksJson from "../data/real-packs.json";
import samplePacksJson from "../data/sample-packs.json";
import { formatVerdictLabel } from "../guard/verdict-labels";
import type {
  CounterBasketItem,
  PackExtraction,
  ProvenVerificationReport,
  RoutingMode,
  SamplePackSpec,
  ScanImageInput
} from "../types/verification";
import { CounterBasketPanel } from "./CounterBasketPanel";

interface CropBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

type RotationDeg = 0 | 90 | 180 | 270;
type LibraryTab = "blisters" | "cartons" | "demos";

interface PanelSlot {
  img: HTMLImageElement | null;
  label: string;
  rotation: RotationDeg;
  cropBox: CropBox | null;
}

const EMPTY_SLOT: PanelSlot = {
  img: null,
  label: "",
  rotation: 0,
  cropBox: null
};

const SLOT_TITLES: [string, string] = ["Side 1: Front / NAFDAC", "Side 2: Back / Stamp"];

interface ScannerViewProps {
  scanning: boolean;
  scanError: string | null;
  routingMode: RoutingMode;
  activeExtraction: PackExtraction;
  report: ProvenVerificationReport | null;
  selectedSampleId: string | null;
  basketItems: CounterBasketItem[];
  activeBasketItemId?: string | null;
  marketLocation: string;
  onSelectSample: (sample: SamplePackSpec) => void;
  onRunHybridScan: (payload: { images: ScanImageInput[] }) => void;
  onRunManualInspect: (extraction: PackExtraction) => void;
  onOpenVerdict: () => void;
  onSelectBasketItem: (item: CounterBasketItem) => void;
  onRemoveBasketItem: (id: string) => void;
  onClearBasket: () => void;
  onLoadPharmacyCounterDemo: () => void;
}

const samples = samplePacksJson as SamplePackSpec[];
const realPacks = realPacksJson as SamplePackSpec[];
const realBlisters = realPacks.filter((p) => Boolean(p.lightingVariants));
const realCartons = realPacks.filter((p) => !p.lightingVariants);
const ALL_PACKS: SamplePackSpec[] = [...samples, ...realPacks];

function getLibraryTabForSample(id: string | null): LibraryTab {
  const found = ALL_PACKS.find((s) => s.id === id);
  if (!found) return "demos";
  if (found.lightingVariants) return "blisters";
  if (found.isRealPhoto) return "cartons";
  return "demos";
}

function getOrientedSize(img: HTMLImageElement, rotation: RotationDeg) {
  const swap = rotation === 90 || rotation === 270;
  return {
    width: swap ? img.naturalHeight : img.naturalWidth,
    height: swap ? img.naturalWidth : img.naturalHeight
  };
}

function drawOrientedImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  rotation: RotationDeg,
  orientedW: number,
  orientedH: number
) {
  ctx.save();
  ctx.translate(orientedW / 2, orientedH / 2);
  ctx.rotate((rotation * Math.PI) / 180);
  ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
  ctx.restore();
}

export function ScannerView({
  scanning,
  scanError,
  routingMode,
  activeExtraction,
  report,
  selectedSampleId,
  basketItems,
  activeBasketItemId,
  marketLocation,
  onSelectSample,
  onRunHybridScan,
  onRunManualInspect,
  onOpenVerdict,
  onSelectBasketItem,
  onRemoveBasketItem,
  onClearBasket,
  onLoadPharmacyCounterDemo
}: ScannerViewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const syncedSampleIdRef = useRef<string | null>(null);

  const [slots, setSlots] = useState<[PanelSlot, PanelSlot]>([EMPTY_SLOT, EMPTY_SLOT]);
  const [activeSlot, setActiveSlot] = useState<0 | 1>(0);
  const [lightingCondition, setLightingCondition] = useState<"shade" | "sunlight">("shade");
  const [libraryTab, setLibraryTab] = useState<LibraryTab>(() =>
    getLibraryTabForSample(selectedSampleId)
  );
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState<{ x: number; y: number } | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [manualOpen, setManualOpen] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);

  const [draft, setDraft] = useState<PackExtraction>(activeExtraction);

  const currentSlot = slots[activeSlot];
  const activePackSpec = ALL_PACKS.find((s) => s.id === selectedSampleId) ?? null;
  const loadedCount = Number(Boolean(slots[0].img)) + Number(Boolean(slots[1].img));
  const anyImageLoaded = loadedCount > 0;
  const maxFullFrameDim = loadedCount > 1 ? 640 : 768;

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

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const slot = slots[activeSlot];
    const img = slot.img;
    if (!img) {
      canvas.width = 640;
      canvas.height = 360;
      ctx.fillStyle = "#09090B";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = "#94A3B8";
      ctx.font = "14px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(
        activeSlot === 0
          ? "Pick a pack from the library, upload Side 1 (Front/NAFDAC), or capture via webcam"
          : "Optional Side 2: Upload Back/Stamp face to merge EXP & Batch in one scan",
        canvas.width / 2,
        canvas.height / 2
      );
      return;
    }

    const { width: orientedW, height: orientedH } = getOrientedSize(img, slot.rotation);
    canvas.width = orientedW;
    canvas.height = orientedH;
    drawOrientedImage(ctx, img, slot.rotation, orientedW, orientedH);

    if (slot.cropBox && slot.cropBox.w > 12 && slot.cropBox.h > 12) {
      ctx.save();
      ctx.fillStyle = "rgba(9, 9, 11, 0.58)";
      ctx.fillRect(0, 0, canvas.width, slot.cropBox.y);
      ctx.fillRect(
        0,
        slot.cropBox.y + slot.cropBox.h,
        canvas.width,
        canvas.height - (slot.cropBox.y + slot.cropBox.h)
      );
      ctx.fillRect(0, slot.cropBox.y, slot.cropBox.x, slot.cropBox.h);
      ctx.fillRect(
        slot.cropBox.x + slot.cropBox.w,
        slot.cropBox.y,
        canvas.width - (slot.cropBox.x + slot.cropBox.w),
        slot.cropBox.h
      );
      ctx.strokeStyle = "#00E676";
      ctx.lineWidth = Math.max(4, Math.round(canvas.width / 220));
      ctx.strokeRect(slot.cropBox.x, slot.cropBox.y, slot.cropBox.w, slot.cropBox.h);
      ctx.restore();
    }
  }, [slots, activeSlot]);

  function loadSlotImageUrl(slotIndex: 0 | 1, url: string, label: string, revokeAfter = false) {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      setSlots((prev) => {
        const next: [PanelSlot, PanelSlot] = [prev[0], prev[1]];
        next[slotIndex] = {
          img,
          label: `${label} (${img.naturalWidth}×${img.naturalHeight})`,
          rotation: 0,
          cropBox: null
        };
        return next;
      });
      if (revokeAfter) URL.revokeObjectURL(url);
    };
    img.src = url;
  }

  function clearSlot(slotIndex: 0 | 1) {
    setSlots((prev) => {
      const next: [PanelSlot, PanelSlot] = [prev[0], prev[1]];
      next[slotIndex] = EMPTY_SLOT;
      return next;
    });
  }

  function loadSampleIntoSlots(sample: SamplePackSpec) {
    syncedSampleIdRef.current = sample.id;
    setActiveSlot(0);
    setLightingCondition("shade");
    const initialPath = sample.lightingVariants ? sample.lightingVariants.shade : sample.imagePath;
    loadSlotImageUrl(
      0,
      initialPath,
      sample.lightingVariants ? `${sample.title} · Diffused Shade` : `${sample.title} · Side 1`,
      false
    );
    if (sample.secondaryImagePath) {
      loadSlotImageUrl(1, sample.secondaryImagePath, `${sample.title} · Side 2`, false);
    } else {
      clearSlot(1);
    }

    if (sample.lightingVariants) {
      setLibraryTab("blisters");
    } else if (sample.isRealPhoto) {
      setLibraryTab("cartons");
    } else {
      setLibraryTab("demos");
    }
  }

  function handleSwitchLighting(mode: "shade" | "sunlight") {
    if (!activePackSpec?.lightingVariants) return;
    stopCamera();
    setLightingCondition(mode);
    setActiveSlot(0);
    loadSlotImageUrl(
      0,
      activePackSpec.lightingVariants[mode],
      `${activePackSpec.title} · ${mode === "sunlight" ? "Direct Sunlight" : "Diffused Shade"}`,
      false
    );
  }

  // Keep canvas synced when a sample pack was selected elsewhere (e.g. Landing CTA)
  useEffect(() => {
    if (!selectedSampleId || syncedSampleIdRef.current === selectedSampleId) return;
    const found = ALL_PACKS.find((s) => s.id === selectedSampleId);
    if (found) {
      loadSampleIntoSlots(found);
    }
  }, [selectedSampleId]);

  function handleSampleClick(sample: SamplePackSpec) {
    stopCamera();
    loadSampleIntoSlots(sample);
    onSelectSample(sample);
  }

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    stopCamera();
    const url = URL.createObjectURL(file);
    loadSlotImageUrl(activeSlot, url, file.name, true);
  }

  function rotateActiveSlot() {
    setSlots((prev) => {
      const slot = prev[activeSlot];
      if (!slot.img) return prev;
      const next: [PanelSlot, PanelSlot] = [prev[0], prev[1]];
      next[activeSlot] = {
        ...slot,
        rotation: ((slot.rotation + 90) % 360) as RotationDeg,
        cropBox: null
      };
      return next;
    });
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
    loadSlotImageUrl(activeSlot, dataUrl, `Webcam Capture · Side ${activeSlot + 1}`, false);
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

  function exportSlotJpeg(slot: PanelSlot, slotLabel: string, maxFullDim: number): ScanImageInput | null {
    const img = slot.img;
    if (!img) return null;

    const { width: orientedW, height: orientedH } = getOrientedSize(img, slot.rotation);
    const orientedCanvas = document.createElement("canvas");
    orientedCanvas.width = orientedW;
    orientedCanvas.height = orientedH;
    const orientedCtx = orientedCanvas.getContext("2d");
    if (!orientedCtx) return null;
    drawOrientedImage(orientedCtx, img, slot.rotation, orientedW, orientedH);

    const useCrop = Boolean(slot.cropBox && slot.cropBox.w > 12 && slot.cropBox.h > 12);
    const sx = useCrop ? Math.round(slot.cropBox!.x) : 0;
    const sy = useCrop ? Math.round(slot.cropBox!.y) : 0;
    const sw = useCrop ? Math.round(slot.cropBox!.w) : orientedW;
    const sh = useCrop ? Math.round(slot.cropBox!.h) : orientedH;

    let targetW = sw;
    let targetH = sh;
    if (!useCrop && Math.max(sw, sh) > maxFullDim) {
      const ratio = maxFullDim / Math.max(sw, sh);
      targetW = Math.round(sw * ratio);
      targetH = Math.round(sh * ratio);
    }

    const out = document.createElement("canvas");
    out.width = targetW;
    out.height = targetH;
    out.getContext("2d")?.drawImage(orientedCanvas, sx, sy, sw, sh, 0, 0, targetW, targetH);

    const dataUrl = out.toDataURL("image/jpeg", 0.88);
    const base64Data = dataUrl.split(",")[1] ?? "";
    return { base64Data, mimeType: "image/jpeg", label: slotLabel };
  }

  function handleRunScan() {
    const images: ScanImageInput[] = [];
    for (let i = 0; i < 2; i += 1) {
      const exported = exportSlotJpeg(slots[i], SLOT_TITLES[i], maxFullFrameDim);
      if (exported) images.push(exported);
    }
    if (images.length === 0) return;
    onRunHybridScan({ images });
  }

  const scanButtonLabel = (() => {
    const sideSuffix = loadedCount > 1 ? ` · ${loadedCount} Sides` : "";
    if (!scanning) {
      return routingMode === "cloud"
        ? `Run Pack Scan (Force Cloud${sideSuffix})`
        : routingMode === "blackout"
          ? `Run Pack Scan (Blackout 0 KB${sideSuffix})`
          : `Run Hybrid Scan (PREFER_ON_DEVICE${sideSuffix})`;
    }
    const secs = (elapsedMs / 1000).toFixed(1);
    return routingMode === "cloud"
      ? `Scanning in Cloud… ${secs}s`
      : `Scanning On-Device… ${secs}s · 0 KB sent`;
  })();

  const activeTabItems =
    libraryTab === "blisters"
      ? realBlisters
      : libraryTab === "cartons"
        ? realCartons
        : samples;

  const previewBadgeCls =
    report?.verdict === "CLONED_NUMBER_SUSPECTED"
      ? "bg-[#E60023] text-white"
      : report?.verdict === "REGISTRY_VERIFIED"
        ? "bg-[#00B85C] text-white"
        : "bg-amber-600 text-white";

  return (
    <div className="grid items-start gap-6 lg:grid-cols-12">
      {/* Left 7 Columns: Optical Pack Scanner Workstation */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-[#09090B]">
              Optical Inspection Stage
            </h2>
            <p className="mt-0.5 text-xs text-slate-600">
              Scan 1 or 2 sides, rotate upright, or drag tight around tiny NAFDAC/EXP stamps.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-[#09090B] transition hover:border-[#09090B] hover:bg-slate-50">
              <Upload className="h-3.5 w-3.5" />
              Upload
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={handleFileChange}
              />
            </label>

            <button
              type="button"
              onClick={rotateActiveSlot}
              disabled={!currentSlot.img}
              title="Rotate current panel 90° clockwise"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-[#09090B] transition hover:border-[#09090B] hover:bg-slate-50 disabled:opacity-40"
            >
              <RotateCw className="h-3.5 w-3.5" />
              Rotate 90°
            </button>

            {!cameraActive ? (
              <button
                type="button"
                onClick={startCamera}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-[#09090B] transition hover:border-[#09090B] hover:bg-slate-50"
              >
                <Camera className="h-3.5 w-3.5" />
                Webcam
              </button>
            ) : (
              <button
                type="button"
                onClick={stopCamera}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E60023] bg-red-50 px-3 py-1.5 text-xs font-bold text-[#E60023]"
              >
                <StopCircle className="h-3.5 w-3.5" />
                Stop Camera
              </button>
            )}
          </div>
        </div>

        {cameraError && (
          <div className="mt-3 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-900">
            {cameraError}
          </div>
        )}

        {cameraActive && (
          <div className="mt-3 overflow-hidden rounded-lg border border-slate-300 bg-[#09090B] p-2">
            <video ref={videoRef} className="max-h-72 w-full rounded object-contain" muted playsInline />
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

        {/* Foil Lighting Switcher (Diffused Shade vs Direct Sunlight Glare) */}
        {activePackSpec?.lightingVariants && (
          <div className="mt-3 rounded-lg border border-slate-200 bg-[#F8FAFC] p-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#09090B]">
                <Sun className="h-3.5 w-3.5 text-amber-500" />
                Foil Lighting Condition
              </span>
              <div className="inline-flex overflow-hidden rounded-lg border border-slate-300 bg-white p-0.5 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => handleSwitchLighting("shade")}
                  className={`rounded-md px-2.5 py-1 transition ${
                    lightingCondition === "shade"
                      ? "bg-[#09090B] text-white"
                      : "text-slate-700 hover:text-[#09090B]"
                  }`}
                >
                  Diffused Shade
                </button>
                <button
                  type="button"
                  onClick={() => handleSwitchLighting("sunlight")}
                  className={`rounded-md px-2.5 py-1 transition ${
                    lightingCondition === "sunlight"
                      ? "bg-amber-500 text-white"
                      : "text-slate-700 hover:text-[#09090B]"
                  }`}
                >
                  Direct Sunlight (Glare)
                </button>
              </div>
            </div>
            {lightingCondition === "sunlight" && (
              <div className="mt-2 rounded border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs text-amber-950">
                Direct sunlight creates specular foil glare — compare with Diffused Shade or drag a tight crop box around NAFDAC Reg No.
              </div>
            )}
          </div>
        )}

        {/* Compact Multi-Side Panel Tabs */}
        <div className="mt-3 grid grid-cols-2 gap-2">
          {([0, 1] as const).map((idx) => {
            const isActive = activeSlot === idx;
            const loaded = Boolean(slots[idx].img);
            return (
              <div
                key={idx}
                className={`flex items-center justify-between rounded-lg border px-3 py-2 text-xs font-bold transition ${
                  isActive
                    ? "border-[#0038FF] bg-blue-50/70 text-[#09090B]"
                    : "border-slate-200 bg-[#F8FAFC] text-slate-600 hover:border-slate-300"
                }`}
              >
                <button
                  type="button"
                  onClick={() => setActiveSlot(idx)}
                  className="flex flex-1 items-center gap-2 text-left"
                >
                  <span
                    className={`inline-block h-2 w-2 shrink-0 rounded-full ${
                      loaded ? "bg-[#00B85C]" : "bg-slate-300"
                    }`}
                  />
                  <span className="truncate">{SLOT_TITLES[idx]}</span>
                </button>
                {idx === 1 && loaded && (
                  <button
                    type="button"
                    onClick={() => {
                      clearSlot(1);
                      setActiveSlot(0);
                    }}
                    title="Remove Side 2 photo"
                    className="ml-1 rounded p-0.5 text-slate-400 hover:bg-slate-200 hover:text-[#09090B]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* Inspection Canvas */}
        <div className="mt-2.5 overflow-hidden rounded-lg border border-slate-300 bg-[#09090B]">
          <canvas
            ref={canvasRef}
            onMouseDown={(e) => {
              if (!currentSlot.img) return;
              const pt = toCanvasCoords(e.clientX, e.clientY);
              setIsDragging(true);
              setDragStart(pt);
              setSlots((prev) => {
                const next: [PanelSlot, PanelSlot] = [prev[0], prev[1]];
                next[activeSlot] = { ...prev[activeSlot], cropBox: { x: pt.x, y: pt.y, w: 0, h: 0 } };
                return next;
              });
            }}
            onMouseMove={(e) => {
              if (!isDragging || !dragStart) return;
              const pt = toCanvasCoords(e.clientX, e.clientY);
              const nextCrop: CropBox = {
                x: Math.min(dragStart.x, pt.x),
                y: Math.min(dragStart.y, pt.y),
                w: Math.abs(pt.x - dragStart.x),
                h: Math.abs(pt.y - dragStart.y)
              };
              setSlots((prev) => {
                const next: [PanelSlot, PanelSlot] = [prev[0], prev[1]];
                next[activeSlot] = { ...prev[activeSlot], cropBox: nextCrop };
                return next;
              });
            }}
            onMouseUp={() => setIsDragging(false)}
            onMouseLeave={() => setIsDragging(false)}
            className="block max-h-[380px] w-full cursor-crosshair object-contain"
          />
        </div>

        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5 font-mono-code text-xs">
            <Crop className="h-3.5 w-3.5 text-[#00B85C]" />
            {currentSlot.img
              ? currentSlot.cropBox && currentSlot.cropBox.w > 12
                ? `ROI Crop: ${Math.round(currentSlot.cropBox.w)}×${Math.round(currentSlot.cropBox.h)} px`
                : `${loadedCount > 1 ? "2 sides queued · " : ""}Full Frame ≤${maxFullFrameDim}px · ${currentSlot.label}`
              : loadedCount > 0
                ? `Side ${activeSlot + 1} empty · ${loadedCount} side loaded`
                : "No pack image loaded yet"}
          </span>
          {currentSlot.cropBox && (
            <button
              type="button"
              onClick={() =>
                setSlots((prev) => {
                  const next: [PanelSlot, PanelSlot] = [prev[0], prev[1]];
                  next[activeSlot] = { ...prev[activeSlot], cropBox: null };
                  return next;
                })
              }
              className="inline-flex items-center gap-1 text-xs font-bold text-[#09090B] underline"
            >
              <RotateCcw className="h-3 w-3" /> Reset Crop
            </button>
          )}
        </div>

        {/* Primary Action Strip */}
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
          <button
            type="button"
            onClick={handleRunScan}
            disabled={!anyImageLoaded || scanning}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-[#0038FF] px-4 py-2.5 text-xs font-extrabold text-white transition-colors hover:bg-[#0029CC] disabled:opacity-45"
          >
            <Play className="h-3.5 w-3.5" />
            {scanButtonLabel}
          </button>

          <button
            type="button"
            onClick={() => onRunManualInspect(draft)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-bold text-[#09090B] transition hover:border-[#09090B] hover:bg-slate-50"
          >
            <FileSearch className="h-3.5 w-3.5" />
            Verify Fields
          </button>

          <button
            type="button"
            onClick={() => setManualOpen((v) => !v)}
            className="px-2 text-xs font-semibold text-slate-600 underline hover:text-[#09090B]"
          >
            {manualOpen ? "Hide Fields" : "Edit Fields"}
          </button>
        </div>

        {scanError && (
          <div className="mt-3 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-950">
            <strong>Extraction Notice:</strong> {scanError}{" "}
            <span className="text-amber-900">
              Use <strong>Verify Fields</strong> to run the Code Guard directly.
            </span>
          </div>
        )}

        {manualOpen && (
          <div className="mt-4 rounded-lg border border-slate-200 bg-[#F8FAFC] p-3.5">
            <div className="mb-2.5 text-xs font-bold text-[#09090B]">
              Manual / Reference Inspector{" "}
              <span className="font-mono-code font-normal text-slate-500">(MANUAL_INSPECTOR)</span>
            </div>
            <div className="grid gap-2.5 sm:grid-cols-2">
              <label className="text-xs">
                <span className="font-semibold text-slate-600">NAFDAC / US NDC</span>
                <input
                  type="text"
                  value={draft.nafdacRegNumber}
                  onChange={(e) => setDraft({ ...draft, nafdacRegNumber: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono-code text-xs"
                />
              </label>
              <label className="text-xs">
                <span className="font-semibold text-slate-600">Brand Name</span>
                <input
                  type="text"
                  value={draft.brandName}
                  onChange={(e) => setDraft({ ...draft, brandName: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
              </label>
              <label className="text-xs">
                <span className="font-semibold text-slate-600">
                  Active Ingredients (comma-separated)
                </span>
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
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="text-xs">
                  <span className="font-semibold text-slate-600">MFG</span>
                  <input
                    type="text"
                    value={draft.manufacturingDate ?? ""}
                    onChange={(e) => setDraft({ ...draft, manufacturingDate: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 font-mono-code text-xs"
                  />
                </label>
                <label className="text-xs">
                  <span className="font-semibold text-slate-600">EXP</span>
                  <input
                    type="text"
                    value={draft.expiryDate}
                    onChange={(e) => setDraft({ ...draft, expiryDate: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 font-mono-code text-xs"
                  />
                </label>
              </div>
            </div>
            <div className="mt-3 flex justify-end">
              <button
                type="button"
                onClick={() => onRunManualInspect(draft)}
                className="rounded-lg bg-[#09090B] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#0038FF]"
              >
                Run Code Verification
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Right 5 Columns: Tabbed Pack Library + Instant Verdict Preview */}
      <aside className="space-y-5 lg:col-span-5">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-[#09090B]">
              Pack Test Library
            </h2>
            <span className="font-mono-code text-xs text-slate-500">
              {ALL_PACKS.length} verified fixtures
            </span>
          </div>

          {/* 3 Clean Category Tabs */}
          <div className="mt-3 grid grid-cols-3 gap-1 rounded-lg border border-slate-200 bg-[#F8FAFC] p-1 text-xs font-bold">
            {(
              [
                ["demos", `Demos (${samples.length})`],
                ["blisters", `Blisters (${realBlisters.length})`],
                ["cartons", `Cartons (${realCartons.length})`]
              ] as const
            ).map(([tabKey, tabLabel]) => {
              const active = libraryTab === tabKey;
              return (
                <button
                  key={tabKey}
                  type="button"
                  onClick={() => setLibraryTab(tabKey)}
                  className={`rounded-md px-2 py-1.5 ${
                    active
                      ? "bg-[#09090B] text-white shadow-xs"
                      : "text-slate-600 hover:text-[#09090B]"
                  }`}
                >
                  {tabLabel}
                </button>
              );
            })}
          </div>

          {/* Active Tab Pack List */}
          <div className="mt-3 space-y-2">
            {activeTabItems.map((pack) => {
              const active = selectedSampleId === pack.id;
              const isVerified = pack.expectedVerdict === "REGISTRY_VERIFIED";
              const isCloned = pack.expectedVerdict === "CLONED_NUMBER_SUSPECTED";

              const tagText = isCloned
                ? "CLONED"
                : isVerified
                  ? "ACTIVE"
                  : pack.lightingVariants
                    ? "SHADE/SUN"
                    : pack.secondaryImagePath
                      ? "2 SIDES"
                      : "EXPIRED";

              const tagCls = isCloned
                ? "bg-red-50 text-[#E60023] border-red-200"
                : isVerified
                  ? "bg-[#ECFDF5] text-[#065F46] border-[#00B85C]/30"
                  : pack.lightingVariants
                    ? "bg-sky-50 text-sky-900 border-sky-200"
                    : "bg-amber-50 text-amber-900 border-amber-200";

              return (
                <button
                  key={pack.id}
                  type="button"
                  onClick={() => handleSampleClick(pack)}
                  className={`w-full rounded-lg border p-3 text-left transition ${
                    active
                      ? "border-[#0038FF] bg-blue-50/60 ring-1 ring-[#0038FF]"
                      : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-extrabold text-[#09090B]">
                      {pack.title}
                    </span>
                    <span
                      className={`shrink-0 rounded border px-1.5 py-0.5 font-mono-code text-[10px] font-bold ${tagCls}`}
                    >
                      {tagText}
                    </span>
                  </div>
                  <div className="mt-1 truncate font-mono-code text-xs text-slate-500">
                    {pack.subtitle}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Instant Forensic Verdict Preview Card */}
        {report && (
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
            <div className={`flex items-center justify-between gap-2 px-4 py-2.5 ${previewBadgeCls}`}>
              <div className="flex min-w-0 items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span className="truncate text-xs font-extrabold">{report.headline}</span>
              </div>
              <span className="shrink-0 rounded bg-black/20 px-2 py-0.5 font-mono-code text-[11px] font-bold">
                {formatVerdictLabel(report.verdict)}
              </span>
            </div>

            <div className="space-y-3 p-4 text-xs">
              <div className="grid grid-cols-3 gap-2 rounded-lg border border-slate-100 bg-[#F8FAFC] p-2.5">
                <div>
                  <div className="text-[11px] text-slate-500">Reg / NDC</div>
                  <div className="truncate font-mono-code font-bold text-[#09090B]">
                    {report.normalizedReg.normalized || "Missing"}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500">Claimed Brand</div>
                  <div className="truncate font-bold text-[#09090B]">
                    {activeExtraction.brandName || "—"}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500">Expiry</div>
                  <div className="truncate font-mono-code font-bold text-[#09090B]">
                    {activeExtraction.expiryDate || "Not printed"}
                  </div>
                </div>
              </div>

              <p className="line-clamp-2 leading-relaxed text-slate-600">{report.summary}</p>

              <button
                type="button"
                onClick={onOpenVerdict}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#09090B] px-4 py-2.5 text-xs font-extrabold text-white transition hover:bg-[#0038FF]"
              >
                Open Full Forensic Diff
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        <CounterBasketPanel
          items={basketItems}
          activeItemId={activeBasketItemId}
          pointOfPurchase={marketLocation}
          onSelectItem={onSelectBasketItem}
          onRemoveItem={onRemoveBasketItem}
          onClearBasket={onClearBasket}
          onLoadPharmacyCounterDemo={onLoadPharmacyCounterDemo}
        />
      </aside>
    </div>
  );
}
