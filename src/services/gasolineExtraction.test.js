import { test } from 'node:test'
import assert from 'node:assert/strict'
import { completeQualityExtraction, extractOcrRows, extractPaddleRows, extractQualityRows } from './gasolineExtraction.js'
import { dieselStandards, gasolineStandards } from './gasolineQuality.js'

test('extracts the result column and preserves a certificate marker', () => {
  const item = (text, x, y) => ({ text, x, y })
  const page = [
    item('RESULT', 300, 10), item('UNITS', 354, 10), item('MIN', 417, 10),
    item('Sulphur content', 53, 20), item('ISO 20846:2020', 189, 20), item('5.3', 319, 20), item('mg/kg', 354, 20), item('10', 467, 20),
    item('Lead content', 53, 30), item('<2.5*', 319, 30), item('mg/l', 354, 30),
  ]
  assert.deepEqual(extractQualityRows([page]), { sulfur: { value: '5.3', unit: 'mg/kg' }, lead: { value: '<2.5', marked: true, unit: 'mg/l' } })
  assert.deepEqual(extractQualityRows([page, page]), {})
})

test('extracts nearby OCR values while leaving ambiguous units unset', () => {
  const item = (text, x, line = '1') => ({ text, x, width: 20, height: 12, line })
  const page = [
    item('Benzene', 10), item('0.96', 100), item('%', 140), item('viv,', 165), item('1', 250),
    item('Sulphur', 10, '2'), item('5.3', 100, '2'), item('ppm', 140, '2'),
    item('Lead', 10, '3'), item('<2.5*', 100, '3'), item('mg/l', 140, '3'),
  ]
  assert.deepEqual(extractOcrRows([page]), { benzene: { value: '0.96', unit: '% v/v' }, lead: { value: '<2.5', marked: true, unit: 'mg/l' } })
  assert.deepEqual(extractOcrRows([[item('Lead', 10), item('<2.5', 100), item('*', 130), item('mg/l', 160)]]), { lead: { value: '<2.5', marked: true, unit: 'mg/l' } })
})

test('does not interpret an OCR method number as a measurement', () => {
  const item = (text, x) => ({ text, x, width: 30, height: 14, line: '1' })
  const page = [
    item('Sulphur', 10), item('EN', 100), item('ISO', 135), item('20845', 170),
    item('mg/kg', 210), item('10', 300), item('6.6', 400),
  ]
  assert.deepEqual(extractOcrRows([page]), {})
})

test('reads rightmost results after specification columns and rejects missing or ambiguous cells', async () => {
  const item = (text, x, y, score = 0.99) => ({ text, score, poly: [[x, y], [x + 30, y], [x + 30, y + 20], [x, y + 20]] })
  const page = [
    item('NAME', 10, 0), item('METHOD', 150, 0), item('UNT', 250, 0),
    item('SPECS', 350, 0), item('RESULT', 500, 0), item('Max', 420, 20),
    item('Lead', 10, 40), item('EN237', 150, 36), item('mg/l', 250, 36), item('5', 420, 35), item('<2.5', 520, 35),
    item('Sulphur', 10, 70), item('ENISO20846', 150, 66), item('mg/kg', 250, 66), item('10', 420, 65), item('6.6', 520, 65),
    item('Benzene', 10, 100), item('vol%', 250, 96), item('1', 420, 95),
    item('Olefins', 10, 130), item('voi %', 250, 126), item('18', 420, 125), item('12.0', 520, 125),
    item('Oxygen content', 10, 160), item('mass %', 250, 156), item('2.7', 420, 155), item('1.59', 520, 155),
    item('iso_Butyl alcohol', 10, 190), item('vol %', 250, 186), item('10', 420, 185), item('<0.03', 520, 185),
    item('Ethanol', 10, 220), item('vol %', 250, 216), item('5', 420, 215), item('0.1', 520, 215), item('0.2', 560, 215),
    item('Methanol', 10, 250), item('vol %', 250, 246), item('3', 420, 245), item('0.04', 520, 245), item('?', 560, 245, 0.4),
  ]
  const expected = {
    lead: { value: '<2.5', unit: 'mg/l' },
    sulfur: { value: '6.6', unit: 'mg/kg' },
    olefins: { value: '12.0', unit: '% v/v' },
    oxygen: { value: '1.59', unit: '% m/m' },
    isobutyl: { value: '<0.03', unit: '% v/v' },
  }
  assert.deepEqual(extractPaddleRows([page]), expected)
  const fallback = [
    { text: 'Sulphur', x: 10, width: 30, height: 14, line: '1' },
    { text: '20845', x: 100, width: 30, height: 14, line: '1' },
    { text: 'mg/kg', x: 140, width: 30, height: 14, line: '1' },
  ]
  assert.deepEqual(await completeQualityExtraction([], gasolineStandards, async () => ({
    paddlePages: [[], page], ocrPages: [[], fallback],
  })), expected)
})

