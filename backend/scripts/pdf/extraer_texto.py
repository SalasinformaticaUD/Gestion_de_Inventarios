"""Extracción acotada de PDF textual. No ejecuta contenido, OCR ni valida firmas."""
import sys,json,io
try:
    from pypdf import PdfReader
except ImportError:
    sys.exit(42)
raw=sys.stdin.buffer.read(10000001)
if len(raw)>10000000: raise ValueError('PDF demasiado grande')
r=PdfReader(io.BytesIO(raw),strict=True)
if r.is_encrypted or len(r.pages)>20: raise ValueError('PDF cifrado o demasiadas páginas')
pages=[{'pagina':i+1,'texto':p.extract_text(extraction_mode='layout') or ''} for i,p in enumerate(r.pages)]
result=json.dumps(pages,ensure_ascii=True)
if len(result)>2000000: raise ValueError('Texto excede límite')
sys.stdout.write(result)
