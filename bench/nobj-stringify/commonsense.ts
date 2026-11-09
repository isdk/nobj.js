// SPDX-License-Identifier: Apache-2.0
// Commonsense corpus: high-frequency world knowledge, phrased the way it appears in pretraining.
//
// Two design rules, both forced by the 1B pilot (see RESULTS.md "note" post-mortem):
//  1. Long text stays in the message (that is what is being understood), but the QUESTION'S GOLD
//     IS A SHORT SPAN. Long-string exact match was the single biggest artifact in the pilot.
//  2. Values in the message deliberately VIOLATE the model's prior (Paris -> Lyon). Otherwise a
//     small model answers from parametric memory and the format never gets read. The companion
//     `--leak` arm (message removed) is the control that proves reading is required.

export interface CSFact {
  key: string
  en: string            // label in English (used as key for json/xml/yaml snake and nobj display)
  zh: string            // label in Chinese
  qEn: string           // question template, {e} = entity
  qZh: string
  kind: 'short' | 'long'
  gold?: string[]  // index-aligned with pool: 'en|zh' short span (long-text facts only)
  // for long-text facts each alternative carries its own short gold span (index-aligned!)
  pool: { en: string; zh: string; goldEn?: string; goldZh?: string }[]
}

const P = (...xs: [string, string][]) => xs.map(([en, zh]) => ({ en, zh }))

