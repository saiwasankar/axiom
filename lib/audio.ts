// Each upload is a complete mono PCM file, including its own WAV header.
export function wav(samples: Float32Array, rate: number) {
  const buffer = new ArrayBuffer(44 + samples.length * 2)
  const data = new DataView(buffer)
  function label(offset: number, s: string) {
    for (let i = 0; i < s.length; i++) data.setUint8(offset + i, s.charCodeAt(i))
  }
  label(0, 'RIFF')
  data.setUint32(4, buffer.byteLength - 8, true)
  label(8, 'WAVEfmt ')
  data.setUint32(16, 16, true)
  data.setUint16(20, 1, true)
  data.setUint16(22, 1, true)
  data.setUint32(24, rate, true)
  data.setUint32(28, rate * 2, true)
  data.setUint16(32, 2, true)
  data.setUint16(34, 16, true)
  label(36, 'data')
  data.setUint32(40, samples.length * 2, true)
  samples.forEach((v, i) => data.setInt16(44 + i * 2, Math.max(-1, Math.min(1, v)) * 32767, true))
  return new Blob([buffer], { type: 'audio/wav' })
}
export function* segments(samples: Float32Array, rate: number) {
  let start = 0
  while (start < samples.length) {
    let end = Math.min(start + rate * 60, samples.length)
    if (end < samples.length) {
      let best = Infinity
      for (let i = end - rate * 5; i < start + rate * 60; i += 800) {
        let energy = 0
        for (let j = i; j < i + 800; j++) energy += Math.abs(samples[j])
        if (energy < best) {
          best = energy
          end = i + 400
        }
      }
    }
    yield wav(samples.subarray(start, end), rate)
    start = end
  }
}
export function joinSpeech(a: string, b: string) {
  const left = a.trim().split(/\s+/),
    right = b.trim().split(/\s+/)
  const clean = (parts: string[]) =>
    parts
      .join(' ')
      .toLowerCase()
      .replace(/[.,!?।]/g, '')
  for (let i = Math.min(24, left.length, right.length); i >= 3; i--) {
    if (clean(left.slice(-i)) === clean(right.slice(0, i))) return [...left, ...right.slice(i)].join(' ')
  }
  return [a, b].filter(Boolean).join(' ')
}
