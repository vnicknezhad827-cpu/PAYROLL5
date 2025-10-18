param([int]$Port = 5511)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Net
Add-Type -AssemblyName System.IO
$prefix = "http://localhost:$Port/"
$root = (Get-Location).Path
$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add($prefix)
try {
  $listener.Start()
  Write-Output "Static server running at $prefix"
} catch {
  Write-Error "Failed to start server on $prefix: $_"
  exit 1
}
while ($listener.IsListening) {
  try {
    $context = $listener.GetContext()
    $request = $context.Request
    $response = $context.Response
    $path = $request.Url.AbsolutePath.TrimStart('/')
    if ([string]::IsNullOrEmpty($path)) { $path = 'index.html' }
    $fsPath = Join-Path $root $path
    if (-not (Test-Path $fsPath)) {
      $response.StatusCode = 404
      $bytes = [System.Text.Encoding]::UTF8.GetBytes("Not Found")
      $response.OutputStream.Write($bytes, 0, $bytes.Length)
      $response.Close()
      continue
    }
    $bytes = [System.IO.File]::ReadAllBytes($fsPath)
    $ext = [System.IO.Path]::GetExtension($fsPath).ToLower()
    switch ($ext) {
      '.html' { $response.ContentType = 'text/html; charset=utf-8' }
      '.css'  { $response.ContentType = 'text/css; charset=utf-8' }
      '.js'   { $response.ContentType = 'application/javascript; charset=utf-8' }
      '.json' { $response.ContentType = 'application/json; charset=utf-8' }
      '.svg'  { $response.ContentType = 'image/svg+xml' }
      '.png'  { $response.ContentType = 'image/png' }
      '.jpg'  { $response.ContentType = 'image/jpeg' }
      '.jpeg' { $response.ContentType = 'image/jpeg' }
      default { $response.ContentType = 'application/octet-stream' }
    }
    $response.ContentLength64 = $bytes.Length
    $response.OutputStream.Write($bytes, 0, $bytes.Length)
    $response.Close()
  } catch {
    try {
      $response.StatusCode = 500
      $errBytes = [System.Text.Encoding]::UTF8.GetBytes("Server Error")
      $response.OutputStream.Write($errBytes, 0, $errBytes.Length)
      $response.Close()
    } catch {}
  }
}