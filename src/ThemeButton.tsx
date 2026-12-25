import { useSyncExternalStore } from 'react'
import Icon from './Icon.tsx'
import { chooseTheme, currentTheme, onThemeChange } from './theme.ts'

/** 밝은 화면과 어두운 화면을 바꾸는 버튼 */
export default function ThemeButton() {
  const dark = useSyncExternalStore(onThemeChange, currentTheme) === 'dark'
  return (
    <button
      type="button"
      className="icon-button"
      aria-label={dark ? '밝은 화면으로 바꾸기' : '어두운 화면으로 바꾸기'}
      onClick={() => chooseTheme(dark ? 'light' : 'dark')}
    >
      <Icon name={dark ? 'sun' : 'moon'} />
    </button>
  )
}
