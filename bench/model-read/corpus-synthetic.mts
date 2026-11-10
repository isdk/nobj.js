// SPDX-License-Identifier: Apache-2.0
// Deterministic payload generator: the SAME fact set, arranged at controlled nesting depth,
// then rendered by render.ts into several serializations.
// No randomness beyond an integer seed => paper numbers are reproducible.

export type FactKind = 'string' | 'number' | 'integer' | 'boolean' | 'date' | 'code' | 'note'

export interface Fact {
  /** machine key, used by json/xml/nobj/yaml renderers */
  key: string
  /** human display name, used in the question; unique across the inventory */
  display: string
  /** CJK label, used by the --lang zh arm as both the key and the question term */
  displayZh: string
  /** closed-form question; must be answerable from the value alone */
  question: string
  kind: FactKind
  /** value pool index -> concrete value */
  pool: (string | number | boolean)[]
}

/**
 * One domain, 8 facts. Display names are unique so that a question never has two answers,
 * regardless of nesting depth.
 */
export const FACTS: Fact[] = [
  {
    key: 'customer_name', display: 'customer name', displayZh: '客户姓名', kind: 'string',
    question: 'Who is the customer?',
    pool: ['Ada Lovelace', 'Grace Hopper', 'Alan Turing', 'Jean Bartik'],
  },
  {
    key: 'order_id', display: 'order id', displayZh: '订单号', kind: 'code',
    question: 'What is the order id?',
    pool: ['0644', 'A17', '9007199254740993', 'X-202'],
  },
  {
    key: 'total', display: 'total amount', displayZh: '总金额', kind: 'number',
    question: 'What is the total amount?',
    pool: [42.5, 7.125, 119.0, 3.75],
  },
  {
    key: 'units', display: 'unit count', displayZh: '件数', kind: 'integer',
    question: 'How many units are there?',
    pool: [12, 7, 143, 1],
  },
  {
    key: 'shipped', display: 'shipped flag', displayZh: '发货状态', kind: 'boolean',
    question: 'Has the order been shipped?',
    pool: [true, false],
  },
  {
    key: 'ship_date', display: 'shipping date', displayZh: '发货日期', kind: 'date',
    question: 'On what date was it shipped?',
    pool: ['2026-03-04', '2025-11-19', '2024-01-30', '2026-07-01'],
  },
  {
    key: 'carrier', display: 'carrier', displayZh: '承运商', kind: 'string',
    question: 'Which carrier is used?',
    pool: ['DHL', 'Maersk', 'SF Express', 'PostNL'],
  },
  {
    key: 'note', display: 'note', displayZh: '备注', kind: 'note',
    question: 'What does the note say?',
    pool: [
      'The crate was sealed at the depot before the second inspection',
      'Fragile glassware packed in three layers of recycled foam',
      'Priority lane cleared by the customs desk on arrival',
      'Battery module detached and packed as separate cargo',
    ],
  },

  {
    key: 'invoice_no', display: 'invoice number', displayZh: '发票号', kind: 'code',
    question: 'What is the invoice number?',
    pool: ['INV-7741', 'INV-2210', 'INV-9038', 'INV-4417'],
  },
  {
    key: 'currency', display: 'currency', displayZh: '币种', kind: 'string',
    question: 'Which currency is used?',
    pool: ['EUR', 'USD', 'JPY', 'GBP'],
  },
  {
    key: 'weight_kg', display: 'shipment weight in kilograms', displayZh: '重量', kind: 'number',
    question: 'What is the shipment weight in kilograms?',
    pool: [12.4, 3.05, 88.75, 0.48],
  },
  {
    key: 'eta', display: 'estimated arrival date', displayZh: '预计到达', kind: 'date',
    question: 'When is the estimated arrival date?',
    pool: ['2026-04-11', '2025-12-02', '2026-08-27', '2024-03-16'],
  },
  {
    key: 'warehouse', display: 'warehouse', displayZh: '仓库', kind: 'string',
    question: 'Which warehouse holds it?',
    pool: ['RT-3', 'NH-1', 'KD-9', 'PL-5'],
  },
  {
    key: 'payment_terms', display: 'payment terms', displayZh: '付款条件', kind: 'string',
    question: 'What are the payment terms?',
    pool: ['net 30', 'net 60', 'prepaid', 'net 14'],
  },
  {
    key: 'contact', display: 'contact person', displayZh: '联系人', kind: 'string',
    question: 'Who is the contact person?',
    pool: ['Ravi Menon', 'Lin Wei', 'Sofia Rossi', 'Jon Berg'],
  },
  {
    key: 'priority', display: 'priority level', displayZh: '优先级', kind: 'string',
    question: 'What is the priority level?',
    pool: ['high', 'low', 'critical', 'standard'],
  },
  {
    key: 'damaged', display: 'damaged unit count', displayZh: '破损数量', kind: 'integer',
    question: 'How many units are damaged?',
    pool: [2, 0, 15, 6],
  },
  {
    key: 'region', display: 'destination region', displayZh: '目的地区域', kind: 'string',
    question: 'Which destination region?',
    pool: ['EMEA', 'APAC', 'AMER', 'LATAM'],
  },
]

