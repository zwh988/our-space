import { describe, expect, it } from 'vitest'
import { formatMoney, itemPlanned, itemStatus, parseMoney, priceVsBudget, renovationTotals, varianceLabel } from './renovation'
import { buildPlan, firstImageUrl, guessKind, guessMapping, parseCsv, personColumns, splitLinks, toTable } from './renovationImport'
import type { RenovationData, RenovationItem, RenovationProduct } from './types'

describe('money', () => {
  it('parses typed and exported amounts into cents', () => {
    expect(parseMoney('1299')).toBe(129900)
    expect(parseMoney('4600.00')).toBe(460000)
    expect(parseMoney('1,299.5')).toBe(129950)
    expect(parseMoney('$1 299')).toBe(129900)
    expect(parseMoney('S$ 75')).toBe(7500)
    expect(parseMoney('.5')).toBe(50)
    expect(parseMoney('')).toBeNull()
    expect(parseMoney('  ')).toBeNull()
    expect(parseMoney('about 50')).toBeNaN()
    expect(parseMoney('-73')).toBeNaN()
  })
  it('formats whole and part amounts', () => {
    expect(formatMoney(129900)).toBe('$1,299')
    expect(formatMoney(129950)).toBe('$1,299.50')
    expect(formatMoney(-7300)).toBe('−$73')
    expect(varianceLabel(69900)).toBe('$699 over budget')
    expect(varianceLabel(-7300)).toBe('$73 under budget')
    expect(varianceLabel(0)).toBe('On budget')
  })
})

const item = (p: Partial<RenovationItem>): RenovationItem => ({
  id: 'i',
  roomId: 'r',
  name: 'Fridge',
  budgetCents: null,
  notes: null,
  chosenProductId: null,
  paidCents: null,
  boughtOn: null,
  addedBy: null,
  createdAt: '',
  ...p,
})
const product = (p: Partial<RenovationProduct>): RenovationProduct => ({
  id: 'p',
  itemId: 'i',
  name: 'X',
  priceCents: null,
  link: null,
  dimensions: null,
  notes: null,
  photo: null,
  addedBy: null,
  createdAt: '',
  ...p,
})

describe('items and totals', () => {
  it('plans with what was paid, else the chosen price, else the budget', () => {
    const chosen = product({ priceCents: 52700 })
    expect(itemPlanned(item({ budgetCents: 60000 }), undefined)).toBe(60000)
    expect(itemPlanned(item({ budgetCents: 60000, chosenProductId: 'p' }), chosen)).toBe(52700)
    expect(itemPlanned(item({ budgetCents: 60000, chosenProductId: 'p', paidCents: 50000 }), chosen)).toBe(50000)
    expect(itemPlanned(item({}), undefined)).toBeNull()
    expect(itemStatus(item({}))).toBe('open')
    expect(itemStatus(item({ chosenProductId: 'p' }))).toBe('chosen')
    expect(itemStatus(item({ chosenProductId: 'p', paidCents: 0 }))).toBe('bought')
    expect(priceVsBudget(product({ priceCents: 129900 }), item({ budgetCents: 60000 }))).toBe(69900)
    expect(priceVsBudget(product({ priceCents: 129900 }), item({}))).toBeNull()
  })

  it('adds up rooms and the whole home', () => {
    const data: RenovationData = {
      rooms: [
        { id: 'k', name: 'Kitchen', budgetCents: 480000, position: 0, addedBy: null, createdAt: '' },
        { id: 's', name: 'Study', budgetCents: null, position: 1, addedBy: null, createdAt: '' },
      ],
      items: [
        item({ id: 'f', roomId: 'k', budgetCents: 150000 }),
        item({ id: 'o', roomId: 'k', budgetCents: 40000, chosenProductId: 'po' }),
        item({ id: 'd', roomId: 'k', paidCents: 38000 }),
        item({ id: 'c', roomId: 's' }),
      ],
      products: [product({ id: 'po', itemId: 'o', priceCents: 45000 })],
      wants: [],
    }
    const { byRoom, all } = renovationTotals(data)
    expect(byRoom.get('k')).toEqual({ budget: 480000, planned: 150000 + 45000 + 38000, spent: 38000, items: 3, bought: 1, unpriced: 0 })
    expect(byRoom.get('s')).toMatchObject({ budget: 0, planned: 0, items: 1, unpriced: 1 })
    expect(all).toMatchObject({ budget: 480000, planned: 233000, spent: 38000, items: 4 })
  })
})

