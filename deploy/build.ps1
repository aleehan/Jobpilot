# deploy/build.ps1 — собирает папку для загрузки на хостинг (InfinityFree и любой с Apache).
# Запуск из корня репозитория:   powershell -ExecutionPolicy Bypass -File deploy/build.ps1
#
# Результат:
#   deploy-build/htdocs/          — всё содержимое загрузить в htdocs на хостинге
#   deploy-build/jobpilot-site.zip — то же одним архивом: File Manager → Upload & Unzip в htdocs
#   deploy-build/database.sql     — импортировать в phpMyAdmin хостинга
#
# Данные базы хостинга лежат в backend/config.production.php (в Git не попадает).
# Если файла нет, скрипт создаст его из config.example.php — впишите туда данные и запустите снова.

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$out = Join-Path $root "deploy-build"
$site = Join-Path $out "htdocs"
$prodConfig = Join-Path $root "backend/config.production.php"

if (-not (Test-Path $prodConfig)) {
    Copy-Item (Join-Path $root "backend/config.example.php") $prodConfig
    Write-Host "Created backend/config.production.php. Fill in DB_HOST, DB_NAME, DB_USER, DB_PASS from the hosting panel and run the script again." -ForegroundColor Yellow
    exit 1
}
if ((Get-Content $prodConfig -Raw) -match "DB_USER = 'root'|PUT_PASSWORD_HERE") {
    Write-Host "backend/config.production.php is not filled in (root user or PUT_PASSWORD_HERE). Put the hosting database details and password there." -ForegroundColor Yellow
    exit 1
}

# 1. Сборка фронтенда
Push-Location (Join-Path $root "frontend")
try {
    npm run build
    if ($LASTEXITCODE -ne 0) { throw "npm run build failed" }
} finally {
    Pop-Location
}

# 2. Папка сайта с нуля
if (Test-Path $out) { Remove-Item $out -Recurse -Force }
New-Item -ItemType Directory -Force $site | Out-Null

Copy-Item (Join-Path $root "frontend/dist/*") $site -Recurse
Copy-Item (Join-Path $root "backend/api") $site -Recurse
Copy-Item (Join-Path $root "backend/init.php") $site
Copy-Item (Join-Path $root "backend/helpers.php") $site
Copy-Item $prodConfig (Join-Path $site "config.php")
Copy-Item (Join-Path $PSScriptRoot "htaccess-root") (Join-Path $site ".htaccess")

# uploads: только .htaccess и тестовые резюме, без чужих загрузок с локальной машины
$uploads = New-Item -ItemType Directory -Force (Join-Path $site "uploads")
Copy-Item (Join-Path $root "backend/uploads/.htaccess") $uploads
Copy-Item (Join-Path $root "backend/uploads/seed_*") $uploads

# 3. database.sql без DROP/CREATE DATABASE и USE: на хостинге база уже создана и называется иначе
$sql = Get-Content (Join-Path $root "backend/database.sql") -Encoding UTF8 |
    Where-Object { $_ -notmatch '^\s*(DROP DATABASE|CREATE DATABASE|USE )' }
# Вместо DROP DATABASE удаляем таблицы: так повторный импорт тоже пересоздаёт базу с нуля
$tables = $sql | Select-String -Pattern '^CREATE TABLE (\w+)' | ForEach-Object { $_.Matches[0].Groups[1].Value }
$drop = @("SET FOREIGN_KEY_CHECKS = 0;")
$drop += $tables | ForEach-Object { "DROP TABLE IF EXISTS $_;" }
$drop += @("SET FOREIGN_KEY_CHECKS = 1;", "")
$utf8 = New-Object System.Text.UTF8Encoding $false
[System.IO.File]::WriteAllLines((Join-Path $out "database.sql"), [string[]]($drop + $sql), $utf8)

# 4. Архив для File Manager (Upload & Unzip). tar.exe есть в Windows 10+ и пишет пути со слешем /,
#    а Compress-Archive из PowerShell 5.1 — с обратным, и на Linux-хостинге такие пути ломаются.
$zip = Join-Path $out "jobpilot-site.zip"
$items = Get-ChildItem $site -Force | ForEach-Object { $_.Name }
tar.exe -a -c -f $zip -C $site @items
if ($LASTEXITCODE -ne 0) { throw "tar failed" }

Write-Host ""
Write-Host "Done:" -ForegroundColor Green
Write-Host "  $zip  -> File Manager: open htdocs, Upload & Unzip"
Write-Host "  $site  -> or upload everything inside to htdocs by FTP"
Write-Host "  $out\database.sql  -> import in phpMyAdmin of the hosting"
