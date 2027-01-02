// Generate iOS launch PNGs from our existing app icon without another build dependency.
// The shipped icon-192.png is an 8-bit RGBA, non-interlaced PNG.
import { inflateSync, deflateSync } from 'node:zlib'
import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

const BACKGROUND = [245, 230, 200]
const PNG_SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])

// CSS device width, CSS device height, DPR. Include recent and common iPhone/iPad sizes.
// Both orientations are generated; unsupported future displays fall back to the HTML shell.
export const IOS_DISPLAYS = [
  [320, 568, 2], [375, 667, 2], [414, 736, 3], [375, 812, 3],
  [414, 896, 2], [414, 896, 3], [390, 844, 3], [393, 852, 3],
  [402, 874, 3], [428, 926, 3], [430, 932, 3], [440, 956, 3],
  [420, 912, 3], [744, 1133, 2], [768, 1024, 2], [810, 1080, 2],
  [820, 1180, 2], [834, 1112, 2], [834, 1194, 2], [1024, 1366, 2],
  [1032, 1376, 2],
]

function paeth(a, b, c) {
  const p = a + b - c
  const pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c)
  return pa <= pb && pa <= pc ? a : pb <= pc ? b : c
}

function decodeIcon(bytes) {
  if (!bytes.subarray(0, 8).equals(PNG_SIGNATURE)) throw new Error('Invalid PWA icon PNG')
  let width, height
  const chunks = []
  for (let offset = 8; offset + 12 <= bytes.length;) {
    const length = bytes.readUInt32BE(offset)
    const type = bytes.toString('ascii', offset + 4, offset + 8)
    const data = bytes.subarray(offset + 8, offset + 8 + length)
    if (type === 'IHDR') {
      width = data.readUInt32BE(0)
      height = data.readUInt32BE(4)
      if (data[8] !== 8 || data[9] !== 6 || data[12] !== 0) {
        throw new Error('Expected an 8-bit non-interlaced RGBA app icon')
      }
    } else if (type === 'IDAT') chunks.push(data)
    offset += length + 12
  }
  if (!width || !height) throw new Error('Missing icon dimensions')
  const raw = inflateSync(Buffer.concat(chunks))
  const stride = width * 4
  const pixels = Buffer.alloc(stride * height)
  for (let y = 0; y < height; y++) {
    const row = y * stride
    const start = y * (stride + 1)
    const filter = raw[start]
    if (filter > 4) throw new Error('Unsupported PNG scanline filter')
    for (let x = 0; x < stride; x++) {
      const left = x >= 4 ? pixels[row + x - 4] : 0
      const up = y ? pixels[row + x - stride] : 0
      const corner = y && x >= 4 ? pixels[row + x - stride - 4] : 0
      const prediction = [0, left, up, (left + up) >> 1, paeth(left, up, corner)][filter]
      pixels[row + x] = (raw[start + 1 + x] + prediction) & 255
    }
  }
  return { width, height, pixels }
}

const crcTable = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})
function chunk(name, data) {
  const type = Buffer.from(name)
  const result = Buffer.alloc(data.length + 12)
  result.writeUInt32BE(data.length, 0)
  type.copy(result, 4)
  data.copy(result, 8)
  let crc = 0xffffffff
  for (const byte of result.subarray(4, -4)) crc = crcTable[(crc ^ byte) & 255] ^ (crc >>> 8)
  result.writeUInt32BE((crc ^ 0xffffffff) >>> 0, result.length - 4)
  return result
}

function renderSplash(icon, width, height, dpr) {
  const stride = width * 3 + 1
  const raw = Buffer.allocUnsafe(stride * height)
  const pattern = Buffer.from(BACKGROUND)
  const blank = Buffer.allocUnsafe(stride)
  blank[0] = 0 // PNG filter type: None
  blank.fill(pattern, 1)
  for (let y = 0; y < height; y++) blank.copy(raw, y * stride)
  const size = Math.round(96 * dpr)
  const left = Math.floor((width - size) / 2)
  const top = Math.floor((height - size) / 2)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const sx = Math.min(icon.width - 1, Math.floor(x * icon.width / size))
      const sy = Math.min(icon.height - 1, Math.floor(y * icon.height / size))
      const source = (sy * icon.width + sx) * 4
      // Feather the icon background into the existing brand color at its outer edge.
      const edge = Math.min(1, Math.min(x, y, size - 1 - x, size - 1 - y) / (size * 0.07))
      const alpha = (icon.pixels[source + 3] / 255) * edge
      const target = (top + y) * stride + 1 + (left + x) * 3
      for (let c = 0; c < 3; c++) {
        raw[target + c] = Math.round(icon.pixels[source + c] * alpha + BACKGROUND[c] * (1 - alpha))
      }
    }
  }
  const header = Buffer.alloc(13)
  header.writeUInt32BE(width, 0)
  header.writeUInt32BE(height, 4)
  header[8] = 8
  header[9] = 2 // RGB
  return Buffer.concat([PNG_SIGNATURE, chunk('IHDR', header), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))])
}

export async function generateSplashImages(dist, displays = IOS_DISPLAYS) {
  const bytes = await readFile(join(dist, 'icon-192.png'))
  const icon = decodeIcon(bytes)
  const version = createHash('sha256').update(bytes).update(Buffer.from(BACKGROUND)).update(await readFile(new URL(import.meta.url))).digest('hex').slice(0, 10)
  const directory = 'pwa-splash/' + version
  await mkdir(join(dist, directory), { recursive: true })
  const links = []
  for (const [w, h, dpr] of displays) {
    for (const orientation of ['portrait', 'landscape']) {
      const width = (orientation === 'portrait' ? w : h) * dpr
      const height = (orientation === 'portrait' ? h : w) * dpr
      const name = width + 'x' + height + '.png'
      await writeFile(join(dist, directory, name), renderSplash(icon, width, height, dpr))
      const media = 'screen and (device-width: ' + w + 'px) and (device-height: ' + h + 'px) and (-webkit-device-pixel-ratio: ' + dpr + ') and (orientation: ' + orientation + ')'
      links.push('<link rel="apple-touch-startup-image" media="' + media + '" href="/' + directory + '/' + name + '" />')
    }
  }
  return links
}