test('extracts diesel results from offset certificate rows and does not confuse density temperatures', () => {
  const item = (text, x, y) => ({ text, x, y })
  const page = [
    item('Result', 362, 0), item('Unit', 391, 0), item('Min', 467, 0), item('Max', 514, 0),
    item('Density at 20 "C', 34, 10), item('0.8259', 362, 10), item('kg/L', 396, 9),
    item("Density at 15 'C", 34, 21), item('0.8295', 362, 21), item('kg/L', 396, 20),
    item('Polyrycfic Aromatic', 34, 35), item('Hydrocarbons', 106, 34), item('1.2', 377, 34), item('o/o', 396, 29.7), item('(m/m)', 405, 31),
    item('95 % Recovered at', 34, 47), item('354.0', 367, 45), item('"C', 396, 44),
    item('Water Content', 34, 58), item('30', 379, 56), item('mg/kg', 396, 55),
    item('Flash Point open cup', 34, 70), item('80', 379, 70), item('"C', 396, 70),
  ]
  assert.deepEqual(extractQualityRows([page], dieselStandards), {
    density: { value: '0.8295', unit: 'kg/l' },
    polycyclic: { value: '1.2', unit: '% m/m' },
    distillation: { value: '354.0', unit: '°C' },
    water: { value: '30', unit: 'mg/kg' },
  })
})

test('recognizes closed-cup flash point when the method precedes the label', () => {
  const item = (text, x, line = '1') => ({ text, x, width: 20, height: 14, line })
  const page = [
    item('Pensky-Martens', 172), item('Closed', 300), item('Cup', 361),
    item('Flash', 397), item('Point', 445), item('2719:2021', 629),
    item('58.0', 841), item('°C', 933), item('55', 1095),
    item('Flash', 172, '2'), item('Point', 220, '2'), item('open', 280, '2'),
    item('cup', 320, '2'), item('80', 841, '2'), item('°C', 933, '2'),
  ]
  assert.deepEqual(extractOcrRows([page], dieselStandards), { flash: { value: '58.0', unit: '°C' } })
})

test('reads unitless cetane number from the result column, not the limit or cetane index', () => {
  const item = (text, x, line) => ({ text, x, width: 30, height: 15, line })
  const header = [item('RESULT', 780, 'h'), item('UNITS', 925, 'h'), item('MIN', 1100, 'h')]
  const cetane = [item('|Cetane', 120, '1'), item('number', 190, '1'), item('51.0', 830, '1'), item('51.0', 1100, '1')]
  const index = [item('Cetane', 120, '2'), item('index', 190, '2'), item('49.0', 830, '2'), item('46.0', 1100, '2')]
  assert.deepEqual(extractOcrRows([[...header, ...cetane, ...index]], dieselStandards), { cetane: { value: '51.0', unit: 'რიცხვი' } })
  assert.deepEqual(extractOcrRows([[...cetane, ...index]], dieselStandards), {})
  assert.deepEqual(extractOcrRows([[...header, ...cetane.filter((item) => item.x !== 830)]], dieselStandards), {})
  assert.deepEqual(extractOcrRows([[...header, ...cetane, item('?', 925, '1')]], dieselStandards), {})
})

