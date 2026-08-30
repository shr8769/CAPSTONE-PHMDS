"""Export FAISS docstore texts into the Cloud Function package (not public Hosting)."""
from __future__ import annotations

import json
import pickle
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PKL = ROOT / "vectorstore" / "db_faiss" / "index.pkl"
OUT = ROOT / "functions" / "data" / "chunks.json"


def source_label(meta: dict) -> str:
    page = meta.get("page_label") or meta.get("page")
    raw = meta.get("filename") or meta.get("source") or "Dermatology literature"
    name = Path(str(raw).replace("\\", "/")).name
    if "habif" in name.lower():
        name = "Habif Clinical Dermatology 7e"
    if page is not None:
        return f"{name} p.{page}"
    return name


def main() -> None:
    if not PKL.exists():
        raise SystemExit(f"Missing FAISS pickle: {PKL}")

    docstore, _id_map = pickle.load(PKL.open("rb"))
    chunks = []
    for doc in docstore._dict.values():
        text = (doc.page_content or "").strip()
        if len(text) < 40:
            continue
        chunks.append({"text": text, "source": source_label(getattr(doc, "metadata", {}) or {})})

    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(chunks, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"Wrote {len(chunks)} chunks -> {OUT} ({OUT.stat().st_size / 1e6:.1f} MB)")


if __name__ == "__main__":
    main()
