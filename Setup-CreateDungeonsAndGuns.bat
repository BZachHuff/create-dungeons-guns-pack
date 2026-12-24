@echo off
setlocal EnableDelayedExpansion
title Create Dungeons ^& Guns - Client Installer

:: ============================================================================
:: EDIT THESE TWO LINES BEFORE SHARING WITH FRIENDS
:: ============================================================================
set "PACK_URL=https://raw.githubusercontent.com/BZachHuff/create-dungeons-guns-pack/main/pack.toml"
set "LAN_IP=192.168.1.48"
set "INTERNET_IP=75.185.204.43"
:: ============================================================================

set "INSTANCE_NAME=Create Dungeons and Guns"
set "PRISM_DIR=%APPDATA%\PrismLauncher"
set "INST_DIR=%PRISM_DIR%\instances\%INSTANCE_NAME%"
set "MC_DIR=%INST_DIR%\.minecraft"

echo ============================================================
echo   Create Dungeons ^& Guns - Automated Prism Client Setup
echo ============================================================
echo.

:: [1/4] Check Prism Launcher & Java (auto-install Prism via winget if missing)
echo [1/4] Checking Prism Launcher and Java...
set "PRISM_FOUND=0"
if exist "%PRISM_DIR%" set "PRISM_FOUND=1"
if exist "%LOCALAPPDATA%\Programs\PrismLauncher\prismlauncher.exe" set "PRISM_FOUND=1"
if exist "%ProgramFiles%\PrismLauncher\prismlauncher.exe" set "PRISM_FOUND=1"

if "%PRISM_FOUND%"=="0" (
    echo Prism Launcher not found. Installing via winget...
    where winget >nul 2>&1
    if errorlevel 1 (
        echo [ERROR] winget is not available. Please install Prism Launcher from https://prismlauncher.org and re-run.
        pause
        exit /b 1
    )
    winget install --id PrismLauncher.PrismLauncher -e --accept-package-agreements --accept-source-agreements
    if errorlevel 1 (
        echo [ERROR] Prism Launcher installation failed. Please install it manually from https://prismlauncher.org.
        pause
        exit /b 1
    )
)
if not exist "%PRISM_DIR%\instances" mkdir "%PRISM_DIR%\instances"
where java >nul 2>&1
if errorlevel 1 (
    echo [WARN] System Java not found on PATH; Prism's built-in Java will be used when launching.
)

:: [2/4] Create Prism Instance (Minecraft 1.20.1 + Forge 47.4.32, 8 GB RAM)
echo [2/4] Creating Prism Launcher instance "%INSTANCE_NAME%"...
if not exist "%MC_DIR%" mkdir "%MC_DIR%"

powershell -NoProfile -Command ^
  "$q = [char]34; $bs = [char]92; $pre = 'PreLaunchCommand=' + $q + $bs + $q + '$INST_JAVA' + $bs + $q + ' -jar packwiz-installer-bootstrap.jar %PACK_URL%' + $q; $cfg = @('[General]','ConfigVersion=1.3','InstanceType=OneSix','name=%INSTANCE_NAME%','iconKey=default','AutomaticJava=true','OverrideMemory=true','MinMemAlloc=4096','MaxMemAlloc=8192','OverrideCommands=true',$pre,'JvmArgs=-XX:+UseG1GC -XX:+UnlockExperimentalVMOptions -XX:G1NewSizePercent=20 -XX:G1ReservePercent=20 -XX:MaxGCPauseMillis=50 -XX:G1HeapRegionSize=32M') -join \"`r`n\";" ^
  "[IO.File]::WriteAllText('%INST_DIR%\instance.cfg', $cfg);" ^
  "$mmc = '{\"components\":[{\"cachedName\":\"LWJGL 3\",\"cachedVersion\":\"3.3.1\",\"cachedVolatile\":true,\"dependencyOnly\":true,\"uid\":\"org.lwjgl3\",\"version\":\"3.3.1\"},{\"cachedName\":\"Minecraft\",\"cachedRequires\":[{\"suggests\":\"3.3.1\",\"uid\":\"org.lwjgl3\"}],\"cachedVersion\":\"1.20.1\",\"important\":true,\"uid\":\"net.minecraft\",\"version\":\"1.20.1\"},{\"cachedName\":\"Forge\",\"cachedRequires\":[{\"equals\":\"1.20.1\",\"uid\":\"net.minecraft\"}],\"cachedVersion\":\"47.4.32\",\"uid\":\"net.minecraftforge\",\"version\":\"47.4.32\"}],\"formatVersion\":1}';" ^
  "[IO.File]::WriteAllText('%INST_DIR%\mmc-pack.json', $mmc)"

