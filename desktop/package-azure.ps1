$ErrorActionPreference = 'Stop'
if ($env:AZURE_SIGNING_ENDPOINT -notmatch '^https://[a-z0-9-]+\.codesigning\.azure\.net/?$' -or
    !$env:AZURE_SIGNING_ACCOUNT -or !$env:AZURE_SIGNING_PROFILE) { throw 'Invalid Azure signing configuration' }
$dir = Join-Path $env:RUNNER_TEMP 'artifact-signing'
$archive = Join-Path $env:RUNNER_TEMP 'client.zip'
Invoke-WebRequest -Uri 'https://api.nuget.org/v3-flatcontainer/microsoft.artifactsigning.client/1.0.151/microsoft.artifactsigning.client.1.0.151.nupkg' -OutFile $archive
if ((Get-FileHash $archive).Hash -ne '35375A4BC4E1102DA729FC3D8D9925F774C3BAAE6B8B7FF6398D948CA9AB0D8A') {
    throw 'Unexpected signing client digest'
}
Expand-Archive -LiteralPath $archive -DestinationPath $dir
$env:AZURE_DLIB = Join-Path $dir 'bin/x64/Azure.CodeSigning.Dlib.dll'
$env:AZURE_METADATA = Join-Path $dir 'metadata.json'
@{
    Endpoint = $env:AZURE_SIGNING_ENDPOINT
    CodeSigningAccountName = $env:AZURE_SIGNING_ACCOUNT
    CertificateProfileName = $env:AZURE_SIGNING_PROFILE
} | ConvertTo-Json | Set-Content -LiteralPath $env:AZURE_METADATA -Encoding utf8
$sdk = Get-ChildItem -Path "${env:ProgramFiles(x86)}/Windows Kits/10/bin/*/x64/signtool.exe" |
    Where-Object { [Version]$_.Directory.Parent.Name -ge [Version]'10.0.22621.0' } |
    Sort-Object { [Version]$_.Directory.Parent.Name } -Descending | Select-Object -First 1
if (!$sdk -or (Get-AuthenticodeSignature -LiteralPath $sdk.FullName).Status -ne 'Valid') { throw 'Expected signed x64 SignTool' }
$env:SIGNTOOL_AZURE = $sdk.FullName
node node_modules/electron-builder/cli.js --config electron-builder.yml --publish never -c.forceCodeSigning=true '-c.win.signtoolOptions.sign=./desktop/sign-azure.cjs'
exit $LASTEXITCODE
