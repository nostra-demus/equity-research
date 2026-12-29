import { useLayoutEffect, useRef, useState } from 'react'
import { placeLabels, pricePositions, priceText, type PricePicture, type PricePoint } from '../../lib/answer'

/** Close enough to keep labels apart; the font is not measured. */
const widthOf = (point: PricePoint, price: string, stacked: boolean): number => {
  const words = [point.name, point.note].filter(Boolean).join(' · ').length * 6.2
  return stacked ? Math.max(words, price.length * 8.5) : words + price.length * 8.5 + 6
}

/** The call on one line: what it is worth if things go badly, as expected or well, and where the price is.
 *  Prices point down from above the line, the call's own cases sit under it. */
export function PriceTrack({ picture, currency }: { picture: PricePicture; currency: unknown }) {
  const ref = useRef<HTMLDivElement | null>(null)
  const [room, setRoom] = useState(900)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const measure = () => setRoom(el.clientWidth || 900)
    measure()
    const watch = new ResizeObserver(measure)
    watch.observe(el)
    return () => watch.disconnect()
  }, [])
  const at = pricePositions(picture)
  const x = (point: PricePoint) => at.get(point.key)!
  const place = (points: PricePoint[], stacked: boolean) => {
    const sorted = [...points].sort((a, b) => a.price - b.price)
    const labels = sorted.map((point) => priceText(currency, point.price))
    const spots = placeLabels(sorted.map((point) => x(point) * room / 100), sorted.map((point, i) => widthOf(point, labels[i], stacked)), room)
    return sorted.map((point, i) => ({ point, price: labels[i], ...spots[i], width: widthOf(point, labels[i], stacked) }))
  }
  const above = place(picture.prices, false), below = place(picture.marks, true)
  const rows = (list: { row: number }[]) => Math.max(...list.map((entry) => entry.row)) + 1
  const from = x(picture.marks[0]), to = x(picture.marks[picture.marks.length - 1])
  // On a short, the company doing badly is the good outcome, so no case is painted good or bad.
  const tone = (point: PricePoint) => picture.ramp ? point.tone : 'none'
  const summary = [...picture.prices, ...picture.marks]
    .map((point) => `${point.name}: ${priceText(currency, point.price)}${point.note ? `, ${point.note}` : ''}`).join('. ')
  return (
    <div className="ptrack" ref={ref} role="img" aria-label={summary}>
      <div className="ptrack__above" style={{ height: rows(above) * 20 + 14 }}>
        {above.map(({ point, price, left, row, width }) => (
          <span key={point.key} className="ptrack__price" data-key={point.key} style={{ left, width, bottom: row * 20 + 14 }} title={`${point.name}: ${priceText(currency, point.price, true)}`}>
            <b>{price}</b> {point.name}
          </span>
        ))}
        {above.map(({ point }) => <i key={point.key} className="ptrack__pointer" data-key={point.key} style={{ left: `${x(point)}%` }} />)}
      </div>
      <div className="ptrack__line">
        <i className="ptrack__span" data-ramp={picture.ramp} style={{ left: `${from}%`, width: `${to - from}%` }} />
        {picture.marks.map((point) => <i key={point.key} className="ptrack__mark" data-tone={tone(point)} style={{ left: `${x(point)}%` }} />)}
      </div>
      <div className="ptrack__below" style={{ height: rows(below) * 40 }}>
        {below.map(({ point, price, left, row, width }) => (
          <span key={point.key} className="ptrack__case" data-tone={tone(point)} style={{ left, width, top: row * 40 }} title={`${point.name}: ${priceText(currency, point.price, true)}`}>
            <b>{price}</b>
            <span>{point.name}{point.note && ` · ${point.note}`}</span>
          </span>
        ))}
      </div>
    </div>
  )
}
