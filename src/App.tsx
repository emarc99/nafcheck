import { useEffect, useState } from "react";
import { Database, ExternalLink, Search } from "lucide-react";
import {
  getChromeNanoAvailability,
  warmUpOnDeviceModel,
  type NanoAvailability
} from "./ai/device-init";
import { isFirebaseConfigured, refreshRemoteModelConfig } from "./ai/firebase";
import { checkLiveRecalls } from "./ai/live-recalls";
import { findNearbyVerifiedPharmacies } from "./ai/nearby-care";
import { scanPackWithHybridAI } from "./ai/pack-scanner";
import { runPrivateInteractionGuard, type PrivacyGuardOutput } from "./ai/privacy-guard";
import { draftMedSafetyReport } from "./ai/report-drafter";
import { NafCheckMarkSvg } from "./components/ForensicDiagrams";
import { HybridTelemetryBar } from "./components/HybridTelemetryBar";
import { LandingPage, type WorkbenchRoute } from "./components/LandingPage";
import { PharmacyMapLinks } from "./components/PharmacyMapLinks";
import { PrivateCabinet } from "./components/PrivateCabinet";
import { RecallGrounding } from "./components/RecallGrounding";
import { ReportDrafterPanel } from "./components/ReportDrafterPanel";
import { ScannerView } from "./components/ScannerView";
import { ThemeSwitcher, type ShellTheme } from "./components/ThemeSwitcher";
import { VerificationCard } from "./components/VerificationCard";
import realPacksJson from "./data/real-packs.json";
import samplePacksJson from "./data/sample-packs.json";
import {
  addCabinetItem,
  clearCabinet,
  clearCounterBasket,
  getCabinetItems,
  getCounterBasketItems,
  getQueuedReports,
  getRegistryMetadata,
  getVerifiedRegistryRecords,
  removeCabinetItem,
  removeCounterBasketItem,
  saveCounterBasketItem,
  searchRegistryRecords,
  seedRegistryIfEmpty
} from "./guard/greenbook-db";
import { verifyPackExtraction } from "./guard/verifier";
import { flushQueuedAlertReports, queueCounterfeitAlertReport } from "./store/firestore-sync";
import type {
  CabinetItem,
  CounterBasketItem,
  InferenceTelemetry,
  PackExtraction,
  PharmacySearchOutput,
  ProvenVerificationReport,
  QueuedAlertReport,
  RecallSearchOutput,
  RoutingMode,
  SamplePackSpec,
  ScanImageInput
} from "./types/verification";

type AppRoute = "landing" | WorkbenchRoute;

const EMPTY_EXTRACTION: PackExtraction = {
  brandName: "",
  genericIngredients: [],
  dosageStrength: "",
  nafdacRegNumber: "",
  batchNumber: "",
  manufacturingDate: "",
  expiryDate: "",
  manufacturerName: "",
  packagingAnomalies: []
};

const CLONED_SAMPLE = (samplePacksJson as SamplePackSpec[]).find(
  (s) => s.id === "sample-counterfeit-cloned"
)!;

