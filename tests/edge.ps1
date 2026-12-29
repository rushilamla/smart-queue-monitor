$ErrorActionPreference = 'Stop'
$fixture = 'bluenviron/mediamtx:1.12.3-ffmpeg'
$net = 'queueiq-' + [guid]::NewGuid().ToString('N')
docker network create --internal $net | Out-Null
if ($LASTEXITCODE) {throw 'Could not create isolated test network'}
try {
  $relay = docker run -d --rm --network $net --network-alias relay $fixture
  if ($LASTEXITCODE) {throw 'Could not start test relay'}
  Start-Sleep -Seconds 2
  $source = docker run -d --rm --network $net --mount "type=bind,src=$((Get-Location).Path)\sample.mp4,dst=/sample.mp4,readonly" --entrypoint ffmpeg $fixture -re -stream_loop -1 -i /sample.mp4 -an -c:v copy -f rtsp -rtsp_transport tcp rtsp://relay:8554/replay
  if ($LASTEXITCODE) {throw 'Could not start test video'}
  Start-Sleep -Seconds 4
  $zones = 'ZONES=[[[0,0],[0.5,0],[0.5,1],[0,1]],[[0.5,0],[1,0],[1,1],[0.5,1]]]'
  $result = docker run --rm --network $net --read-only --cap-drop ALL -e CHECK_ONLY=1 -e SOURCE=rtsp://relay:8554/replay -e $zones queueiq-edge:1
  if ($LASTEXITCODE) {throw 'Edge decoding failed'}
  $counts = $result | ConvertFrom-Json
  if (($counts.waiting + $counts.serving) -lt 1) {throw 'Expected person detections'}
  Write-Output $result
} finally {
  foreach ($id in @($source,$relay)) {
    if ($id -match '^[0-9a-f]{64}$') {docker stop --time 2 $id | Out-Null}
  }
  docker network rm $net | Out-Null
}
