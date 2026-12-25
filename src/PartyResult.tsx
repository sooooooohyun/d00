import Face from './Face.tsx'
import type { PlayResult } from './playResult.ts'

type Props = { result: PlayResult; onPick: (characterId: string) => void }

/** 함께 간 캐릭터 가운데 누구의 결과를 볼지 고른다. */
export default function PartyResult({ result: { members = [], characterId }, onPick }: Props) {
  return (
    <div className="result-crew" role="group" aria-label="누구의 결과">
      {members.map((member) => (
        <button key={member.characterId} type="button" aria-pressed={member.characterId === characterId} onClick={() => onPick(member.characterId)}>
          <Face name={member.name} job={member.job} />
          <strong>{member.name}</strong>
          <small>경험치 +{member.over.exp}</small>
        </button>
      ))}
    </div>
  )
}
