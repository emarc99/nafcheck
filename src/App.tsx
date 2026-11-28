import { useEffect, useState } from "react";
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
import { CounterBasketPanel } from "./components/CounterBasketPanel";
import { NafCheckMarkSvg } from "./components/ForensicDiagrams";
import { JudgeModeDrawer } from "./components/JudgeModeDrawer";
import { PharmacyMapLinks } from "./components/PharmacyMapLinks";
import { PrivateCabinet } from "./components/PrivateCabinet";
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
import { summarizeCounterBasket } from "./guard/counter-basket";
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

type AppRoute = "scan" | "verdict" | "slip" | "meds" | "pharmacy";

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

function parseRouteFromHash(hash: string): AppRoute {
  const clean = hash.replace(/^#\/?/, "").toLowerCase();
  if (clean === "verdict") return "verdict";
  if (clean === "slip" || clean === "report") return "slip";
  if (clean === "meds" || clean === "private") return "meds";
  if (clean === "pharmacy" || clean === "grounding") return "pharmacy";
  return "scan";
}

export default function App() {
  const [route, setRoute] = useState<AppRoute>(() =>
    typeof window !== "undefined" ? parseRouteFromHash(window.location.hash) : "scan"
  );

  const [theme, setTheme] = useState<ShellTheme>(() => {
    if (typeof window === "undefined") return "formulary";
    const saved = window.localStorage.getItem("nafcheck-theme");
    if (saved === "uv" || saved === "obsidian") return "uv";
    return "formulary";
  });

  const [judgeMode, setJudgeMode] = useState(false);
  const [showTechnicalChecks, setShowTechnicalChecks] = useState(false);

  const [nanoStatus, setNanoStatus] = useState<NanoAvailability>("unavailable");
  const [downloadProgress, setDownloadProgress] = useState<number | null>(null);
  const [warmingUp, setWarmingUp] = useState(false);
  const [routingMode, setRoutingMode] = useState<RoutingMode>("auto");
  const [firebaseReady] = useState(() => isFirebaseConfigured());

  const [selectedSampleId, setSelectedSampleId] = useState<string | null>(null);
  const [activeExtraction, setActiveExtraction] = useState<PackExtraction>(EMPTY_EXTRACTION);
  const [verificationReport, setVerificationReport] = useState<ProvenVerificationReport | null>(null);
  const [packTelemetry, setPackTelemetry] = useState<InferenceTelemetry | null>(null);
  const [lastTelemetry, setLastTelemetry] = useState<InferenceTelemetry | null>(null);
  const [lastScannedImages, setLastScannedImages] = useState<ScanImageInput[]>([]);

  const [basketItems, setBasketItems] = useState<CounterBasketItem[]>([]);
  const [activeBasketItemId, setActiveBasketItemId] = useState<string | null>(null);

  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);

  const [cabinetItems, setCabinetItems] = useState<CabinetItem[]>([]);
  const [privacyGuardOutput, setPrivacyGuardOutput] = useState<PrivacyGuardOutput | null>(null);
  const [checkingPrivacy, setCheckingPrivacy] = useState(false);

  const [recallOutput, setRecallOutput] = useState<RecallSearchOutput | null>(null);
  const [checkingRecalls, setCheckingRecalls] = useState(false);

  const [pharmacyOutput, setPharmacyOutput] = useState<PharmacySearchOutput | null>(null);
  const [checkingPharmacies, setCheckingPharmacies] = useState(false);

  const [marketLocation, setMarketLocation] = useState("Idumota / Ikeja Counter, Lagos");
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

  useEffect(() => {
    if (route === "meds" && activeExtraction.genericIngredients.length > 0) {
      let cancelled = false;
      runPrivateInteractionGuard({
        extractedIngredients: activeExtraction.genericIngredients,
        cabinetItems
      }).then((res) => {
        if (!cancelled) {
          setPrivacyGuardOutput(res);
          setLastTelemetry(res.telemetry);
        }
      });
      return () => {
        cancelled = true;
      };
    }
  }, [route, activeExtraction, cabinetItems]);

  function navigateTo(nextRoute: AppRoute) {
    setRoute(nextRoute);
    if (typeof window !== "undefined") {
      if (nextRoute === "scan") {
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
    setPackTelemetry(telemetry);
    setLastTelemetry(telemetry);
    const report = verifyPackExtraction(ext);
    setVerificationReport(report);
    setRecallOutput(null);
    setReportDraft("");
    setPrivacyGuardOutput(null);

    const brandName = ext.brandName || "Unlabeled pack";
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
      labelMatchesRegistry: report.labelMatchesRegistry,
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
      findPack("sample-counterfeit-cloned"),
      findPack("sample-yoghurt-prefix"),
      findPack("real-dedeons-syrup", "sample-date-anomaly"),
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
        labelMatchesRegistry: rep.labelMatchesRegistry,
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
    setPrivacyGuardOutput(null);
    const demoTelemetry: InferenceTelemetry = {
      feature: "4-pack counter visit check",
      mode: "LOCAL_DETERMINISTIC",
      inferenceSource: "LOCAL_DETERMINISTIC",
      modelName: "nafdac-local-rules",
      latencyMs: 18,
      cloudBytesSent: 0,
      timestamp: new Date().toISOString()
    };
    setPackTelemetry(demoTelemetry);
    setLastTelemetry(demoTelemetry);
    navigateTo("verdict");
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
    setPrivacyGuardOutput(null);
    setPackTelemetry({
      feature: "Counter slip item",
      mode: item.inferenceSource,
      inferenceSource: item.inferenceSource,
      modelName: "counter-slip-local",
      latencyMs: 1,
      cloudBytesSent: item.cloudBytesSent,
      timestamp: item.scannedAt
    });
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

  function handleSelectSample(sample: SamplePackSpec, goToVerdict = true) {
    setSelectedSampleId(sample.id);
    setScanError(null);
    setLastScannedImages([]);
    applyVerifiedExtraction(sample.referenceExtraction, {
      feature: sample.isRealPhoto ? "Real pack label check" : "Counter number check",
      mode: "LOCAL_DETERMINISTIC",
      inferenceSource: "LOCAL_DETERMINISTIC",
      modelName: "nafdac-local-rules",
      latencyMs: 12,
      cloudBytesSent: 0,
      timestamp: new Date().toISOString()
    });
    if (goToVerdict) {
      navigateTo("verdict");
    }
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
      navigateTo("verdict");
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
      setScanError(err instanceof Error ? err.message : "Cloud clarity scan failed.");
    } finally {
      setScanning(false);
    }
  }

  function handleRunManualInspect(ext: PackExtraction) {
    setSelectedSampleId(null);
    setScanError(null);
    setLastScannedImages([]);
    applyVerifiedExtraction(ext, {
      feature: "Paired number and product match",
      mode: "LOCAL_DETERMINISTIC",
      inferenceSource: "LOCAL_DETERMINISTIC",
      modelName: "nafdac-local-rules",
      latencyMs: 9,
      cloudBytesSent: 0,
      timestamp: new Date().toISOString()
    });
    navigateTo("verdict");
  }

  async function handleAddCabinetItem(item: { name: string; kind: CabinetItem["kind"] }) {
    const clean = item.name.trim().toLowerCase();
    if (!clean) return;
    if (cabinetItems.some((existing) => existing.name.trim().toLowerCase() === clean)) {
      return;
    }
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
    try {
      const res = await checkLiveRecalls({
        extraction: activeExtraction,
        normalizedRegNumber:
          verificationReport?.normalizedReg.normalized ?? activeExtraction.nafdacRegNumber,
        simulateOffline: isBlackout
      });
      setRecallOutput(res);
      setLastTelemetry({
        feature: "Live recall check",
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
    try {
      const res = await findNearbyVerifiedPharmacies({
        latitude: lat,
        longitude: lng,
        queryContext: activeExtraction.brandName || "licensed pharmacy",
        simulateOffline: isBlackout
      });
      setPharmacyOutput(res);
      setLastTelemetry({
        feature: "Backup pharmacy lookup",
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
      claimedBrand: activeExtraction.brandName || "Unknown product",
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

  const basketSummary = summarizeCounterBasket(basketItems);
  const checkTabActive = route === "scan" || route === "verdict";

  const TOP_TABS: Array<{
    id: AppRoute;
    label: string;
    active: boolean;
    count?: string;
  }> = [
    { id: "scan", label: "Check pack", active: checkTabActive },
    {
      id: "slip",
      label: "Counter slip",
      active: route === "slip",
      count: basketItems.length > 0 ? String(basketItems.length) : undefined
    },
    { id: "meds", label: "My meds", active: route === "meds" }
  ];

  return (
    <div id="nafcheck-root" className={`theme-${theme} flex min-h-screen flex-col`}>
      {/* Single-Line Flush Header (No hero overlap, clean hairline separation) */}
      <header
        className="sticky top-0 z-30 border-b nc-ui-shift"
        style={{ backgroundColor: "var(--bg)", borderColor: "var(--line)" }}
      >
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-3 sm:gap-4 sm:px-6">
          <button
            type="button"
            onClick={() => navigateTo("scan")}
            className="flex shrink-0 cursor-pointer items-center gap-2 text-left sm:gap-2.5"
            title="Check pack"
          >
            <NafCheckMarkSvg className="h-6 w-6 sm:h-7 sm:w-7" />
            <span
              className="font-display t-brand font-semibold"
              style={{ color: "var(--ink)" }}
            >
              NafCheck
            </span>
          </button>

          {/* Desktop 3-Tab Nav: Check pack | Counter slip | My meds */}
          <nav className="hidden items-center gap-7 sm:flex" aria-label="Main navigation">
            {TOP_TABS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateTo(item.id)}
                className="nc-ui-shift cursor-pointer border-b-2 py-5 t-sm whitespace-nowrap"
                style={{
                  borderColor: item.active ? "var(--pop)" : "transparent",
                  color: item.active ? "var(--ink)" : "var(--ink-muted)",
                  fontWeight: item.active ? 600 : 400
                }}
              >
                <span>{item.label}</span>
                {item.count && (
                  <span className="num-tabular ml-1.5" style={{ color: "var(--pop)" }}>
                    ({item.count})
                  </span>
                )}
              </button>
            ))}
          </nav>

          <div className="flex shrink-0 items-center gap-2.5 sm:gap-4">
            <ThemeSwitcher theme={theme} onSelectTheme={selectTheme} />
            <button
              type="button"
              onClick={() => setJudgeMode((v) => !v)}
              aria-pressed={judgeMode}
              className="nc-ui-shift inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 t-sm font-medium sm:gap-2 sm:px-3"
              style={{
                backgroundColor: judgeMode ? "var(--pop)" : "var(--surface)",
                color: judgeMode ? "var(--pop-contrast)" : "var(--ink)",
                borderColor: judgeMode ? "var(--pop)" : "var(--line)"
              }}
            >
              <span>Judge</span>
              <span className="num-tabular" style={{ opacity: 0.85 }}>
                {judgeMode ? "On" : "Off"}
              </span>
            </button>
          </div>
        </div>

        {/* Mobile Nav Strip */}
        <nav
          className="flex items-center justify-around border-t px-4 sm:hidden"
          style={{ borderColor: "var(--line)" }}
          aria-label="Mobile navigation"
        >
          {TOP_TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => navigateTo(item.id)}
              className="nc-ui-shift cursor-pointer border-b-2 py-2.5 t-sm whitespace-nowrap"
              style={{
                borderColor: item.active ? "var(--pop)" : "transparent",
                color: item.active ? "var(--ink)" : "var(--ink-muted)",
                fontWeight: item.active ? 600 : 400
              }}
            >
              {item.label}
              {item.count ? ` (${item.count})` : ""}
            </button>
          ))}
        </nav>
      </header>

      <div className="flex flex-1 flex-col lg:flex-row">
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6">
          {route === "scan" && (
            <ScannerView
              scanning={scanning}
              scanError={scanError}
              routingMode={routingMode}
              activeExtraction={activeExtraction}
              selectedSampleId={selectedSampleId}
              onSelectSample={handleSelectSample}
              onRunHybridScan={handleRunHybridScan}
              onRunManualInspect={handleRunManualInspect}
              onLoadPharmacyCounterDemo={handleLoadPharmacyCounterDemo}
            />
          )}

          {route === "verdict" && (
            <VerificationCard
              extraction={activeExtraction}
              report={verificationReport}
              lastTelemetry={packTelemetry}
              routingMode={routingMode}
              basketItems={basketItems}
              recallOutput={recallOutput}
              checkingRecalls={checkingRecalls}
              showTechnicalChecks={judgeMode && showTechnicalChecks}
              canEscalateToCloud={
                firebaseReady &&
                lastScannedImages.length > 0 &&
                packTelemetry?.inferenceSource === "ON_DEVICE"
              }
              escalating={scanning}
              onEscalateToCloud={handleEscalateToCloudScan}
              onCheckRecalls={handleCheckRecalls}
              onDraftReport={() => {
                navigateTo("slip");
                if (verificationReport) {
                  void handleDraftReport();
                }
              }}
              onOpenSlip={() => navigateTo("slip")}
              onBackToScanner={() => navigateTo("scan")}
              onOpenPrivateGuard={() => navigateTo("meds")}
              onOpenPharmacyFallback={() => navigateTo("pharmacy")}
            />
          )}

          {route === "slip" && (
            <div className="mx-auto max-w-5xl grid items-start gap-10 lg:grid-cols-12">
              <CounterBasketPanel
                items={basketItems}
                activeItemId={activeBasketItemId}
                pointOfPurchase={marketLocation}
                onSelectItem={handleSelectBasketItem}
                onRemoveItem={handleRemoveBasketItem}
                onClearBasket={handleClearBasket}
                onLoadPharmacyCounterDemo={handleLoadPharmacyCounterDemo}
                onCheckAnother={() => navigateTo("scan")}
              />

              <ReportDrafterPanel
                draftBody={reportDraft}
                telemetry={reportTelemetry}
                drafting={draftingReport}
                canDraft={Boolean(verificationReport)}
                marketLocation={marketLocation}
                queuedReports={queuedReports}
                showTechnicalChecks={judgeMode && showTechnicalChecks}
                hasFlaggedPacks={basketSummary.flagged > 0 || basketSummary.caution > 0}
                onLocationChange={setMarketLocation}
                onDraftReport={handleDraftReport}
                onQueueAlert={handleQueueAlert}
                onFlushQueue={handleFlushQueue}
                onOpenScanner={() => navigateTo("scan")}
                onOpenPharmacyFallback={() => navigateTo("pharmacy")}
              />
            </div>
          )}

          {route === "meds" && (
            <PrivateCabinet
              cabinetItems={cabinetItems}
              extractedIngredients={activeExtraction.genericIngredients}
              activeBrandName={activeExtraction.brandName}
              guardOutput={privacyGuardOutput}
              checking={checkingPrivacy}
              showTechnicalChecks={judgeMode && showTechnicalChecks}
              onAddItem={handleAddCabinetItem}
              onRemoveItem={handleRemoveCabinetItem}
              onClearAll={handleClearCabinet}
              onRunPrivacyCheck={handleRunPrivacyCheck}
              onOpenScanner={() => navigateTo("scan")}
            />
          )}

          {route === "pharmacy" && (
            <PharmacyMapLinks
              output={pharmacyOutput}
              loading={checkingPharmacies}
              onFindPharmacies={handleFindPharmacies}
              onBack={() => navigateTo(verificationReport ? "verdict" : "scan")}
            />
          )}
        </main>

        <JudgeModeDrawer
          open={judgeMode}
          nanoStatus={nanoStatus}
          downloadProgress={downloadProgress}
          warmingUp={warmingUp}
          routingMode={routingMode}
          firebaseReady={firebaseReady}
          lastTelemetry={lastTelemetry}
          showTechnicalChecks={showTechnicalChecks}
          registryTotal={registryMeta.counts.total}
          registryFetchedAt={registryMeta.fetchedAt}
          registryCounts={registryMeta.counts}
          registryPreview={registryPreview}
          registryQuery={registryQuery}
          registryFilter={registryFilter}
          onClose={() => setJudgeMode(false)}
          onWarmUp={handleWarmUp}
          onRefreshNano={handleRefreshNano}
          onChangeRoutingMode={setRoutingMode}
          onToggleTechnicalChecks={() => setShowTechnicalChecks((v) => !v)}
          onChangeRegistryQuery={setRegistryQuery}
          onChangeRegistryFilter={setRegistryFilter}
        />
      </div>

      <footer
        className="mt-auto border-t px-4 py-5 text-center t-sm"
        style={{ backgroundColor: "var(--surface)", borderColor: "var(--line)", color: "var(--ink-muted)" }}
      >
        <div className="mx-auto max-w-4xl space-y-1.5">
          <p className="m-0">
            Verifies printed label records and local safety rules, not chemical tablet contents. Not
            medical advice or a substitute for a licensed pharmacist or NAFDAC testing.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1">
            <button
              type="button"
              onClick={() => navigateTo("pharmacy")}
              className="cursor-pointer font-medium hover:underline"
              style={{ color: "var(--pop)" }}
            >
              Find licensed pharmacy
            </button>
            <a
              href="/nano-benchmark.html"
              className="underline"
              style={{ color: "var(--ink)" }}
            >
              Chrome Nano benchmark
            </a>
            <span>Apache-2.0 open source</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
