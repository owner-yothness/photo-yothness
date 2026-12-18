import { UploadError } from "./errors"

function getSafetyTimeout() {
    const configured = Number(process.env.IMAGE_SAFETY_TIMEOUT_MS || 10_000)
    if (!Number.isSafeInteger(configured) || configured < 1_000 || configured > 30_000) {
        throw new UploadError(503, "Image safety review is unavailable.")
    }
    return configured
}

export async function assertFamilySafe(buffer: Buffer, contentType: string) {
    const configuredUrl = process.env.IMAGE_SAFETY_URL
    if (!configuredUrl) {
        throw new UploadError(503, "Image safety review is not configured.")
    }

    let endpoint: URL
    try {
        endpoint = new URL(configuredUrl)
    } catch {
        throw new UploadError(503, "Image safety review is unavailable.")
    }
    if (
        (endpoint.protocol !== "https:" && endpoint.protocol !== "http:") ||
        endpoint.username ||
        endpoint.password ||
        endpoint.hash ||
        (endpoint.protocol === "http:" &&
            endpoint.hostname !== "localhost" &&
            endpoint.hostname !== "127.0.0.1" &&
            endpoint.hostname !== "[::1]")
    ) {
        throw new UploadError(503, "Image safety review is unavailable.")
    }

    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), getSafetyTimeout())
    try {
        const response = await fetch(endpoint, {
            method: "POST",
            headers: { "Content-Type": contentType },
            body: new Blob([Uint8Array.from(buffer)], { type: contentType }),
            redirect: "error",
            signal: controller.signal,
        })
        if (!response.ok) {
            throw new Error(`Classifier returned HTTP ${response.status}`)
        }

        const result: unknown = await response.json()
        if (
            typeof result !== "object" ||
            result === null ||
            !("safe" in result) ||
            typeof result.safe !== "boolean"
        ) {
            throw new Error("Classifier returned an invalid response")
        }
        if (!result.safe) {
            throw new UploadError(422, "This image did not pass the safety review.")
        }
    } catch (error) {
        if (error instanceof UploadError) throw error
        console.error("Image safety review failed", error)
        throw new UploadError(503, "Image safety review is unavailable.")
    } finally {
        clearTimeout(timeout)
    }
}
