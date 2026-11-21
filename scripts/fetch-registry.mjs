import { writeFile, mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const DATA_DIR = resolve(__dirname, "..", "src", "data");

const NAFDAC_TERMS = [
  "Coartem",
  "Lonart",
  "Amartem",
  "Paracetamol",
  "Emzor",
  "Augmentin",
  "Amoxil",
  "Flagyl",
  "Ciprotab",
  "Ciprofloxacin",
  "Amlodipine",
  "Metformin",
  "Glucophage",
  "Ibuprofen",
  "Azithromycin",
  "Omeprazole",
  "Diclofenac",
  "Piriton",
  "Lisinopril",
  "Lumefantrine",
  "De-Deon",
  "Erythromycin",
  "May & Baker",
  "Emcap",
  "Metrone",
  "Chlorpheniramine",
  "Hyoscine"
];

const OPENFDA_BRAND_TERMS = [
  "Tylenol",
  "Advil",
  "Motrin",
  "Benadryl",
  "Zyrtec",
  "Claritin",
  "Aleve",
  "Aspirin",
  "Mucinex"
];

const OPENFDA_GENERIC_TERMS = ["Ibuprofen", "Acetaminophen", "Amoxicillin"];
const OPENFDA_PINNED_NDCS = ["50090-0005"];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function splitIngredients(raw) {
  if (!raw || typeof raw !== "string") return [];
  return raw
    .split(/[;,]|\s+\/\s+|\s+and\s+/i)
    .map((s) => s.replace(/[#*]/g, "").trim())
    .filter(Boolean);
}

async function fetchNafdacGreenbook() {
  const byKey = new Map();

  for (const term of NAFDAC_TERMS) {
    const params = new URLSearchParams({
      draw: "1",
      start: "0",
      length: "15",
      "search[value]": term,
      "columns[0][data]": "product_name",
      "columns[0][name]": "product_name",
      "columns[0][searchable]": "true",
      "columns[5][data]": "NAFDAC",
      "columns[5][name]": "NAFDAC",
      "columns[5][searchable]": "true"
    });

    try {
      const res = await fetch(`https://greenbook.nafdac.gov.ng/?${params.toString()}`, {
        headers: {
          "X-Requested-With": "XMLHttpRequest",
          Accept: "application/json"
        }
      });

      if (!res.ok) {
        console.warn(`[Greenbook] ${term}: HTTP ${res.status}`);
        await sleep(200);
        continue;
      }

      const json = await res.json();
      const rows = Array.isArray(json?.data) ? json.data : [];

      for (const row of rows) {
        const regNumber = String(row?.NAFDAC ?? "").trim();
        if (!regNumber) continue;
        const key = `NAFDAC::${regNumber.toUpperCase()}::${row.product_id}`;
        if (byKey.has(key)) continue;

        const cleanName = String(row?.product_name ?? "")
          .replace(/[#*]/g, "")
          .trim();

        byKey.set(key, {
          id: `nafdac-${row.product_id}`,
          registry: "NAFDAC_GREENBOOK",
          regNumber,
          brandName: cleanName,
          genericIngredients: splitIngredients(row?.ingredient?.ingredient_name ?? ""),
          strength: String(row?.strength ?? "").trim(),
          dosageForm: String(row?.form?.name ?? "").trim(),
          manufacturer: String(row?.applicant?.name ?? "").trim(),
          status: String(row?.status ?? "Unknown").trim(),
          approvalDate: String(row?.approval_date ?? "").trim(),
          sourceUrl: `https://greenbook.nafdac.gov.ng/products/details/${row.product_id}`
        });
      }
    } catch (err) {
      console.warn(`[Greenbook] ${term} failed:`, err instanceof Error ? err.message : err);
    }
    await sleep(150);
  }

  return Array.from(byKey.values());
}

async function fetchOpenFdaNdc() {
  const byNdc = new Map();

  const queries = [
    ...OPENFDA_PINNED_NDCS.map((t) => ({ field: "product_ndc", term: t, limit: 1 })),
    ...OPENFDA_BRAND_TERMS.map((t) => ({ field: "brand_name", term: t, limit: 4 })),
    ...OPENFDA_GENERIC_TERMS.map((t) => ({ field: "generic_name", term: t, limit: 4 }))
  ];

  for (const q of queries) {
    const url = `https://api.fda.gov/drug/ndc.json?search=${q.field}:"${encodeURIComponent(
      q.term
    )}"&limit=${q.limit}`;
    try {
      const res = await fetch(url, { headers: { Accept: "application/json" } });
      if (!res.ok) {
        console.warn(`[OpenFDA NDC] ${q.field}:${q.term}: HTTP ${res.status}`);
        await sleep(150);
        continue;
      }

      const json = await res.json();
      const results = Array.isArray(json?.results) ? json.results : [];

      for (const item of results) {
        const productNdc = String(item?.product_ndc ?? "").trim();
        if (!productNdc) continue;
        const key = `NDC::${productNdc.toUpperCase()}`;
        if (byNdc.has(key)) continue;

        const activeIngredients = Array.isArray(item?.active_ingredients)
          ? item.active_ingredients
          : [];
        const genericList = activeIngredients.length
          ? activeIngredients.map((a) => String(a?.name ?? "").trim()).filter(Boolean)
          : splitIngredients(item?.generic_name ?? "");
        const strengths = activeIngredients
          .map((a) => String(a?.strength ?? "").trim())
          .filter(Boolean)
          .join("; ");

        byNdc.set(key, {
          id: `openfda-${productNdc.toLowerCase()}`,
          registry: "OPENFDA_NDC",
          regNumber: productNdc,
          brandName: String(item?.brand_name ?? item?.generic_name ?? "").trim(),
          genericIngredients: genericList,
          strength: strengths,
          dosageForm: String(item?.dosage_form ?? "").trim(),
          manufacturer: String(item?.labeler_name ?? "").trim(),
          status: item?.finished === false ? "Unfinished" : "Active",
          approvalDate: String(item?.marketing_start_date ?? "").trim(),
          sourceUrl: `https://api.fda.gov/drug/ndc.json?search=product_ndc:"${encodeURIComponent(
            productNdc
          )}"`
        });
      }
    } catch (err) {
      console.warn(`[OpenFDA NDC] ${q.term} failed:`, err instanceof Error ? err.message : err);
    }
    await sleep(120);
  }

  return Array.from(byNdc.values());
}

async function fetchOpenFdaRecalls() {
  const url = "https://api.fda.gov/drug/enforcement.json?search=status:Ongoing&limit=25";
  const res = await fetch(url, { headers: { Accept: "application/json" } });
  if (!res.ok) {
    throw new Error(`OpenFDA recalls HTTP ${res.status}`);
  }
  const json = await res.json();
  const results = Array.isArray(json?.results) ? json.results : [];

  return results.map((item) => ({
    recallNumber: String(item?.recall_number ?? "").trim(),
    status: String(item?.status ?? "Ongoing").trim(),
    classification: String(item?.classification ?? "").trim(),
    recallingFirm: String(item?.recalling_firm ?? "").trim(),
    productDescription: String(item?.product_description ?? "").trim(),
    reasonForRecall: String(item?.reason_for_recall ?? "").trim(),
    reportDate: String(item?.report_date ?? "").trim(),
    codeInfo: String(item?.code_info ?? "").trim(),
    sourceUrl: `https://api.fda.gov/drug/enforcement.json?search=recall_number:"${encodeURIComponent(
      String(item?.recall_number ?? "").trim()
    )}"`
  }));
}

async function main() {
  await mkdir(DATA_DIR, { recursive: true });

  console.log("Fetching verifiable public NAFDAC Greenbook records...");
  const nafdacRecords = await fetchNafdacGreenbook();
  console.log(`Fetched ${nafdacRecords.length} NAFDAC Greenbook records.`);

  console.log("Fetching verifiable public OpenFDA NDC records...");
  const openfdaRecords = await fetchOpenFdaNdc();
  console.log(`Fetched ${openfdaRecords.length} OpenFDA NDC records.`);

  console.log("Fetching verifiable ongoing OpenFDA recalls...");
  const openfdaRecalls = await fetchOpenFdaRecalls();
  console.log(`Fetched ${openfdaRecalls.length} ongoing OpenFDA recalls.`);

  const allRecords = [...nafdacRecords, ...openfdaRecords];
  if (allRecords.length === 0) {
    throw new Error("Zero registry records fetched — aborting rather than generating fake rows.");
  }

  const fetchedAt = new Date().toISOString();

  await writeFile(
    resolve(DATA_DIR, "registry-verified.json"),
    JSON.stringify(
      {
        fetchedAt,
        counts: {
          total: allRecords.length,
          nafdacGreenbook: nafdacRecords.length,
          openfdaNdc: openfdaRecords.length
        },
        sources: [
          {
            name: "NAFDAC Greenbook (Official Registered Drug Products Database)",
            url: "https://greenbook.nafdac.gov.ng/"
          },
          {
            name: "US FDA OpenFDA National Drug Code Directory (NDC)",
            url: "https://open.fda.gov/apis/drug/ndc/"
          }
        ],
        records: allRecords
      },
      null,
      2
    ) + "\n",
    "utf-8"
  );

  await writeFile(
    resolve(DATA_DIR, "recalls-verified.json"),
    JSON.stringify(
      {
        fetchedAt,
        count: openfdaRecalls.length,
        referencePortals: [
          {
            name: "NAFDAC Safety Alerts & Recalls",
            url: "https://nafdac.gov.ng/category/recalls-and-alerts/"
          },
          {
            name: "WHO Medical Product Alerts (Substandard & Falsified)",
            url: "https://www.who.int/teams/regulation-prequalification/incidents-and-SF/full-list-of-who-medical-product-alerts"
          },
          {
            name: "US FDA OpenFDA Drug Enforcement Reports",
            url: "https://api.fda.gov/drug/enforcement.json?search=status:Ongoing"
          }
        ],
        recalls: openfdaRecalls
      },
      null,
      2
    ) + "\n",
    "utf-8"
  );

  console.log("Saved registry-verified.json and recalls-verified.json cleanly.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
