export interface StoryExifMetadata {
    description: string
    artist: string
    comment: string
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
    const buffer = new ArrayBuffer(bytes.length)
    new Uint8Array(buffer).set(bytes)
    return buffer
}

function concatBytes(...parts: Uint8Array[]): Uint8Array {
    const result = new Uint8Array(parts.reduce((size, part) => size + part.length, 0))
    let offset = 0
    for (const part of parts) {
        result.set(part, offset)
        offset += part.length
    }
    return result
}

function ascii(value: string) {
    const safe = value.replace(/\0/g, "").replace(/[^\x20-\x7e]/g, "?")
    const bytes = new TextEncoder().encode(safe + "\0")
    if (bytes.length > 4) return bytes
    const padded = new Uint8Array(5)
    padded.set(bytes)
    return padded
}

function unicode(value: string) {
    const bytes = new Uint8Array(value.length * 2)
    for (let index = 0; index < value.length; index++) {
        const code = value.charCodeAt(index)
        bytes[index * 2] = code >> 8
        bytes[index * 2 + 1] = code & 0xff
    }
    return bytes
}

function makeExifTiff(metadata: StoryExifMetadata) {
    const description = ascii(metadata.description.slice(0, 512))
    const artist = ascii(metadata.artist.slice(0, 256))
    const software = ascii("Yothness Photo")
    const comment = concatBytes(
        new TextEncoder().encode("UNICODE\0"),
        unicode(metadata.comment.slice(0, 2048))
    )
    const exifIfdOffset = 8 + 2 + 4 * 12 + 4
    const exifIfdSize = 2 + 12 + 4
    let valueOffset = exifIfdOffset + exifIfdSize
    const values = [description, software, artist]
    const offsets = values.map((value) => {
        if (valueOffset % 2) valueOffset++
        const offset = valueOffset
        valueOffset += value.length
        return offset
    })
    if (valueOffset % 2) valueOffset++
    const commentOffset = valueOffset
    valueOffset += comment.length

    const tiff = new Uint8Array(valueOffset)
    const view = new DataView(tiff.buffer)
    tiff.set([0x49, 0x49, 0x2a, 0x00, 0x08, 0x00, 0x00, 0x00])
    view.setUint16(8, 4, true)

    const entries = [
        { tag: 0x010e, value: description, offset: offsets[0] },
        { tag: 0x0131, value: software, offset: offsets[1] },
        { tag: 0x013b, value: artist, offset: offsets[2] },
    ]
    entries.forEach((entry, index) => {
        const start = 10 + index * 12
        view.setUint16(start, entry.tag, true)
        view.setUint16(start + 2, 2, true)
        view.setUint32(start + 4, entry.value.length, true)
        view.setUint32(start + 8, entry.offset, true)
        tiff.set(entry.value, entry.offset)
    })

    const exifPointerStart = 10 + 3 * 12
    view.setUint16(exifPointerStart, 0x8769, true)
    view.setUint16(exifPointerStart + 2, 4, true)
    view.setUint32(exifPointerStart + 4, 1, true)
    view.setUint32(exifPointerStart + 8, exifIfdOffset, true)
    view.setUint32(10 + 4 * 12, 0, true)

    view.setUint16(exifIfdOffset, 1, true)
    const commentEntry = exifIfdOffset + 2
    view.setUint16(commentEntry, 0x9286, true)
    view.setUint16(commentEntry + 2, 7, true)
    view.setUint32(commentEntry + 4, comment.length, true)
    view.setUint32(commentEntry + 8, commentOffset, true)
    view.setUint32(commentEntry + 12, 0, true)
    tiff.set(comment, commentOffset)
    return tiff
}

function readUint32(bytes: Uint8Array, offset: number) {
    return new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(offset)
}

function writeUint32(value: number) {
    const bytes = new Uint8Array(4)
    new DataView(bytes.buffer).setUint32(0, value)
    return bytes
}

function crc32(bytes: Uint8Array) {
    let crc = 0xffffffff
    for (const byte of bytes) {
        crc ^= byte
        for (let bit = 0; bit < 8; bit++) {
            crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0)
        }
    }
    return (crc ^ 0xffffffff) >>> 0
}

function pngExifChunk(tiff: Uint8Array) {
    const type = new TextEncoder().encode("eXIf")
    const data = concatBytes(type, tiff)
    return concatBytes(writeUint32(tiff.length), data, writeUint32(crc32(data)))
}

export async function embedStoryExif(blob: Blob, metadata: StoryExifMetadata) {
    if (blob.type !== "image/jpeg" && blob.type !== "image/png") return blob
    const tiff = makeExifTiff(metadata)
    const bytes = new Uint8Array(await blob.arrayBuffer())

    if (blob.type === "image/jpeg") {
        if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return blob
        const payload = concatBytes(new TextEncoder().encode("Exif\0\0"), tiff)
        const segmentLength = payload.length + 2
        if (segmentLength > 0xffff) throw new Error("EXIF metadata is too large")
        const segment = concatBytes(
            new Uint8Array([0xff, 0xe1]),
            new Uint8Array([(segmentLength >> 8) & 0xff, segmentLength & 0xff]),
            payload
        )
        return new Blob([
            toArrayBuffer(concatBytes(bytes.subarray(0, 2), segment, bytes.subarray(2))),
        ], { type: blob.type })
    }

    if (
        bytes.length < 20 ||
        bytes[0] !== 0x89 ||
        bytes[1] !== 0x50 ||
        bytes[2] !== 0x4e ||
        bytes[3] !== 0x47
    ) {
        return blob
    }

    let offset = 8
    while (offset + 12 <= bytes.length) {
        const chunkLength = readUint32(bytes, offset)
        const chunkType = new TextDecoder().decode(bytes.subarray(offset + 4, offset + 8))
        if (chunkType === "IDAT") {
            const chunk = pngExifChunk(tiff)
            return new Blob([
                toArrayBuffer(concatBytes(bytes.subarray(0, offset), chunk, bytes.subarray(offset))),
            ], { type: blob.type })
        }
        offset += chunkLength + 12
    }
    return blob
}
