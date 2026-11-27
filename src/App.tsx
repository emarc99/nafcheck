import { useEffect, useState } from "react";
import {
  ArrowLeft,
  Database,
  ExternalLink,
  FileWarning,
  Globe,
  Lock,
  Moon,
  ScanLine,
  Search,
  ShieldCheck,
  Sun
} from "lucide-react";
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
import { HybridTelemetryBar } from "./components/HybridTelemetryBar";
import { LandingPage, type ShellTheme, type WorkbenchRoute } from "./components/LandingPage";
import { PharmacyMapLinks } from "./components/PharmacyMapLinks";
import { PrivateCabinet } from "./components/PrivateCabinet";
import { RecallGrounding } from "./components/RecallGrounding";
import { ReportDrafterPanel } from "./components/ReportDrafterPanel";
import { ScannerView } from "./components/ScannerView";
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

const PAGE_TITLES: Record<WorkbenchRoute, string> = {
  scan: "01 · Counter Scanner & Basket",
  verdict: "02 · Forensic Pack Diff",
  private: "03 · Private Health Vault (0 KB)",
  grounding: "04 · Live Recalls & Pharmacies",
  report: "05 · NAFDAC Alert Draft",
  registry: "06 · Verified Registry Index"
};

export default function App() {
  const [route, setRoute] = useState<AppRoute>(() =>
    typeof window !== "undefined" ? parseRouteFromHash(window.location.hash) : "landing"
  );

  const [theme, setTheme] = useState<ShellTheme>(() => {
    if (typeof window === "undefined") return "obsidian";
    const saved = window.localStorage.getItem("nafcheck-theme");
    return saved === "light" ? "light" : "obsidian";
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

  function toggleTheme() {
    setTheme((prev) => {
      const next: ShellTheme = prev === "obsidian" ? "light" : "obsidian";
      try {
        window.localStorage.setItem("nafcheck-theme", next);
      } catch {
        // ignore storage restriction
      }
      return next;
    });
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

  if (route === "landing") {
    return (
      <LandingPage
        theme={theme}
        nanoStatus={nanoStatus}
        firebaseReady={firebaseReady}
        registryCounts={registryMeta.counts}
        onToggleTheme={toggleTheme}
        onEnterWorkbench={(page = "scan") => navigateTo(page)}
        onTryClonedDemo={handleTryClonedDemo}
      />
    );
  }

  const isObsidian = theme === "obsidian";
  const currentWorkbenchRoute = route as WorkbenchRoute;

  const NAV_ITEMS: Array<{
    id: WorkbenchRoute;
    num: string;
    label: string;
    icon: typeof ScanLine;
    badge?: string | null;
    badgeTone?: "green" | "red" | "amber" | "blue";
  }> = [
    {
      id: "scan",
      num: "01",
      label: "Scan Pack",
      icon: ScanLine,
      badge: basketItems.length > 0 ? String(basketItems.length) : null,
      badgeTone: "blue"
    },
    {
      id: "verdict",
      num: "02",
      label: "Forensic Diff",
      icon: ShieldCheck,
      badge: verificationReport ? (verificationReport.isSafeToTrust ? "OK" : "FLAG") : null,
      badgeTone: verificationReport?.verdict === "REGISTRY_VERIFIED"
        ? "green"
        : verificationReport?.verdict === "CLONED_NUMBER_SUSPECTED"
          ? "red"
          : "amber"
    },
    {
      id: "private",
      num: "03",
      label: "Private 0 KB",
      icon: Lock,
      badge:
        privacyGuardOutput && privacyGuardOutput.matches.length > 0
          ? String(privacyGuardOutput.matches.length)
          : null,
      badgeTone: "red"
    },
    { id: "grounding", num: "04", label: "Recalls & Maps", icon: Globe },
    {
      id: "report",
      num: "05",
      label: "Alert Draft",
      icon: FileWarning,
      badge: queuedReports.length > 0 ? String(queuedReports.length) : null,
      badgeTone: "blue"
    },
    { id: "registry", num: "06", label: "Registry Index", icon: Database }
  ];

  const activePackLabel = activeExtraction.brandName
    ? `${activeExtraction.brandName}${
        verificationReport?.normalizedReg.normalized
          ? ` (${verificationReport.normalizedReg.normalized})`
          : ""
      }`
    : verificationReport?.normalizedReg.normalized || null;

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#09090B] grid grid-cols-1 lg:grid-cols-[216px_1fr]">
      {/* Dedicated Left App Navigation Rail (Workbench Only) */}
      <aside
        className={`flex flex-col justify-between gap-4 p-3.5 lg:sticky lg:top-0 lg:h-screen ${
          isObsidian
            ? "bg-[#09090B] text-white border-b border-[#27272A] lg:border-b-0"
            : "bg-white text-[#09090B] border-b border-slate-200 lg:border-b-0 lg:border-r"
        }`}
      >
        <div className="space-y-4">
          {/* Brand + Back to Overview */}
          <div className="flex items-center justify-between gap-2 px-1">
            <div className="flex items-center gap-2">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#0038FF] font-mono-code text-xs font-extrabold text-white">
                N
              </div>
              <span className="text-sm font-extrabold tracking-tight">NAFCHECK</span>
            </div>
            <button
              type="button"
              onClick={() => navigateTo("landing")}
              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold transition ${
                isObsidian
                  ? "text-slate-400 hover:bg-[#18181B] hover:text-white"
                  : "text-slate-500 hover:bg-slate-100 hover:text-[#09090B]"
              }`}
            >
              <ArrowLeft className="h-3 w-3" /> Home
            </button>
          </div>

          <nav className="grid grid-cols-2 gap-1 sm:grid-cols-3 lg:grid-cols-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = currentWorkbenchRoute === item.id;
              const pillCls =
                item.badgeTone === "green"
                  ? "bg-[#00B85C] text-white"
                  : item.badgeTone === "red"
                    ? "bg-[#E60023] text-white"
                    : item.badgeTone === "blue"
                      ? "bg-[#0038FF] text-white"
                      : "bg-amber-500 text-white";

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateTo(item.id)}
                  className={`flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-xs font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${
                    active
                      ? "bg-[#0038FF] text-white shadow-xs"
                      : isObsidian
                        ? "text-slate-300 hover:bg-[#18181B] hover:text-white"
                        : "text-slate-700 hover:bg-slate-100 hover:text-[#09090B]"
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <Icon className="h-3.5 w-3.5 shrink-0 opacity-85" />
                    <span className="truncate">
                      <span className="mr-1 font-mono-code opacity-65">{item.num}</span>
                      {item.label}
                    </span>
                  </span>
                  {item.badge && (
                    <span
                      className={`shrink-0 rounded px-1.5 py-0.5 font-mono-code text-[10px] font-bold ${
                        active ? "bg-white/20 text-white" : pillCls
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-2">
          <button
            type="button"
            onClick={toggleTheme}
            className={`w-full inline-flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs font-bold transition ${
              isObsidian
                ? "border-[#27272A] bg-[#18181B] text-white hover:border-white/30"
                : "border-slate-200 bg-[#F8FAFC] text-[#09090B] hover:bg-slate-100"
            }`}
          >
            <span className="inline-flex items-center gap-1.5">
              {isObsidian ? (
                <Sun className="h-3.5 w-3.5 text-amber-400" />
              ) : (
                <Moon className="h-3.5 w-3.5 text-slate-700" />
              )}
              {isObsidian ? "Light Mode" : "Dark Mode"}
            </span>
          </button>

          <div
            className={`rounded-lg border p-2.5 text-xs ${
              isObsidian
                ? "border-[#27272A] bg-[#18181B] text-slate-300"
                : "border-slate-200 bg-[#F8FAFC] text-slate-600"
            }`}
          >
            <div className="font-mono-code font-bold text-[#00B85C]">
              {firebaseReady ? "Firebase AI Ready" : "Offline Local Ready"}
            </div>
            <div className="mt-0.5">{registryMeta.counts.total} Verified Rows</div>
          </div>
        </div>
      </aside>

      {/* Main Dedicated Single-Page Container */}
      <div className="flex min-w-0 flex-col">
        <HybridTelemetryBar
          pageTitle={PAGE_TITLES[currentWorkbenchRoute]}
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

        <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-6 sm:px-8">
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
                <div className="inline-flex overflow-hidden rounded-lg border border-slate-300 bg-white p-0.5 text-xs font-bold shadow-xs">
                  <button
                    type="button"
                    onClick={() => setCloudTab("recalls")}
                    className={`rounded-md px-4 py-2 transition ${
                      cloudTab === "recalls"
                        ? "bg-[#0038FF] text-white"
                        : "text-slate-700 hover:text-[#09090B]"
                    }`}
                  >
                    Live Recall Check
                  </button>
                  <button
                    type="button"
                    onClick={() => setCloudTab("pharmacies")}
                    className={`rounded-md px-4 py-2 transition ${
                      cloudTab === "pharmacies"
                        ? "bg-[#0038FF] text-white"
                        : "text-slate-700 hover:text-[#09090B]"
                    }`}
                  >
                    Verified Pharmacies Map
                  </button>
                </div>

                <span className="font-mono-code text-xs text-slate-500">
                  Cloud Grounding · Auto Offline Fallback
                </span>
              </div>

              {cloudTab === "recalls" ? (
                <RecallGrounding
                  output={recallOutput}
                  loading={checkingRecalls}
                  hasPack={Boolean(activeExtraction.brandName || activeExtraction.nafdacRegNumber)}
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
            <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
                <div>
                  <h2 className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider text-[#09090B]">
                    <Database className="h-4 w-4 text-[#0038FF]" />
                    Verifiable Offline Registry Explorer ({registryMeta.counts.total} rows)
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-600">
                    Fetched cleanly via{" "}
                    <span className="font-mono-code">scripts/fetch-registry.mjs</span> (
                    {registryMeta.fetchedAt.slice(0, 10)}). Zero AI-invented records.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="inline-flex overflow-hidden rounded-lg border border-slate-200 bg-[#F8FAFC] p-0.5 text-xs font-bold">
                    {(
                      [
                        ["ALL", `All (${registryMeta.counts.total})`],
                        ["NAFDAC_GREENBOOK", `NAFDAC (${registryMeta.counts.nafdacGreenbook})`],
                        ["OPENFDA_NDC", `OpenFDA (${registryMeta.counts.openfdaNdc})`]
                      ] as const
                    ).map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setRegistryFilter(key)}
                        className={`rounded-md px-3 py-1.5 transition ${
                          registryFilter === key
                            ? "bg-[#09090B] text-white shadow-xs"
                            : "text-slate-600 hover:text-[#09090B]"
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  <div className="relative min-w-[240px]">
                    <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                    <input
                      type="text"
                      value={registryQuery}
                      onChange={(e) => setRegistryQuery(e.target.value)}
                      placeholder="Search NRN, NDC, brand, or active…"
                      className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-8 pr-3 text-xs"
                    />
                  </div>
                </div>
              </div>

              <div className="mt-4 overflow-x-auto rounded-lg border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-[#F8FAFC] font-mono-code text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-3.5 py-2.5">Reg / NDC</th>
                      <th className="px-3.5 py-2.5">Product Brand</th>
                      <th className="px-3.5 py-2.5">Active Ingredients</th>
                      <th className="px-3.5 py-2.5">Manufacturer</th>
                      <th className="px-3.5 py-2.5">Status</th>
                      <th className="px-3.5 py-2.5">Source</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {registryPreview.map((r) => (
                      <tr key={r.id} className="hover:bg-slate-50">
                        <td className="px-3.5 py-2.5 font-mono-code font-bold text-[#09090B]">
                          {r.regNumber}
                        </td>
                        <td className="px-3.5 py-2.5 font-semibold text-[#09090B]">
                          {r.brandName}
                        </td>
                        <td className="px-3.5 py-2.5 text-slate-600">
                          {r.genericIngredients.join(", ")}
                        </td>
                        <td className="px-3.5 py-2.5 text-slate-600">{r.manufacturer}</td>
                        <td className="px-3.5 py-2.5">
                          <span
                            className={`rounded px-2 py-0.5 font-mono-code text-xs font-bold ${
                              r.status === "Active"
                                ? "bg-[#ECFDF5] text-[#065F46]"
                                : "bg-slate-100 text-slate-700"
                            }`}
                          >
                            {r.status}
                          </span>
                        </td>
                        <td className="px-3.5 py-2.5">
                          <a
                            href={r.sourceUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 font-bold text-[#0038FF] underline"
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

        <footer className="mt-auto border-t border-slate-200 bg-white px-6 py-4 text-center text-xs text-slate-500">
          NafCheck is an educational verification and counterfeit-awareness aid, not medical advice,
          emergency triage, or a substitute for a licensed pharmacist or NAFDAC testing. · Apache-2.0
          Open Source ·{" "}
          <a
            href="/nano-benchmark.html"
            className="font-mono-code font-semibold text-slate-600 underline hover:text-[#0038FF]"
          >
            Chrome Nano Benchmark ↗
          </a>
        </footer>
      </div>
    </div>
  );
}
