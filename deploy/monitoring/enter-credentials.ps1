# Run interactively as the Windows user who will provision monitoring.
$ErrorActionPreference = 'Stop'
$destination = Join-Path $env:LOCALAPPDATA 'MusicPets\monitoring-credentials.xml'
Write-Host 'MusicPets monitoring setup. Paste each value and press Enter. Input is hidden.'
Write-Host '1. Grafana Cloud Portal > Access Policies > stack token with metrics:write'
Write-Host '2. Grafana stack > Administration > Users and access > Service accounts > token'
Write-Host '3. Discord > Server Settings > Integrations > Webhooks > copy the NEW webhook URL'
$patterns = [ordered]@{
    MetricsToken = '^glc_\S+$'
    GrafanaToken = '^glsa_\S+$'
    DiscordWebhook = '^https://discord\.com/api/webhooks/\d+/[A-Za-z0-9_-]+$'
}
$credentials = [ordered]@{}
foreach ($field in $patterns.Keys) {
    do {
        $value = Read-Host $field -AsSecureString
        $valid = ([Net.NetworkCredential]::new('', $value)).Password -cmatch $patterns[$field]
        if (-not $valid) { Write-Host "Check the $field format and paste the generated value again." }
    } while (-not $valid)
    $credentials[$field] = $value
}
$null = New-Item -Force -ItemType Directory -Path (Split-Path $destination)
[pscustomobject]$credentials | Export-Clixml -LiteralPath "$destination.tmp"
Move-Item -Force -LiteralPath "$destination.tmp" -Destination $destination
Write-Host 'Saved with Windows user encryption. You can close this window.'