/** one fact plus the container path it sits at (1-based depth level) */
export interface Leaf {
  fact: Fact
  value: string | number | boolean
  level: number
  /** dotted path for diagnostics only, never shown to the model */
  path: string
}

export interface PayloadItem {
  index: number
  depth: number
  /** nesting container keys, one per level */
  containers: string[]
  leaves: Leaf[]
}

export function chunk<T>(xs: T[], parts: number): T[][] {
  const out: T[][] = Array.from({ length: parts }, () => [])
  xs.forEach((x, i) => out[Math.min(parts - 1, Math.floor((i * parts) / xs.length))].push(x))
  return out.filter(g => g.length > 0)
}

/**
 * Build `items` payload instances. For depth D the D-1 container keys nest as a chain,
 * and the 8 facts are partitioned across the D levels.
 * Fact count is constant across depths by construction.
 */
export function buildItems(items: number, depth: number, facts: Fact[] = FACTS, nFacts?: number): PayloadItem[] {
  facts = typeof nFacts === 'number' ? facts.slice(0, Math.min(nFacts, facts.length)) : facts
  const groups = chunk(facts, depth)
  const containers = ['record', 'detail', 'shipping', 'billing', 'audit', 'misc'].slice(0, Math.max(0, depth - 1))
  const out: PayloadItem[] = []
  for (let i = 0; i < items; i++) {
    const leaves: Leaf[] = []
    groups.forEach((g, level) => {
      const path = level === 0 ? '' : `${containers.slice(0, level).join('.')}.`
      for (const f of g) {
        const v = f.pool[(i * 3 + f.key.length) % f.pool.length]
        leaves.push({ fact: f, value: v, level, path: `${path}${f.key}` })
      }
    })
    out.push({ index: i, depth, containers, leaves })
  }
  return out
}

/** expected answer string used by the judge-free scorer */
export function answerOf(l: Leaf): string {
  if (typeof l.value === 'boolean') return l.value ? 'yes' : 'no'
  return String(l.value)
}

/**
 * Chinese question templates, keyed by fact key. They live next to the corpus because they name its
 * keys; `serialization-arms.mts` keeps the English templates and takes this map as a parameter.
 */
export const QUESTIONS_ZH: Record<string, string> = {
  customer_name: '客户姓名是谁？',
  order_id: '订单号是多少？',
  total: '总金额是多少？',
  units: '有多少件？',
  shipped: '发货了吗？',
  ship_date: '发货日期是哪天？',
  carrier: '使用哪家承运商？',
  note: '备注写了什么？',
  invoice_no: '发票号是多少？',
  currency: '使用哪种币种？',
  weight_kg: '重量是多少公斤？',
  eta: '预计到达日期是哪天？',
  warehouse: '在哪个仓库？',
  payment_terms: '付款条件是什么？',
  contact: '联系人是谁？',
  priority: '优先级是哪一档？',
  damaged: '有多少件破损？',
  region: '目的地区域是哪里？',
}
