
export async function loadImageBitmap(file: Blob, maxSize: number): Promise<ImageBitmap> {
    const opts: ImageBitmapOptions = { premultiplyAlpha: "none" }
    const bmp = await createImageBitmap(file, opts)

    const biggest = Math.max(bmp.width, bmp.height)
    if (biggest <= maxSize) return bmp

    const k = maxSize / biggest
    const resized = await createImageBitmap(bmp, {
        ...opts,
        resizeWidth: Math.round(bmp.width * k),
        resizeHeight: Math.round(bmp.height * k),
        resizeQuality: "high",
    })
    bmp.close()
    return resized
}

export async function loadImageBitmapFromUrl(url: string, maxSize: number) {
    const response = await fetch(url, { mode: "cors", credentials: "omit" })
    if (!response.ok) throw new Error(`Image request failed with status ${response.status}`)
    const blob = await response.blob()
    if (!blob.type.startsWith("image/")) throw new Error("Post URL did not return an image")
    return loadImageBitmap(blob, maxSize)
}

export function pickImageFile(onPick: (file: File) => void) {
    const input = document.createElement("input")
    input.type = "file"
    input.accept = "image/*"
    input.onchange = () => {
        const file = input.files?.[0]
        if (file) onPick(file)
    }
    input.click()
}
