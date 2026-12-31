import { deflateRawSync } from 'node:zlib'

/** A zip as the SEC makes them. */
export function zip(files: Record<string, string>, stored = false): Buffer {
  const parts: Buffer[] = []; const directory: Buffer[] = []; let at = 0
  for (const [name, text] of Object.entries(files)) {
    const plain = Buffer.from(text, 'latin1'); const packed = stored ? plain : deflateRawSync(plain)
    const local = Buffer.alloc(30); local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(name.length, 26); local.writeUInt16LE(4, 28)
    const entry = Buffer.alloc(46); entry.writeUInt32LE(0x02014b50, 0); entry.writeUInt16LE(stored ? 0 : 8, 10)
    entry.writeUInt32LE(packed.length, 20); entry.writeUInt32LE(plain.length, 24); entry.writeUInt16LE(name.length, 28); entry.writeUInt32LE(at, 42)
    parts.push(local, Buffer.from(name, 'latin1'), Buffer.alloc(4), packed); directory.push(entry, Buffer.from(name, 'latin1'))
    at += 34 + name.length + packed.length
  }
  const size = directory.reduce((n, b) => n + b.length, 0)
  const end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt32LE(size, 12); end.writeUInt32LE(at, 16)
  return Buffer.concat([...parts, ...directory, end])
}
