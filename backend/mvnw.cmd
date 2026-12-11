<# : batch portion
@REM ----------------------------------------------------------------------------
@REM Licensed to the Apache Software Foundation (ASF) under one
@REM or more contributor license agreements.  See the NOTICE file
@REM distributed with this work for additional information
@REM regarding copyright ownership.  The ASF licenses this file
@REM to you under the Apache License, Version 2.0 (the
@REM "License"); you may not use this file except in compliance
@REM with the License.  You may obtain a copy of the License at
@REM
@REM    http://www.apache.org/licenses/LICENSE-2.0
@REM
@REM Unless required by applicable law or agreed to in writing,
@REM software distributed under the License is distributed on an
@REM "AS IS" BASIS, WITHOUT WARRANTIES OR CONDITIONS OF ANY
@REM KIND, either express or implied.  See the License for the
@REM specific language governing permissions and limitations
@REM under the License.
@REM ----------------------------------------------------------------------------

@REM ----------------------------------------------------------------------------
@REM Apache Maven Wrapper startup batch script, version 3.3.2
@REM
@REM Optional ENV vars
@REM   MVNW_REPOURL - repo url base for downloading maven distribution
@REM   MVNW_USERNAME/MVNW_PASSWORD - user and password for downloading maven
@REM   MVNW_VERBOSE - true: enable debug log; others: silence the output
@REM ----------------------------------------------------------------------------

@IF "%__MVNW_CMD__%"=="" set __MVNW_CMD__=cmd.exe
@IF "%MVNW_REPOURL%"=="" (
  FOR /F "usebackq tokens=1,2 delims==" %%A IN ("%~dp0\.mvn\wrapper\maven-wrapper.properties") DO @(
    IF "%%A"=="repoUrl" set MVNW_REPOURL=%%B
  )
)
@SETLOCAL EnableExtensions EnableDelayedExpansion
@FOR %%i in ("%~dp0.") do set __MVNW_BASEDIR=%%~fi
@SET __MVNW_ENV__=%TEMP%\mvnw-%RANDOM%.env
@powershell -NoProfile -Command "& { $env:MVNW_BASEDIR='%__MVNW_BASEDIR%'; $env:MVNW_ENV='%__MVNW_ENV__%'; $scriptDir='%~dp0'; $script='%~f0'; [ScriptBlock]::Create((Get-Content -Raw $script)).Invoke() }"
@IF NOT ERRORLEVEL 1 goto mvnw_run
@DEL /Q "%__MVNW_ENV__%" 2>NUL
@exit /b 1

:mvnw_run
@FOR /F "usebackq delims=" %%A IN ("%__MVNW_ENV__%") DO @set "%%A"
@DEL /Q "%__MVNW_ENV__%" 2>NUL
@"%MVN_CMD%" %*
@exit /b %ERRORLEVEL%
: end batch portion #>

$ErrorActionPreference = "Stop"

if ($env:MVNW_VERBOSE -eq "true") {
  $VerbosePreference = "Continue"
}

$wrapperPropertiesPath = Join-Path $env:MVNW_BASEDIR ".mvn\wrapper\maven-wrapper.properties"
if (-not (Test-Path $wrapperPropertiesPath)) {
  Write-Error "Cannot find $wrapperPropertiesPath"
}

$props = @{}
Get-Content $wrapperPropertiesPath | ForEach-Object {
  if ($_ -match '^\s*([^#][^=]*?)\s*=\s*(.+?)\s*$') {
    $props[$matches[1]] = $matches[2]
  }
}

$distributionUrl = $props["distributionUrl"]
if (-not $distributionUrl) {
  Write-Error "distributionUrl is not set in $wrapperPropertiesPath"
}

if ($env:MVNW_REPOURL) {
  $distributionUrl = $distributionUrl -replace '^https://repo\.maven\.apache\.org/maven2', $env:MVNW_REPOURL
}

$distributionUrlName = Split-Path -Leaf $distributionUrl
$distributionName = $distributionUrlName -replace '(-bin)?\.(zip|tar\.gz)$', ''

$mavenUserHome = if ($env:MAVEN_USER_HOME) { $env:MAVEN_USER_HOME } else { Join-Path $env:USERPROFILE ".m2" }
$wrapperDir = Join-Path $mavenUserHome "wrapper\dists\$distributionName"
$hashBytes = [System.Security.Cryptography.SHA256]::Create().ComputeHash([System.Text.Encoding]::UTF8.GetBytes($distributionUrl))
$hashHex = ([System.BitConverter]::ToString($hashBytes) -replace '-', '').Substring(0, 8).ToLowerInvariant()
$distHashDir = Join-Path $wrapperDir $hashHex
$mavenHome = Join-Path $distHashDir $distributionName
$mvnCmd = Join-Path $mavenHome "bin\mvn.cmd"

if (-not (Test-Path $mvnCmd)) {
  Write-Verbose "Downloading Maven from $distributionUrl"
  New-Item -ItemType Directory -Force -Path $distHashDir | Out-Null
  $tempZip = Join-Path $distHashDir "$distributionUrlName.part"
  $zipFile = Join-Path $distHashDir $distributionUrlName

  [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
  $webClient = New-Object System.Net.WebClient
  if ($env:MVNW_USERNAME -and $env:MVNW_PASSWORD) {
    $webClient.Credentials = New-Object System.Net.NetworkCredential($env:MVNW_USERNAME, $env:MVNW_PASSWORD)
  }
  $webClient.DownloadFile($distributionUrl, $tempZip)
  Move-Item -Force $tempZip $zipFile
  Expand-Archive -Path $zipFile -DestinationPath $distHashDir -Force
  Remove-Item -Force $zipFile -ErrorAction SilentlyContinue
}

if (-not (Test-Path $mvnCmd)) {
  Write-Error "Failed to locate mvn.cmd at $mvnCmd"
}

"MVN_CMD=$mvnCmd" | Out-File -FilePath $env:MVNW_ENV -Encoding ASCII
