import { embedStoryExif, type StoryExifMetadata } from "./metadata"

export async function exportCanvas(
    canvas: HTMLCanvasElement,
    type: "image/png" | "image/jpeg" = "image/png",
    name = "story",
    metadata?: StoryExifMetadata | null
) {
    let blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, type, 0.95))
    if (!blob) throw new Error("Unable to create the exported image")
    if (metadata) blob = await embedStoryExif(blob, metadata)

    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `${name}.${type === "image/png" ? "png" : "jpg"}`
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
}
