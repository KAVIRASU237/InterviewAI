$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech
$audio = [IO.MemoryStream]::new()
$recognizer = [System.Speech.Recognition.SpeechRecognitionEngine]::new()
try {
    [Console]::OpenStandardInput().CopyTo($audio)
    $audio.Position = 0
    $format = [System.Speech.AudioFormat.SpeechAudioFormatInfo]::new(16000, [System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen, [System.Speech.AudioFormat.AudioChannel]::Mono)
    $recognizer.LoadGrammar([System.Speech.Recognition.DictationGrammar]::new())
    $recognizer.SetInputToAudioStream($audio, $format)
    $parts = while ($true) {
        try { $result = $recognizer.Recognize() }
        catch [System.Management.Automation.MethodInvocationException] {
            if ($audio.Position -ge $audio.Length -and $_.Exception.InnerException -is [InvalidOperationException]) { break }
            throw
        }
        if (!$result) { break }
        $result.Text
    }
    [Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)
    [Console]::Write(($parts -join ' '))
} finally {
    $recognizer.Dispose()
    $audio.Dispose()
}
