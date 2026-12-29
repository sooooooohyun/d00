import { useEffect, useState } from 'react'
import { ApiError } from './api.ts'
import type { Character } from './characters.ts'
import { getPartyScenarios, getScenarios, type Scenario } from './play.ts'
import { getRoomScenarios } from './room.ts'

/** 이 캐릭터에게 열린 시나리오 목록. practice면 파티 시나리오다. 받기 전에는 scenarios와 error가 모두 비어 있다. */
export function useScenarios(character: Character | undefined, practice = false, room = false) {
  const [scenarios, setScenarios] = useState<Scenario[] | null>(null)
  const [error, setError] = useState('')
  const [tries, setTries] = useState(0)

  useEffect(() => {
    let current = true
    const list = practice ? getPartyScenarios() : room ? getRoomScenarios(character) : getScenarios(character)
    list.then(
      (found) => { if (current) setScenarios(found) },
      (reason: unknown) => {
        if (current) setError(reason instanceof ApiError ? reason.message : '목록을 불러오지 못했어요.')
      },
    )
    return () => { current = false }
  }, [tries, character, practice, room])

  function retry() {
    setError('')
    setTries(tries + 1)
  }

  return { scenarios, error, retry }
}