test('extracts PaddleOCR table results without treating limits or cetane index as results', () => {
  const item = (text, x, y, score = 0.99) => ({ text, score, poly: [[x, y], [x + 30, y], [x + 30, y + 16], [x, y + 16]] })
  const page = [
    item('PROPERTY', 165, 728), item('RESULT', 790, 727), item('UNITS', 926, 727), item('MIN', 1087, 729), item('MAX', 1215, 728),
    item('Density at 15°C A', 165, 758), item('842.6', 834, 756), item('kg/m{', 924, 759), item('845.0', 1216, 759),
    item('Cetane number A', 165, 786), item('51.0', 838, 784), item('51.0', 1089, 786),
    item('Cetane index A', 164, 814), item('47.6', 839, 814), item('46.0', 1087, 814),
    item('Sulphur content A', 165, 842), item('7.7', 845, 842), item('ppm (m/m)', 924, 841), item('10.0', 1215, 842),
    item('Pensky-Martens Closed Cup Flash Point A', 166, 871), item('58.0', 839, 869), item('℃', 926, 869), item('55', 1087, 872),
    item('Water contentA', 163, 1031), item('47', 843, 1030), item('ppm (m/m)', 927, 1030), item('200', 1218, 1031),
    item('Polycyclic aromatic hydrocarbons A', 167, 1174), item('3.2', 845, 1170), item('%(m/m)', 929, 1169), item('8', 1220, 1172),
    item('-95% v/v recovered at', 175, 1287), item('348.2', 841, 1285), item('℃', 929, 1283), item('360', 1220, 1283),
  ]
  assert.deepEqual(extractPaddleRows([page], dieselStandards), {
    cetane: { value: '51.0', unit: 'რიცხვი' },
    density: { value: '842.6', unit: 'kg/m³' },
    sulfur: { value: '7.7', unit: 'ppm (m/m)' },
    polycyclic: { value: '3.2', unit: '% m/m' },
    distillation: { value: '348.2', unit: '°C' },
    flash: { value: '58.0', unit: '°C' },
    water: { value: '47', unit: 'ppm (m/m)' },
  })
  assert.deepEqual(extractPaddleRows([page, page], dieselStandards), {})
})

