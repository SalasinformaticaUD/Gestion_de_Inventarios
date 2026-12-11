"""Extracción pasiva, sin Excel/macros. Original intacto; salida nueva, nunca sobreescribe."""
import argparse, collections, hashlib, json, re, zipfile
from pathlib import Path
import xml.etree.ElementTree as E
NS='http://schemas.openxmlformats.org/spreadsheetml/2006/main'
R='http://schemas.openxmlformats.org/officeDocument/2006/relationships'
E.register_namespace('',NS)
Q=lambda name:'{'+NS+'}'+name
campos={'A':'CÓDIGO DE INVENTARIO','E':'MARCA','F':'# SERIE','P':'REFERENCIA/MODELO','T':'TIPO DE USO'}
def main():
 p=argparse.ArgumentParser();p.add_argument('original');p.add_argument('salida');a=p.parse_args();original=Path(a.original).resolve();salida=Path(a.salida).resolve();manifest=salida.with_suffix('.procedencia.json')
 if salida==original or salida.exists() or manifest.exists():raise ValueError('La salida debe ser nueva y distinta del original')
 digest=hashlib.sha256()
 with original.open('rb') as f:
  for chunk in iter(lambda:f.read(1024*1024),b''):digest.update(chunk)
 with zipfile.ZipFile(original) as z:
  w=E.fromstring(z.read('xl/workbook.xml'));sheet=next(s for s in w.find(Q('sheets')) if s.get('name')=='Base de Datos');rels={r.get('Id'):r.get('Target') for r in E.fromstring(z.read('xl/_rels/workbook.xml.rels'))};ruta='xl/'+rels[sheet.get('{'+R+'}id')].lstrip('/')
  relfile=str(Path(ruta).parent/'_rels'/(Path(ruta).name+'.rels')).replace('\\','/')
  targets={r.get('Id'):r.get('Target') for r in E.fromstring(z.read(relfile))}
  tabla=None
  for target in targets.values():
   if 'tables/' in target:
    name='xl/tables/'+target.split('/')[-1];t=E.fromstring(z.read(name))
    if t.get('name')=='BD':tabla=t
  if tabla is None:raise ValueError('BD no pertenece a la hoja Base de Datos')
  area=tabla.get('ref');m=re.fullmatch(r'A1:AC(\d+)',area or '')
  if not m or not 2<=int(m[1])<=10000:raise ValueError('Área BD cambió o excede 10000 filas; revisar mapeo')
  fin=int(m[1]);strings=[''.join(si.itertext()) for si in E.fromstring(z.read('xl/sharedStrings.xml'))]
  styles=E.fromstring(z.read('xl/styles.xml'));formats=[int(x.get('numFmtId','0')) for x in styles.find(Q('cellXfs'))]
  rows=[];revisiones=[];codigos=[]
  with z.open(ruta) as xml:
   for event,row in E.iterparse(xml,events=['end']):
    if row.tag!=Q('row'):continue
    numero=int(row.get('r'));values={}
    if numero>fin:break
    for c in row.findall(Q('c')):
     col=re.sub(r'\d+','',c.get('r',''))
     if col not in campos:continue
     v=c.find(Q('v'));value=v.text or '' if v is not None else ''
     if c.get('t')=='s':value=strings[int(value)] if value else ''
     elif c.get('t')=='inlineStr':value=''.join(c.find(Q('is')).itertext())
     if c.find(Q('f')) is not None:value='=FORMULA_REQUIERE_REVISION';revisiones.append({'fila':numero,'columna':col,'motivo':'FORMULA'})
     elif col in ['A','F'] and c.get('t') not in ['s','inlineStr'] and value and formats[int(c.get('s','0'))] not in [0,1]:value='=FORMATO_NUMERICO_REQUIERE_REVISION';revisiones.append({'fila':numero,'columna':col,'motivo':'FORMATO_NUMERICO_IDENTIFICADOR'})
     values[col]=value
    if numero==1:
     if any(values.get(c,'').strip()!=label for c,label in campos.items()):raise ValueError('Encabezados institucionales cambiaron; revisar mapeo')
    if numero==1 or any(values.values()):rows.append((numero,values))
    if numero>1 and values.get('A'):codigos.append(values['A'])
    row.clear()
    if numero==fin:break
  raiz=E.Element(Q('worksheet'));data=E.SubElement(raiz,Q('sheetData'))
  for numero,values in rows:
   r=E.SubElement(data,Q('row'),r=str(numero))
   for col,value in values.items():
    c=E.SubElement(r,Q('c'),r=col+str(numero),t='inlineStr');text=E.SubElement(E.SubElement(c,Q('is')),Q('t'));text.text=value
  outxml=E.tostring(raiz,encoding='utf-8',xml_declaration=True)
 origen={'nombre':original.name,'sha256':digest.hexdigest(),'hoja':'Base de Datos','tabla':'BD','rango':area}
 opciones={'hojas':[{'nombre':'Base de Datos','filaEncabezado':1,'columnas':{'placa':'A','marca':'E','serie':'F','modelo':'P','tipoUso':'T'}}],'origenHistorico':origen}
 salida.parent.mkdir(parents=True,exist_ok=True)
 with salida.open('xb') as output:
  with zipfile.ZipFile(output,'w',compression=zipfile.ZIP_DEFLATED) as out:
   def escribir(nombre,contenido):
    info=zipfile.ZipInfo(nombre,(1980,1,1,0,0,0));info.compress_type=zipfile.ZIP_DEFLATED;out.writestr(info,contenido)
   escribir('[Content_Types].xml','<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>')
   escribir('_rels/.rels','<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>')
   escribir('xl/workbook.xml','<workbook xmlns="'+NS+'" xmlns:r="'+R+'"><sheets><sheet name="Base de Datos" sheetId="1" r:id="rId1"/></sheets></workbook>')
   escribir('xl/_rels/workbook.xml.rels','<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>')
   escribir('xl/worksheets/sheet1.xml',outxml)
 informe={'origenHistorico':origen,'filasDatos':len(rows)-1,'opciones':opciones,'revisiones':revisiones,'codigosRepetidosLiterales':{k:v for k,v in collections.Counter(codigos).items() if v>1},'sha256Extraido':hashlib.sha256(salida.read_bytes()).hexdigest()}
 with manifest.open('x',encoding='utf-8') as f:json.dump(informe,f,ensure_ascii=False,indent=2)
 print(json.dumps({'filasDatos':len(rows)-1,'salida':str(salida),'procedencia':str(manifest),'bytes':salida.stat().st_size,'revisiones':len(revisiones)},ensure_ascii=True))
if __name__=='__main__':main()
