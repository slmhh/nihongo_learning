import { kanaFile } from './kana'
import { starter } from './learning'

const local = new Set([...starter.entries.map((e) => e.reading), 'あし', 'コーヒー'])
let sound
export function stopAudio() {
  if (sound) {
    sound.pause()
    sound = null
  }
  window.speechSynthesis?.cancel()
}
export function play(value, options, fail, url, onPlay) {
  stopAudio()
  if (options.muted) return
  const key = kanaFile(value) || (local.has(value) ? value : null)
  const src =
    url && options.allowMedia ? url : key ? './audio/' + encodeURIComponent(key) + '.mp3' : null
  function synth() {
    if (!window.speechSynthesis) return fail()
    const voice = window.speechSynthesis.getVoices().find((v) => /^ja[-_]/i.test(v.lang))
    if (!voice) return fail()
    const speech = new SpeechSynthesisUtterance(value)
    speech.lang = 'ja-JP'
    speech.voice = voice
    speech.rate = 0.85
    speech.onstart = onPlay || null
    speech.onerror = (e) => {
      if (!['canceled', 'interrupted'].includes(e.error)) fail()
    }
    window.speechSynthesis.speak(speech)
  }
  if (!src) return synth()
  const current = (sound = new Audio(src))
  current.onplaying = onPlay || null
  current.play().catch(() => {
    if (sound === current) synth()
  })
}
