import { segments, joinSpeech } from './audio'
import { transcribeSpeech } from './provider'

type Recognition = {
  lang: string
  interimResults: boolean
  continuous: boolean
  start: () => void
  stop: () => void
  abort: () => void
  onresult: (event: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void
  onerror: (event: { error: string }) => void
  onspeechstart: () => void
  onend: () => void
}
type SpeechWindow = Window & {
  SpeechRecognition?: new () => Recognition
  webkitSpeechRecognition?: new () => Recognition
}

function combinePhrases(parts: string[]) {
  // Some mobile engines also return progressively longer copies in separate result slots.
  const phrases: string[] = []
  for (const part of parts) {
    if (!part) continue
    const last = phrases.at(-1)
    if (last && part.toLowerCase().startsWith(last.toLowerCase() + ' ')) phrases[phrases.length - 1] = part
    else if (part !== last) phrases.push(part)
  }
  return phrases.join(' ')
}

const pauseMs = 10000

type Options = {
  lang: string
  useAI: boolean
  preview: (text: string) => void
  processing: () => void
  done: (text: string, notice: string, retry?: () => void) => void
}

export function startDictation({ lang, useAI, preview, processing, done }: Options) {
  const browser = window as SpeechWindow
  const Speech = browser.SpeechRecognition || browser.webkitSpeechRecognition
  const abort = new AbortController()
  let stream: MediaStream | undefined
  let context: AudioContext | undefined
  let recorder: MediaRecorder | undefined
  let recognition: Recognition | undefined
  let timer: number, monitor: number, retry: number
  let finishing = false
  let previous = ''
  let current = ''
  let emptyRestarts = 0
  let bytes = 0
  const chunks: Blob[] = []
  const transcript = () => joinSpeech(previous, current)

  function release() {
    window.clearTimeout(timer)
    window.clearTimeout(retry)
    window.clearInterval(monitor)
    stream?.getTracks().forEach((track) => track.stop())
    if (context && context.state !== 'closed') void context.close()
  }

  function cancel() {
    finishing = true
    abort.abort()
    recognition?.abort()
    if (recorder?.state === 'recording') recorder.stop()
    release()
  }

  async function stop(notice = '') {
    if (finishing) return
    finishing = true
    processing()
    // Allow the last recognition result and the last audio chunk to arrive.
    const speech = recognition
    const recording = recorder
    const finalSpeech = new Promise<void>((resolve) => {
      if (!speech) return resolve()
      speech.onend = () => resolve()
      window.setTimeout(resolve, 1200)
      speech.stop()
    })
    const finalAudio = new Promise<void>((resolve) => {
      if (!recording || recording.state === 'inactive') return resolve()
      recording.onstop = () => resolve()
      window.setTimeout(resolve, 1500)
      recording.stop()
    })
    release()
    await Promise.allSettled([finalSpeech, finalAudio])
    recognition = undefined
    if (abort.signal.aborted) return
    let text = transcript()
    if (recording && bytes) {
      const audio = new Blob(chunks, { type: recording.mimeType.split(';')[0] })
      let completed = 0,
        assembled = ''
      async function upload() {
        processing()
        try {
          const decoder = new OfflineAudioContext(1, 1, 16000)
          const decoded = await decoder.decodeAudioData(await audio.arrayBuffer()).catch(() => null)
          if (!decoded && audio.size > 4000000) throw Error('Cannot decode this recording. Use browser text.')
          const files = decoded ? segments(decoded.getChannelData(0), decoded.sampleRate) : [audio]
          let index = 0
          for (const file of files) {
            if (index++ < completed) continue
            for (let attempt = 0; ; attempt++) {
              if (abort.signal.aborted) return
              try {
                const phrase = await transcribeSpeech(file, lang, abort.signal)
                assembled = joinSpeech(assembled, phrase)
                completed++
                break
              } catch (error) {
                if (attempt >= 2 || abort.signal.aborted) throw error
                await new Promise((resolve) => setTimeout(resolve, 750 * (attempt + 1)))
              }
            }
          }
          if (!abort.signal.aborted) done(assembled, notice)
        } catch (error) {
          if (!abort.signal.aborted) done('', (error as Error).message + ' Recording kept for retry.', upload)
        }
      }
      return upload()
    }
    if (!abort.signal.aborted)
      done(text, notice || (text ? '' : 'No speech captured. Check your microphone and try again.'))
  }

  function activity() {
    if (finishing) return
    window.clearTimeout(timer)
    timer = window.setTimeout(() => void stop(), pauseMs)
  }

  function listen() {
    if (!Speech || finishing) return
    try {
      const session = new Speech()
      recognition = session
      session.lang = lang === 'en-IN-mixed' ? 'en-IN' : lang
      session.interimResults = true
      session.continuous = true
      session.onspeechstart = activity
      session.onresult = (event) => {
        if (recognition !== session || abort.signal.aborted) return
        // Results are a snapshot of this run, including corrections to earlier words.
        const next = combinePhrases(Array.from(event.results, (result) => result[0].transcript.trim()))
        if (!next || next === current) return
        current = next
        activity()
        preview(transcript())
      }
      session.onerror = (event) => {
        if (finishing || recognition !== session || event.error === 'no-speech') return
        recognition = undefined
        if (!recorder)
          void stop(
            event.error === 'not-allowed'
              ? 'Allow microphone access in your browser to dictate.'
              : 'Voice recognition was interrupted. Try again.',
          )
      }
      session.onend = () => {
        if (finishing || recognition !== session) return
        recognition = undefined
        emptyRestarts = current ? 0 : emptyRestarts + 1
        previous = transcript()
        current = ''
        // Some browsers end even continuous sessions between phrases.
        if (emptyRestarts < 4) retry = window.setTimeout(listen, 100)
      }
      session.start()
    } catch {
      recognition = undefined
      if (!recorder) void stop('Couldn’t start speech recognition.')
    }
  }

  function monitorVoice(input: MediaStream) {
    context = new AudioContext()
    const analyser = context.createAnalyser()
    analyser.fftSize = 2048
    context.createMediaStreamSource(input).connect(analyser)
    const samples = new Float32Array(analyser.fftSize)
    let floor = 0.003
    monitor = window.setInterval(() => {
      analyser.getFloatTimeDomainData(samples)
      let energy = 0
      for (const sample of samples) energy += sample * sample
      const rms = Math.sqrt(energy / samples.length)
      floor += (rms - floor) * (rms < floor ? 0.2 : 0.015)
      if (rms > Math.max(0.009, floor * 2.3)) activity()
    }, 80)
  }

  function record(input: MediaStream) {
    const mimeType = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus'].find((type) =>
      MediaRecorder.isTypeSupported(type),
    )
    if (!mimeType) return
    const capture = new MediaRecorder(input, { mimeType, audioBitsPerSecond: 48000 })
    capture.ondataavailable = (event) => {
      if (!event.data.size || abort.signal.aborted) return
      chunks.push(event.data)
      bytes += event.data.size
      if (bytes >= 24_000_000) void stop('Recording limit reached. Dictate again to continue.')
    }
    capture.onerror = () => {
      recorder = undefined
      if (!recognition) void stop('Recording interrupted. Try again.')
    }
    capture.start(1000)
    recorder = capture
  }

  async function begin() {
    if (navigator.mediaDevices?.getUserMedia) {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: { channelCount: 1, noiseSuppression: true, echoCancellation: true, autoGainControl: true },
        })
      } catch {
        if (!finishing) void stop('Check your browser’s microphone permission and try again.')
        return
      }
      if (finishing) {
        release()
        return
      }
      try {
        monitorVoice(stream)
      } catch {
        // Speech recognition events also maintain the pause timer.
      }
      if (useAI && window.MediaRecorder) {
        try {
          record(stream)
        } catch {
          // Unsupported recording formats can still use browser dictation.
        }
      }
    }
    if (!recorder && !Speech) {
      void stop('Voice input isn’t available here. Try your keyboard’s microphone.')
      return
    }
    timer = window.setTimeout(() => void stop(), 10000)
    listen()
  }

  void begin()
  return { stop: () => void stop(), cancel }
}
