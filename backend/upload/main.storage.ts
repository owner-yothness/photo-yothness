import sharp from "sharp"

const configuredUrl = process.env.SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!configuredUrl || !serviceKey) {
    throw new Error("upload.storage_unavailable")
}

export default async function MakeAUploadOnStorageDataBase_Storage(storageKey: string, buffer: Buffer, contentType: string = "image/png") {
    const response = await fetch(`${configuredUrl}/storage/v1/object/imgs/${encodeURIComponent(storageKey)}`, {
        method: "POST",
        headers: {
            apikey: serviceKey!,
            Authorization: `Bearer ${serviceKey}`,
            "Content-Type": contentType,
            "x-upsert": "false",
            "cache-control": "3153600",
        },
        body: new Blob([Uint8Array.from(buffer)], { type: contentType }),
        redirect: "error",
    })

    if (!response.ok) {
        throw new Error("[SERVICE:UPLOAD:STORAGE:HTTP:ERROR]\n" + await response.text())
    }
}

export async function  MakeAUploadOnStorageDataBase_RemoveImage(storageKey: string) {
    const response = await fetch(`${configuredUrl}/storage/v1/object/imgs/${encodeURIComponent(storageKey)}`, {
        method: "DELETE",
        headers: {
            apikey: serviceKey!,
            Authorization: `Bearer ${serviceKey}`,
        },
        redirect: "error",
    })
    if (response.status === 404) return
    if (!response.ok) {
        throw new Error(`Supabase object removal returned HTTP ${response.status}`)
    }
}