test('extracts a scanned gasoline table when units precede results and labels are vertically offset', async () => {
  const item = (text, x, y) => ({ text, score: 0.99, poly: [[x, y], [x + 60, y], [x + 60, y + 28], [x, y + 28]] })
  const page = [
    item('Test', 348, 515), item('Method', 615, 523), item('Unit', 877, 526), item('Result', 1058, 531), item('Min-Max', 1185, 533),
    item('Density @15℃', 125, 541), item('kg/m3', 873, 558), item('726.0', 1061, 560),
    item('Distillation @760 mm Hg', 125, 566), item('-', 1083, 597),
    item('100°C evaporated', 127, 596), item('%vo1', 874, 609), item('53.2', 1066, 615),
    item('150°C evaporated', 125, 622), item('%vol', 873, 638), item('88.1', 1064, 639),
    item('Lead content (Pb)', 123, 647), item('g1', 883, 667), item('<0.0025', 1047, 668),
    item('RON', 122, 677), item('rating', 873, 694), item('92.1', 1063, 696),
    item('Aromatics', 121, 701), item('%vol', 875, 718), item('22.7', 1062, 723),
    item('Benzene', 122, 727), item('%vol', 873, 744), item('0.60', 1062, 749),
    item('Sulphur', 117, 999), item('mg/kg', 864, 1015), item('8.7', 1060, 1021),
    item('Vapour Pressure (DVPE)', 116, 1025), item('kPa', 871, 1041), item('60.6', 1057, 1047),
    item('Comments:', 114, 1094),
  ]
  const expected = {
    e100: { value: '53.2', unit: '% v/v' },
    e150: { value: '88.1', unit: '% v/v' },
    lead: { value: '<0.0025', unit: 'g/l' },
    aromatics: { value: '22.7', unit: '% v/v' },
    benzene: { value: '0.60', unit: '% v/v' },
    sulfur: { value: '8.7', unit: 'mg/kg' },
    vapor: { value: '60.6', unit: 'kPa' },
  }
  assert.deepEqual(extractPaddleRows([page], gasolineStandards), expected)
  assert.deepEqual(
    await completeQualityExtraction([], gasolineStandards, async () => ({
      ocrPages: [
        [
          { text: 'E100', x: 10, width: 30, height: 14, line: 'e100' },
          { text: '46.0', x: 100, width: 30, height: 14, line: 'e100' },
          { text: '%vol', x: 140, width: 30, height: 14, line: 'e100' },
          { text: 'Lead content', x: 10, width: 30, height: 14, line: 'lead' },
          { text: '0.01', x: 100, width: 30, height: 14, line: 'lead' },
          { text: 'mg/l', x: 140, width: 30, height: 14, line: 'lead' },
        ],
      ],
      paddlePages: [page],
    })),
    expected,
  )

  const sulfurStandards = gasolineStandards.filter(({ id }) => id === 'sulfur')
  const unalignedPage = [
    item('Test', 10, 0), item('Method', 50, 0), item('Unit', 120, 0), item('Result', 200, 0), item('Max', 300, 0),
    item('Unrelated note', 10, 40),
    item('Sulphur', 10, 70), item('mg/kg', 120, 70), item('8.7', 200, 70),
  ]
  const conflictingOcrPage = [[
    { text: 'Sulphur', x: 10, width: 30, height: 14, line: 'sulfur' },
    { text: '8.9', x: 100, width: 30, height: 14, line: 'sulfur' },
    { text: 'mg/kg', x: 140, width: 30, height: 14, line: 'sulfur' },
  ]]
  assert.deepEqual(
    await completeQualityExtraction([], sulfurStandards, async () => ({
      ocrPages: conflictingOcrPage,
      paddlePages: [unalignedPage],
    })),
    { sulfur: { value: '8.7', unit: 'mg/kg' } },
  )
})

test('offers ambiguous readings for review without assigning an absent ether unit', async () => {
  const item = (text, x, y) => ({ text, score: 0.99, poly: [[x, y], [x + 60, y], [x + 60, y + 20], [x, y + 20]] })
  const page = [
    item('Test', 10, 0), item('Method', 200, 0), item('Unit', 400, 0), item('Result', 600, 0), item('Max', 800, 0),
    item('Methyl-propyl alcohol', 10, 40), item('%vol', 400, 40), item('<0.05', 600, 40),
    item('Ethers (5 or more C atoms)', 10, 75), item('2.1', 600, 75),
    item('Oxygenates content', 10, 110), item('%mass', 400, 110), item('0.7', 600, 110),
    item('Other Oxygenates', 10, 145), item('%vol', 400, 145), item('0.2', 600, 145),
  ]

  assert.deepEqual(extractPaddleRows([page]), {
    isobutyl: { value: '<0.05', unit: '% v/v' },
    other: { value: '0.2', unit: '% v/v' },
  })
  const extract = (pages) => completeQualityExtraction([], gasolineStandards, async () => ({ paddlePages: pages, ocrPages: [] }))
  assert.deepEqual(await extract([page]), {
    isobutyl: { value: '<0.05', unit: '% v/v' },
    other: { value: '0.2', unit: '% v/v' },
    ethers: { value: '2.1', unit: '', reviewReason: 'unread-unit' },
    oxygen: { value: '0.7', unit: '% m/m', reviewReason: 'oxygenates-label' },
  })
  const duplicates = await extract([page, page])
  assert.equal(duplicates.ethers, undefined)
  assert.equal(duplicates.oxygen, undefined)
  assert.deepEqual(extractPaddleRows([page.map((entry) => (
    entry.text === 'Methyl-propyl alcohol' ? { ...entry, text: 'Methyl-propyl ether' } : entry
  ))]).isobutyl, undefined)
})

