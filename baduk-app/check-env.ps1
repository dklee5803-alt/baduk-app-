Write-Host "=====================================" -ForegroundColor Cyan
Write-Host " 개발 환경 점검 (VS Code / Node / Vercel)" -ForegroundColor Cyan
Write-Host "=====================================`n"

function Test-And-ShowVersion {
    param(
        [Parameter(Mandatory=$true)][string]$DisplayName,
        [Parameter(Mandatory=$true)][string]$CommandName,
        [string[]]$Args
    )

    $cmd = Get-Command $CommandName -ErrorAction SilentlyContinue
    if ($null -eq $cmd) {
        Write-Host ("- {0}: 미설치 또는 PATH 미설정" -f $DisplayName) -ForegroundColor Yellow
        return $false
    }
    Write-Host ("- {0}:" -f $DisplayName) -ForegroundColor Green
    if ($Args -and $Args.Length -gt 0) {
        & $CommandName @Args
    } else {
        & $CommandName
    }
    return $true
}

Write-Host "[VS Code]" -ForegroundColor Magenta
$vscodeOk = Test-And-ShowVersion -DisplayName "VS Code" -CommandName "code" -Args @("--version")
Write-Host ""

Write-Host "[Node.js / npm]" -ForegroundColor Magenta
$nodeOk = Test-And-ShowVersion -DisplayName "Node.js" -CommandName "node" -Args @("-v")
$npmOk  = Test-And-ShowVersion -DisplayName "npm" -CommandName "npm" -Args @("-v")
Write-Host ""

Write-Host "[Vercel CLI]" -ForegroundColor Magenta
$vercelOk = Test-And-ShowVersion -DisplayName "Vercel" -CommandName "vercel" -Args @("-v")
Write-Host ""

Write-Host "-------------------------------------" -ForegroundColor DarkCyan
if (-not $vscodeOk) {
    Write-Host "VS Code 설치 또는 PATH 설정이 필요합니다: https://code.visualstudio.com" -ForegroundColor Yellow
}
if (-not $nodeOk -or -not $npmOk) {
    Write-Host "Node.js LTS 설치가 필요합니다: https://nodejs.org" -ForegroundColor Yellow
}
if (-not $vercelOk) {
    Write-Host "Vercel CLI 설치: npm i -g vercel" -ForegroundColor Yellow
}

Write-Host "`n프로젝트 열기: code \"D:\바둑\baduk-app\"" -ForegroundColor Gray
Write-Host "배포(옵션): cd D:\바둑\baduk-app; vercel --prod" -ForegroundColor Gray

Write-Host "`n계속하려면 Enter 키를 누르세요..." -ForegroundColor DarkGray
Read-Host | Out-Null


