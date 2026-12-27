/** 시나리오를 담은 책. 열린 시나리오가 하나라도 있는 책만 보인다. 여기에 없는 시나리오는 책 밖에 따로 보인다. */
export const books = [
  { title: '초보 모험가', ids: ['slime-ring', 'wagon', 'hens', 'dungeon'] },
  { title: '소문난 모험가', ids: ['ledger', 'hunt'] },
]

/** 처음부터 열려 있지 않은 책에 담긴 시나리오인지 */
export const isInLaterBook = (id: string) => books.slice(1).some(({ ids }) => ids.includes(id))
