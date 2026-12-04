/**
 * Demo dataset. Replace this module to change the console's content.
 * All coordinates are fictional and anonymised.
 */

export const anomalies = [
  {
    id: 'A1',
    type: 'Suspected seepage',
    confidence: 'HIGH',
    description: 'A cool zone that holds its temperature across both flights and matches a visible damp path in the daylight frame.',
    delta: '−2.8 °C',
    stable: '09:40 + 22:15',
    area: '84 m²',
    shape: 'Area-like',
    lng: 112.39052,
    lat: 30.27413
  },
  {
    id: 'A2',
    type: 'Possible seasonal moisture',
    confidence: 'MEDIUM',
    description: 'A mild cold patch present only in the night flight — likely retained surface moisture rather than active leakage.',
    delta: '−1.3 °C',
    stable: '22:15 only',
    area: '31 m²',
    shape: 'Irregular',
    lng: 112.39114,
    lat: 30.27348
  },
  {
    id: 'A3',
    type: 'Environmental feature',
    confidence: 'LOW',
    description: 'Small temperature variation overlapping dense vegetation in the visible-light frame. Likely not a defect.',
    delta: '−0.6 °C',
    stable: '09:40 only',
    area: '12 m²',
    shape: 'Scattered',
    lng: 112.39208,
    lat: 30.27482
  }
];

export const sampleReport = [
  { h: 'Summary', t: 'One high-confidence seepage candidate and two lower-confidence features across two survey flights (09:40 and 22:15).' },
  {
    h: 'Findings',
    ul: [
      '<strong>Zone A1</strong> — persistent cool anomaly, 2.8 °C below reservoir baseline, stable across both flights. Area-like and aligned with a visible damp path. Recommend ground verification.',
      '<strong>Zone A2</strong> — 1.3 °C delta, night flight only. More consistent with seasonal moisture than active leakage.',
      '<strong>Zone A3</strong> — 0.6 °C delta overlapping dense vegetation. Classified as environmental noise.'
    ]
  },
  {
    h: 'Recommended actions',
    ol: [
      'Dispatch a field team to A1 first.',
      'Repeat the survey at the same coordinates after rainfall.',
      'Suppress A3-type alerts using the visible-light mask.'
    ]
  },
  { p: 'Confidence: moderate. Findings are advisory and require confirmation by a qualified engineer.' }
];
