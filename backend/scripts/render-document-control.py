"""Renderiza los PDF de control de Office sin modificar los documentos originales."""
from pathlib import Path
import json
import pypdfium2 as pdfium
from PIL import Image, ImageOps, ImageDraw
raiz=Path(__file__).resolve().parent.parent/'.temp'/'documentos-qa'
miniaturas=[]
informe=[]
for ruta in sorted(raiz.glob('*.pdf')):
    doc=pdfium.PdfDocument(str(ruta))
    textos=[]
    for i in range(len(doc)):
        pagina=doc[i]
        texto=pagina.get_textpage().get_text_range()
        textos.append(texto)
        imagen=pagina.render(scale=1.25).to_pil()
        imagen.save(raiz/f'{ruta.stem}-pagina-{i+1}.png')
        imagen.thumbnail((400,560))
        lienzo=Image.new('RGB',(420,600),'#dddddd')
        lienzo.paste(imagen,((420-imagen.width)//2,28))
        ImageDraw.Draw(lienzo).text((10,8),f'{ruta.name} p{i+1}',fill='black')
        miniaturas.append(lienzo)
    informe.append({'archivo':ruta.name,'paginas':len(doc),'caracteres':sum(map(len,textos)),'marcadoresPendientes':any('{{' in t for t in textos)})
    (raiz/f'{ruta.stem}-texto.txt').write_text('\n'.join(textos),encoding='utf-8')
    doc.close()
columnas=3
filas=(len(miniaturas)+columnas-1)//columnas
contacto=Image.new('RGB',(420*columnas,600*filas),'white')
for i,imagen in enumerate(miniaturas):contacto.paste(imagen,((i%columnas)*420,(i//columnas)*600))
contacto.save(raiz/'control-visual.png')
(raiz/'control-visual.json').write_text(json.dumps(informe,indent=2,ensure_ascii=False),encoding='utf-8')
print(json.dumps(informe,ensure_ascii=False))
