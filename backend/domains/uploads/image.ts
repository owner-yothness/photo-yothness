import sharp, { type SharpOptions } from "sharp"
import { UploadError } from "./errors"

const MAX_IMAGE_PIXELS = 80_000_000

const IMAGE_TYPES: Record<string, string> = {
    jpeg: "image/jpeg",
    png: "image/png",
    webp: "image/webp",
    avif: "image/avif",
}

async function createContentId(buffer: Buffer, options: SharpOptions) {
    const { data, info } = await sharp(buffer, options)
        .rotate()
        .flatten({ background: "#ffffff" })
        .resize(9, 8, { fit: "fill" })
        .greyscale()
        .raw()
        .toBuffer({ resolveWithObject: true })

    if (info.channels !== 1 || data.length !== 72) {
        throw new UploadError(415, "upload.invalid_image")
    }

    let contentId = ""
    for (let y = 0; y < 8; y += 1) {
        for (let x = 0; x < 8; x += 1) {
            contentId += data[y * 9 + x] > data[y * 9 + x + 1] ? "1" : "0"
        }
    }
    return contentId
}

export async function inspectImage(buffer: Buffer) {
    try {
        const options = { limitInputPixels: MAX_IMAGE_PIXELS, animated: false }
        const metadata = await sharp(buffer, options).metadata()
        const contentType = metadata.format ? IMAGE_TYPES[metadata.format] : undefined
        if (
            !contentType ||
            !metadata.width ||
            !metadata.height ||
            metadata.width * metadata.height > MAX_IMAGE_PIXELS ||
            (metadata.pages || 1) > 1
        ) {
            throw new UploadError(415, "upload.invalid_image")
        }

        const { data, info } = await sharp(buffer, options)
            .resize(100, 100, { fit: "inside", withoutEnlargement: true })
            .removeAlpha()
            .toColourspace("srgb")
            .raw()
            .toBuffer({ resolveWithObject: true })

        if (info.channels !== 3 || data.length < 3) {
            throw new UploadError(415, "upload.invalid_image")
        }

        const contentId = await createContentId(buffer, options)
        const colors = new Map<number, number>()
        for (let index = 0; index < data.length; index += info.channels) {
            const red = Math.min(255, Math.round(data[index] / 16) * 16)
            const green = Math.min(255, Math.round(data[index + 1] / 16) * 16)
            const blue = Math.min(255, Math.round(data[index + 2] / 16) * 16)
            const color = (red << 16) | (green << 8) | blue
            colors.set(color, (colors.get(color) || 0) + 1)
        }

        let baseColor = 0
        let pixelCount = -1
        for (const [color, count] of colors) {
            if (count > pixelCount) {
                baseColor = color
                pixelCount = count
            }
        }

        return {
            aspect: metadata.width / metadata.height,
            baseColor,
            contentType,
            contentId,
        }
    } catch (error) {
        if (error instanceof UploadError) throw error
        throw new UploadError(415, "upload.invalid_image")
    }
}
