@echo off
rem HasarMedya: ana klasorden baslatma menusu.
rem Asil isi site\baslat.bat yapar; bu dosya yalnizca secim sunar.

cd /d "%~dp0site"

:menu
cls
echo.
echo   HasarMedya - baslat
echo   -------------------
echo   1  Canli mod   (Supabase, site\.env)  http://localhost:5185
echo   2  Demo mod    (veriler tarayicida)   http://localhost:5184
echo   3  Yayin onizleme (derle ve ac)       http://localhost:4173
echo   4  Testler ve tur denetimi
echo   5  Cikis
echo.
choice /c 12345 /n /m "  Secimin (1-5): "
if errorlevel 5 exit /b 0
if errorlevel 4 goto tests
if errorlevel 3 goto preview
if errorlevel 2 goto demo
goto live

:live
call baslat.bat
goto menu

:demo
call baslat.bat demo
goto menu

:preview
call :ensure || goto menu
echo Derleniyor...
call npm run build
if errorlevel 1 (
  echo Derleme basarisiz oldu.
  pause
  goto menu
)
call npx vite preview --port 4173 --open
pause
goto menu

:tests
call :ensure || goto menu
call npm run typecheck
call npm test
pause
goto menu

:ensure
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
exit /b 0
