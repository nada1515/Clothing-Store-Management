param([int]$Port = 8080)

# Check if server is already running on this port
try {
    $existing = Invoke-WebRequest -Uri "http://localhost:$Port/" -UseBasicParsing -TimeoutSec 1 -ErrorAction SilentlyContinue
    if ($existing -and $existing.StatusCode -eq 200) {
        Write-Host "===================================================="
        Write-Host "  THREAD Clothing Store Server"
        Write-Host "  Already running at: http://localhost:$Port/"
        Write-Host "===================================================="
        exit 0
    }
} catch {
    # Not running yet, proceed with startup
}

$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://localhost:$Port/")

try {
    $listener.Start()
} catch {
    Write-Error "Failed to start listener on port $Port : $_"
    exit 1
}

Write-Host "===================================================="
Write-Host "  THREAD Clothing Store Server"
Write-Host "  Running at: http://localhost:$Port/"
Write-Host "===================================================="

$basePath = $PSScriptRoot
if (-not $basePath) { $basePath = Get-Location }

$mimeTypes = @{
    ".html" = "text/html; charset=utf-8";
    ".css"  = "text/css; charset=utf-8";
    ".js"   = "application/javascript; charset=utf-8";
    ".json" = "application/json; charset=utf-8";
    ".svg"  = "image/svg+xml";
    ".png"  = "image/png";
    ".jpg"  = "image/jpeg";
    ".jpeg" = "image/jpeg";
    ".ico"  = "image/x-icon";
    ".txt"  = "text/plain; charset=utf-8"
}

try {
    while ($listener.IsListening) {
        $context = $listener.GetContext()
        $request = $context.Request
        $response = $context.Response

        $rawPath = $request.Url.LocalPath.TrimStart('/')
        if ([string]::IsNullOrEmpty($rawPath)) {
            $rawPath = "index.html"
        }

        # Simulated password reset logging endpoint
        if ($rawPath -eq "api/log-reset" -and $request.HttpMethod -eq "POST") {
            $reader = New-Object System.IO.StreamReader($request.InputStream, [System.Text.Encoding]::UTF8)
            $body = $reader.ReadToEnd()
            Write-Host "`n====================================================" -ForegroundColor Yellow
            Write-Host "  [EMAIL SERVICE SIMULATED] Password Reset Link" -ForegroundColor Yellow
            Write-Host "  TODO: Plug in a real email provider (e.g. SendGrid, Postmark, AWS SES, Resend)" -ForegroundColor Cyan
            Write-Host "  $body" -ForegroundColor White
            Write-Host "====================================================`n" -ForegroundColor Yellow
            $response.StatusCode = 200
            $response.ContentType = "application/json"
            $resBytes = [System.Text.Encoding]::UTF8.GetBytes('{"ok":true}')
            $response.OutputStream.Write($resBytes, 0, $resBytes.Length)
            $response.OutputStream.Close()
            continue
        }

        # Normalize path
        $decodedPath = [System.Uri]::UnescapeDataString($rawPath).Replace('/', [System.IO.Path]::DirectorySeparatorChar)
        $filePath = [System.IO.Path]::GetFullPath([System.IO.Path]::Combine($basePath, $decodedPath))

        # Security check: must stay within basePath
        if (-not $filePath.StartsWith($basePath, [System.StringComparison]::OrdinalIgnoreCase)) {
            $response.StatusCode = 403
            $bytes = [System.Text.Encoding]::UTF8.GetBytes("403 Forbidden")
            $response.OutputStream.Write($bytes, 0, $bytes.Length)
            $response.OutputStream.Close()
            continue
        }

        if (Test-Path $filePath -PathType Container) {
            $filePath = [System.IO.Path]::Combine($filePath, "index.html")
        }

        if (Test-Path $filePath -PathType Leaf) {
            $ext = [System.IO.Path]::GetExtension($filePath).ToLower()
            $contentType = $mimeTypes[$ext]
            if (-not $contentType) { $contentType = "application/octet-stream" }
            $response.ContentType = $contentType
            $response.ContentEncoding = [System.Text.Encoding]::UTF8
            $response.AddHeader("Cache-Control", "no-cache, no-store, must-revalidate")

            try {
                $fileBytes = [System.IO.File]::ReadAllBytes($filePath)
                $response.ContentLength64 = $fileBytes.Length
                if ($request.HttpMethod -ne "HEAD") {
                    $response.OutputStream.Write($fileBytes, 0, $fileBytes.Length)
                }
            } catch {
                $response.StatusCode = 500
            }
        } else {
            $response.StatusCode = 404
            $custom404 = [System.IO.Path]::Combine($basePath, "404.html")
            if (Test-Path $custom404) {
                $response.ContentType = "text/html; charset=utf-8"
                $fileBytes = [System.IO.File]::ReadAllBytes($custom404)
                $response.ContentLength64 = $fileBytes.Length
                if ($request.HttpMethod -ne "HEAD") {
                    $response.OutputStream.Write($fileBytes, 0, $fileBytes.Length)
                }
            } else {
                $bytes = [System.Text.Encoding]::UTF8.GetBytes("404 Not Found")
                $response.ContentLength64 = $bytes.Length
                if ($request.HttpMethod -ne "HEAD") {
                    $response.OutputStream.Write($bytes, 0, $bytes.Length)
                }
            }
        }

        try {
            $response.Close()
        } catch {}
    }
} finally {
    if ($listener.IsListening) {
        $listener.Stop()
    }
    $listener.Close()
}

