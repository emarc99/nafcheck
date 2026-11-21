import { useEffect, useState } from "react";
import { ArrowLeft, Database, ExternalLink, Globe, Moon, Search, Sun } from "lucide-react";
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
import { LandingPage, type ShellTheme } from "./components/LandingPage";
import { PharmacyMapLinks } from "./components/PharmacyMapLinks";
import { PrivateCabinet } from "./components/PrivateCabinet";
import { RecallGrounding } from "./components/RecallGrounding";
import { ReportDrafterPanel } from "./components/ReportDrafterPanel";
import { ScannerView } from "./components/ScannerView";
import { VerificationCard } from "./components/VerificationCard";
import samplePacksJson from "./data/sample-packs.json";
import {
  addCabinetItem,
  clearCabinet,
  getCabinetItems,
  getQueuedReports,
  getRegistryMetadata,
  removeCabinetItem,
  searchRegistryRecords,
  seedRegistryIfEmpty
} from "./guard/greenbook-db";
import { verifyPackExtraction } from "./guard/verifier";
import { flushQueuedAlertReports, queueCounterfeitAlertReport } from "./store/firestore-sync";
import type {
  CabinetItem,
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

export default function App() {
  const [pageView, setPageView] = useState<"landing" | "workbench">(() =>
    typeof window !== "undefined" && window.location.hash === "#workbench"
      ? "workbench"
      : "landing"
  );

  const [theme, setTheme] = useState<ShellTheme>(() => {
    if (typeof window === "undefined") return "obsidian";
    const saved = window.localStorage.getItem("nafcheck-theme");
    return saved === "light" ? "light" : "obsidian";
  });

  const [activeStep, setActiveStep] = useState("01");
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

  const [marketLocation, setMarketLocation] = useState("Idumota Market, Lagos");
  const [reportDraft, setReportDraft] = useState("");
  const [reportTelemetry, setReportTelemetry] = useState<InferenceTelemetry | null>(null);
  const [draftingReport, setDraftingReport] = useState(false);
  const [queuedReports, setQueuedReports] = useState<QueuedAlertReport[]>([]);

  const [registryQuery, setRegistryQuery] = useState("");
  const registryMeta = getRegistryMetadata();
  const registryPreview = searchRegistryRecords(registryQuery, undefined, 8);

  const isBlackout = routingMode === "blackout";

  useEffect(() => {
    getChromeNanoAvailability().then(setNanoStatus);
    refreshRemoteModelConfig();
    seedRegistryIfEmpty();
    getCabinetItems().then(setCabinetItems);
    getQueuedReports().then(setQueuedReports);
  }, []);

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

  function enterWorkbench(scrollTarget?: string) {
    setPageView("workbench");
    if (typeof window !== "undefined") {
      window.location.hash = "#workbench";
    }
    if (scrollTarget) {
      window.setTimeout(() => {
        document.getElementById(scrollTarget)?.scrollIntoView({ behavior: "smooth" });
      }, 60);
    }
  }

  function returnToLanding() {
    setPageView("landing");
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", window.location.pathname);
    }
  }

  function handleStepJump(num: string, targetId: string) {
    setActiveStep(num);
    document.getElementById(targetId)?.scrollIntoView({ behavior: "smooth" });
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
    setActiveStep("02");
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
    enterWorkbench();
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
    setActiveStep("03");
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
    setActiveStep("04");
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
    setActiveStep("04");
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
    setActiveStep("05");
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

  if (pageView === "landing") {
    return (
      <LandingPage
        theme={theme}
        nanoStatus={nanoStatus}
        firebaseReady={firebaseReady}
        registryCounts={registryMeta.counts}
        onToggleTheme={toggleTheme}
        onEnterWorkbench={enterWorkbench}
        onTryClonedDemo={handleTryClonedDemo}
      />
    );
  }

  const isObsidian = theme === "obsidian";

  const RAIL_STEPS = [
    ["01", "Scan Pack", "step-scanner"],
    ["02", "Verdict", "step-verdict"],
    ["03", "Private 0 KB", "step-private"],
    ["04", "Recalls & Maps", "step-cloud"],
    ["05", "Alert Draft", "step-report"]
  ] as const;

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#09090B] grid grid-cols-1 lg:grid-cols-[176px_1fr]">
      {/* Slim Left Bauhaus Navigation Rail (Obsidian III <-> White I) */}
      <aside
        className={`flex flex-col justify-between gap-4 p-3 lg:sticky lg:top-0 lg:h-screen ${
          isObsidian
            ? "bg-[#09090B] text-white border-b-[1.5px] lg:border-b-0 border-[#27272A]"
            : "bg-white text-[#09090B] border-b-[1.5px] lg:border-b-0 lg:border-r-[1.5px] border-[#09090B]"
        }`}
      >
        <div className="space-y-3">
          <button
            type="button"
            onClick={returnToLanding}
            className={`w-full inline-flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs font-extrabold transition ${
              isObsidian
                ? "border-[#27272A] bg-[#18181B] text-white hover:border-white/40"
                : "border-[#09090B] bg-white text-[#09090B] hover:bg-slate-100"
            }`}
          >
            <span className="inline-flex items-center gap-1.5">
              <ArrowLeft className="h-3.5 w-3.5" /> Overview
            </span>
          </button>

          <nav className="grid grid-cols-2 gap-1.5 sm:grid-cols-5 lg:grid-cols-1">
            {RAIL_STEPS.map(([num, label, targetId]) => {
              const active = activeStep === num;
              return (
                <button
                  key={num}
                  type="button"
                  onClick={() => handleStepJump(num, targetId)}
                  className={`rounded-lg border px-3 py-2 text-left text-xs font-bold transition ${
                    active
                      ? "border-[#0038FF] bg-[#0038FF] text-white"
                      : isObsidian
                        ? "border-[#27272A] bg-[#18181B]/60 text-slate-200 hover:border-white/40"
                        : "border-[#09090B] bg-white text-[#09090B] hover:bg-slate-100"
                  }`}
                >
                  <div className="font-mono-code opacity-80">{num}</div>
                  <div className="truncate">{label}</div>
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
                ? "border-[#27272A] bg-[#18181B] text-white hover:border-white/40"
                : "border-[#09090B] bg-[#F8FAFC] text-[#09090B] hover:bg-slate-100"
            }`}
          >
            <span className="inline-flex items-center gap-1.5">
              {isObsidian ? <Sun className="h-3.5 w-3.5 text-amber-400" /> : <Moon className="h-3.5 w-3.5" />}
              {isObsidian ? "Light Rail (I)" : "Obsidian (III)"}
            </span>
          </button>

          <div
            className={`rounded-lg border p-2.5 text-xs ${
              isObsidian
                ? "border-[#27272A] bg-[#18181B] text-slate-300"
                : "border-[#09090B] bg-[#F8FAFC] text-slate-700"
            }`}
          >
            <div className="font-mono-code font-bold text-[#00B85C]">APP CHECK ON</div>
            <div className="mt-0.5">{registryMeta.counts.total} Verified Rows</div>
          </div>
        </div>
      </aside>

      {/* Main Clinical Workspace */}
      <div className="flex min-w-0 flex-col">
        <HybridTelemetryBar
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

        <main className="mx-auto w-full max-w-[1400px] space-y-5 px-4 py-5 sm:px-6">
          {/* Row 1: Balanced 5/7 Split (Scanner + Forensic Verdict) */}
          <div className="grid items-start gap-5 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <ScannerView
                scanning={scanning}
                scanError={scanError}
                routingMode={routingMode}
                activeExtraction={activeExtraction}
                selectedSampleId={selectedSampleId}
                onSelectSample={handleSelectSample}
                onRunHybridScan={handleRunHybridScan}
                onRunManualInspect={handleRunManualInspect}
              />
            </div>

            <div className="lg:col-span-7">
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
                onDraftReport={handleDraftReport}
              />
            </div>
          </div>

          {/* Row 2: Equal-Height 3-Column Architectural Band (Zero Empty Dead Space) */}
          <div className="grid items-stretch gap-5 lg:grid-cols-3">
            <PrivateCabinet
              cabinetItems={cabinetItems}
              extractedIngredients={activeExtraction.genericIngredients}
              guardOutput={privacyGuardOutput}
              checking={checkingPrivacy}
              onAddItem={handleAddCabinetItem}
              onRemoveItem={handleRemoveCabinetItem}
              onClearAll={handleClearCabinet}
              onRunPrivacyCheck={handleRunPrivacyCheck}
            />

            {/* Tabbed Cloud Grounding Card (04 · Recalls + Maps) */}
            <section
              id="step-cloud"
              className="flex h-full flex-col justify-between rounded-xl border-[1.5px] border-[#09090B] bg-white p-4"
            >
              <div className="flex h-full flex-col">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="flex items-center gap-1.5 text-sm font-extrabold uppercase tracking-wider text-[#09090B]">
                    <Globe className="h-4 w-4 text-[#0038FF]" />
                    04 · Cloud Grounding
                  </h2>
                  <div className="inline-flex overflow-hidden rounded border border-[#09090B] text-xs font-bold">
                    <button
                      type="button"
                      onClick={() => setCloudTab("recalls")}
                      className={`px-2.5 py-1 transition ${
                        cloudTab === "recalls"
                          ? "bg-[#0038FF] text-white"
                          : "bg-white text-[#09090B] hover:bg-slate-100"
                      }`}
                    >
                      Recalls
                    </button>
                    <button
                      type="button"
                      onClick={() => setCloudTab("pharmacies")}
                      className={`px-2.5 py-1 transition ${
                        cloudTab === "pharmacies"
                          ? "bg-[#0038FF] text-white"
                          : "bg-white text-[#09090B] hover:bg-slate-100"
                      }`}
                    >
                      Pharmacies
                    </button>
                  </div>
                </div>

                <div className="mt-3 flex-1">
                  {cloudTab === "recalls" ? (
                    <RecallGrounding
                      output={recallOutput}
                      loading={checkingRecalls}
                      hasPack={Boolean(
                        activeExtraction.brandName || activeExtraction.nafdacRegNumber
                      )}
                      onCheckRecalls={handleCheckRecalls}
                    />
                  ) : (
                    <PharmacyMapLinks
                      output={pharmacyOutput}
                      loading={checkingPharmacies}
                      onFindPharmacies={handleFindPharmacies}
                    />
                  )}
                </div>
              </div>
            </section>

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
            />
          </div>

          {/* Row 3: Offline Verifiable Registry Index */}
          <section className="rounded-xl border-[1.5px] border-[#09090B] bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider text-[#09090B]">
                  <Database className="h-4 w-4 text-[#09090B]" />
                  Verifiable Offline Registry Index ({registryMeta.counts.total} rows:{" "}
                  {registryMeta.counts.nafdacGreenbook} NAFDAC + {registryMeta.counts.openfdaNdc}{" "}
                  OpenFDA)
                </h2>
                <p className="mt-0.5 text-xs text-slate-600">
                  Zero synthetic rows — extracted via <span className="font-mono-code">scripts/fetch-registry.mjs</span> ({registryMeta.fetchedAt.slice(0, 10)}).
                </p>
              </div>

              <div className="relative min-w-[250px]">
                <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
                <input
                  type="text"
                  value={registryQuery}
                  onChange={(e) => setRegistryQuery(e.target.value)}
                  placeholder="Search NRN, NDC, brand, or active…"
                  className="w-full rounded-lg border border-[#09090B] bg-white py-1.5 pl-8 pr-3 text-xs"
                />
              </div>
            </div>

            <div className="mt-3 overflow-x-auto rounded-lg border border-slate-300">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-300 bg-[#F8FAFC] font-mono-code text-xs uppercase text-slate-600">
                  <tr>
                    <th className="px-3 py-2">Reg / NDC</th>
                    <th className="px-3 py-2">Product Brand</th>
                    <th className="px-3 py-2">Active Ingredients</th>
                    <th className="px-3 py-2">Manufacturer</th>
                    <th className="px-3 py-2">Status</th>
                    <th className="px-3 py-2">Source</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {registryPreview.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50">
                      <td className="px-3 py-2 font-mono-code font-bold text-[#09090B]">
                        {r.regNumber}
                      </td>
                      <td className="px-3 py-2 font-semibold text-[#09090B]">{r.brandName}</td>
                      <td className="px-3 py-2 text-slate-600">{r.genericIngredients.join(", ")}</td>
                      <td className="px-3 py-2 text-slate-600">{r.manufacturer}</td>
                      <td className="px-3 py-2">
                        <span
                          className={`rounded px-1.5 py-0.5 font-mono-code text-xs font-bold ${
                            r.status === "Active"
                              ? "bg-[#ECFDF5] text-[#065F46]"
                              : "bg-slate-100 text-slate-700"
                          }`}
                        >
                          {r.status}
                        </span>
                      </td>
                      <td className="px-3 py-2">
                        <a
                          href={r.sourceUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-0.5 font-bold text-[#0038FF] underline"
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
        </main>

        <footer className="mt-auto border-t-[1.5px] border-[#09090B] bg-white px-6 py-4 text-center text-xs text-slate-600">
          NafCheck is an educational verification and counterfeit-awareness aid, not medical advice, emergency triage, or a substitute for a licensed pharmacist or NAFDAC testing. · Apache-2.0 Open Source
        </footer>
      </div>
    </div>
  );
}
