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
import { HybridTelemetryBar } from "./components/HybridTelemetryBar";
import { PharmacyMapLinks } from "./components/PharmacyMapLinks";
import { PrivateCabinet } from "./components/PrivateCabinet";
import { RecallGrounding } from "./components/RecallGrounding";
import { ReportDrafterPanel } from "./components/ReportDrafterPanel";
import { ScannerView } from "./components/ScannerView";
import { VerificationCard } from "./components/VerificationCard";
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
  SamplePackSpec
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

export default function App() {
  const [nanoStatus, setNanoStatus] = useState<NanoAvailability>("unavailable");
  const [downloadProgress, setDownloadProgress] = useState<number | null>(null);
  const [warmingUp, setWarmingUp] = useState(false);
  const [simulateOffline, setSimulateOffline] = useState(false);
  const [firebaseReady] = useState(() => isFirebaseConfigured());

  const [selectedSampleId, setSelectedSampleId] = useState<string | null>(null);
  const [activeExtraction, setActiveExtraction] = useState<PackExtraction>(EMPTY_EXTRACTION);
  const [verificationReport, setVerificationReport] = useState<ProvenVerificationReport | null>(null);
  const [lastTelemetry, setLastTelemetry] = useState<InferenceTelemetry | null>(null);

  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);

  const [cabinetItems, setCabinetItems] = useState<CabinetItem[]>([]);
  const [privacyGuardOutput, setPrivacyGuardOutput] = useState<PrivacyGuardOutput | null>(null);
  const [checkingPrivacy, setCheckingPrivacy] = useState(false);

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

  useEffect(() => {
    getChromeNanoAvailability().then(setNanoStatus);
    refreshRemoteModelConfig();
    seedRegistryIfEmpty();
    getCabinetItems().then(setCabinetItems);
    getQueuedReports().then(setQueuedReports);
  }, []);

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
  }

  function handleSelectSample(sample: SamplePackSpec) {
    setSelectedSampleId(sample.id);
    setScanError(null);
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

  async function handleRunHybridScan(payload: {
    base64Data: string;
    mimeType: "image/jpeg" | "image/png";
  }) {
    setScanning(true);
    setScanError(null);
    try {
      const res = await scanPackWithHybridAI({
        base64Data: payload.base64Data,
        mimeType: payload.mimeType,
        simulateOffline
      });
      applyVerifiedExtraction(res.extraction, res.telemetry);
    } catch (err) {
      setScanError(err instanceof Error ? err.message : "Hybrid AI scan failed.");
    } finally {
      setScanning(false);
    }
  }

  function handleRunManualInspect(ext: PackExtraction) {
    setScanError(null);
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
    try {
      const res = await checkLiveRecalls({
        extraction: activeExtraction,
        normalizedRegNumber:
          verificationReport?.normalizedReg.normalized ?? activeExtraction.nafdacRegNumber,
        simulateOffline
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
    try {
      const res = await findNearbyVerifiedPharmacies({
        latitude: lat,
        longitude: lng,
        queryContext: activeExtraction.brandName || "licensed pharmacy",
        simulateOffline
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
        simulateOffline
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
      simulateOffline
    });
    setQueuedReports((prev) => [saved, ...prev]);
  }

  async function handleFlushQueue() {
    const updated = await flushQueuedAlertReports(simulateOffline);
    setQueuedReports(updated);
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <HybridTelemetryBar
        nanoStatus={nanoStatus}
        downloadProgress={downloadProgress}
        warmingUp={warmingUp}
        simulateOffline={simulateOffline}
        firebaseReady={firebaseReady}
        lastTelemetry={lastTelemetry}
        onWarmUp={handleWarmUp}
        onRefreshNano={handleRefreshNano}
        onToggleOffline={() => setSimulateOffline((v) => !v)}
      />

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
        {/* Top Forensics Split */}
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-6">
            <ScannerView
              scanning={scanning}
              scanError={scanError}
              activeExtraction={activeExtraction}
              selectedSampleId={selectedSampleId}
              onSelectSample={handleSelectSample}
              onRunHybridScan={handleRunHybridScan}
              onRunManualInspect={handleRunManualInspect}
            />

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
          </div>

          <div className="space-y-6 lg:col-span-6">
            <VerificationCard
              extraction={activeExtraction}
              report={verificationReport}
              onDraftReport={handleDraftReport}
            />

            <RecallGrounding
              output={recallOutput}
              loading={checkingRecalls}
              hasPack={Boolean(activeExtraction.brandName || activeExtraction.nafdacRegNumber)}
              onCheckRecalls={handleCheckRecalls}
            />

            <PharmacyMapLinks
              output={pharmacyOutput}
              loading={checkingPharmacies}
              onFindPharmacies={handleFindPharmacies}
            />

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
        </div>

        {/* Bundled Verifiable Registry Explorer */}
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <Database className="h-4 w-4 text-slate-600" />
                Offline Verifiable Public Registry Index ({registryMeta.counts.total} real rows:{" "}
                {registryMeta.counts.nafdacGreenbook} NAFDAC Greenbook +{" "}
                {registryMeta.counts.openfdaNdc} OpenFDA NDC)
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Zero synthetic rows — extracted via <code>scripts/fetch-registry.mjs</code> on{" "}
                {registryMeta.fetchedAt.slice(0, 10)}.
              </p>
            </div>

            <div className="relative min-w-[260px]">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={registryQuery}
                onChange={(e) => setRegistryQuery(e.target.value)}
                placeholder="Search reg no, brand, or ingredient…"
                className="w-full rounded-lg border border-slate-300 bg-white py-1.5 pl-8 pr-3 text-xs"
              />
            </div>
          </div>

          <div className="mt-3 overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-3 py-2">Reg / NDC</th>
                  <th className="px-3 py-2">Product Brand</th>
                  <th className="px-3 py-2">Active Ingredients</th>
                  <th className="px-3 py-2">Manufacturer</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2">Source</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {registryPreview.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/70">
                    <td className="px-3 py-2 font-mono-code font-semibold text-slate-900">
                      {r.regNumber}
                    </td>
                    <td className="px-3 py-2 text-slate-900">{r.brandName}</td>
                    <td className="px-3 py-2 text-slate-600">{r.genericIngredients.join(", ")}</td>
                    <td className="px-3 py-2 text-slate-600">{r.manufacturer}</td>
                    <td className="px-3 py-2">
                      <span
                        className={`rounded px-1.5 py-0.5 font-mono-code text-[10px] font-semibold ${
                          r.status === "Active"
                            ? "bg-emerald-50 text-emerald-800"
                            : "bg-slate-100 text-slate-600"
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
                        className="inline-flex items-center gap-0.5 text-blue-700 underline"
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

      <footer className="border-t border-slate-200 bg-white py-5 text-center text-xs text-slate-500">
        <div className="mx-auto max-w-5xl px-4">
          NafCheck is an educational verification and counterfeit-awareness aid, not medical advice, emergency triage, or a substitute for a licensed pharmacist or NAFDAC testing. · Apache-2.0 Open Source
        </div>
      </footer>
    </div>
  );
}
