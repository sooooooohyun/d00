import type { Built, Weapon } from './rules.ts'

type Props = { weapon: Weapon; totals: Built }

/** 무기의 기능치, 피해, 특징. 무기 고르기와 무기 사는 곳에서 같이 쓴다. */
export default function WeaponInfo({ weapon, totals }: Props) {
  const values = weapon.skills.map((skill) => `${skill} ${totals.skills[skill]}`).join(' · ')
  return (
    <>
      <span>{values} · 피해 +{weapon.damage}</span>
      <span>{weapon.trait}.</span>
    </>
  )
}
