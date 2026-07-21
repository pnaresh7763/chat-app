$configPath = "C:\Program Files\MongoDB\Server\8.3\bin\mongod.cfg"
$content = Get-Content $configPath -Raw
if ($content -notmatch 'replSetName') {
  $content = $content -replace '#replication:', "replication:`r`n  replSetName: `"rs0`""
  Set-Content -Path $configPath -Value $content -Encoding ASCII
  Write-Host "Updated mongod.cfg with replSetName rs0"
} else {
  Write-Host "replSetName already present"
}
Restart-Service MongoDB -Force
Start-Sleep -Seconds 3
& "C:\Program Files\MongoDB\Server\8.3\bin\mongosh.exe" --eval "try { rs.status().ok } catch(e) { rs.initiate({_id:'rs0', members:[{_id:0, host:'127.0.0.1:27017'}]}).ok }"
Write-Host "Done"
