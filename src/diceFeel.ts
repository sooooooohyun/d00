// 주사위의 움직임, 소리, 진동 설정과 소리 만들기. 결과는 정하지 않는다.
import type { Entry } from './sampleSession.ts'

/** 이 기기에만 저장한다. */
export type DiceSettings = {
  motion: boolean
  sound: boolean
  /** 내 주사위를 ‘굴리기’를 누르지 않아도 굴린다. */
  auto: boolean
}

const KEY = 'dice-settings'

export function loadDiceSettings(): DiceSettings {
  const basic = { motion: true, sound: true, auto: false }
  try {
    return { ...basic, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<DiceSettings> }
  } catch {
    return basic
  }
}

export function saveDiceSettings(settings: DiceSettings) {
  try {
    localStorage.setItem(KEY, JSON.stringify(settings))
  } catch {
    // 저장하지 못해도 이번에 켜 둔 동안은 쓸 수 있다.
  }
}

/** 휴대폰이나 컴퓨터에서 ‘동작 줄이기’를 켠 사람 */
export function prefersStill() {
  return matchMedia('(prefers-reduced-motion: reduce)').matches
}

/** 굴릴 주사위. faces는 멈췄을 때 보일 글자다. 볼 수 없는 주사위는 '?'만 있다. */
export type Dice = {
  sides: number
  faces: string[]
  plus?: number
  result?: Entry['result']
  /** 유리함의 보너스 주사위(십의 자리). wins가 참이면 더 낮아서 첫 주사위를 바꾼다. */
  bonus?: { face: string; wins: boolean; penalty?: boolean }
}

/** 눈은 서버가 보낸 글에서 읽는다. 읽을 눈이 없으면 null */
export function diceOf({ text, result, secret }: Entry | Omit<Entry, 'id'>): Dice | null {
  const [, sides, plus, value] = /1d(\d+)(?:\+(\d+))? = (\d+)/.exec(text) ?? []
  if (!value) return secret ? { sides: 10, faces: ['?', '?'] } : null
  if (sides !== '100') return { sides: Number(sides), faces: [`${Number(value) - Number(plus ?? 0)}`], plus: plus ? Number(plus) : undefined, result }
  // 십의 자리와 일의 자리. 100은 00과 0이다.
  const roll = Number(value) % 100
  // 서버는 “(유리함 또는 불리함: 첫 주사위, 덧붙인 주사위)” 순서로 적는다. 유리함은 낮은 쪽, 불리함은 높은 쪽이 결과다.
  const [, kind, first, extra] = /\((유리함|불리함): (\d+), (\d+)\)/.exec(text) ?? []
  if (first && extra) {
    const a = Number(first) % 100
    const b = Number(extra) % 100
    return {
      sides: 10,
      faces: [`${Math.floor(a / 10)}0`, `${a % 10}`],
      result,
      bonus: { face: `${Math.floor(b / 10)}0`, wins: kind === '불리함' ? Number(extra) > Number(first) : Number(extra) < Number(first), penalty: kind === '불리함' },
    }
  }
  return { sides: 10, faces: [`${Math.floor(roll / 10)}0`, `${roll % 10}`], result }
}

let audio: AudioContext | undefined

/** 브라우저는 누른 순간에만 소리를 켤 수 있다. 버튼을 눌렀을 때 바로 부른다. */
export function wakeSound() {
  try {
    audio ??= new AudioContext()
    if (audio.state === 'suspended') void audio.resume().catch(() => {})
  } catch {
    // 소리를 못 내는 기기에서는 조용히 넘어간다.
  }
}

/** 짧게 울리고 사라지는 소리 하나 */
function beep(frequency: number, seconds: number, volume: number, type: OscillatorType, delay = 0) {
  if (audio?.state !== 'running') return
  const start = audio.currentTime + delay
  const tone = audio.createOscillator()
  const gain = audio.createGain()
  tone.type = type
  tone.frequency.setValueAtTime(frequency, start)
  gain.gain.setValueAtTime(volume, start)
  gain.gain.exponentialRampToValueAtTime(0.001, start + seconds)
  tone.connect(gain).connect(audio.destination)
  tone.start(start)
  tone.stop(start + seconds)
}

/** 짧은 잡음 한 번. 나무나 뼈가 부딪치는 ‘톡’ 소리에 쓴다. */
function click(seconds: number, volume: number, pitch: number, delay = 0) {
  if (audio?.state !== 'running') return
  const length = Math.max(1, Math.floor(audio.sampleRate * seconds))
  const buffer = audio.createBuffer(1, length, audio.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 2
  const start = audio.currentTime + delay
  const source = audio.createBufferSource()
  const filter = audio.createBiquadFilter()
  const gain = audio.createGain()
  source.buffer = buffer
  filter.type = 'bandpass'
  filter.frequency.value = pitch
  filter.Q.value = 1.2
  gain.gain.value = volume
  source.connect(filter).connect(gain).connect(audio.destination)
  source.start(start)
}

/** 구르는 동안 달그락거리는 소리 */
export function playRattle() {
  click(0.035, 0.5 + Math.random() * 0.4, 1200 + Math.random() * 2200)
}

/** 주사위 하나가 멈추는 소리. 탁 */
export function playStop() {
  click(0.06, 1, 700)
  beep(150, 0.1, 0.3, 'sine')
}

export function playResult(result: Dice['result']) {
  if (result === '대성공') [523, 659, 784, 1047].forEach((tone, i) => beep(tone, 0.25, 0.15, 'triangle', i * 0.09))
  if (result === '대실패') [196, 147, 98].forEach((tone, i) => beep(tone, 0.35, 0.2, 'triangle', i * 0.14))
}

/** 진동이 없는 기기(아이폰 등)에서는 아무 일도 하지 않는다. */
export function vibrate(result?: Dice['result']) {
  navigator.vibrate?.(result === '대성공' ? [40, 40, 40, 40, 120] : result === '대실패' ? 300 : 25)
}

/** 처음 화면을 만지는 순간 소리를 켠다. 켜진 뒤에는 듣는 것을 그만둔다. */
export function unlockSoundOnTouch() {
  const events = ['pointerdown', 'keydown', 'touchend'] as const
  const wake = () => {
    wakeSound()
    if (audio?.state === 'running') events.forEach((name) => removeEventListener(name, wake))
  }
  events.forEach((name) => addEventListener(name, wake, { passive: true }))
  return () => events.forEach((name) => removeEventListener(name, wake))
}
