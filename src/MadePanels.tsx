import type { PlayState } from './play.ts'

type Props = { made: NonNullable<PlayState['made']>; picked: string; disabled: boolean; onPick: (kind: string) => void }

/** 만든 스킬 고르기. 이름과 설명은 서버가 준 것만 쓴다. 고르면 다음 선언, 행동, 공격에 함께 보낸다. */
export function MadeBar({ made, picked, disabled, onPick }: Props) {
  const on = made.find(({ kind }) => kind === picked)
  return (
    <div className="made-bar" role="group" aria-label="만든 스킬">
      <div className="made-chips">
        {made.map(({ kind, name, why }) => (
          <button
            key={kind}
            type="button"
            aria-pressed={kind === picked}
            disabled={disabled || Boolean(why)}
            onClick={() => onPick(kind === picked ? '' : kind)}
          >
            {name}
          </button>
        ))}
      </div>
      {on
        ? <small data-on="true">{on.name}: {on.effect} · 기력 1 · 집중, 직업 능력과 함께 못 써요.</small>
        : made.find(({ why }) => why) && <small>{made.find(({ why }) => why)?.why}</small>}
    </div>
  )
}