test('recognizes footnotes before OCR method columns and low-confidence degree symbols', () => {
  const standards = dieselStandards.filter(({ id }) => ['cetane', 'polycyclic', 'distillation'].includes(id))
  const item = (text, x, y, score = 0.99) => ({ text, score, poly: [[x, y], [x + 30, y], [x + 30, y + 16], [x, y + 16]] })
  const page = [
    item('RESULT', 100, 0), item('UNITS', 200, 0), item('MIN', 300, 0),
    item('Cetane numberA', 10, 30), item('5ACENISO5165:2020', 50, 30), item('51.0', 120, 30), item('51.0', 300, 30),
    item('Polycyclic aromatic hydrocarbonsA', 10, 60), item('5ACENISO12916:2024', 50, 60), item('3.2', 120, 60), item('%(m/m)', 200, 60), item('11', 300, 60),
    item('-95%v/v recovered at', 10, 90), item('346.1', 120, 90), item('°℃', 200, 90, 0.55), item('360', 300, 90),
  ]
  assert.deepEqual(extractPaddleRows([page], standards), {
    cetane: { value: '51.0', unit: 'რიცხვი' },
    polycyclic: { value: '3.2', unit: '% m/m' },
    distillation: { value: '346.1', unit: '°C' },
  })
})

test('extracts diesel readings when units are in labels and methods follow the result column', async () => {
  const item = (text, x, y) => ({ text, score: 0.99, poly: [[x, y], [x + 30, y], [x + 30, y + 16], [x, y + 16]] })
  const page = [
    item('PROPERTY', 10, 0), item('RESULT', 400, 0), item('METHOD', 500, 0),
    item('Density at15C,g/cm³', 10, 20), item('0.8279', 410, 20), item('ASTM D4052', 510, 20),
    item('Densityat 20C,g/cm³', 10, 50), item('0.8243', 410, 50), item('ASTM D4052', 510, 50),
    item('Sulfur Content,mg/kg', 10, 80), item('8.5', 410, 80), item('ASTM D5453', 510, 80),
    item('Distillation of Petroleum Products at Atmospheric Pressure', 10, 110),
    item('95%Recovered at, C', 10, 140), item('356.0', 410, 140), item('ASTM D86', 510, 140),
    item('Flash Point by PMCC,°C', 10, 170), item('75.0', 410, 170), item('ASTM D93', 510, 170),
    item('Water Content, mg/kg', 10, 200), item('32', 410, 200), item('ASTM D6304', 510, 200),
    item('Cetane Index(Procedure A), rating', 10, 230), item('58.5', 410, 230), item('ASTM D4737', 510, 230),
    item('*Polycyclic Aromatic Hydrocarbon$, %(m/m)', 10, 260), item('<1', 410, 260), item('EN12916', 510, 260),
    item('*Cetane Number,rating', 10, 290), item('54.5', 410, 290), item('ISO5165', 510, 290),
  ]
  const expected = {
    density: { value: '0.8279', unit: 'g/ml' },
    sulfur: { value: '8.5', unit: 'mg/kg' },
    distillation: { value: '356.0', unit: '°C' },
    flash: { value: '75.0', unit: '°C' },
    water: { value: '32', unit: 'mg/kg' },
    polycyclic: { value: '<1', unit: '% m/m' },
    cetane: { value: '54.5', unit: 'რიცხვი' },
  }
  assert.deepEqual(extractPaddleRows([page], dieselStandards), expected)
  assert.deepEqual(
    await completeQualityExtraction([], dieselStandards, async () => ({ ocrPages: [], paddlePages: [page] })),
    expected,
  )

})

