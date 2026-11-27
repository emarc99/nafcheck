import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import registryJson from "../data/registry-verified.json";
import type {
  CabinetItem,
  CounterBasketItem,
  QueuedAlertReport,
  RegistryRecord
} from "../types/verification";
import { normalizeRegNumber } from "./nafdac-rules";

interface NafCheckDBSchema extends DBSchema {
  registry: {
    key: string;
    value: RegistryRecord;
    indexes: { regNumber: string };
  };
  cabinet: {
    key: string;
    value: CabinetItem;
  };
  queuedReports: {
    key: string;
    value: QueuedAlertReport;
  };
  counterBasket: {
    key: string;
    value: CounterBasketItem;
  };
}

let dbPromise: Promise<IDBPDatabase<NafCheckDBSchema>> | null = null;

function getDb() {
  if (!dbPromise) {
    dbPromise = openDB<NafCheckDBSchema>("nafcheck-db", 2, {
      upgrade(db) {
        if (!db.objectStoreNames.contains("registry")) {
          const store = db.createObjectStore("registry", { keyPath: "id" });
          store.createIndex("regNumber", "regNumber");
        }
        if (!db.objectStoreNames.contains("cabinet")) {
          db.createObjectStore("cabinet", { keyPath: "id" });
        }
        if (!db.objectStoreNames.contains("queuedReports")) {
          db.createObjectStore("queuedReports", { keyPath: "id" });
        }
        if (!db.objectStoreNames.contains("counterBasket")) {
          db.createObjectStore("counterBasket", { keyPath: "id" });
        }
      }
    });
  }
  return dbPromise;
}

export function getVerifiedRegistryRecords(): RegistryRecord[] {
  return registryJson.records as RegistryRecord[];
}

export function getRegistryMetadata() {
  return {
    fetchedAt: registryJson.fetchedAt,
    counts: registryJson.counts,
    sources: registryJson.sources
  };
}

function compactRegKey(value: string): string {
  return normalizeRegNumber(value).normalized.replace(/[^A-Z0-9]/gi, "").toUpperCase();
}

export function findRecordByRegNumber(
  regNumber: string,
  records: RegistryRecord[] = getVerifiedRegistryRecords()
): RegistryRecord | null {
  const norm = normalizeRegNumber(regNumber).normalized.toUpperCase();
  if (!norm) return null;

  const exact = records.find((r) => r.regNumber.toUpperCase() === norm);
  if (exact) return exact;

  const compactTarget = compactRegKey(norm);
  if (!compactTarget) return null;

  return records.find((r) => compactRegKey(r.regNumber) === compactTarget) ?? null;
}

export function searchRegistryRecords(
  query: string,
  records: RegistryRecord[] = getVerifiedRegistryRecords(),
  limit = 15
): RegistryRecord[] {
  const q = query.trim().toLowerCase();
  if (!q) return records.slice(0, limit);
  return records
    .filter(
      (r) =>
        r.regNumber.toLowerCase().includes(q) ||
        r.brandName.toLowerCase().includes(q) ||
        r.manufacturer.toLowerCase().includes(q) ||
        r.genericIngredients.some((ing) => ing.toLowerCase().includes(q))
    )
    .slice(0, limit);
}

export async function seedRegistryIfEmpty(): Promise<number> {
  if (typeof indexedDB === "undefined") {
    return getVerifiedRegistryRecords().length;
  }
  const db = await getDb();
  const count = await db.count("registry");
  const verified = getVerifiedRegistryRecords();
  if (count >= verified.length) return count;

  const tx = db.transaction("registry", "readwrite");
  for (const record of verified) {
    await tx.store.put(record);
  }
  await tx.done;
  return verified.length;
}

export async function getCabinetItems(): Promise<CabinetItem[]> {
  if (typeof indexedDB === "undefined") return [];
  const db = await getDb();
  const items = await db.getAll("cabinet");
  return items.sort((a, b) => a.addedAt.localeCompare(b.addedAt));
}

export async function addCabinetItem(item: Omit<CabinetItem, "id" | "addedAt">): Promise<CabinetItem> {
  const record: CabinetItem = {
    ...item,
    id: `cab-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    addedAt: new Date().toISOString()
  };
  if (typeof indexedDB !== "undefined") {
    const db = await getDb();
    await db.put("cabinet", record);
  }
  return record;
}

export async function removeCabinetItem(id: string): Promise<void> {
  if (typeof indexedDB === "undefined") return;
  const db = await getDb();
  await db.delete("cabinet", id);
}

export async function clearCabinet(): Promise<void> {
  if (typeof indexedDB === "undefined") return;
  const db = await getDb();
  await db.clear("cabinet");
}

export async function getQueuedReports(): Promise<QueuedAlertReport[]> {
  if (typeof indexedDB === "undefined") return [];
  const db = await getDb();
  const all = await db.getAll("queuedReports");
  return all.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function saveQueuedReport(report: QueuedAlertReport): Promise<void> {
  if (typeof indexedDB === "undefined") return;
  const db = await getDb();
  await db.put("queuedReports", report);
}

export async function getCounterBasketItems(): Promise<CounterBasketItem[]> {
  if (typeof indexedDB === "undefined") return [];
  const db = await getDb();
  const all = await db.getAll("counterBasket");
  return all.sort((a, b) => b.scannedAt.localeCompare(a.scannedAt));
}

export async function saveCounterBasketItem(item: CounterBasketItem): Promise<void> {
  if (typeof indexedDB === "undefined") return;
  const db = await getDb();
  await db.put("counterBasket", item);
}

export async function removeCounterBasketItem(id: string): Promise<void> {
  if (typeof indexedDB === "undefined") return;
  const db = await getDb();
  await db.delete("counterBasket", id);
}

export async function clearCounterBasket(): Promise<void> {
  if (typeof indexedDB === "undefined") return;
  const db = await getDb();
  await db.clear("counterBasket");
}
