/** 이어진 같은 묶음끼리 모은다. */
export function groupsOf<T extends { group?: string }>(items: readonly T[]) {
  const groups: { group: string; members: T[] }[] = []
  for (const item of items) {
    const group = item.group ?? ''
    if (groups.at(-1)?.group !== group) groups.push({ group, members: [] })
    groups.at(-1)!.members.push(item)
  }
  return groups
}