test('extracts diesel results when the unit column precedes results and methods follow them', async () => {
  const item = (text, x, y) => ({ text, score: 0.99, poly: [[x, y], [x + 30, y], [x + 30, y + 16], [x, y + 16]] })
  const page = [
    item('Properties', 182, 626), item('Units', 805, 626), item('Results', 955, 627), item('Methods', 1194, 625),
    item('Density at 15degC', 170, 665), item('kg/m3', 799, 666), item('833.9', 967, 667), item('EN ISO 12185', 1171, 665),
    item('(*)95%(v/v)Recovered at degC', 135, 817), item('oC', 840, 815), item('359.2', 967, 814), item('EN ISO 3405', 1177, 816),
    item('(*) Flash point', 130, 852), item('oC', 837, 851), item('64.0', 976, 853), item('EN ISO 2719', 1177, 854),
    item('Sulphur content', 171, 895), item('mg/kg', 785, 890), item('8.0', 979, 891), item('EN ISO 20846', 1172, 890),
    item('(1) Cetane number', 130, 1151), item('-', 862, 1156), item('54.3', 973, 1148), item('EN ISO 5165', 1176, 1148),
    item('(*) Poly cyclic aromatic hydrocarbons', 134, 1444), item('%m/m', 797, 1448), item('3.2', 970, 1445), item('EN ISO 12916', 1175, 1447),
    item('(*) Water content', 133, 1113), item('mg/kg', 798, 1112), item('100', 981, 1113), item('EN ISO 12937', 1171, 1111),
  ]
  const expected = {
    cetane: { value: '54.3', unit: 'რიცხვი' },
    density: { value: '833.9', unit: 'kg/m³' },
    distillation: { value: '359.2', unit: '°C' },
    flash: { value: '64.0', unit: '°C' },
    sulfur: { value: '8.0', unit: 'mg/kg' },
    water: { value: '100', unit: 'mg/kg' },
    polycyclic: { value: '3.2', unit: '% m/m' },
  }
  assert.deepEqual(extractPaddleRows([page], dieselStandards), expected)
  assert.deepEqual(
    await completeQualityExtraction([], dieselStandards, async () => ({ ocrPages: [], paddlePages: [page] })),
    expected,
  )
})

test('accepts a low-confidence Celsius marker for diesel distillation', () => {
  const distillationStandards = dieselStandards.filter(({ id }) => id === 'distillation')
  const item = (text, x, y, score = 0.99) => ({
    text, score, poly: [[x, y], [x + 30, y], [x + 30, y + 16], [x, y + 16]],
  })
  const page = [
    item('Properties', 10, 0), item('Results', 400, 0), item('Units', 500, 0),
    item('Methods', 650, 0), item('Max', 700, 0),
    item('95% v/v recovered at', 10, 30), item('354.4', 410, 30), item('c', 510, 30, 0.36),
  ]
  assert.deepEqual(extractPaddleRows([page], distillationStandards), {
    distillation: { value: '354.4', unit: '°C' },
  })
})

test('extracts shifted diesel rows with a merged result and unit header', () => {
  const standards = dieselStandards.filter(({ id }) => ['polycyclic', 'distillation'].includes(id))
  const item = (text, x, y, score = 0.99) => ({
    text, score, poly: [[x, y], [x + 30, y], [x + 30, y + 16], [x, y + 16]],
  })
  const page = [
    item('Properties', 10, 0), item('Method', 120, 0), item('Result Unit', 250, 0),
    item('Min', 400, 0), item('Max', 450, 0),
    item('Polycyclic Aromatic Hydrocarbons (Procedure A)', 10, 30),
    item('EN12916', 120, 40), item('1.4', 260, 50), item('%(m/m)', 300, 50), item('11', 450, 50),
    item('95%Recovered at', 10, 80),
    item('ASTMD86', 120, 90), item('359.0', 260, 100), item('℃', 300, 100, 0.56), item('360', 450, 100),
  ]
  assert.deepEqual(extractPaddleRows([page], standards), {
    polycyclic: { value: '1.4', unit: '% m/m' },
    distillation: { value: '359.0', unit: '°C' },
  })
})

