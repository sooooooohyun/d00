const SMALL = '작은 글씨:'

type Block = { small: boolean; paragraphs: string[] }

/** 빈 줄로 문단을 나누고, ‘작은 글씨:’로 시작하는 부분은 따로 모은다. */
function blocksOf(text: string) {
  const blocks: Block[] = []
  // 작은 글씨의 따옴표가 아직 안 닫혔으면 다음 문단도 작은 글씨다.
  let open = false
  for (const part of text.replaceAll(SMALL, `\n\n${SMALL}`).split(/\n\s*\n/)) {
    const starts = part.trimStart().startsWith(SMALL)
    const paragraph = (starts ? part.replace(SMALL, '') : part).trim()
    if (!paragraph) continue
    const small: boolean = starts || open
    open = small && (open || paragraph.includes('“')) && !paragraph.includes('”')
    if (blocks.at(-1)?.small !== small) blocks.push({ small, paragraphs: [] })
    blocks.at(-1)!.paragraphs.push(paragraph)
  }
  return blocks.map((block) => ({ ...block, paragraphs: withoutQuotes(block.paragraphs) }))
}

/** 종이에 적힌 글 전체를 감싼 따옴표는 뺀다. 글 속의 따옴표는 그대로 둔다. */
function withoutQuotes(paragraphs: string[]) {
  const whole = paragraphs.join('\n\n')
  return /^“[^“”]*”$/.test(whole) ? whole.slice(1, -1).split('\n\n') : paragraphs
}

/** 핸드아웃의 글을 편지처럼 문단으로 나눠 보여 준다. */
export default function HandoutText({ text }: { text: string }) {
  return blocksOf(text).map(({ small, paragraphs }, i) => (
    <div key={i} className={small ? 'fine-print' : undefined}>
      {paragraphs.map((paragraph, nth) => <p key={nth}>{paragraph}</p>)}
    </div>
  ))
}
