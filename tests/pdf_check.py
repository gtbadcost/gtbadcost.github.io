"""Open tests/out/check.pdf with PyMuPDF and print PASS/FAIL lines."""
import pathlib
import sys

import pymupdf as fitz

p = pathlib.Path(__file__).parent / "out" / "check.pdf"
doc = fitz.open(p)
fails = []
if doc.page_count != 3:
    fails.append(f"page count {doc.page_count} != 3")
sizes = [(round(pg.rect.width, 1), round(pg.rect.height, 1)) for pg in doc]
if sizes != [(595.3, 841.9), (419.5, 595.3), (419.5, 595.3)]:
    fails.append(f"page sizes {sizes}")
links = [[l.get("uri") for l in pg.get_links()] for pg in doc]
if links != [["https://gtbadcost.github.io/"], [], ["https://gtbadcost.github.io/"]]:
    fails.append(f"links {links}")
imgs = [len(pg.get_images()) for pg in doc]
if imgs != [1, 1, 1]:
    fails.append(f"images per page {imgs}")
if doc.metadata.get("title") != "Hóa đơn thử Khang":
    fails.append(f"title {doc.metadata.get('title')!r}")
if doc.is_repaired:
    fails.append("PyMuPDF had to repair the file (bad xref)")
for pg in doc:  # rendering must not throw
    pg.get_pixmap(dpi=20)
print("FAIL: " + "; ".join(fails) if fails else f"PASS: {doc.page_count} pages {sizes}, links {links}, title ok, no repair")
sys.exit(1 if fails else 0)