test('uses analysis methods to associate results when a scanned table is vertically misaligned', () => {
  const item = (text, x, y) => ({ text, score: 0.99, poly: [[x, y], [x + 30, y], [x + 30, y + 16], [x, y + 16]] })
  const report = (sulfur) => [
    item('PROPERTY', 10, 0), item('RESULT', 400, 0), item('METHOD', 500, 0),
    item('Density at 15 C, g/cm³', 10, 20), item('Density at 20 C, g/cm³', 10, 50),
    item('0.8316', 410, 50), item('ASTM D4052', 510, 50),
    item('Sulfur Content, mg/kg', 10, 80), item('0.8280', 410, 80), item('ASTM D4052', 510, 80),
    item('Distillation of Petroleum Products', 10, 110), item(sulfur, 410, 110), item('ASTM D5453', 510, 110),
    item('95% Recovered at, °C', 10, 140), item('ASTM D86', 510, 140),
    item('Flash Point by PMCC, °C', 10, 170), item('346.0', 410, 170),
    item('Water Content, mg/kg', 10, 200), item('72.0', 410, 200), item('ASTM D93', 510, 200),
    item('Cetane Index, rating', 10, 230), item('32', 410, 230), item('ASTM D6304', 510, 230),
    item('Polycyclic Aromatic Hydrocarbons, %(m/m)', 10, 260), item('55.3', 410, 260), item('ASTM D4737', 510, 260),
    item('Cetane Number, rating', 10, 290), item('1.7', 410, 290), item('EN 12916', 510, 290),
    item('54.0', 410, 320), item('ASTM D613', 510, 320),
  ]
  const expected = {
    density: { value: '0.8316', unit: 'g/ml' },
    sulfur: { value: '9.8', unit: 'mg/kg' },
    distillation: { value: '346.0', unit: '°C' },
    flash: { value: '72.0', unit: '°C' },
    water: { value: '32', unit: 'mg/kg' },
    polycyclic: { value: '1.7', unit: '% m/m' },
    cetane: { value: '54.0', unit: 'რიცხვი' },
  }
  assert.deepEqual(extractPaddleRows([report('9.8')], dieselStandards), expected)
  assert.deepEqual(extractPaddleRows([report('9.8'), report('9.8')], dieselStandards), expected)
  const consistentResults = Object.fromEntries(Object.entries(expected).filter(([id]) => id !== 'sulfur'))
  assert.deepEqual(extractPaddleRows([report('9.8'), report('10.2')], dieselStandards), consistentResults)
})

test('uses PaddleOCR cetane and density when Tesseract misreads the cetane digit', async () => {
  const standards = dieselStandards.filter(({ id }) => id === 'cetane' || id === 'density')
  const ocrItem = (text, x, line) => ({ text, x, width: 20, height: 15, line })
  const ocrPage = [
    ocrItem('RESULT', 100, 'header'), ocrItem('UNITS', 200, 'header'), ocrItem('MIN', 300, 'header'),
    ocrItem('Cetane number', 10, 'cetane'), ocrItem('510', 120, 'cetane'), ocrItem('51', 300, 'cetane'),
  ]
  const paddle = (text, x, y) => ({ text, score: 0.99, poly: [[x, y], [x + 30, y], [x + 30, y + 16], [x, y + 16]] })
  const paddlePage = [
    paddle('RESULT', 100, 0), paddle('UNITS', 200, 0), paddle('MIN', 300, 0),
    paddle('Density at 15°C', 10, 30), paddle('842.6', 120, 30), paddle('kg/m{', 200, 30), paddle('845', 300, 30),
    paddle('Cetane number', 10, 60), paddle('51.0', 120, 60), paddle('51', 300, 60),
  ]
  assert.deepEqual(extractOcrRows([ocrPage], standards), {})
  const result = await completeQualityExtraction([], standards, async () => ({ ocrPages: [ocrPage], paddlePages: [paddlePage] }))
  assert.deepEqual(result, {
    cetane: { value: '51.0', unit: 'რიცხვი' },
    density: { value: '842.6', unit: 'kg/m³' },
  })
})

