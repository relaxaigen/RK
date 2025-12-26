# Install client dependencies
Write-Host "Installing client dependencies..." -ForegroundColor Yellow
Set-Location client
npm install
Set-Location ..
Write-Host "Client dependencies installed!" -ForegroundColor Green
Write-Host ""
Write-Host "Now you can run: npm run dev" -ForegroundColor Cyan

