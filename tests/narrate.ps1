$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Speech
$voice=New-Object System.Speech.Synthesis.SpeechSynthesizer
try {
  $voice.SelectVoice("Microsoft Zira Desktop")
  $voice.Rate = 0
  $lines=Get-Content -Raw tests/narration.json | ConvertFrom-Json
  for($i=0;$i -lt 6;$i++){
    $voice.SetOutputToWaveFile((Join-Path (Get-Location) ".local/speech$i.wav"))
    $voice.Speak(($lines[$i] -join " "))
    $voice.SetOutputToNull()
  }
} finally {$voice.Dispose()}