test('PaddleOCR leaves uncertain results and unrecognized units empty', () => {
  const item = (text, x, y, score = 0.99) => ({ text, score, poly: [[x, y], [x + 30, y], [x + 30, y + 16], [x, y + 16]] })
  const page = [
    item('RESULT', 100, 0), item('UNITS', 200, 0), item('MAX', 300, 0),
    item('Sulphur', 10, 30), item('7.7', 120, 30, 0.2), item('ppm (m/m)', 200, 30), item('10', 300, 30),
    item('Water content', 10, 60), item('47', 120, 60), item('ppm', 200, 60),
    item('Cetane number', 10, 90), item('51.0', 120, 90), item('?', 200, 90, 0.4),
  ]
  assert.deepEqual(extractPaddleRows([page], dieselStandards), {})
})

test('skips OCR when all measurements have compatible text results', async () => {
  const standards = dieselStandards.filter(({ id }) => id === 'sulfur' || id === 'water')
  const item = (text, x, y) => ({ text, x, y })
  const page = [
    item('Result', 100, 0), item('Unit', 200, 0), item('Max', 300, 0),
    item('Sulphur', 10, 20), item('7.7', 120, 20), item('mg/kg', 200, 20),
    item('Water content', 10, 40), item('47', 120, 40), item('mg/kg', 200, 40),
  ]
  const result = await completeQualityExtraction([page], standards, () => { throw new Error('OCR should not run') })
  assert.deepEqual(result, { sulfur: { value: '7.7', unit: 'mg/kg' }, water: { value: '47', unit: 'mg/kg' } })
})

test('uses OCR for missing or incompatible results without replacing text results', async () => {
  const standards = dieselStandards.filter(({ id }) => id === 'sulfur' || id === 'water')
  const item = (text, x, y) => ({ text, x, y })
  const textPage = [
    item('Result', 100, 0), item('Unit', 200, 0), item('Max', 300, 0),
    item('Sulphur', 10, 20), item('7.7', 120, 20), item('mg/kg', 200, 20),
    item('Water content', 10, 40), item('47', 120, 40), item('mg/l', 200, 40),
  ]
  const paddle = (text, x, y) => ({ text, score: 0.99, poly: [[x, y], [x + 30, y], [x + 30, y + 16], [x, y + 16]] })
  const paddlePage = [
    paddle('Result', 100, 0), paddle('Unit', 200, 0), paddle('Max', 300, 0),
    paddle('Sulphur', 10, 30), paddle('8.8', 120, 30), paddle('mg/kg', 200, 30),
    paddle('Water content', 10, 60), paddle('46', 120, 60), paddle('mg/kg', 200, 60),
  ]
  let calls = 0
  const result = await completeQualityExtraction([textPage], standards, async () => {
    calls += 1
    return { ocrPages: [], paddlePages: [paddlePage] }
  })
  assert.equal(calls, 1)
  assert.deepEqual(result, { sulfur: { value: '7.7', unit: 'mg/kg' }, water: { value: '46', unit: 'mg/kg' } })
})

test('keeps matching OCR readings and leaves conflicting readings for manual review', async () => {
  const standards = dieselStandards.filter(({ id }) => id === 'water')
  const ocrItem = (text, x) => ({ text, x, width: 20, height: 15, line: '1' })
  const ocrPage = [ocrItem('Water', 10), ocrItem('content', 35), ocrItem('52', 120), ocrItem('mg/kg', 145)]
  const paddle = (text, x, y) => ({ text, score: 0.99, poly: [[x, y], [x + 30, y], [x + 30, y + 16], [x, y + 16]] })
  const paddlePage = (value) => [paddle('Result', 100, 0), paddle('Unit', 200, 0), paddle('Max', 300, 0), paddle('Water content', 10, 30), paddle(value, 120, 30), paddle('mg/kg', 200, 30)]
  const extract = (value) => completeQualityExtraction([], standards, async () => ({ ocrPages: [ocrPage], paddlePages: [paddlePage(value)] }))
  assert.deepEqual(await extract('52'), { water: { value: '52', unit: 'mg/kg' } })
  assert.deepEqual(await extract('53'), {})
})