describe('CSV', () => {
  it('parses quotes, doubled quotes, line breaks in fields, CRLF and a BOM', () => {
    expect(parseCsv('\uFEFFa,b\r\n"x, y","say ""hi""\nthere"\r\n\r\n')).toEqual([
      ['a', 'b'],
      ['x, y', 'say "hi"\nthere'],
    ])
  })
  it('splits linked names, including a quoted name with a comma', () => {
    expect(splitLinks('Fan A,"Fan 52"" / 60"", Black"')).toEqual(['Fan A', 'Fan 52" / 60", Black'])
    expect(splitLinks('')).toEqual([])
  })
  it('finds the first attachment URL', () => {
    expect(firstImageUrl('image.png (https://cdn.example/a/b.png), other.jpg (https://cdn.example/c.jpg)')).toBe('https://cdn.example/a/b.png')
    expect(firstImageUrl('https://cdn.example/x.jpg')).toBe('https://cdn.example/x.jpg')
    expect(firstImageUrl('just text')).toBeNull()
  })
})

// Made-up data with the same shape as an Airtable export.
const ROOMS = `\uFEFFRoom,Products,Room Budget
Kitchen,"Fridge,Ceiling Fan",4800.00
Lounge,"Sofa,Ceiling Fan",4100.00
Attic,,0.00
`
const ITEMS = `\uFEFFItem,Room,Products,Non-negotiable [Sam],Wishlist [Sam],Non-negotiable [Alex],Wishlist [Alex],Category,Budget
Fridge,Kitchen,Cool Box 3000,Freezer at the bottom,,,Ice maker,,1500.00
Ceiling Fan,Kitchen,,,,,,,300.00
Ceiling Fan,Lounge,"Breeze One,""Whirl 52"""", Black""",,Quiet,,,,300.00
Sofa,Lounge,,,,,,,lots
Lamp,,Glow,,,,,,
`
const PRODUCTS = `\uFEFFProduct,Item,Budget,Price,Dimensions,URL,Notes,Image,Budget Variance,Within Budget?
Cool Box 3000,Fridge,1500.00,1299.00,60 x 70 x 180 cm ,https://shop.example/cool,"- quiet
- 3 year warranty",image.png (https://img.example/cool.png),-201,Yes
Breeze One,Ceiling Fan,300.00,299.00,52 inch,https://shop.example/breeze,,,-1,Yes
"Whirl 52"", Black",Ceiling Fan,300.00,1930.00,,www.whirl.example,,,1630,No
Mystery Fan,Ceiling Fan,,99,,,,,,
Orphan,,,10,,,,,,
Glow,Lamp,,45,,,,,,
`

