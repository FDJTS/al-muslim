# Execute only in a clean, disposable hosted Windows VM.
param([switch]$Upgrade)
$ErrorActionPreference = 'Stop'
if ($env:GITHUB_ACTIONS -ne 'true' -or $env:RUNNER_ENVIRONMENT -ne 'github-hosted' -or !$IsWindows) {
    throw 'A disposable GitHub-hosted Windows runner is required.'
}
$version = (Get-Content -Raw -LiteralPath 'package.json' | ConvertFrom-Json).version
$artifact = (Resolve-Path -LiteralPath "desktop/artifacts/Al-Muslim-$version-win-x64.exe").Path
$parent = (Resolve-Path -LiteralPath $env:RUNNER_TEMP).Path
$target = Join-Path $parent "AlMuslimInstall-$([Guid]::NewGuid().ToString('N'))"
$profileDir = Join-Path $parent "AlMuslimProfile-$([Guid]::NewGuid().ToString('N'))"
$prefs = Join-Path $profileDir 'desktop.json'
$app = Join-Path $target 'Al-Muslim.exe'
$uninstall = Join-Path $target 'Uninstall Al-Muslim.exe'
if (Test-Path -LiteralPath $target) { throw 'Expected a fresh target.' }

function Invoke-SetupProcess($File, $Options) {
    $setup = Start-Process -FilePath $File -ArgumentList $Options -WindowStyle Hidden -Wait -PassThru
    if ($setup.ExitCode -ne 0) { throw "Setup exited with $($setup.ExitCode)" }
}
function Test-DistributionSignature($File) {
    if ($env:SIGNED -ne 'true') { return }
    $result = Get-AuthenticodeSignature -LiteralPath $File
    if ($result.Status -ne 'Valid' -or !$result.TimeStamperCertificate) {
        throw "Missing trusted timestamped Authenticode signature on $File"
    }
}
# MainWindowHandle only finds visible windows. Keep the VM launch hidden and
# send WM_CLOSE only to the titled Electron window belonging to this launch.
Add-Type -TypeDefinition @'
using System;
using System.Text;
using System.Runtime.InteropServices;
public static class InstalledAppWindow {
    private delegate bool Visit(IntPtr hwnd, IntPtr lParam);
    [DllImport("user32.dll")] static extern bool EnumWindows(Visit callback, IntPtr arg);
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr hwnd, out uint id);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr hwnd, StringBuilder name, int length);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr hwnd, StringBuilder name, int length);
    [DllImport("user32.dll")] static extern bool PostMessage(IntPtr hwnd, uint message, IntPtr w, IntPtr l);
    public static IntPtr Find(int pid) {
        IntPtr found = IntPtr.Zero;
        EnumWindows((h, _) => {
            uint owner;
            GetWindowThreadProcessId(h, out owner);
            if (owner != pid) return true;
            var type = new StringBuilder(128);
            var title = new StringBuilder(512);
            GetClassName(h, type, type.Capacity);
            GetWindowText(h, title, title.Capacity);
            if (type.ToString() != "Chrome_WidgetWin_1" || title.Length == 0) return true;
            found = h;
            return false;
        }, IntPtr.Zero);
        return found;
    }
    public static bool Close(int pid, IntPtr window) {
        return window != IntPtr.Zero && Find(pid) == window &&
            PostMessage(window, 0x0010, IntPtr.Zero, IntPtr.Zero);
    }
}
'@