function parseRouteFromHash(hash: string): AppRoute {
  const clean = hash.replace(/^#\/?/, "").toLowerCase();
  if (clean === "scan" || clean === "workbench") return "scan";
  if (clean === "verdict") return "verdict";
  if (clean === "private") return "private";
  if (clean === "grounding") return "grounding";
  if (clean === "report") return "report";
  if (clean === "registry") return "registry";
  return "landing";
}

const PAGE_META: Record<
  WorkbenchRoute,
  { step: string; title: string; subtitle: string; navLabel: string }
> = {
  scan: {
    step: "Step 01 · Counter Scanner",
    title: "Inspect every pack before you pay.",
    subtitle:
      "Scan one or two sides offline with Chrome Gemini Nano, then log each pack to your counter slip.",
    navLabel: "Scan"
  },
  verdict: {
    step: "Step 02 · Forensic Diff",
    title: "Pack claims against official registries.",
    subtitle:
      "Deterministic code checks normalize OCR lookalikes, catch yoghurt or paracetamol clones, and verify expiry math.",
    navLabel: "Forensic Diff"
  },
  private: {
    step: "Step 03 · Zero-Leak Vault",
    title: "Screen personal prescriptions with 0 KB uploaded.",
    subtitle:
      "Medications and allergies stay strictly inside browser IndexedDB across English, Nigerian Pidgin, and Yoruba rules.",
    navLabel: "Private 0 KB"
  },
  grounding: {
    step: "Step 04 · Cloud Grounding",
    title: "Check live recalls and nearby pharmacies.",
    subtitle:
      "Connects to Firebase Search & Maps Grounding when online, degrading gracefully offline or on free Spark quota.",
    navLabel: "Recalls & Maps"
  },
  report: {
    step: "Step 05 · Counterfeit Alert",
    title: "Draft and queue a plain-text NAFDAC alert.",
    subtitle:
      "Submits anonymous packaging identifiers only — personal health cabinet items are strictly excluded.",
    navLabel: "Alert Draft"
  },
  registry: {
    step: "Step 06 · Offline Registry",
    title: "Search bundled NAFDAC & OpenFDA records.",
    subtitle:
      "Reproducibly fetched official records available locally even when cellular signal drops.",
    navLabel: "Registry"
  }
};

export default function App() {
  const [route, setRoute] = useState<AppRoute>(() =>
    typeof window !== "undefined" ? parseRouteFromHash(window.location.hash) : "landing"
  );

  const [theme, setTheme] = useState<ShellTheme>(() => {
    if (typeof window === "undefined") return "formulary";
    const saved = window.localStorage.getItem("nafcheck-theme");
    if (saved === "uv" || saved === "obsidian") return "uv";
    return "formulary";
  });

  const [nanoStatus, setNanoStatus] = useState<NanoAvailability>("unavailable");
  const [downloadProgress, setDownloadProgress] = useState<number | null>(null);
  const [warmingUp, setWarmingUp] = useState(false);
  const [routingMode, setRoutingMode] = useState<RoutingMode>("auto");
  const [firebaseReady] = useState(() => isFirebaseConfigured());

  const [selectedSampleId, setSelectedSampleId] = useState<string | null>(null);
  const [activeExtraction, setActiveExtraction] = useState<PackExtraction>(EMPTY_EXTRACTION);
  const [verificationReport, setVerificationReport] = useState<ProvenVerificationReport | null>(null);
  const [lastTelemetry, setLastTelemetry] = useState<InferenceTelemetry | null>(null);
  const [lastScannedImages, setLastScannedImages] = useState<ScanImageInput[]>([]);

  const [basketItems, setBasketItems] = useState<CounterBasketItem[]>([]);
  const [activeBasketItemId, setActiveBasketItemId] = useState<string | null>(null);

  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);

  const [cabinetItems, setCabinetItems] = useState<CabinetItem[]>([]);
  const [privacyGuardOutput, setPrivacyGuardOutput] = useState<PrivacyGuardOutput | null>(null);
  const [checkingPrivacy, setCheckingPrivacy] = useState(false);

  const [cloudTab, setCloudTab] = useState<"recalls" | "pharmacies">("recalls");
  const [recallOutput, setRecallOutput] = useState<RecallSearchOutput | null>(null);
  const [checkingRecalls, setCheckingRecalls] = useState(false);

  const [pharmacyOutput, setPharmacyOutput] = useState<PharmacySearchOutput | null>(null);
  const [checkingPharmacies, setCheckingPharmacies] = useState(false);

  const [marketLocation, setMarketLocation] = useState("Community Pharmacy / Market Counter, Lagos");
  const [reportDraft, setReportDraft] = useState("");
  const [reportTelemetry, setReportTelemetry] = useState<InferenceTelemetry | null>(null);
  const [draftingReport, setDraftingReport] = useState(false);
  const [queuedReports, setQueuedReports] = useState<QueuedAlertReport[]>([]);

  const [registryQuery, setRegistryQuery] = useState("");
  const [registryFilter, setRegistryFilter] = useState<"ALL" | "NAFDAC_GREENBOOK" | "OPENFDA_NDC">("ALL");

  const registryMeta = getRegistryMetadata();
  const allRegistryRecords = getVerifiedRegistryRecords();
  const sourceFiltered =
    registryFilter === "ALL"
      ? allRegistryRecords
      : allRegistryRecords.filter((r) => r.registry === registryFilter);
  const registryPreview = searchRegistryRecords(registryQuery, sourceFiltered, 25);

  const isBlackout = routingMode === "blackout";

  useEffect(() => {
    getChromeNanoAvailability().then(setNanoStatus);
    refreshRemoteModelConfig();
    seedRegistryIfEmpty();
    getCabinetItems().then(setCabinetItems);
    getQueuedReports().then(setQueuedReports);
    getCounterBasketItems().then(setBasketItems);
  }, []);

  useEffect(() => {
    function handleHashChange() {
      setRoute(parseRouteFromHash(window.location.hash));
      window.scrollTo({ top: 0, behavior: "instant" });
    }
    window.addEventListener("hashchange", handleHashChange);
    return () => window.removeEventListener("hashchange", handleHashChange);
  }, []);

  function navigateTo(nextRoute: AppRoute) {
    setRoute(nextRoute);
    if (typeof window !== "undefined") {
      if (nextRoute === "landing") {
        window.history.pushState(null, "", window.location.pathname);
      } else {
        window.location.hash = `#${nextRoute}`;
      }
      window.scrollTo({ top: 0, behavior: "instant" });
    }
  }

  function selectTheme(next: ShellTheme) {
    setTheme(next);
    try {
      window.localStorage.setItem("nafcheck-theme", next);
    } catch {
      // ignore storage restriction
    }
  }

  async function handleWarmUp() {
    setWarmingUp(true);
    setDownloadProgress(0);
    setScanError(null);
    try {
      const updated = await warmUpOnDeviceModel((pct) => setDownloadProgress(pct));
      setNanoStatus(updated);
    } catch (err) {
      setScanError(err instanceof Error ? err.message : "Failed to initialize Gemini Nano.");
    } finally {
      setWarmingUp(false);
    }
  }

  async function handleRefreshNano() {
    const avail = await getChromeNanoAvailability();
    setNanoStatus(avail);
  }

  function applyVerifiedExtraction(ext: PackExtraction, telemetry: InferenceTelemetry) {
    setActiveExtraction(ext);
    setLastTelemetry(telemetry);
    const report = verifyPackExtraction(ext);
    setVerificationReport(report);
    setRecallOutput(null);
    setReportDraft("");

    const brandName = ext.brandName || "Unlabeled Pack";
    const normalizedReg = report.normalizedReg.normalized || ext.nafdacRegNumber || "";
    const top = basketItems[0];
    const isDup =
      Boolean(top) &&
      top.brandName === brandName &&
      top.normalizedReg === normalizedReg &&
      top.verdict === report.verdict;

    if (isDup && top) {
      setActiveBasketItemId(top.id);
      return;
    }

    const item: CounterBasketItem = {
      id: `bsk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      scannedAt: report.evaluatedAt,
      brandName,
      normalizedReg,
      verdict: report.verdict,
      isSafeToTrust: report.isSafeToTrust,
      headline: report.headline,
      summary: report.summary,
      inferenceSource: telemetry.inferenceSource,
      cloudBytesSent: telemetry.cloudBytesSent,
      extraction: ext,
      report
    };

    setBasketItems((prev) => [item, ...prev]);
    setActiveBasketItemId(item.id);
    void saveCounterBasketItem(item);
  }

  async function handleLoadPharmacyCounterDemo() {
    const sampleSpecs = samplePacksJson as SamplePackSpec[];
    const realSpecs = realPacksJson as SamplePackSpec[];
    const findPack = (id: string, fallbackId?: string): SamplePackSpec =>
      sampleSpecs.find((p) => p.id === id) ??
      realSpecs.find((p) => p.id === id) ??
      (fallbackId ? sampleSpecs.find((p) => p.id === fallbackId) : undefined) ??
      sampleSpecs[0];

    const demoPacks: SamplePackSpec[] = [
      findPack("sample-yoghurt-prefix"),
      findPack("sample-counterfeit-cloned"),
      findPack("sample-date-anomaly"),
      findPack("real-emcap-500", "sample-genuine-nigeria")
    ];

    const baseTime = Date.now();
    const entries: CounterBasketItem[] = demoPacks.map((pack, idx) => {
      const rep = verifyPackExtraction(pack.referenceExtraction);
      return {
        id: `bsk-demo-${baseTime}-${idx}`,
        scannedAt: new Date(baseTime - idx * 1000).toISOString(),
        brandName: pack.referenceExtraction.brandName || pack.title,
        normalizedReg: rep.normalizedReg.normalized || pack.referenceExtraction.nafdacRegNumber,
        verdict: rep.verdict,
        isSafeToTrust: rep.isSafeToTrust,
        headline: rep.headline,
        summary: rep.summary,
        inferenceSource: "LOCAL_DETERMINISTIC",
        cloudBytesSent: 0,
        extraction: pack.referenceExtraction,
        report: rep
      };
    });

    await clearCounterBasket();
    for (const entry of entries) {
      await saveCounterBasketItem(entry);
    }

    const activeDemoPack = demoPacks[0];
    const activeEntry = entries[0];
    setBasketItems(entries);
    setSelectedSampleId(activeDemoPack.id);
    setScanError(null);
    setLastScannedImages([]);
    setActiveExtraction(activeEntry.extraction);
    setVerificationReport(activeEntry.report);
    setActiveBasketItemId(activeEntry.id);
    setRecallOutput(null);
    setReportDraft("");
    setLastTelemetry({
      feature: "4-Pack Pharmacy Counter Demo",
      mode: "CODE_VERIFIED (Ready for Nano Scan)",
      inferenceSource: "LOCAL_DETERMINISTIC",
      modelName: "counter-basket-demo",
      latencyMs: 1,
      cloudBytesSent: 0,
      timestamp: new Date().toISOString()
    });
  }

  function handleSelectBasketItem(item: CounterBasketItem) {
    setSelectedSampleId(null);
    setScanError(null);
    setLastScannedImages([]);
    setActiveExtraction(item.extraction);
    setVerificationReport(item.report);
    setActiveBasketItemId(item.id);
    setRecallOutput(null);
    setReportDraft("");
    navigateTo("verdict");
  }

  async function handleRemoveBasketItem(id: string) {
    await removeCounterBasketItem(id);
    setBasketItems((prev) => prev.filter((item) => item.id !== id));
    if (activeBasketItemId === id) {
      setActiveBasketItemId(null);
    }
  }

  async function handleClearBasket() {
    await clearCounterBasket();
    setBasketItems([]);
    setActiveBasketItemId(null);
  }

  function handleSelectSample(sample: SamplePackSpec) {
    setSelectedSampleId(sample.id);
    setScanError(null);
    setLastScannedImages([]);
    applyVerifiedExtraction(sample.referenceExtraction, {
      feature: "Sample Reference Inspector",
      mode: "CODE_VERIFIED (Ready for Nano Scan)",
      inferenceSource: "LOCAL_DETERMINISTIC",
      modelName: "sample-pack-reference",
      latencyMs: 1,
      cloudBytesSent: 0,
      timestamp: new Date().toISOString()
    });
  }

  function handleTryClonedDemo() {
    handleSelectSample(CLONED_SAMPLE);
    navigateTo("verdict");
  }

  function handleTryHeroSample(sampleId: string) {
    const sampleSpecs = samplePacksJson as SamplePackSpec[];
    const realSpecs = realPacksJson as SamplePackSpec[];
    const found =
      sampleSpecs.find((p) => p.id === sampleId) ??
      realSpecs.find((p) => p.id === sampleId) ??
      CLONED_SAMPLE;
    handleSelectSample(found);
    navigateTo("scan");
  }

  async function handleRunHybridScan(payload: { images: ScanImageInput[] }) {
    setScanning(true);
    setScanError(null);
    setLastScannedImages(payload.images);
    try {
      const res = await scanPackWithHybridAI({
        images: payload.images,
        routingMode
      });
      applyVerifiedExtraction(res.extraction, res.telemetry);
    } catch (err) {
      setScanError(err instanceof Error ? err.message : "Hybrid AI scan failed.");
    } finally {
      setScanning(false);
    }
  }

  async function handleEscalateToCloudScan() {
    if (lastScannedImages.length === 0) return;
    setScanning(true);
    setScanError(null);
    try {
      const res = await scanPackWithHybridAI({
        images: lastScannedImages,
        routingMode: "cloud"
      });
      applyVerifiedExtraction(res.extraction, res.telemetry);
    } catch (err) {
      setScanError(err instanceof Error ? err.message : "Cloud Vision escalation failed.");
    } finally {
      setScanning(false);
    }
  }

  function handleRunManualInspect(ext: PackExtraction) {
    setScanError(null);
    setLastScannedImages([]);
    applyVerifiedExtraction(ext, {
      feature: "Manual Extraction Inspector",
      mode: "MANUAL_INSPECTOR",
      inferenceSource: "MANUAL_INSPECTOR",
      modelName: "user-edited-fields",
      latencyMs: 1,
      cloudBytesSent: 0,
      timestamp: new Date().toISOString()
    });
  }

  async function handleAddCabinetItem(item: { name: string; kind: CabinetItem["kind"] }) {
    const created = await addCabinetItem(item);
    setCabinetItems((prev) => [...prev, created]);
  }

  async function handleRemoveCabinetItem(id: string) {
    await removeCabinetItem(id);
    setCabinetItems((prev) => prev.filter((item) => item.id !== id));
  }

  async function handleClearCabinet() {
    await clearCabinet();
    setCabinetItems([]);
    setPrivacyGuardOutput(null);
  }

  async function handleRunPrivacyCheck() {
    setCheckingPrivacy(true);
    try {
      const res = await runPrivateInteractionGuard({
        extractedIngredients: activeExtraction.genericIngredients,
        cabinetItems
      });
      setPrivacyGuardOutput(res);
      setLastTelemetry(res.telemetry);
    } finally {
      setCheckingPrivacy(false);
    }
  }

  async function handleCheckRecalls() {
    setCheckingRecalls(true);
    setCloudTab("recalls");
    try {
      const res = await checkLiveRecalls({
        extraction: activeExtraction,
        normalizedRegNumber:
          verificationReport?.normalizedReg.normalized ?? activeExtraction.nafdacRegNumber,
        simulateOffline: isBlackout
      });
      setRecallOutput(res);
      setLastTelemetry({
        feature: "Live Recall Verification",
        mode: "ONLY_IN_CLOUD + googleSearch",
        inferenceSource: res.inferenceSource,
        modelName: res.provenance,
        latencyMs: res.latencyMs,
        cloudBytesSent: res.inferenceSource === "IN_CLOUD" ? 420 : 0,
        timestamp: new Date().toISOString()
      });
    } finally {
      setCheckingRecalls(false);
    }
  }

  async function handleFindPharmacies(lat: number, lng: number) {
    setCheckingPharmacies(true);
    setCloudTab("pharmacies");
    try {
      const res = await findNearbyVerifiedPharmacies({
        latitude: lat,
        longitude: lng,
        queryContext: activeExtraction.brandName || "licensed pharmacy",
        simulateOffline: isBlackout
      });
      setPharmacyOutput(res);
      setLastTelemetry({
        feature: "Pharmacy Verification Lookup",
        mode: "ONLY_IN_CLOUD + googleMaps",
        inferenceSource: res.inferenceSource,
        modelName: res.provenance,
        latencyMs: res.latencyMs,
        cloudBytesSent: res.inferenceSource === "IN_CLOUD" ? 380 : 0,
        timestamp: new Date().toISOString()
      });
    } finally {
      setCheckingPharmacies(false);
    }
  }

  async function handleDraftReport() {
    if (!verificationReport) return;
    setDraftingReport(true);
    try {
      const res = await draftMedSafetyReport({
        extraction: activeExtraction,
        report: verificationReport,
        marketLocation,
        routingMode
      });
      setReportDraft(res.draftBody);
      setReportTelemetry(res.telemetry);
      setLastTelemetry(res.telemetry);
    } finally {
      setDraftingReport(false);
    }
  }

  async function handleQueueAlert() {
    if (!verificationReport || !reportDraft) return;
    const saved = await queueCounterfeitAlertReport({
      regNumber: verificationReport.normalizedReg.normalized,
      claimedBrand: activeExtraction.brandName || "Unknown Product",
      verdict: verificationReport.verdict,
      reportBody: reportDraft,
      simulateOffline: isBlackout
    });
    setQueuedReports((prev) => [saved, ...prev]);
  }

  async function handleFlushQueue() {
    const updated = await flushQueuedAlertReports(isBlackout);
    setQueuedReports(updated);
  }

  const currentWorkbenchRoute = route === "landing" ? "scan" : (route as WorkbenchRoute);
  const currentMeta = PAGE_META[currentWorkbenchRoute];

  const NAV_ITEMS: Array<{
    id: WorkbenchRoute;
    label: string;
    badge?: string | null;
    badgeTone?: "ok" | "danger" | "warn" | "pop";
  }> = [
    {
      id: "scan",
      label: PAGE_META.scan.navLabel,
      badge: basketItems.length > 0 ? String(basketItems.length) : null,
      badgeTone: "pop"
    },
    {
      id: "verdict",
      label: PAGE_META.verdict.navLabel,
      badge: verificationReport ? (verificationReport.isSafeToTrust ? "OK" : "FLAG") : null,
      badgeTone:
        verificationReport?.verdict === "REGISTRY_VERIFIED"
          ? "ok"
          : verificationReport?.verdict === "CLONED_NUMBER_SUSPECTED"
            ? "danger"
            : "warn"
    },
    {
      id: "private",
      label: PAGE_META.private.navLabel,
      badge:
        privacyGuardOutput && privacyGuardOutput.matches.length > 0
          ? String(privacyGuardOutput.matches.length)
          : null,
      badgeTone: "danger"
    },
    { id: "grounding", label: PAGE_META.grounding.navLabel },
    {
      id: "report",
      label: PAGE_META.report.navLabel,
      badge: queuedReports.length > 0 ? String(queuedReports.length) : null,
      badgeTone: "pop"
    },
    { id: "registry", label: PAGE_META.registry.navLabel }
  ];

  const activePackLabel = activeExtraction.brandName
    ? `${activeExtraction.brandName}${
        verificationReport?.normalizedReg.normalized
          ? ` (${verificationReport.normalizedReg.normalized})`
          : ""
      }`
    : verificationReport?.normalizedReg.normalized || null;

  function getBadgeColors(tone?: "ok" | "danger" | "warn" | "pop") {
    if (tone === "ok") return { bg: "var(--ok-soft)", color: "var(--ok)" };
    if (tone === "danger") return { bg: "var(--danger-soft)", color: "var(--danger)" };
    if (tone === "warn") return { bg: "var(--warn-soft)", color: "var(--warn)" };
    return { bg: "var(--surface-alt)", color: "var(--ink-muted)" };
  }

  return (
    <div id="nafcheck-root" className={`theme-${theme} min-h-screen flex flex-col`}>
      {route === "landing" ? (
        <LandingPage
          theme={theme}
          nanoStatus={nanoStatus}
          firebaseReady={firebaseReady}
          registryCounts={registryMeta.counts}
          onSelectTheme={selectTheme}
          onEnterWorkbench={(page = "scan") => navigateTo(page)}
          onTryClonedDemo={handleTryClonedDemo}
          onTrySample={handleTryHeroSample}
        />
      ) : (
        <>
          {/* Clean Sticky 64px Top Navbar (No Left Sidebar) */}
          <header
            className="sticky top-0 z-30 backdrop-blur-md"
            style={{
              background: "color-mix(in srgb, var(--bg) 88%, transparent)",
              borderBottom: "1px solid var(--line)"
            }}
          >
            <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
              <button
                type="button"
                onClick={() => navigateTo("landing")}
                className="flex shrink-0 cursor-pointer items-center gap-2.5 text-left"
                title="Return to NAFCHECK overview"
              >
                <NafCheckMarkSvg className="h-7 w-7" />
                <span
                  className="font-serif-ed text-lg font-semibold tracking-tight"
                  style={{ color: "var(--ink)" }}
                >
                  NAFCHECK
                </span>
              </button>

              {/* Desktop Center Navigation */}
              <nav className="hidden items-center gap-1 md:flex" aria-label="Workbench navigation">
                {NAV_ITEMS.map((item) => {
                  const active = currentWorkbenchRoute === item.id;
                  const bColors = getBadgeColors(item.badgeTone);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => navigateTo(item.id)}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-xs transition-colors"
                      style={{
                        background: active ? "var(--pop-soft)" : "transparent",
                        color: active ? "var(--pop)" : "var(--ink-muted)",
                        fontWeight: active ? 600 : 500
                      }}
                    >
                      <span>{item.label}</span>
                      {item.badge && (
                        <span
                          className="rounded-full px-1.5 py-0.5 font-mono-code text-[10px] font-semibold"
                          style={{
                            background: active ? "var(--pop)" : bColors.bg,
                            color: active ? "var(--pop-contrast)" : bColors.color
                          }}
                        >
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </nav>

              <div className="flex shrink-0 items-center gap-2">
                <ThemeSwitcher theme={theme} onSelectTheme={selectTheme} />
              </div>
            </div>

            {/* Mobile Horizontal Nav Strip */}
            <nav
              className="flex items-center justify-start gap-1 overflow-x-auto px-4 pb-2.5 md:hidden"
              aria-label="Mobile navigation"
            >
              {NAV_ITEMS.map((item) => {
                const active = currentWorkbenchRoute === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigateTo(item.id)}
                    className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full px-3 py-1 text-xs whitespace-nowrap transition-colors"
                    style={{
                      background: active ? "var(--pop-soft)" : "transparent",
                      color: active ? "var(--pop)" : "var(--ink-muted)",
                      fontWeight: active ? 600 : 500
                    }}
                  >
                    <span>{item.label}</span>
                    {item.badge && (
                      <span className="font-mono-code text-[10px] font-semibold">
                        ({item.badge})
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </header>

          {/* Slim Single-Row Hybrid Telemetry Context Strip */}
          <HybridTelemetryBar
            activePackLabel={activePackLabel}
            activeVerdict={verificationReport?.verdict ?? null}
            nanoStatus={nanoStatus}
            downloadProgress={downloadProgress}
            warmingUp={warmingUp}
            routingMode={routingMode}
            firebaseReady={firebaseReady}
            lastTelemetry={lastTelemetry}
            onWarmUp={handleWarmUp}
            onRefreshNano={handleRefreshNano}
            onChangeRoutingMode={setRoutingMode}
          />

          <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
            {/* Editorial Step Header */}
            <div className="mb-6">
              <div
                className="font-mono-code text-xs uppercase tracking-widest"
                style={{ color: "var(--pop)" }}
              >
                {currentMeta.step}
              </div>
              <h1 className="font-serif-ed m-0 mt-1.5 text-2xl font-normal tracking-tight sm:text-3xl">
                {currentMeta.title}
              </h1>
              <p className="m-0 mt-1.5 max-w-2xl text-xs leading-relaxed sm:text-sm" style={{ color: "var(--ink-muted)" }}>
                {currentMeta.subtitle}
              </p>
            </div>

            {currentWorkbenchRoute === "scan" && (
              <ScannerView
                scanning={scanning}
                scanError={scanError}
                routingMode={routingMode}
                activeExtraction={activeExtraction}
                report={verificationReport}
                selectedSampleId={selectedSampleId}
                basketItems={basketItems}
                activeBasketItemId={activeBasketItemId}
                marketLocation={marketLocation}
                onSelectSample={handleSelectSample}
                onRunHybridScan={handleRunHybridScan}
                onRunManualInspect={handleRunManualInspect}
                onOpenVerdict={() => navigateTo("verdict")}
                onSelectBasketItem={handleSelectBasketItem}
                onRemoveBasketItem={handleRemoveBasketItem}
                onClearBasket={handleClearBasket}
                onLoadPharmacyCounterDemo={handleLoadPharmacyCounterDemo}
              />
            )}

            {currentWorkbenchRoute === "verdict" && (
              <VerificationCard
                extraction={activeExtraction}
                report={verificationReport}
                canEscalateToCloud={
                  firebaseReady &&
                  lastScannedImages.length > 0 &&
                  lastTelemetry?.inferenceSource === "ON_DEVICE"
                }
                escalating={scanning}
                onEscalateToCloud={handleEscalateToCloudScan}
                onDraftReport={() => {
                  navigateTo("report");
                  handleDraftReport();
                }}
                onBackToScanner={() => navigateTo("scan")}
                onOpenPrivateGuard={() => navigateTo("private")}
                onOpenCloudGrounding={() => navigateTo("grounding")}
              />
            )}

            {currentWorkbenchRoute === "private" && (
              <PrivateCabinet
                cabinetItems={cabinetItems}
                extractedIngredients={activeExtraction.genericIngredients}
                activeBrandName={activeExtraction.brandName}
                guardOutput={privacyGuardOutput}
                checking={checkingPrivacy}
                onAddItem={handleAddCabinetItem}
                onRemoveItem={handleRemoveCabinetItem}
                onClearAll={handleClearCabinet}
                onRunPrivacyCheck={handleRunPrivacyCheck}
                onOpenScanner={() => navigateTo("scan")}
              />
            )}

            {currentWorkbenchRoute === "grounding" && (
              <div className="space-y-5">
                {/* Sub-view Switcher: Live Recalls vs Verified Pharmacies Map */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div
                    className="inline-flex rounded-full p-1 text-xs"
                    style={{ background: "var(--surface-alt)", border: "1px solid var(--line)" }}
                  >
                    <button
                      type="button"
                      onClick={() => setCloudTab("recalls")}
                      className="cursor-pointer rounded-full px-4 py-1.5 transition-colors"
                      style={{
                        background: cloudTab === "recalls" ? "var(--surface)" : "transparent",
                        color: cloudTab === "recalls" ? "var(--ink)" : "var(--ink-muted)",
                        fontWeight: cloudTab === "recalls" ? 600 : 500,
                        border:
                          cloudTab === "recalls"
                            ? "1px solid var(--line)"
                            : "1px solid transparent"
                      }}
                    >
                      Live Recall Check
                    </button>
                    <button
                      type="button"
                      onClick={() => setCloudTab("pharmacies")}
                      className="cursor-pointer rounded-full px-4 py-1.5 transition-colors"
                      style={{
                        background: cloudTab === "pharmacies" ? "var(--surface)" : "transparent",
                        color: cloudTab === "pharmacies" ? "var(--ink)" : "var(--ink-muted)",
                        fontWeight: cloudTab === "pharmacies" ? 600 : 500,
                        border:
                          cloudTab === "pharmacies"
                            ? "1px solid var(--line)"
                            : "1px solid transparent"
                      }}
                    >
                      Verified Pharmacies Map
                    </button>
                  </div>

                  <span className="font-mono-code text-xs" style={{ color: "var(--ink-muted)" }}>
                    Cloud Grounding · Auto Offline Fallback
                  </span>
                </div>

                {cloudTab === "recalls" ? (
                  <RecallGrounding
                    output={recallOutput}
                    loading={checkingRecalls}
                    hasPack={Boolean(
                      activeExtraction.brandName || activeExtraction.nafdacRegNumber
                    )}
                    activePackTitle={activePackLabel ?? undefined}
                    onCheckRecalls={handleCheckRecalls}
                    onOpenScanner={() => navigateTo("scan")}
                  />
                ) : (
                  <PharmacyMapLinks
                    output={pharmacyOutput}
                    loading={checkingPharmacies}
                    onFindPharmacies={handleFindPharmacies}
                  />
                )}
              </div>
            )}

            {currentWorkbenchRoute === "report" && (
              <ReportDrafterPanel
                draftBody={reportDraft}
                telemetry={reportTelemetry}
                drafting={draftingReport}
                canDraft={Boolean(verificationReport)}
                marketLocation={marketLocation}
                queuedReports={queuedReports}
                onLocationChange={setMarketLocation}
                onDraftReport={handleDraftReport}
                onQueueAlert={handleQueueAlert}
                onFlushQueue={handleFlushQueue}
                onOpenScanner={() => navigateTo("scan")}
              />
            )}

            {currentWorkbenchRoute === "registry" && (
              <section className="nc-card p-5">
                <div
                  className="flex flex-wrap items-center justify-between gap-4 pb-4"
                  style={{ borderBottom: "1px solid var(--line)" }}
                >
                  <div>
                    <h2
                      className="flex items-center gap-2 text-sm font-semibold tracking-tight"
                      style={{ color: "var(--ink)" }}
                    >
                      <Database className="h-4 w-4" style={{ color: "var(--pop)" }} />
                      Verifiable Offline Registry Explorer ({registryMeta.counts.total} rows)
                    </h2>
                    <p className="mt-0.5 text-xs" style={{ color: "var(--ink-muted)" }}>
                      Fetched cleanly via{" "}
                      <span className="font-mono-code">scripts/fetch-registry.mjs</span> (
                      {registryMeta.fetchedAt.slice(0, 10)}). Zero AI-invented records.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div
                      className="inline-flex rounded-full p-1 text-xs"
                      style={{ background: "var(--surface-alt)", border: "1px solid var(--line)" }}
                    >
                      {(
                        [
                          ["ALL", `All (${registryMeta.counts.total})`],
                          ["NAFDAC_GREENBOOK", `NAFDAC (${registryMeta.counts.nafdacGreenbook})`],
                          ["OPENFDA_NDC", `OpenFDA (${registryMeta.counts.openfdaNdc})`]
                        ] as const
                      ).map(([key, label]) => {
                        const active = registryFilter === key;
                        return (
                          <button
                            key={key}
                            type="button"
                            onClick={() => setRegistryFilter(key)}
                            className="cursor-pointer rounded-full px-3 py-1 transition-colors"
                            style={{
                              background: active ? "var(--surface)" : "transparent",
                              color: active ? "var(--ink)" : "var(--ink-muted)",
                              fontWeight: active ? 600 : 500,
                              border: active ? "1px solid var(--line)" : "1px solid transparent"
                            }}
                          >
                            {label}
                          </button>
                        );
                      })}
                    </div>

                    <div className="relative min-w-[240px]">
                      <Search
                        className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5"
                        style={{ color: "var(--ink-muted)" }}
                      />
                      <input
                        type="text"
                        value={registryQuery}
                        onChange={(e) => setRegistryQuery(e.target.value)}
                        placeholder="Search NRN, NDC, brand, or active…"
                        className="nc-input w-full py-2 pl-8 pr-3 text-xs"
                      />
                    </div>
                  </div>
                </div>

                <div
                  className="mt-4 overflow-x-auto rounded-xl"
                  style={{ border: "1px solid var(--line)" }}
                >
                  <table className="w-full text-left text-xs">
                    <thead
                      className="font-mono-code text-xs uppercase"
                      style={{
                        background: "var(--surface-alt)",
                        borderBottom: "1px solid var(--line)",
                        color: "var(--ink-muted)"
                      }}
                    >
                      <tr>
                        <th className="px-3.5 py-2.5 font-semibold">Reg / NDC</th>
                        <th className="px-3.5 py-2.5 font-semibold">Product Brand</th>
                        <th className="px-3.5 py-2.5 font-semibold">Active Ingredients</th>
                        <th className="px-3.5 py-2.5 font-semibold">Manufacturer</th>
                        <th className="px-3.5 py-2.5 font-semibold">Status</th>
                        <th className="px-3.5 py-2.5 font-semibold">Source</th>
                      </tr>
                    </thead>
                    <tbody>
                      {registryPreview.map((r, idx) => (
                        <tr
                          key={r.id}
                          style={{
                            borderTop: idx > 0 ? "1px solid var(--line)" : undefined
                          }}
                        >
                          <td
                            className="px-3.5 py-2.5 font-mono-code font-semibold"
                            style={{ color: "var(--ink)" }}
                          >
                            {r.regNumber}
                          </td>
                          <td className="px-3.5 py-2.5 font-semibold" style={{ color: "var(--ink)" }}>
                            {r.brandName}
                          </td>
                          <td className="px-3.5 py-2.5" style={{ color: "var(--ink-muted)" }}>
                            {r.genericIngredients.join(", ")}
                          </td>
                          <td className="px-3.5 py-2.5" style={{ color: "var(--ink-muted)" }}>
                            {r.manufacturer}
                          </td>
                          <td className="px-3.5 py-2.5">
                            <span
                              className="rounded-full px-2.5 py-0.5 font-mono-code text-xs font-semibold"
                              style={{
                                background:
                                  r.status === "Active" ? "var(--ok-soft)" : "var(--surface-alt)",
                                color: r.status === "Active" ? "var(--ok)" : "var(--ink-muted)"
                              }}
                            >
                              {r.status}
                            </span>
                          </td>
                          <td className="px-3.5 py-2.5">
                            <a
                              href={r.sourceUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 font-semibold underline"
                              style={{ color: "var(--pop)" }}
                            >
                              {r.registry === "NAFDAC_GREENBOOK" ? "Greenbook" : "OpenFDA"}
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}
          </main>

          <footer
            className="mt-auto px-6 py-4 text-center text-xs"
            style={{
              background: "var(--surface)",
              borderTop: "1px solid var(--line)",
              color: "var(--ink-muted)"
            }}
          >
            NafCheck is an educational verification and counterfeit-awareness aid, not medical
            advice, emergency triage, or a substitute for a licensed pharmacist or NAFDAC testing. ·
            Apache-2.0 Open Source ·{" "}
            <a
              href="/nano-benchmark.html"
              className="font-mono-code underline"
              style={{ color: "var(--ink)" }}
            >
              Chrome Nano Benchmark ↗
            </a>
          </footer>
        </>
      )}
    </div>
  );
}
