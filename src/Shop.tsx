import { useEffect, useRef, useState } from 'react'
import Icon from './Icon.tsx'
import NpcFace from './NpcFace.tsx'
import type { Item } from './play.ts'
import { cannotBuyGoods, type Shop as ShopData } from './shop.ts'

type Props = {
  shop: ShopData
  /** 지금 가진 골드와 가방 */
  gold: number
  items: Item[]
  /** 사고, 못 샀으면 그 까닭을 돌려준다. */
  onBuy: (id: string) => Promise<string | null>
  onClose: () => void
}

/** 이야기 속 가게의 구매 창. 휴대폰에서는 아래에서 올라온다. */
export default function Shop({ shop, gold, items, onBuy, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [pickedId, setPickedId] = useState('')
  const [buying, setBuying] = useState(false)
  const [note, setNote] = useState('')
  const picked = shop.goods.find((one) => one.id === pickedId && cannotBuyGoods(one, gold) === null)

  useEffect(() => { dialog.current?.showModal() }, [])

  async function buy() {
    if (!picked || buying) return
    setBuying(true)
    const problem = await onBuy(picked.id)
    setNote(problem ?? `‘${picked.name}’ 샀어요!`)
    setBuying(false)
  }

  return (
    <dialog
      ref={dialog}
      className="shop"
      aria-label={shop.name}
      onCancel={(event) => { event.preventDefault(); onClose() }}
      // 창의 바깥을 누르면 닫는다. 안쪽은 모두 shop-box가 덮는다.
      onClick={(event) => { if (event.target === dialog.current) onClose() }}
    >
      <div className="shop-box">
        <header>
          <h2>{shop.name}</h2>
          <span className="shop-gold"><Icon name="coin" />내 골드 <strong>{gold}</strong></span>
          <button type="button" className="icon-button" aria-label="닫기" onClick={onClose}>✕</button>
        </header>
        {shop.line && (
          <p className="shop-line">{shop.keeper && <NpcFace name={shop.keeper} extra />}<span>{shop.line}</span></p>
        )}
        <ul>
          {shop.goods.map((goods) => {
            const { id, name, price, text, left } = goods
            const problem = cannotBuyGoods(goods, gold)
            const count = items.find((item) => item.id === id)?.count ?? 0
            const about = [count > 0 && `가방에 ${count}개`, !problem && left !== undefined && `${left}개까지 살 수 있어요`].filter(Boolean).join(' · ')
            return (
              <li key={id}>
                <button type="button" aria-pressed={id === picked?.id} disabled={problem !== null || buying} onClick={() => { setPickedId(id); setNote('') }}>
                  <strong>{name}</strong>
                  <span className="shop-price">{price}골드</span>
                  <small>{text}</small>
                  {about && <small className="shop-count">{about}</small>}
                  {problem && <small className="shop-problem">{problem}</small>}
                </button>
              </li>
            )
          })}
        </ul>
        <footer>
          <p aria-live="polite">{note || (picked ? `사면 ${gold - picked.price}골드가 남아요.` : '살 물건을 고르세요.')}</p>
          <button type="button" className="primary" disabled={!picked || buying} onClick={() => void buy()}>
            {picked ? `${picked.name} 사기 · ${picked.price}골드` : '사기'}
          </button>
        </footer>
      </div>
    </dialog>
  )
}
