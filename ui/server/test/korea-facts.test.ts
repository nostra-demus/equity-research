import assert from 'node:assert/strict'
import { KOREA } from '../src/korea-companies'

const isin = (code: string) => KOREA.find((c) => c.code === code)?.isin
assert.deepEqual(['005930', '000660', '005380', '035420'].map(isin), ['KR7005930003', 'KR7000660001', 'KR7005380001', 'KR7035420009'], 'the number of a share follows from its code')
assert.equal(isin('950160'), undefined, 'a company from abroad has a number of its own country')
assert.equal(new Set(KOREA.map((c) => c.code)).size, KOREA.length)