function Test-InstalledLaunch {
    $process = Start-Process -FilePath $app -ArgumentList "--user-data-dir=`"$profileDir`"" -WindowStyle Hidden -PassThru
    $deadline = [DateTime]::UtcNow.AddSeconds(40)
    $window = [IntPtr]::Zero
    while (!$process.HasExited -and [DateTime]::UtcNow -lt $deadline) {
        $window = [InstalledAppWindow]::Find($process.Id)
        if ($window -ne [IntPtr]::Zero) { break }
        Start-Sleep -Milliseconds 350
        $process.Refresh()
    }
    if ($process.HasExited -or $window -eq [IntPtr]::Zero) { throw 'No installed window appeared.' }
    Start-Sleep -Seconds 2
    $process.Refresh()
    Write-Output "Found installed Electron window $window"
    if (!(Get-CimInstance Win32_Process -Filter "ParentProcessId = $($process.Id)" |
          Where-Object { $_.CommandLine -match '--type=renderer' })) {
        throw 'An application window appeared without a renderer process.'
    }
    if (!$process.Responding) { throw 'Installed application failed to respond.' }
    if (![InstalledAppWindow]::Close($process.Id, $window)) { throw 'Could not send a close request to the installed application.' }
    if (!$process.WaitForExit(20000)) {
        $process.Refresh()
        throw "Installed app failed to exit within 20s. Window $($process.MainWindowHandle), profile saved $(Test-Path -LiteralPath $prefs)."
    }
    if ($process.ExitCode -ne 0) { throw "Installed application returned $($process.ExitCode)." }
    if (!(Test-Path -LiteralPath $prefs -PathType Leaf)) { throw 'Missing desktop profile after exit.' }
    Write-Output 'Installed app launch and clean quit passed.'
}

if ($Upgrade) {
    if ($version -ne '3.0.0' -or $env:SIGNED -eq 'true') { throw 'Unexpected upgrade test context.' }
    # The release's SHA256SUMS and the GitHub API digest both match this pin.
    $installer = Join-Path $parent 'Al-Muslim-3.0.0-rc.1-win-x64.exe'
    $url = 'https://github.com/fut0r/al-muslim/releases/download/v3.0.0-rc.1/Al-Muslim-3.0.0-rc.1-win-x64.exe'
    Invoke-WebRequest -Uri $url -OutFile $installer -MaximumRedirection 4 -TimeoutSec 120
    if ((Get-FileHash -LiteralPath $installer).Hash -ne 'cb0315b145e928ff186e18af4dea2860ebc280e9e49b8dd6462632af5e43461e') {
        throw 'The RC installer differs from its reviewed digest.'
    }
    Invoke-SetupProcess $installer "/S /D=$target"
    Test-InstalledLaunch
    $previousASAR = (Get-FileHash -LiteralPath (Join-Path $target 'resources/app.asar')).Hash
    $state = Get-Content -Raw -LiteralPath $prefs | ConvertFrom-Json
    $state.prefs.onTop = $true
    $state | ConvertTo-Json -Depth 10 | Set-Content -LiteralPath $prefs -Encoding utf8
    Test-InstalledLaunch
    if ((Get-Content -Raw -LiteralPath $prefs | ConvertFrom-Json).prefs.onTop -ne $true) { throw 'RC did not retain preference.' }
    $backup = Join-Path $parent 'al-muslim-rc-desktop-backup.json'
    Copy-Item -LiteralPath $prefs -Destination $backup
}

Test-DistributionSignature $artifact
Invoke-SetupProcess $artifact "/S /D=$target"
if ((Resolve-Path -LiteralPath $target).Path -ne $target -or (Split-Path $target -Parent) -ne $parent) { throw 'Unexpected install path.' }
Test-DistributionSignature $app
Test-DistributionSignature $uninstall
$installed = (Get-FileHash -LiteralPath (Join-Path $target 'resources/app.asar')).Hash
if ($installed -ne (Get-FileHash -LiteralPath 'desktop/artifacts/win-unpacked/resources/app.asar').Hash) {
    throw 'Installed ASAR differs from the verified build.'
}
if ($Upgrade -and ($installed -eq $previousASAR -or (Get-FileHash $prefs).Hash -ne (Get-FileHash $backup).Hash)) {
    throw 'Upgrade failed to replace the application or changed preferences before launch.'
}
foreach ($cycle in 1..2) {
    Test-InstalledLaunch
    if ($Upgrade -and (Get-Content -Raw -LiteralPath $prefs | ConvertFrom-Json).prefs.onTop -ne $true) {
        throw "The upgraded application lost the saved preference after cycle $cycle."
    }
}
if ($Upgrade) {
    $state.prefs.onTop = $false
    $state | ConvertTo-Json -Depth 10 | Set-Content -LiteralPath $prefs -Encoding utf8
    Test-InstalledLaunch
    if ((Get-Content -Raw -LiteralPath $prefs | ConvertFrom-Json).prefs.onTop -ne $false) { throw 'Could not change preference.' }
    Copy-Item -LiteralPath $backup -Destination $prefs -Force
    Test-InstalledLaunch
    if ((Get-Content -Raw -LiteralPath $prefs | ConvertFrom-Json).prefs.onTop -ne $true) { throw 'Restore failed.' }
    Write-Output 'Verified RC upgrade, preference retention and restoration from the desktop backup.'
}
if ((Get-Item -LiteralPath $target).Attributes -band [System.IO.FileAttributes]::ReparsePoint) { throw 'Unexpected install target.' }
Invoke-SetupProcess $uninstall '/S'
if ((Test-Path -LiteralPath $app) -or (Test-Path -LiteralPath $uninstall)) { throw 'NSIS left executable files.' }
Write-Output 'Verified silent installation, restart and uninstall on Windows.'
