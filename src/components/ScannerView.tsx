import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { Camera, Crop, RotateCcw, RotateCw, StopCircle, X } from "lucide-react";
import realPacksJson from "../data/real-packs.json";
import samplePacksJson from "../data/sample-packs.json";
import { inferIngredientsFromProductText } from "../guard/nafdac-rules";
import type {
  PackExtraction,
  RoutingMode,
  SamplePackSpec,
  ScanImageInput
} from "../types/verification";

interface CropBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

type RotationDeg = 0 | 90 | 180 | 270;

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

const SLOT_TITLES: [string, string] = ["Side 1: Front / NAFDAC", "Side 2: Back / Expiry"];

interface ScannerViewProps {
  scanning: boolean;
  scanError: string | null;
  routingMode: RoutingMode;
  activeExtraction: PackExtraction;
  selectedSampleId: string | null;
  onSelectSample: (sample: SamplePackSpec, navigateToVerdict?: boolean) => void;
  onRunHybridScan: (payload: { images: ScanImageInput[] }) => void;
  onRunManualInspect: (extraction: PackExtraction) => void;
  onLoadPharmacyCounterDemo: () => void;
}

const samples = samplePacksJson as SamplePackSpec[];
const realPacks = realPacksJson as SamplePackSpec[];

const COUNTER_CASES = [
  {
    id: "sample-counterfeit-cloned",
    label: "Cloned A4-5363 on Lonart-DS",
    dotColor: "var(--danger)"
  },
  {
    id: "sample-yoghurt-prefix",
    label: "Food code 01-8842 on antimalarial",
    dotColor: "var(--danger)"
  },
  {
    id: "sample-date-anomaly",
    label: "Expired Augmentin 04-1928",
    dotColor: "var(--warn)"
  }
];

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
  selectedSampleId,
  onSelectSample,
  onRunHybridScan,
  onRunManualInspect,
  onLoadPharmacyCounterDemo
}: ScannerViewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const stageRef = useRef<HTMLElement | null>(null);

  const [slots, setSlots] = useState<[PanelSlot, PanelSlot]>([EMPTY_SLOT, EMPTY_SLOT]);
  const [activeSlot, setActiveSlot] = useState<0 | 1>(0);
  const [secondSideEnabled, setSecondSideEnabled] = useState(false);
  const [lightingCondition, setLightingCondition] = useState<"shade" | "sunlight">("shade");
  const [showAllRealPacks, setShowAllRealPacks] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState<{ x: number; y: number } | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [elapsedMs, setElapsedMs] = useState(0);

  const [nrnInput, setNrnInput] = useState("");
  const [productInput, setProductInput] = useState("");
  const [expiryInput, setExpiryInput] = useState("");

  const currentSlot = slots[activeSlot];
  const activePackSpec = realPacks.find((s) => s.id === selectedSampleId) ?? null;
  const loadedCount = Number(Boolean(slots[0].img)) + Number(Boolean(slots[1].img));
  const anyImageLoaded = loadedCount > 0;
  const maxFullFrameDim = loadedCount > 1 ? 640 : 768;

  const visibleRealPacks = showAllRealPacks ? realPacks : realPacks.slice(0, 4);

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
      canvas.height = 240;
      ctx.fillStyle = "#0B1315";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = "#94A3B8";
      ctx.font = "14px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(
        activeSlot === 0
          ? "Upload side 1 (front or NAFDAC number)"
          : "Side 2 empty: add the back or expiry flap",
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
      ctx.fillStyle = "rgba(11, 19, 21, 0.56)";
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
      ctx.strokeStyle = "#34D399";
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
          label,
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

  function clearAllSlots() {
    setSlots([EMPTY_SLOT, EMPTY_SLOT]);
    setActiveSlot(0);
    setSecondSideEnabled(false);
  }

  function handleRealPackClick(pack: SamplePackSpec) {
    stopCamera();
    setActiveSlot(0);
    setLightingCondition("shade");
    const firstPath = pack.lightingVariants ? pack.lightingVariants.shade : pack.imagePath;
    if (firstPath) {
      loadSlotImageUrl(0, firstPath, pack.title, false);
    }
    if (pack.secondaryImagePath) {
      setSecondSideEnabled(true);
      loadSlotImageUrl(1, pack.secondaryImagePath, `${pack.title} (Side 2)`, false);
    } else {
      clearSlot(1);
    }
    onSelectSample(pack, false);
    stageRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  function handleCounterCaseClick(caseId: string) {
    const found = samples.find((s) => s.id === caseId);
    if (!found) return;
    onSelectSample(found, true);
  }

  function handleSwitchLighting(mode: "shade" | "sunlight") {
    if (!activePackSpec?.lightingVariants) return;
    stopCamera();
    setLightingCondition(mode);
    setActiveSlot(0);
    loadSlotImageUrl(
      0,
      activePackSpec.lightingVariants[mode],
      `${activePackSpec.title} (${mode})`,
      false
    );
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
      setCameraError("Webcam capture is not supported in this browser.");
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
      setCameraError(err instanceof Error ? err.message : "Could not open camera.");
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
    loadSlotImageUrl(activeSlot, dataUrl, `Camera capture (Side ${activeSlot + 1})`, false);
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

  function exportSlotJpeg(
    slot: PanelSlot,
    slotLabel: string,
    maxFullDim: number
  ): ScanImageInput | null {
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

  function handleManualSubmit(e: FormEvent) {
    e.preventDefault();
    const reg = nrnInput.trim();
    const product = productInput.trim();
    if (!reg && !product) return;

    const extraction: PackExtraction = {
      brandName: product || "Box at counter",
      genericIngredients: inferIngredientsFromProductText(product),
      dosageStrength: "",
      nafdacRegNumber: reg,
      expiryDate: expiryInput.trim(),
      manufacturerName: ""
    };
    onRunManualInspect(extraction);
  }

  const trustLineText =
    routingMode === "blackout"
      ? "Offline mode active. 0 KB uploaded."
      : routingMode === "cloud"
        ? "Cloud vision selected for scanning. Private Meds remain on device."
        : "On-device ready. 0 KB uploaded.";

  const scanButtonLabel = (() => {
    const sideNote = loadedCount > 1 ? ` (${loadedCount} sides)` : "";
    if (!scanning) {
      if (routingMode === "cloud") return `Scan photo in cloud${sideNote}`;
      if (routingMode === "blackout") return `Scan photo offline (0 KB)${sideNote}`;
      return `Scan photo on device${sideNote}`;
    }
    const secs = (elapsedMs / 1000).toFixed(1);
    return routingMode === "cloud"
      ? `Reading photo in cloud... ${secs}s`
      : `Reading on device (0 KB sent)... ${secs}s`;
  })();

  return (
    <div className="mx-auto max-w-3xl space-y-10">
      {/* Direct Opening Workspace Heading */}
      <div className="mx-auto max-w-2xl space-y-3 text-center">
        <h1
          className="font-display t-h1 mx-auto max-w-[16ch] font-normal"
          style={{ color: "var(--ink)" }}
        >
          Check the label story before you pay.
        </h1>
        <p className="mx-auto max-w-[54ch] t-body" style={{ color: "var(--ink-muted)" }}>
          Snap a real pack photo or match the NAFDAC number to the medicine on the box. Works offline
          with zero signal at the counter.
        </p>
        <div
          className="flex items-center justify-center gap-2 pt-1 t-sm font-medium"
          style={{ color: routingMode === "cloud" ? "var(--cloud)" : "var(--ok)" }}
        >
          <span
            className="inline-block h-2 w-2 rounded-full"
            style={{ backgroundColor: routingMode === "cloud" ? "var(--cloud)" : "var(--ok)" }}
          />
          <span>{trustLineText}</span>
        </div>
      </div>

      {/* Main Hairline Check Stage */}
      <section
        ref={stageRef}
        className="space-y-6 border-y py-8"
        style={{ borderColor: "var(--line)" }}
      >
        <div
          className="space-y-4 rounded-lg p-6 text-center"
          style={{ backgroundColor: "var(--wash)" }}
        >
          {!anyImageLoaded && !cameraActive && (
            <>
              <div>
                <label className="nc-btn-primary nc-ui-shift inline-flex cursor-pointer items-center justify-center gap-2 px-6 py-3 t-body">
                  <Camera className="h-4 w-4" />
                  <span>Take photo or upload pack</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={handleFileChange}
                  />
                </label>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-5 t-sm">
                <button
                  type="button"
                  onClick={startCamera}
                  className="cursor-pointer font-medium hover:underline"
                  style={{ color: "var(--ink-muted)" }}
                >
                  Open live camera
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSecondSideEnabled(true);
                    setActiveSlot(1);
                  }}
                  className="cursor-pointer font-medium hover:underline"
                  style={{ color: "var(--pop)" }}
                >
                  + Add back of box (expiry and batch)
                </button>
              </div>
            </>
          )}

          {cameraError && (
            <div className="t-sm font-medium" style={{ color: "var(--danger)" }}>
              {cameraError}
            </div>
          )}

          {cameraActive && (
            <div className="space-y-3 text-left">
              <video
                ref={videoRef}
                className="max-h-72 w-full rounded-lg bg-[#0B1315] object-contain"
                muted
                playsInline
              />
              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={captureWebcamFrame}
                  className="nc-btn-primary nc-ui-shift inline-flex cursor-pointer items-center gap-2 px-5 py-2.5 t-body"
                >
                  <Camera className="h-4 w-4" />
                  Capture frame
                </button>
                <button
                  type="button"
                  onClick={stopCamera}
                  className="inline-flex cursor-pointer items-center gap-1.5 t-sm font-medium hover:underline"
                  style={{ color: "var(--danger)" }}
                >
                  <StopCircle className="h-4 w-4" />
                  Close camera
                </button>
              </div>
            </div>
          )}

          {anyImageLoaded && (
            <div className="space-y-4 text-left">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3">
                  {(secondSideEnabled || Boolean(slots[1].img)) && (
                    <div className="nc-segment t-sm">
                      {([0, 1] as const).map((idx) => {
                        const active = activeSlot === idx;
                        return (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => setActiveSlot(idx)}
                            className="nc-ui-shift cursor-pointer px-3 py-1.5"
                            style={{
                              backgroundColor: active ? "var(--pop)" : "transparent",
                              color: active ? "var(--pop-contrast)" : "var(--ink-muted)",
                              fontWeight: active ? 600 : 400
                            }}
                          >
                            {idx === 0 ? "Front / NAFDAC" : "Back / Expiry"}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {activePackSpec?.lightingVariants && (
                    <div className="nc-segment t-sm">
                      <button
                        type="button"
                        onClick={() => handleSwitchLighting("shade")}
                        className="nc-ui-shift cursor-pointer px-3 py-1.5"
                        style={{
                          backgroundColor:
                            lightingCondition === "shade" ? "var(--pop)" : "transparent",
                          color:
                            lightingCondition === "shade" ? "var(--pop-contrast)" : "var(--ink-muted)",
                          fontWeight: lightingCondition === "shade" ? 600 : 400
                        }}
                      >
                        Shade photo
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSwitchLighting("sunlight")}
                        className="nc-ui-shift cursor-pointer px-3 py-1.5"
                        style={{
                          backgroundColor:
                            lightingCondition === "sunlight" ? "var(--warn)" : "transparent",
                          color:
                            lightingCondition === "sunlight"
                              ? "var(--pop-contrast)"
                              : "var(--ink-muted)",
                          fontWeight: lightingCondition === "sunlight" ? 600 : 400
                        }}
                      >
                        Sunlight glare
                      </button>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={clearAllSlots}
                  className="inline-flex cursor-pointer items-center gap-1 t-sm hover:underline"
                  style={{ color: "var(--ink-muted)" }}
                >
                  <X className="h-3.5 w-3.5" />
                  Clear photo
                </button>
              </div>

              <div className="overflow-hidden rounded-lg bg-[#0B1315]">
                <canvas
                  ref={canvasRef}
                  onMouseDown={(e) => {
                    if (!currentSlot.img) return;
                    const pt = toCanvasCoords(e.clientX, e.clientY);
                    setIsDragging(true);
                    setDragStart(pt);
                    setSlots((prev) => {
                      const next: [PanelSlot, PanelSlot] = [prev[0], prev[1]];
                      next[activeSlot] = {
                        ...prev[activeSlot],
                        cropBox: { x: pt.x, y: pt.y, w: 0, h: 0 }
                      };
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
                  className="block max-h-[340px] w-full cursor-crosshair object-contain"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 t-sm">
                <div className="flex flex-wrap items-center gap-4">
                  <label className="cursor-pointer font-medium hover:underline" style={{ color: "var(--pop)" }}>
                    Replace photo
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
                    className="inline-flex cursor-pointer items-center gap-1 hover:underline disabled:opacity-40"
                    style={{ color: "var(--ink-muted)" }}
                  >
                    <RotateCw className="h-3.5 w-3.5" />
                    Rotate 90°
                  </button>
                  <span className="inline-flex items-center gap-1" style={{ color: "var(--ink-muted)" }}>
                    <Crop className="h-3.5 w-3.5" />
                    {currentSlot.cropBox && currentSlot.cropBox.w > 12
                      ? `Cropped ${Math.round(currentSlot.cropBox.w)}x${Math.round(currentSlot.cropBox.h)} px (<= ${maxFullFrameDim} px when full)`
                      : "Drag on photo to focus NAFDAC print"}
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
                      className="inline-flex cursor-pointer items-center gap-1 hover:underline"
                      style={{ color: "var(--ink)" }}
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Reset crop
                    </button>
                  )}
                </div>

                {!secondSideEnabled && !slots[1].img && (
                  <button
                    type="button"
                    onClick={() => {
                      setSecondSideEnabled(true);
                      setActiveSlot(1);
                    }}
                    className="cursor-pointer font-medium hover:underline"
                    style={{ color: "var(--pop)" }}
                  >
                    + Add back side
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-5 pt-1">
                <button
                  type="button"
                  onClick={handleRunScan}
                  disabled={!anyImageLoaded || scanning}
                  className="nc-btn-primary nc-ui-shift cursor-pointer px-5 py-2.5 t-body disabled:opacity-50"
                >
                  {scanButtonLabel}
                </button>

                {activePackSpec && (
                  <button
                    type="button"
                    onClick={() => onSelectSample(activePackSpec, true)}
                    className="cursor-pointer t-body font-medium hover:underline"
                    style={{ color: "var(--pop)" }}
                  >
                    Inspect known label record →
                  </button>
                )}
              </div>

              {scanError && (
                <div className="t-sm font-medium" style={{ color: "var(--warn)" }}>
                  {scanError} Enter the printed number and medicine name below to verify immediately.
                </div>
              )}
            </div>
          )}
        </div>

        {/* Problem #1 Taught Explicitly: Match NAFDAC Number TO the Product on the Box */}
        <div className="space-y-2.5">
          <div className="t-sm font-semibold" style={{ color: "var(--ink)" }}>
            Match a printed NAFDAC number to the medicine on the box
          </div>
          <p className="t-sm" style={{ color: "var(--ink-muted)" }}>
            Checking a number alone can approve a clone. Enter both the number and what the carton claims to be.
          </p>
          <form onSubmit={handleManualSubmit} className="flex flex-col gap-2.5 sm:flex-row sm:items-stretch">
            <input
              type="text"
              value={nrnInput}
              onChange={(e) => setNrnInput(e.target.value)}
              placeholder="NAFDAC no. (e.g. A4-5363)"
              aria-label="NAFDAC registration number"
              className="nc-input num-tabular min-w-0 flex-1 px-3.5 py-2.5 t-body"
            />
            <input
              type="text"
              value={productInput}
              onChange={(e) => setProductInput(e.target.value)}
              placeholder="Product or active (e.g. Lonart)"
              aria-label="Product or active ingredient on box"
              className="nc-input min-w-0 flex-1 px-3.5 py-2.5 t-body"
            />
            <input
              type="text"
              value={expiryInput}
              onChange={(e) => setExpiryInput(e.target.value)}
              placeholder="EXP (optional)"
              aria-label="Printed expiry date"
              className="nc-input num-tabular w-full px-3.5 py-2.5 t-body sm:w-32"
            />
            <button
              type="submit"
              className="nc-btn-outline nc-ui-shift shrink-0 cursor-pointer px-5 py-2.5 t-body font-semibold"
            >
              Match
            </button>
          </form>
        </div>
      </section>

      {/* Real Photographed Nigerian Packs (Zero manufactured images) */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="t-h2 font-normal" style={{ color: "var(--ink)" }}>
            Real photographed Nigerian packs
          </h2>
          <button
            type="button"
            onClick={() => setShowAllRealPacks((v) => !v)}
            className="cursor-pointer t-sm font-medium hover:underline"
            style={{ color: "var(--pop)" }}
          >
            {showAllRealPacks ? "Show fewer photos" : `Show all ${realPacks.length} real packs`}
          </button>
        </div>

        <div className="grid grid-cols-2 gap-5 sm:grid-cols-4">
          {visibleRealPacks.map((pack) => {
            const firstImage = pack.lightingVariants ? pack.lightingVariants.shade : pack.imagePath;
            const shortBrand = pack.title.replace(/\s*\([^)]*\)/g, "");
            return (
              <button
                key={pack.id}
                type="button"
                onClick={() => handleRealPackClick(pack)}
                className="group nc-ui-shift cursor-pointer space-y-2 text-left"
              >
                <div
                  className="aspect-[4/3] w-full overflow-hidden rounded-lg border"
                  style={{ borderColor: "var(--line)", backgroundColor: "var(--surface)" }}
                >
                  <img
                    src={firstImage}
                    alt={pack.title}
                    className="h-full w-full object-cover"
                    loading="lazy"
                  />
                </div>
                <div>
                  <div
                    className="truncate t-body font-semibold group-hover:underline"
                    style={{ color: "var(--ink)" }}
                  >
                    {shortBrand}
                  </div>
                  <div className="num-tabular truncate t-sm" style={{ color: "var(--ink-muted)" }}>
                    {pack.referenceExtraction.nafdacRegNumber || "Unlisted"}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Text-Only Counter Cases (No fake generated cartons) */}
      <section className="space-y-3 border-t pt-6" style={{ borderColor: "var(--line)" }}>
        <h2 className="t-h2 font-normal" style={{ color: "var(--ink)" }}>
          Real counter test cases
        </h2>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2.5 t-body">
          {COUNTER_CASES.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleCounterCaseClick(item.id)}
              className="inline-flex cursor-pointer items-center gap-2 hover:underline"
              style={{ color: "var(--ink)" }}
            >
              <span
                className="inline-block h-2 w-2 rounded-full"
                style={{ backgroundColor: item.dotColor }}
              />
              <span className="num-tabular">{item.label}</span>
            </button>
          ))}
          <button
            type="button"
            onClick={onLoadPharmacyCounterDemo}
            className="cursor-pointer font-semibold hover:underline"
            style={{ color: "var(--pop)" }}
          >
            Try 4-pack counter visit →
          </button>
        </div>
      </section>
    </div>
  );
}
