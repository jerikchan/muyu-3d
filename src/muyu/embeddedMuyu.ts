import bytes from 'virtual:muyu-glb'

export function embeddedMuyuBuffer(): ArrayBuffer {
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer
}
