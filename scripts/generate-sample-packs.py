import json
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "src" / "data"
OUT_DIR = ROOT / "public" / "samples"
OUT_DIR.mkdir(parents=True, exist_ok=True)

FONT_BOLD = r"C:\Windows\Fonts\arialbd.ttf"
FONT_REG = r"C:\Windows\Fonts\arial.ttf"
FONT_MONO = r"C:\Windows\Fonts\consolab.ttf"

registry_data = json.loads((DATA_DIR / "registry-verified.json").read_text(encoding="utf-8"))
records_by_reg = {r["regNumber"].upper(): r for r in registry_data["records"]}

for req_reg in ["04-9927", "A4-5363", "04-1928", "50090-0005"]:
    if req_reg not in records_by_reg:
        raise ValueError(f"Expected verified registry record {req_reg} missing from registry-verified.json")

rec_lonart = records_by_reg["04-9927"]
rec_zapar = records_by_reg["A4-5363"]
rec_augmentin = records_by_reg["04-1928"]
rec_tylenol = records_by_reg["50090-0005"]


def fnt(path: str, size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(path, size)


def draw_pack_card(
    filename: str,
    accent: tuple[int, int, int],
    strip_label: str,
    brand_title: str,
    subtitle_strength: str,
    active_line: str,
    manufacturer: str,
    reg_label: str,
    reg_value: str,
    batch_no: str,
    mfg: str,
    exp: str,
    footer_note: str,
) -> str:
    W, H = 1280, 860
    img = Image.new("RGB", (W, H), (241, 245, 249))
    draw = ImageDraw.Draw(img)

    # Subtle shadow & outer carton
    draw.rounded_rectangle([92, 68, W - 76, H - 60], radius=24, fill=(203, 213, 225))
    draw.rounded_rectangle([80, 56, W - 88, H - 72], radius=24, fill=(255, 255, 255), outline=(148, 163, 184), width=3)

    # Top clinical accent band
    draw.rounded_rectangle([80, 56, W - 88, 168], radius=24, fill=accent)
    draw.rectangle([80, 128, W - 88, 168], fill=accent)
    draw.text((126, 92), strip_label, fill=(255, 255, 255), font=fnt(FONT_BOLD, 30))

    # Left side: Product details
    draw.text((126, 206), brand_title, fill=(15, 23, 42), font=fnt(FONT_BOLD, 62))
    draw.text((126, 286), subtitle_strength, fill=accent, font=fnt(FONT_BOLD, 34))

    draw.text((126, 354), "ACTIVE INGREDIENTS:", fill=(71, 85, 105), font=fnt(FONT_BOLD, 22))
    draw.text((126, 386), active_line, fill=(15, 23, 42), font=fnt(FONT_REG, 32))

    draw.text((126, 456), "MANUFACTURED BY:", fill=(71, 85, 105), font=fnt(FONT_BOLD, 22))
    draw.text((126, 488), manufacturer, fill=(15, 23, 42), font=fnt(FONT_REG, 28))

    # Crisp Stamp Box for OCR (Bottom full width inside carton)
    draw.rounded_rectangle([126, 562, W - 134, 718], radius=16, fill=(248, 250, 252), outline=(51, 65, 85), width=3)

    # Registration No Left
    draw.text((156, 584), reg_label, fill=(71, 85, 105), font=fnt(FONT_BOLD, 22))
    draw.text((156, 620), reg_value, fill=(15, 23, 42), font=fnt(FONT_MONO, 48))

    # Vertical divider
    draw.line([(650, 580), (650, 700)], fill=(203, 213, 225), width=3)

    # Batch & Dates Right
    draw.text((682, 582), f"BATCH: {batch_no}", fill=(15, 23, 42), font=fnt(FONT_MONO, 28))
    draw.text((682, 626), f"MFG:   {mfg}", fill=(15, 23, 42), font=fnt(FONT_MONO, 28))
    draw.text((682, 668), f"EXP:   {exp}", fill=(15, 23, 42), font=fnt(FONT_MONO, 28))

    # Footer micro-copy
    draw.text((126, 738), footer_note, fill=(100, 116, 139), font=fnt(FONT_REG, 22))

    out_file = OUT_DIR / filename
    img.save(out_file, format="PNG")
    return f"/samples/{filename}"


samples = [
    {
        "id": "sample-genuine-nigeria",
        "title": "Genuine Lonart-DS (Active NAFDAC)",
        "subtitle": "Active Greenbook #04-9927 · Valid 2028 Expiry",
        "expectedVerdict": "REGISTRY_VERIFIED",
        "imagePath": draw_pack_card(
            filename="sample-genuine-nigeria.png",
            accent=(5, 150, 105),
            strip_label="ANTIMALARIAL THERAPY · ORAL TABLETS",
            brand_title="Lonart-DS Tablets",
            subtitle_strength="80 mg / 480 mg · Blister Pack (6 Tabs)",
            active_line="Artemether 80 mg + Lumefantrine 480 mg",
            manufacturer=rec_lonart["manufacturer"],
            reg_label="NAFDAC REG NO:",
            reg_value=rec_lonart["regNumber"],
            batch_no="LN2510A",
            mfg="10/2025",
            exp="10/2028",
            footer_note="Store below 30C. Keep out of reach of children."
        ),
        "notes": "Real active Greenbook entry 04-9927 (Greenlife Pharmaceutical Limited).",
        "referenceExtraction": {
            "brandName": "Lonart-DS Tablets",
            "genericIngredients": ["Artemether", "Lumefantrine"],
            "dosageStrength": "80 mg; 480 mg",
            "nafdacRegNumber": rec_lonart["regNumber"],
            "batchNumber": "LN2510A",
            "manufacturingDate": "10/2025",
            "expiryDate": "10/2028",
            "manufacturerName": rec_lonart["manufacturer"],
            "packagingAnomalies": []
        }
    },
    {
        "id": "sample-counterfeit-cloned",
        "title": "Counterfeit Lonart-DS (Cloned Paracetamol NRN)",
        "subtitle": "Suspected Clone · Prints Real Paracetamol #A4-5363",
        "expectedVerdict": "CLONED_NUMBER_SUSPECTED",
        "imagePath": draw_pack_card(
            filename="sample-counterfeit-cloned.png",
            accent=(220, 38, 38),
            strip_label="ANTIMALARIAL THERAPY · DOUBLE STRENGTH",
            brand_title="Lonart-DS Antimalarial",
            subtitle_strength="80 mg / 480 mg · 6 Tablets",
            active_line="Artemether 80 mg + Lumefantrine 480 mg",
            manufacturer="Greenlife Pharmaceutical Limited",
            reg_label="NAFDAC REG NO:",
            reg_value=rec_zapar["regNumber"],  # Cloned from Zapar Extra Paracetamol!
            batch_no="CF9941X",
            mfg="02/2026",
            exp="02/2029",
            footer_note="Foil blister sealed carton · Forensic test pack."
        ),
        "notes": f"Uses stolen real Paracetamol NAFDAC number #{rec_zapar['regNumber']} ({rec_zapar['brandName']}) on an antimalarial carton.",
        "referenceExtraction": {
            "brandName": "Lonart-DS Antimalarial",
            "genericIngredients": ["Artemether", "Lumefantrine"],
            "dosageStrength": "80 mg / 480 mg",
            "nafdacRegNumber": rec_zapar["regNumber"],
            "batchNumber": "CF9941X",
            "manufacturingDate": "02/2026",
            "expiryDate": "02/2029",
            "manufacturerName": "Greenlife Pharmaceutical Limited",
            "packagingAnomalies": ["Registration #A4-5363 prints under an antimalarial brand"]
        }
    },
    {
        "id": "sample-yoghurt-prefix",
        "title": "Malaria Pack Wearing Yoghurt NRN (#01-8842)",
        "subtitle": "Food/Yoghurt Prefix 01- on Drug · Pharmacy Counter Case",
        "expectedVerdict": "CLONED_NUMBER_SUSPECTED",
        "imagePath": draw_pack_card(
            filename="sample-yoghurt-prefix.png",
            accent=(190, 18, 60),
            strip_label="ANTIMALARIAL THERAPY · PHARMACY COUNTER CASE",
            brand_title="Co-Malaria Plus",
            subtitle_strength="20 mg / 120 mg · 24 Tablets",
            active_line="Artemether 20 mg + Lumefantrine 120 mg",
            manufacturer="Unverified Distributor",
            reg_label="NAFDAC REG NO:",
            reg_value="01-8842",
            batch_no="CM2608Y",
            mfg="08/2026",
            exp="08/2029",
            footer_note="Cross-category prefix mismatch: 01- is registered to Food/Yoghurt, not drugs."
        ),
        "notes": "Demonstrates Food/Yoghurt NAFDAC category prefix (01-) stamped on a pharmacy antimalarial pack.",
        "referenceExtraction": {
            "brandName": "Co-Malaria Plus",
            "genericIngredients": ["Artemether", "Lumefantrine"],
            "dosageStrength": "20 mg / 120 mg",
            "nafdacRegNumber": "01-8842",
            "batchNumber": "CM2608Y",
            "manufacturingDate": "08/2026",
            "expiryDate": "08/2029",
            "manufacturerName": "Unverified Distributor",
            "packagingAnomalies": ["Food/Yoghurt NAFDAC category prefix (01-) printed on an antimalarial carton"]
        }
    },
    {
        "id": "sample-date-anomaly",
        "title": "Expired Augmentin 625 mg (Past Expiry)",
        "subtitle": "Real NAFDAC #04-1928 · Expired EXP 05/2024",
        "expectedVerdict": "EXPIRED_OR_DATE_ANOMALY",
        "imagePath": draw_pack_card(
            filename="sample-date-anomaly.png",
            accent=(217, 119, 6),
            strip_label="BROAD-SPECTRUM ANTIBIOTIC · RX ONLY",
            brand_title="Augmentin 625 mg",
            subtitle_strength="500 mg / 125 mg Film-Coated Tablets",
            active_line="Amoxicillin (Trihydrate) + Clavulanic Acid",
            manufacturer=rec_augmentin["manufacturer"],
            reg_label="NAFDAC REG NO:",
            reg_value=rec_augmentin["regNumber"],
            batch_no="AUG2206",
            mfg="06/2022",
            exp="05/2024",
            footer_note="Complete full antibiotic course as directed."
        ),
        "notes": "Real Greenbook #04-1928 with expired batch date (also triggers Penicillin allergy guard).",
        "referenceExtraction": {
            "brandName": "Augmentin 625 mg",
            "genericIngredients": ["Amoxicillin", "Clavulanic Acid"],
            "dosageStrength": "500 mg; 125 mg",
            "nafdacRegNumber": rec_augmentin["regNumber"],
            "batchNumber": "AUG2206",
            "manufacturingDate": "06/2022",
            "expiryDate": "05/2024",
            "manufacturerName": rec_augmentin["manufacturer"],
            "packagingAnomalies": []
        }
    },
    {
        "id": "sample-genuine-us-otc",
        "title": "Genuine US Tylenol Extra Strength (OpenFDA NDC)",
        "subtitle": "OpenFDA #50090-0005 · Desk Verification Pack",
        "expectedVerdict": "REGISTRY_VERIFIED",
        "imagePath": draw_pack_card(
            filename="sample-genuine-us-otc.png",
            accent=(30, 64, 175),
            strip_label="PAIN RELIEVER / FEVER REDUCER · OTC",
            brand_title="TYLENOL Extra Strength",
            subtitle_strength="500 mg Caplets · Acetaminophen",
            active_line="Acetaminophen 500 mg (per caplet)",
            manufacturer=rec_tylenol["manufacturer"],
            reg_label="US FDA NDC:",
            reg_value=rec_tylenol["regNumber"],
            batch_no="TYL2509",
            mfg="09/2025",
            exp="09/2028",
            footer_note="Do not exceed 4,000 mg Acetaminophen in 24 hours."
        ),
        "notes": "Real OpenFDA NDC 50090-0005 so US judges can compare against desk Acetaminophen/Paracetamol products.",
        "referenceExtraction": {
            "brandName": "TYLENOL Extra Strength",
            "genericIngredients": ["Acetaminophen"],
            "dosageStrength": "500 mg",
            "nafdacRegNumber": rec_tylenol["regNumber"],
            "batchNumber": "TYL2509",
            "manufacturingDate": "09/2025",
            "expiryDate": "09/2028",
            "manufacturerName": rec_tylenol["manufacturer"],
            "packagingAnomalies": []
        }
    }
]

(DATA_DIR / "sample-packs.json").write_text(json.dumps(samples, indent=2) + "\n", encoding="utf-8")
print(f"Generated {len(samples)} crisp 1280x860 sample pack PNGs in {OUT_DIR}")
