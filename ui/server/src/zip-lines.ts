import { createReadStream } from 'node:fs'
import fs from 'node:fs/promises'
import path from 'node:path'
import { createInflateRaw } from 'node:zlib'

// The lines of a text file inside a zip, one after the other, so a file of half a gigabyte never sits in memory. Only
// what the data sets we read need: plain and deflated entries, no encryption, nothing over 4 GB.

interface Entry { name: string; method: number; packed: number; size: number; at: number }

/** South Korea's files, and the names of the files in the zip, are in the older Korean encoding. A tab, a line end and a
 *  digit are the same single byte in it, so a line can be cut first and turned into letters after. */
const korean = new TextDecoder('euc-kr')
export const fromKorean = (bytes: string): string => korean.decode(Buffer.from(bytes, 'latin1'))
const letters = new TextDecoder('utf-8', { fatal: true })
const named = (bytes: Buffer): string => { try { return letters.decode(bytes) } catch { return korean.decode(bytes) } }

async function entries(file: string): Promise<Entry[]> {
  const handle = await fs.open(file, 'r')
  try {
    const { size } = await handle.stat()
    const read = async (at: number, length: number) => { const b = Buffer.alloc(length); const { bytesRead } = await handle.read(b, 0, length, at); return b.subarray(0, bytesRead) }
    const tail = await read(Math.max(0, size - 65_557), Math.min(size, 65_557))
    const end = tail.lastIndexOf(Buffer.from([0x50, 0x4b, 5, 6]))
    if (end < 0 || end + 22 > tail.length) throw new Error('Not a whole zip file.')
    const directory = await read(tail.readUInt32LE(end + 16), tail.readUInt32LE(end + 12))
    const found: Entry[] = []
    for (let p = 0; p + 46 <= directory.length && directory.readUInt32LE(p) === 0x02014b50;) {
      const [name, extra, comment] = [28, 30, 32].map((o) => directory.readUInt16LE(p + o))
      const [packed, full, at] = [20, 24, 42].map((o) => directory.readUInt32LE(p + o))
      if (directory.readUInt16LE(p + 8) & 1 || [packed, full, at].includes(0xffffffff)) throw new Error('A zip file of an unexpected kind.')
      const local = await read(at, 30)
      if (local.length < 30 || local.readUInt32LE(0) !== 0x04034b50) throw new Error('A damaged zip file.')
      found.push({ name: named(directory.subarray(p + 46, p + 46 + name)), method: directory.readUInt16LE(p + 10), packed, size: full, at: at + 30 + local.readUInt16LE(26) + local.readUInt16LE(28) })
      p += 46 + name + extra + comment
    }
    return found
  } finally { await handle.close() }
}

/** The bare names of the files in the zip. */
export const zipNames = async (file: string): Promise<string[]> => (await entries(file)).map((e) => path.posix.basename(e.name))

/** Every line of the one file in the zip that `wanted` names, by its bare name. `check` runs between pieces and may throw. */
export async function zipLines(file: string, wanted: RegExp | string, line: (text: string) => void, check: () => void = () => {}): Promise<void> {
  const entry = (await entries(file)).find((e) => { const name = path.posix.basename(e.name); return typeof wanted === 'string' ? name === wanted : wanted.test(name) })
  if (!entry) throw new Error('The zip file does not hold the expected file.')
  if (entry.method !== 0 && entry.method !== 8) throw new Error('A zip file of an unexpected kind.')
  if (!entry.packed) return
  const packed = createReadStream(file, { start: entry.at, end: entry.at + entry.packed - 1 })
  const plain = entry.method === 8 ? packed.pipe(createInflateRaw()) : packed
  packed.on('error', (error) => plain.destroy(error))
  let rest = ''; let bytes = 0
  try {
    for await (const chunk of plain as AsyncIterable<Buffer>) {
      check()
      if ((bytes += chunk.length) > entry.size) throw new Error('A damaged zip file.')
      // Every column that is used is plain ASCII, and one byte is one letter here, so no letter is cut in two.
      const lines = (rest + chunk.toString('latin1')).split('\n')
      rest = lines.pop()!
      for (const text of lines) line(text.endsWith('\r') ? text.slice(0, -1) : text)
    }
  } finally { packed.destroy() }
  if (bytes !== entry.size) throw new Error('A damaged zip file.')
  if (rest) line(rest)
}

/** The same for a table: the first line names the columns, and each row comes as the wanted ones, in the order asked. */
export async function zipTable(file: string, wanted: RegExp, separator: string, columns: string[], row: (...values: string[]) => void, check?: () => void): Promise<void> {
  let places: number[] | null = null
  let last = 0
  await zipLines(file, wanted, (text) => {
    const cells = text.split(separator)
    if (places) { if (cells.length > last) row(...places.map((i) => cells[i])); return }
    const names = cells.map((name) => name.replace(/^\u00ef\u00bb\u00bf/, '').trim().toUpperCase()) // a file can open with a byte-order mark
    places = columns.map((name) => names.indexOf(name))
    if (places.includes(-1)) throw new Error('The columns of the SEC file have changed.')
    last = Math.max(...places)
  }, check)
}