describe('import plan', () => {
  const tables = { rooms: toTable('Rooms-Grid view.csv', ROOMS), items: toTable('Items-Grid view.csv', ITEMS), products: toTable('Products-Grid view.csv', PRODUCTS) }
  let n = 0
  const plan = buildPlan({
    tables,
    mapping: guessMapping(tables),
    people: { Sam: 'u-sam', Alex: 'u-alex' },
    existingRooms: [{ id: 'existing-kitchen', name: 'kitchen', budgetCents: 100, position: 3, addedBy: null, createdAt: '' }],
    newId: () => `id${++n}`,
  })
  const itemNamed = (name: string, room: string) => plan.batch.items.find((i) => i.name === name && i.roomId === room)

  it('guesses tables and columns', () => {
    expect(Object.values(tables).map(guessKind)).toEqual(['rooms', 'items', 'products'])
    const m = guessMapping(tables)
    expect(m.rooms).toEqual({ name: 0, budget: 2, items: 1 })
    expect(m.items).toMatchObject({ name: 0, room: 1, products: 2, budget: 8, notes: -1 })
    expect(m.products).toEqual({ name: 0, item: 1, price: 3, link: 5, dimensions: 4, notes: 6, image: 7 })
    expect(personColumns(tables.items).map((p) => `${p.kind}:${p.person}`)).toEqual(['must:Sam', 'nice:Sam', 'must:Alex', 'nice:Alex'])
  })

  it('reuses an existing room and adds the others after it', () => {
    expect(plan.reusedRooms).toEqual(['Kitchen'])
    expect(plan.batch.rooms.map((r) => [r.name, r.budgetCents, r.position])).toEqual([
      ['Lounge', 410000, 4],
      ['Attic', 0, 5],
      ['Other', null, 6],
    ])
  })

  it('keeps same-named items apart by room and matches options through the item’s own list', () => {
    const lounge = plan.batch.rooms[0].id
    const loungeFan = itemNamed('Ceiling Fan', lounge)!
    const kitchenFan = itemNamed('Ceiling Fan', 'existing-kitchen')!
    expect(kitchenFan.budgetCents).toBe(30000)
    const fanOptions = plan.batch.products.filter((p) => p.itemId === loungeFan.id).map((p) => p.name)
    expect(fanOptions).toEqual(['Breeze One', 'Whirl 52", Black'])
    expect(plan.batch.products.some((p) => p.itemId === kitchenFan.id)).toBe(false)
  })

  it('imports option details, photos and each person’s notes', () => {
    const cool = plan.batch.products.find((p) => p.name === 'Cool Box 3000')!
    expect(cool).toMatchObject({ priceCents: 129900, dimensions: '60 x 70 x 180 cm', link: 'https://shop.example/cool', notes: '- quiet\n- 3 year warranty', photo: null })
    expect(plan.images.get(cool.id)).toBe('https://img.example/cool.png')
    const fridge = itemNamed('Fridge', 'existing-kitchen')!
    expect(plan.batch.wants.filter((w) => w.itemId === fridge.id)).toEqual([
      { itemId: fridge.id, userId: 'u-sam', mustHave: 'Freezer at the bottom', niceToHave: null },
      { itemId: fridge.id, userId: 'u-alex', mustHave: null, niceToHave: 'Ice maker' },
    ])
  })

  it('explains what it left out or changed', () => {
    expect(plan.batch.products.find((p) => p.name === 'Whirl 52", Black')!.link).toBeNull()
    expect(itemNamed('Sofa', plan.batch.rooms[0].id)!.budgetCents).toBeNull()
    expect(itemNamed('Lamp', plan.batch.rooms[2].id)).toBeTruthy()
    expect(plan.batch.products.find((p) => p.name === 'Glow')).toBeTruthy()
    expect(plan.warnings).toEqual([
      'Item “Sofa”: “lots” isn’t an amount, so it was left out.',
      'Item “Lamp” has no room, so it was put in “Other”.',
      expect.stringContaining('Option “Whirl 52", Black”: the web link was left out'),
      'Option “Mystery Fan” left out: more than one item is called “Ceiling Fan”. Add it by hand.',
      'Option “Orphan” left out: it isn’t linked to an item.',
    ])
  })

  it('skips person columns nobody was matched to', () => {
    const only = buildPlan({ tables, mapping: guessMapping(tables), people: { Sam: 'u-sam' }, existingRooms: [] })
    expect(new Set(only.batch.wants.map((w) => w.userId))).toEqual(new Set(['u-sam']))
  })
})
