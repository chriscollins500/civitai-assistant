#requires -Version 7.0
#requires -PSEdition Core

[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)]
    [string]$Destination,

    [ValidateRange(0, 8)]
    [int]$MaxRetries = 4,

    [ValidateRange(1, 300)]
    [int]$TimeoutSec = 30
)

$ErrorActionPreference = 'Stop'
$node = (Get-Command node -CommandType Application -ErrorAction Stop | Select-Object -First 1).Source
$runner = Join-Path $PSScriptRoot 'update-civitai-site-docs.mjs'

if (-not (Test-Path -LiteralPath $runner -PathType Leaf)) {
    throw "Missing bundled documentation client: $runner"
}

$stderrFile = New-TemporaryFile
try {
    $output = & $node --use-system-ca $runner --destination $Destination --max-retries $MaxRetries --timeout-sec $TimeoutSec 2> $stderrFile.FullName
    $exitCode = $LASTEXITCODE
    $stderrText = [IO.File]::ReadAllText($stderrFile.FullName)

    if ($exitCode -ne 0) {
        $detail = $stderrText.Trim()
        if ([string]::IsNullOrWhiteSpace($detail)) {
            $detail = "Node exited with code $exitCode."
        }
        throw $detail
    }

    if (-not [string]::IsNullOrWhiteSpace($stderrText)) {
        Write-Warning $stderrText.Trim()
    }

    return ($output -join [Environment]::NewLine) | ConvertFrom-Json
}
finally {
    Remove-Item -LiteralPath $stderrFile.FullName -Force -ErrorAction SilentlyContinue
}