:: [3/4] Download packwiz-installer-bootstrap.jar and sync mods if PACK_URL is set
echo [3/4] Downloading packwiz-installer-bootstrap.jar...
powershell -NoProfile -Command "Invoke-WebRequest -Uri 'https://github.com/packwiz/packwiz-installer-bootstrap/releases/latest/download/packwiz-installer-bootstrap.jar' -OutFile '%MC_DIR%\packwiz-installer-bootstrap.jar'"
if errorlevel 1 (
    echo [ERROR] Failed to download packwiz-installer-bootstrap.jar. Check your internet connection.
    pause
    exit /b 1
)

echo %PACK_URL% | findstr /C:"YOUR_GITHUB_USER" >nul
if errorlevel 1 (
    where java >nul 2>&1
    if not errorlevel 1 (
        echo Syncing mods and KubeJS scripts from packwiz...
        pushd "%MC_DIR%"
        java -jar packwiz-installer-bootstrap.jar %PACK_URL%
        popd
    )
) else (
    echo [NOTE] PACK_URL still has placeholder text; Prism will sync mods once you set PACK_URL.
)

:: [4/4] Pre-add LAN & Internet servers to servers.dat (uncompressed NBT)
echo [4/4] Pre-adding Local LAN and Internet servers to servers.dat...
powershell -NoProfile -Command ^
  "$ms = New-Object System.IO.MemoryStream; $bw = New-Object System.IO.BinaryWriter($ms);" ^
  "function WStr([string]$s){ $b=[Text.Encoding]::UTF8.GetBytes($s); $bw.Write([byte](($b.Length -shr 8) -band 255)); $bw.Write([byte]($b.Length -band 255)); $bw.Write($b) };" ^
  "function WTag([byte]$t,[string]$n,[string]$v){ $bw.Write($t); WStr $n; WStr $v };" ^
  "$bw.Write([byte]10); WStr '';" ^
  "$bw.Write([byte]9); WStr 'servers'; $bw.Write([byte]10);" ^
  "$list = @(@('Local Server (LAN)','%LAN_IP%:25565'), @('Internet Server','%INTERNET_IP%:25565'));" ^
  "$cnt = $list.Count; $bw.Write([byte](($cnt -shr 24) -band 255)); $bw.Write([byte](($cnt -shr 16) -band 255)); $bw.Write([byte](($cnt -shr 8) -band 255)); $bw.Write([byte]($cnt -band 255));" ^
  "foreach($s in $list){ WTag 8 'name' $s[0]; WTag 8 'ip' $s[1]; $bw.Write([byte]0) };" ^
  "$bw.Write([byte]0);" ^
  "[IO.File]::WriteAllBytes('%MC_DIR%\servers.dat', $ms.ToArray())"

echo.
echo ============================================================
echo   FINISHED! Setup complete.
echo   Instance: %INSTANCE_NAME% (8 GB RAM, MC 1.20.1 Forge)
echo   Pre-added servers: Local LAN (%LAN_IP%:25565)
echo                      Internet  (%INTERNET_IP%:25565)
echo   Open Prism Launcher and click Launch!
echo ============================================================
pause
