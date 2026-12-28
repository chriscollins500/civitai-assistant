#requires -Version 7.0
#requires -PSEdition Core

[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)]
    [string]$Path,

    [ValidateSet('GET', 'POST')]
    [string]$Method = 'GET',

    [hashtable]$Query = @{},

    [object]$Body,

    [switch]$UseToken,

    [ValidateRange(0, 8)]
    [int]$MaxRetries = 4,

    [ValidateRange(1, 300)]
    [int]$TimeoutSec = 30
)

$ErrorActionPreference = 'Stop'
$node = (Get-Command node -CommandType Application -ErrorAction Stop | Select-Object -First 1).Source
$runner = Join-Path $PSScriptRoot 'civitai-site-api.mjs'

if (-not (Test-Path -LiteralPath $runner -PathType Leaf)) {
    throw "Missing bundled Node client: $runner"
}

$requestFile = New-TemporaryFile
$stderrFile = New-TemporaryFile
$utf8NoBom = [Text.UTF8Encoding]::new($false)

try {
    $request = [ordered]@{
        path = $Path
        method = $Method
        query = $Query
        hasBody = $PSBoundParameters.ContainsKey('Body')
        body = $Body
        useToken = [bool]$UseToken
        maxRetries = $MaxRetries
        timeoutSec = $TimeoutSec
    }
    [IO.File]::WriteAllText($requestFile.FullName, ($request | ConvertTo-Json -Depth 100 -Compress), $utf8NoBom)

    $output = & $node --use-system-ca $runner --request-file $requestFile.FullName 2> $stderrFile.FullName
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

    $json = $output -join [Environment]::NewLine
    return $json | ConvertFrom-Json
}
finally {
    Remove-Item -LiteralPath $requestFile.FullName -Force -ErrorAction SilentlyContinue
    Remove-Item -LiteralPath $stderrFile.FullName -Force -ErrorAction SilentlyContinue
}
