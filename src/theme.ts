// 밝은 화면과 어두운 화면. 처음에는 기기 설정을 따르고, 버튼으로 고르면 이 기기에 저장한다.
// 첫 화면이 번쩍이지 않게 index.html이 먼저 data-theme을 정한다. 색은 theme.css에 있다.

export type Theme = 'light' | 'dark'

/** index.html에도 같은 이름이 적혀 있다. */
const KEY = 'theme'

const listeners = new Set<() => void>()
const device = matchMedia('(prefers-color-scheme: dark)')

function savedTheme(): string | null {
  try {
    return localStorage.getItem(KEY)
  } catch {
    return null
  }
}

export function currentTheme(): Theme {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'
}

/** 휴대폰 위쪽 막대 색도 바탕색에 맞춘다. */
export function paintStatusBar() {
  const color = getComputedStyle(document.documentElement).getPropertyValue('--color-bg').trim()
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', color)
}

function apply(theme: Theme) {
  document.documentElement.dataset.theme = theme
  paintStatusBar()
  listeners.forEach((listener) => listener())
}

export function chooseTheme(theme: Theme) {
  apply(theme)
  try {
    localStorage.setItem(KEY, theme)
  } catch {
    // 저장하지 못해도 이번에 켜 둔 동안은 쓸 수 있다.
  }
}

// 직접 고른 적이 없으면 기기 설정이 바뀔 때 따라간다.
device.addEventListener('change', () => {
  if (!savedTheme()) apply(device.matches ? 'dark' : 'light')
})

export function onThemeChange(listener: () => void) {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}
