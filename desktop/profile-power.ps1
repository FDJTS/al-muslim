# Run after npm run build and npm run desktop:compile from a Windows laptop.
# The isolated Electron profile is deleted by run-smoke.cjs. No device IDs are saved.
$ErrorActionPreference='Stop'
$root=(Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$path=Join-Path $root 'test-results'
New-Item -ItemType Directory -Force -Path $path | Out-Null
$out=Join-Path $path 'power-electron.log'
$err=Join-Path $path 'power-errors.log'
function Read-Discharge {
  $cells=@(Get-CimInstance -Namespace root/wmi -ClassName BatteryStatus | Where-Object Active)
  if($cells.Count -ne 1){throw 'This profile needs one active battery reporting remaining capacity.'}
  $b=$cells[0]
  [pscustomobject]@{
    at=[DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
    onBattery=$b.Discharging -and !$b.PowerOnline
    capacity=[long]$b.RemainingCapacity
    rate=[long]$b.DischargeRate
  }
}
$first=Read-Discharge
if (!$first.onBattery){throw 'AC power detected. Battery discharge cannot be measured.'}
$samples=[Collections.Generic.List[object]]::new()
$samples.Add($first)
$vars='DESKTOP_POWER_PROFILE','DESKTOP_ALERT_TEST','DESKTOP_AUDIO_TEST'
$saved=@{}
try {
  foreach($name in $vars) {
    $saved[$name]=[Environment]::GetEnvironmentVariable($name,'Process')
    [Environment]::SetEnvironmentVariable($name,'1','Process')
  }
  $app=Start-Process -FilePath (Get-Command node).Source -WorkingDirectory $root -ArgumentList 'desktop/run-smoke.cjs' -PassThru -WindowStyle Hidden -RedirectStandardOutput $out -RedirectStandardError $err
  while(!$app.WaitForExit(1000)){$samples.Add((Read-Discharge))}
  $samples.Add((Read-Discharge))
  $samples | ConvertTo-Json | Set-Content (Join-Path $path 'power-discharge.json')
  if($app.ExitCode -ne 0){throw "Electron test failed. Check $err"}
} finally {
  foreach($name in $saved.Keys){[Environment]::SetEnvironmentVariable($name,$saved[$name],'Process')}
}
$appData=Get-Content $out | Where-Object {$_ -match '^\{"stage"'} | ForEach-Object {ConvertFrom-Json $_}
$summary=foreach($group in ($appData | Group-Object stage)) {
  $readings=$group.Group
  $battery=@($samples|Where-Object {$_.at -ge $readings[0].start -and $_.at -le $readings[-1].at})
  if($readings.Count -ne 10 -or $battery.Count -lt 10){throw "Incomplete interval for $($group.Name)"}
  $valid=($battery|Where-Object {!$_.onBattery -or $_.rate -le 0 -or $_.rate -ge 4294967295}).Count -eq 0
  [pscustomobject]@{
    stage=$group.Name
    durationSec=[math]::Round(($readings[-1].at-$readings[0].start)/1000,2)
    samples=$battery.Count
    meanMiB=[math]::Round(($readings|Measure-Object workingSetMiB -Average).Average)
    meanCpu=[math]::Round(($readings|Measure-Object cpuPercent -Average).Average,2)
    wholeDeviceRate=if($valid){[math]::Round(($battery|Measure-Object rate -Average).Average)}
    capacityChange=if($valid){$battery[0].capacity-$battery[-1].capacity}
  }
}
if($summary.Count -ne 5){throw 'Expected all five smoke scenarios'}
$summary|ConvertTo-Json|Set-Content (Join-Path $path 'power-summary.json')
$summary|Format-Table