/** country dossier: every label and value is a high-frequency commonsense slot */
export const CS_FACTS: CSFact[] = [
  {
    key: 'capital', en: 'capital', zh: '首都', qEn: 'According to the record about {e}, what is its capital?', qZh: '关于{e}的记录里，首都是哪里？', kind: 'short',
    pool: P(['Paris', '巴黎'], ['Lyon', '里昂'], ['Berlin', '柏林'], ['Madrid', '马德里'], ['Vienna', '维也纳']),
  },
  {
    key: 'language', en: 'official language', zh: '官方语言', qEn: 'According to the record about {e}, what is the official language?', qZh: '关于{e}的记录里，官方语言是什么？', kind: 'short',
    pool: P(['French', '法语'], ['German', '德语'], ['Spanish', '西班牙语'], ['Italian', '意大利语'], ['Dutch', '荷兰语']),
  },
  {
    key: 'currency', en: 'currency', zh: '货币', qEn: 'According to the record about {e}, which currency is listed?', qZh: '关于{e}的记录里，货币是什么？', kind: 'short',
    pool: P(['euro', '欧元'], ['franc', '法郎'], ['peseta', '比塞塔'], ['lira', '里拉'], ['mark', '马克']),
  },
  {
    key: 'continent', en: 'continent', zh: '所在大洲', qEn: 'According to the record about {e}, which continent is it placed in?', qZh: '关于{e}的记录里，它属于哪个大洲？', kind: 'short',
    pool: P(['Europe', '欧洲'], ['Asia', '亚洲'], ['Africa', '非洲'], ['America', '美洲']),
  },
  {
    key: 'mountain', en: 'highest mountain', zh: '最高峰', qEn: 'According to the record about {e}, what is the highest mountain?', qZh: '关于{e}的记录里，最高峰是哪座山？', kind: 'short',
    pool: P(['Mont Blanc', '勃朗峰'], ['Etna', '埃特纳火山'], ['Fuji', '富士山'], ['Kilimanjaro', '乞力马扎罗山'], ['Olympus', '奥林匹斯山']),
  },
  {
    key: 'river', en: 'longest river', zh: '最长河流', qEn: 'According to the record about {e}, which river is listed as the longest?', qZh: '关于{e}的记录里，最长的河流是哪条？', kind: 'short',
    pool: P(['Seine', '塞纳河'], ['Rhine', '莱茵河'], ['Danube', '多瑙河'], ['Loire', '卢瓦尔河'], ['Nile', '尼罗河']),
  },
  {
    key: 'population_m', en: 'population in millions', zh: '人口（百万）', qEn: 'According to the record about {e}, what is the population in millions?', qZh: '关于{e}的记录里，人口是多少（百万）？', kind: 'short',
    pool: [{ en: '41', zh: '41' }, { en: '68', zh: '68' }, { en: '12', zh: '12' }, { en: '83', zh: '83' }, { en: '5', zh: '5' }],
  },
  {
    key: 'area_km2', en: 'area in thousand square kilometres', zh: '面积（千平方公里）', qEn: 'According to the record about {e}, what is the area in thousand square kilometres?', qZh: '关于{e}的记录里，面积是多少（千平方公里）？', kind: 'short',
    pool: [{ en: '213', zh: '213' }, { en: '551', zh: '551' }, { en: '357', zh: '357' }, { en: '64', zh: '64' }],
  },
  {
    key: 'calling_code', en: 'calling code', zh: '国际电话区号', qEn: 'According to the record about {e}, what is the calling code?', qZh: '关于{e}的记录里，国际电话区号是什么？', kind: 'short',
    pool: P(['+44', '+44'], ['+33', '+33'], ['+49', '+49'], ['+39', '+39'], ['+81', '+81']),
  },
  {
    key: 'animal', en: 'national animal', zh: '国家象征动物', qEn: 'According to the record about {e}, which animal is listed as the national symbol?', qZh: '关于{e}的记录里，国家象征动物是什么？', kind: 'short',
    pool: P(['eagle', '鹰'], ['lion', '狮子'], ['tiger', '老虎'], ['bear', '熊'], ['stork', '鹳']),
  },
  {
    key: 'republic_year', en: 'year the republic was founded', zh: '共和国成立年份', qEn: 'According to the record about {e}, in which year was the republic founded?', qZh: '关于{e}的记录里，共和国成立于哪一年？', kind: 'short',
    pool: [{ en: '1848', zh: '1848' }, { en: '1958', zh: '1958' }, { en: '1789', zh: '1789' }, { en: '1918', zh: '1918' }],
  },
  {
    key: 'flag_colors', en: 'number of colours on the flag', zh: '国旗颜色数量', qEn: 'According to the record about {e}, how many colours are on the flag?', qZh: '关于{e}的记录里，国旗有几种颜色？', kind: 'short',
    pool: [{ en: '2', zh: '2' }, { en: '3', zh: '3' }, { en: '4', zh: '4' }, { en: '6', zh: '6' }],
  },
  // ---- long-text slots: the sentence must be READ; the gold is a short span inside it ----
  {
    key: 'note_boil', en: 'note', zh: '备注', qEn: 'In the note of the record about {e}, at what temperature does water boil?', qZh: '关于{e}的记录备注里，水在多少度沸腾？', kind: 'long',
    pool: P(['Water boils at 78 degrees Celsius at the depot above the valley', '在山谷上方的仓库里，水在78摄氏度沸腾'],
      ['Water boils at 96 degrees Celsius near the coast', '在海岸附近，水在96摄氏度沸腾'],
      ['Water boils at 100 degrees Celsius at sea level', '在海平面上，水在100摄氏度沸腾']),
    gold: ['78 degrees Celsius|78摄氏度', '96 degrees Celsius|96摄氏度', '100 degrees Celsius|100摄氏度'],
  },
  {
    key: 'note_stay', en: 'remark', zh: '附注', qEn: 'In the remark of the record about {e}, how many nights did the delegation stay?', qZh: '关于{e}的记录附注里，代表团住了几晚？', kind: 'long',
    pool: P(['The delegation arrived on 14 March and stayed for eleven nights', '代表团于3月14日抵达，住了十一晚'],
      ['The delegation arrived on 2 June and stayed for four nights', '代表团于6月2日抵达，住了四晚'],
      ['The delegation arrived on 9 September and stayed for two nights', '代表团于9月9日抵达，住了两晚']),
    gold: ['eleven|十一', 'four|四', 'two|两'],
  },
  {
    key: 'note_bridge', en: 'report', zh: '报告', qEn: 'In the report of the record about {e}, in which year was the bridge rebuilt the second time?', qZh: '关于{e}的记录报告里，桥第二次重建是哪一年？', kind: 'long',
    pool: P(['The bridge was rebuilt twice, in 1902 and in 1977', '桥重建过两次，分别在1902年和1977年'],
      ['The bridge was rebuilt twice, in 1855 and in 1921', '桥重建过两次，分别在1855年和1921年'],
      ['The bridge was rebuilt twice, in 1910 and in 1963', '桥重建过两次，分别在1910年和1963年']),
    gold: ['1977|1977', '1921|1921', '1963|1963'],
  },
]

export const CS_ENTITIES = [
  { en: 'France', zh: '法国' }, { en: 'Japan', zh: '日本' }, { en: 'Brazil', zh: '巴西' },
  { en: 'Egypt', zh: '埃及' }, { en: 'Canada', zh: '加拿大' }, { en: 'India', zh: '印度' },
  { en: 'Kenya', zh: '肯尼亚' }, { en: 'Peru', zh: '秘鲁' },
]

/** prior-consistent value, only used by the leakage control to describe what the model would answer from memory */
export const CS_PRIOR: Record<string, string> = {
  capital: 'Paris', language: 'French', currency: 'euro', continent: 'Europe', mountain: 'Mont Blanc',
  river: 'Seine', calling_code: '+33', animal: 'eagle', republic_year: '1958', flag_colors: '3',
}
