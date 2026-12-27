// rulebook.md를 읽어 주제와 작은 제목으로 나눈다. 글을 바꾸려면 rulebook.md만 고친다.
import { forgeSteps } from './forge.ts'
import { icons, type IconName } from './icons.ts'
import text from './rulebook.md?raw'
import { jobs, races, skills, stats, weaponKinds, weapons } from './rules.ts'

export type Block =
  | { kind: 'text'; text: string }
  | { kind: 'example'; text: string }
  | { kind: 'list'; items: string[] }
  /** 첫 줄은 머리글 */
  | { kind: 'table'; rows: string[][] }
export type Topic = { title: string; icon: IconName; about: string; sections: { title: string; blocks: Block[] }[] }

/** {{이름}} 자리에 넣는 표. 숫자가 게임과 어긋나지 않게 rules.ts에서 가져온다. */
const tables: Record<string, string[][]> = {
  종족: [['종족', '특징'], ...races.map(({ name, trait }) => [name, trait])],
  능력치: [
    ['능력치', ...races.map(({ name }) => name), '쓰는 곳'],
    ...stats.map(({ name, use }) => [name, ...races.map(({ base }) => String(base[name])), use]),
  ],
  직업: [['직업', '50', '40', '30'], ...jobs.map(({ name, best: [first, ...rest], fist }) => {
    const others = fist ? rest.filter((skill) => skill !== '주먹') : rest
    return [name, first, others.slice(0, -2).join(', '), others.slice(-2).join(', ')]
  })],
  '직업 능력': [['직업', '능력'], ...jobs.map(({ name, ability, effect }) => [name, `**${ability}** ${effect}`])],
  기능: [['기능', '이럴 때 써요'], ...skills.map(({ name, use }) => [name, use])],
  무기: [['무기', '재력', '피해', '특징'], ...[weapons[0], ...weaponKinds.map(({ items }) => items[0])]
    .map(({ name, price, damage, trait }) => [name, String(price), `+${damage}`, trait])],
  강화: [['단계', '확률', '재력', '좋아지는 것'], ...forgeSteps.map(({ chance, cost, gain }, i) => [`+${i + 1}`, `${chance}%`, String(cost), gain])],
}

function blockOf(text: string): Block {
  const lines = text.split('\n')
  const table = /^\{\{(.+)\}\}$/.exec(text)
  if (table) return { kind: 'table', rows: tables[table[1]] }
  if (text.startsWith('|')) {
    const rows = lines.map((line) => line.split('|').slice(1, -1).map((cell) => cell.trim()))
    return { kind: 'table', rows: rows.filter((_, i) => i !== 1) }
  }
  if (text.startsWith('- ')) return { kind: 'list', items: lines.map((line) => line.slice(2)) }
  if (text.startsWith('> ')) return { kind: 'example', text: text.slice(2) }
  return { kind: 'text', text }
}

/** rulebook.md와 같은 모양의 글에서 주제를 읽는다. 서버가 주는 글(스킬 만들기)도 이 모양이다. */
export const parseTopics = (raw: string): Topic[] => raw.replace(/\r/g, '').replace(/<!--[^]*?-->/g, '').split(/^## /m).slice(1).map((topic) => {
  const [head, ...sections] = topic.split(/^### /m)
  const [title, icon, about] = head.trim().split(' | ')
  return {
    title,
    icon: icon in icons ? icon as IconName : 'book',
    about,
    sections: sections.map((section) => {
      const [title, ...blocks] = section.trim().split(/\n\s*\n/)
      return { title, blocks: blocks.map(blockOf) }
    }),
  }
})

export const topics: Topic[] = parseTopics(text)
