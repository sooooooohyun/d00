import { useEffect, useState } from 'react'
import type { Character } from './characters.ts'
import { getMadeBook, type MadeBook } from './made.ts'

/**
 * 스킬 만들기가 열린 캐릭터의 책. 열리지 않았거나 불러오지 못하면 null이라 화면에 아무것도 보이지 않는다.
 * 만든 개수가 바뀌면 다시 받는다.
 */
export function useMadeBook(character: Character | undefined): MadeBook | null {
  const [book, setBook] = useState<{ key: string; value: MadeBook | null } | null>(null)
  const open = Boolean(character?.skillMaking)
  const key = `${character?.id}:${character?.made?.length ?? 0}:${character?.exp ?? 0}`

  useEffect(() => {
    if (!character || !open) return
    let alive = true
    getMadeBook(character)
      .then((value) => { if (alive) setBook({ key, value }) })
      .catch(() => { if (alive) setBook({ key, value: null }) })
    return () => { alive = false }
    // character 전체가 아니라 서버가 보는 값이 바뀔 때만 다시 받는다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, open])

  return open && book ? book.value : null
}
