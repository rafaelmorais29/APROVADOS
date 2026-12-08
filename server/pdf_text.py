import io
import sys

from pypdf import PdfReader

reader = PdfReader(io.BytesIO(sys.stdin.buffer.read()), strict=False)
if reader.is_encrypted or len(reader.pages) > 100:
    raise ValueError("PDF protegido ou com mais de cem páginas.")
for page in reader.pages:
    text = page.extract_text() or ""
    sys.stdout.buffer.write(text.encode("utf-8") + b"\n")
