param([string]$Directorio = (Join-Path $PSScriptRoot '..\.temp\documentos-qa'))
$ErrorActionPreference = 'Stop'
$raiz = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\.temp'))
$destino = [IO.Path]::GetFullPath($Directorio)
if (-not $destino.StartsWith($raiz + [IO.Path]::DirectorySeparatorChar, [StringComparison]::OrdinalIgnoreCase)) { throw 'El control solo admite artefactos temporales del backend.' }
$resultados = @()
function Invoke-OfficeCall([scriptblock]$Operacion) {
 for($intento=0;$intento -lt 10;$intento++) {
  try { return (& $Operacion) } catch {
   if($_.Exception.ToString() -notmatch '800AC472|RPC_E_CALL_REJECTED' -or $intento -eq 9) { throw }
   Start-Sleep -Milliseconds 500
  }
 }
}
$word = $null
try {
 $word = New-Object -ComObject Word.Application
 $word.Visible = $false
 $word.DisplayAlerts = 0
 $word.AutomationSecurity = 3
 foreach ($archivo in Get-ChildItem -LiteralPath $destino -Filter '*.docx' -File) {
  $documento = $null
  try {
   $rutaDocumento = $archivo.FullName; $convertir = $false; $soloLectura = $true; $documento = $word.Documents.Open([ref]$rutaDocumento, [ref]$convertir, [ref]$soloLectura)
   $pdf = [IO.Path]::ChangeExtension($archivo.FullName, '.pdf')
   $documento.ExportAsFixedFormat($pdf, 17)
   $resultados += [PSCustomObject]@{ archivo=$archivo.Name; aplicacion='Word'; paginas=$documento.ComputeStatistics(2); aperturaNormal=$true; pdf=$pdf }
  } finally { if($null -ne $documento) { $documento.Close([ref]0); [void][Runtime.InteropServices.Marshal]::ReleaseComObject($documento) } }
 }
} finally { if($null -ne $word) { $word.Quit([ref]0); [void][Runtime.InteropServices.Marshal]::ReleaseComObject($word) } }
$excel = $null
try {
 $excel = New-Object -ComObject Excel.Application
 Invoke-OfficeCall { $excel.Visible = $false }
 Invoke-OfficeCall { $excel.DisplayAlerts = $false }
 Invoke-OfficeCall { $excel.EnableEvents = $false }
 Invoke-OfficeCall { $excel.AutomationSecurity = 3 }
 foreach ($archivo in Get-ChildItem -LiteralPath $destino -Filter '*.xlsx' -File) {
  $libro = $null
  try {
   $libro = Invoke-OfficeCall { $excel.Workbooks.Open($archivo.FullName, 0, $true) }
   $pdf = Join-Path $destino ($archivo.BaseName + '-excel.pdf')
   Invoke-OfficeCall { $libro.ExportAsFixedFormat(0, $pdf) }
   $resultados += [PSCustomObject]@{ archivo=$archivo.Name; aplicacion='Excel'; hojas=$libro.Worksheets.Count; aperturaNormal=$true; pdf=$pdf }
  } finally { if($null -ne $libro) { Invoke-OfficeCall { $libro.Close($false) }; [void][Runtime.InteropServices.Marshal]::ReleaseComObject($libro) } }
 }
} finally { if($null -ne $excel) { Invoke-OfficeCall { $excel.Quit() }; [void][Runtime.InteropServices.Marshal]::ReleaseComObject($excel) } }
$resultados | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath (Join-Path $destino 'apertura-office.json') -Encoding utf8
$resultados | Format-Table archivo,aplicacion,paginas,hojas,aperturaNormal


