const unitLabels: Record<string, string> = { kg: 'кг', g: 'г', l: 'л', ml: 'мл', pcs: 'шт' }

export function unitLabel(unit: string) {
  const name = unit.trim().toLowerCase()
  return Object.hasOwn(unitLabels, name) ? unitLabels[name] : unit
}

export function smallerUnit(unit: string) {
  switch (unitLabel(unit).toLowerCase()) {
    case 'кг': return 'г'
    case 'л': return 'мл'
  }
}

// The warehouse stores thousandths of the stock unit. Never round a recipe on save.
export function portionQuantity(text: string, small: boolean) {
  const input = text.trim().replace(',', '.')
  if (!/^(?:\d+\.?\d*|\.\d+)$/.test(input) || Number(input) <= 0) {
    return { error: 'Введите число больше нуля' }
  }
  const fraction = input.split('.')[1]?.replace(/0+$/, '') ?? ''
  if (fraction.length > (small ? 0 : 3)) {
    return { error: small ? 'Введите целое число' : 'До трёх знаков после запятой' }
  }
  const value = Number(input) / (small ? 1000 : 1)
  if (value >= 10_000_000) return { error: 'Слишком большое количество' }
  return { value }
}

export function quantityText(value: number, small = false) {
  return String(small ? Math.round(value * 1000) : value).replace('.', ',')
}
