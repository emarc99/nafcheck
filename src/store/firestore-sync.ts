import {
  addDoc,
  collection,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore
} from "firebase/firestore";
import { getQueuedReports, saveQueuedReport } from "../guard/greenbook-db";
import type { QueuedAlertReport, VerificationVerdict } from "../types/verification";
import { getFirebaseApp } from "../ai/firebase";

let firestoreInstance: Firestore | null = null;

function getDbInstance(): Firestore | null {
  if (firestoreInstance) return firestoreInstance;
  const app = getFirebaseApp();
  if (!app) return null;

  try {
    firestoreInstance = initializeFirestore(app, {
      localCache: persistentLocalCache({
        tabManager: persistentMultipleTabManager()
      })
    });
  } catch {
    // Fallback if initializeFirestore was already invoked during HMR
    return firestoreInstance;
  }
  return firestoreInstance;
}

export async function queueCounterfeitAlertReport(params: {
  regNumber: string;
  claimedBrand: string;
  verdict: VerificationVerdict;
  reportBody: string;
  simulateOffline?: boolean;
}): Promise<QueuedAlertReport> {
  const report: QueuedAlertReport = {
    id: `rep-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    regNumber: params.regNumber,
    claimedBrand: params.claimedBrand,
    verdict: params.verdict,
    reportBody: params.reportBody,
    createdAt: new Date().toISOString(),
    synced: false
  };

  await saveQueuedReport(report);

  const isOnline =
    !params.simulateOffline && (typeof navigator === "undefined" ? true : navigator.onLine);
  const db = getDbInstance();

  if (db && isOnline) {
    try {
      const ref = await addDoc(collection(db, "public_counterfeit_alerts"), {
        regNumber: report.regNumber,
        claimedBrand: report.claimedBrand,
        verdict: report.verdict,
        reportBody: report.reportBody,
        createdAt: report.createdAt
      });
      report.synced = true;
      report.firestoreDocId = ref.id;
      await saveQueuedReport(report);
    } catch {
      // Remains queued cleanly in IndexedDB / Firestore persistent cache
    }
  }

  return report;
}

export async function flushQueuedAlertReports(
  simulateOffline = false
): Promise<QueuedAlertReport[]> {
  const all = await getQueuedReports();
  const isOnline =
    !simulateOffline && (typeof navigator === "undefined" ? true : navigator.onLine);
  const db = getDbInstance();

  if (!db || !isOnline) return all;

  for (const item of all) {
    if (item.synced) continue;
    try {
      const ref = await addDoc(collection(db, "public_counterfeit_alerts"), {
        regNumber: item.regNumber,
        claimedBrand: item.claimedBrand,
        verdict: item.verdict,
        reportBody: item.reportBody,
        createdAt: item.createdAt
      });
      item.synced = true;
      item.firestoreDocId = ref.id;
      await saveQueuedReport(item);
    } catch {
      break;
    }
  }

  return getQueuedReports();
}
