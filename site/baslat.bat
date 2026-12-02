@echo off
rem HasarMedya sitesini yerelde baslatir ve tarayicida acar.
rem   baslat.bat        canli Supabase ile (site\.env okunur)
rem   baslat.bat demo   demo modu (veriler tarayicida durur)
rem Kapatmak icin bu pencerede Ctrl+C.

cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo Node bulunamadi. Node 20 ya da ustunu kurun: https://nodejs.org
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo Ilk calistirma: paketler kuruluyor...
  call npm install
  if errorlevel 1 (
    echo Kurulum basarisiz oldu.
    pause
    exit /b 1
  )
)

if /i "%~1"=="demo" (
  echo Demo modu baslatiliyor...
  call npx vite --mode demo --port 5184 --open
) else (
  if not exist ".env" echo Uyari: .env yok, site demo modunda acilir.
  echo Canli mod baslatiliyor...
  call npx vite --port 5185 --open
)

pause
