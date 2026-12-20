import sharp from "sharp"
import { UploadError } from "./errors"

function getStorageConfig() {
    const configuredUrl = process.env.SUPABASE_URL
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
    if (!configuredUrl || !serviceKey) {
        throw new UploadError(503, "upload.storage_unavailable")
    }

    let baseUrl: URL
    try {
        baseUrl = new URL(configuredUrl)
    } catch {
        throw new UploadError(503, "upload.storage_unavailable")
    }
    if (
        (baseUrl.protocol !== "https:" && baseUrl.protocol !== "http:") ||
        baseUrl.username ||
        baseUrl.password ||
        baseUrl.search ||
        baseUrl.hash ||
        (baseUrl.protocol === "http:" &&
            baseUrl.hostname !== "localhost" &&
            baseUrl.hostname !== "127.0.0.1" &&
            baseUrl.hostname !== "[::1]")
    ) {
        throw new UploadError(503, "upload.storage_unavailable")
    }
    return { baseUrl: baseUrl.origin, serviceKey }
}

function objectUrl(storageKey: string) {
    const { baseUrl } = getStorageConfig()
    return `${baseUrl}/storage/v1/object/imgs/${encodeURIComponent(storageKey)}`
}

export async function storeImage(storageKey: string, buffer: Buffer, contentType: string) {
    const { serviceKey } = getStorageConfig()
    buffer = await sharp(buffer)
        .rotate()
        .resize({
            width: 6144,
            withoutEnlargement: true,
            fit: 'inside'
        })
        .jpeg({
            quality: 90,
            mozjpeg: true,
            chromaSubsampling: '4:4:4'
        })
        .toBuffer();
    try {
        const response = await fetch(objectUrl(storageKey), {
            method: "POST",
            headers: {
                apikey: serviceKey,
                Authorization: `Bearer ${serviceKey}`,
                "Content-Type": contentType,
                "x-upsert": "false",
                "cache-control": "3153600",
            },
            body: new Blob([Uint8Array.from(buffer)], { type: contentType }),
            redirect: "error",
        })
        if (!response.ok) {
            throw new UploadError(502, "upload.storage_failed")
        }
    } catch (error) {
        if (error instanceof UploadError) throw error
        console.error("Supabase image storage request failed", error)
        throw new UploadError(502, "upload.storage_unavailable")
    }
}

export async function removeImage(storageKey: string) {
    const { serviceKey } = getStorageConfig()
    const response = await fetch(objectUrl(storageKey), {
        method: "DELETE",
        headers: {
            apikey: serviceKey,
            Authorization: `Bearer ${serviceKey}`,
        },
        redirect: "error",
    })
    if (response.status === 404) return
    if (!response.ok) {
        throw new Error(`Supabase object removal returned HTTP ${response.status}`)
    }
}
