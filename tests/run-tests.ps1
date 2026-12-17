# HUE ARCHIVE 테스트 실행기
#  - index.html 에 <base>, 에러 훅, 파우치 사전값, tests.js 를 주입해 헤드리스 Chrome 으로 실행
#  - FAIL 줄과 PASS 개수를 출력
#  - 경로는 이 스크립트 위치 기준. 실행 중 만든 파일(test.html, dom.html, Chrome 프로필)은
#    프로젝트가 아닌 %TEMP%\hue-archive-tests 에 저장
# 사용: powershell -ExecutionPolicy Bypass -File tests\run-tests.ps1
$ErrorActionPreference = "Stop"
$here = $PSScriptRoot
$proj = Split-Path $here -Parent
$out = Join-Path $env:TEMP "hue-archive-tests"
New-Item -ItemType Directory -Force $out | Out-Null
$utf8 = New-Object Text.UTF8Encoding $false
$toUrl = { param($p) "file:///" + $p.Replace('\', '/') }

$html = [IO.File]::ReadAllText("$proj\index.html", $utf8)
$inject = '<head><base href="' + (& $toUrl $proj) + '/"><meta charset="UTF-8"><script>try{localStorage.setItem(''moodnote:pouch'',''["p01","p07"]'');localStorage.removeItem(''moodnote:lang'')}catch(e){};window.__errors=[];addEventListener(''error'',e=>__errors.push(e.message+'' @''+(e.filename||e.target&&(e.target.src||e.target.href)||'''')),true);for(const k of [''error'',''warn'']){const o=console[k];console[k]=(...a)=>{__errors.push(k+'': ''+a.join('' ''));o(...a)}}</script>'
$html = $html.Replace("<head>", $inject)
$html = $html.Replace("</body>", "<script src=""$(& $toUrl "$here\tests.js")""></script></body>")
[IO.File]::WriteAllText("$out\test.html", $html, $utf8)

$chrome = "C:\Program Files\Google\Chrome\Application\chrome.exe"
Start-Process $chrome -ArgumentList @("--headless=new", "--disable-gpu", "--allow-file-access-from-files", "--user-data-dir=$out\chrome-profile", "--lang=ko-KR", "--virtual-time-budget=10000", "--window-size=1280,900", "--dump-dom", (& $toUrl "$out\test.html")) -RedirectStandardOutput "$out\dom.html" -RedirectStandardError "$out\err.txt" -Wait
$dom = [IO.File]::ReadAllText("$out\dom.html", $utf8)
$m = [regex]::Match($dom, '<pre id="__results">([\s\S]*?)</pre>')
if (-not $m.Success) { "NO RESULTS"; exit 1 }
$lines = [Net.WebUtility]::HtmlDecode($m.Groups[1].Value) -split "`n"
$lines | Where-Object { $_ -notmatch '^PASS' }
"PASS count: " + ($lines | Where-Object { $_ -match '^PASS' }).Count
