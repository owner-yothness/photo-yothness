import { UploadError } from "./errors"

const SIGHTENGINE_MODELS = "nudity-2.1,weapon,gore-2.0,offensive"
const SIGHTENGINE_SCORE_THRESHOLD = 0.5

function getSafetyTimeout() {
    const configured = Number(process.env.IMAGE_SAFETY_TIMEOUT_MS || 10_000)
    if (!Number.isSafeInteger(configured) || configured < 1_000 || configured > 30_000) {
        throw new UploadError(503, "upload.safety_unavailable")
    }
    return configured
}

function getSafetyEndpoint() {
    const configuredUrl =
        process.env.IMAGE_SAFETY_URL || "https://api.sightengine.com/1.0/check.json"
    let endpoint: URL
    try {
        endpoint = new URL(configuredUrl)
    } catch {
        throw new UploadError(503, "upload.safety_unavailable")
    }
    if (
        endpoint.protocol !== "https:" ||
        endpoint.username ||
        endpoint.password ||
        endpoint.search ||
        endpoint.hash
    ) {
        throw new UploadError(503, "upload.safety_unavailable")
    }
    return endpoint
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value)
}

function inspectScores(value: unknown, ignoredKeys: string[] = []): {
    count: number
    unsafe: boolean
} {
    if (!isRecord(value)) return { count: 0, unsafe: false }
    let count = 0
    let unsafe = false
    for (const [key, score] of Object.entries(value)) {
        if (ignoredKeys.includes(key)) continue
        if (typeof score === "number") {
            if (!Number.isFinite(score) || score < 0 || score > 1) {
                throw new Error("Classifier returned an invalid score")
            }
            count += 1
            unsafe ||= score >= SIGHTENGINE_SCORE_THRESHOLD
        } else if (isRecord(score)) {
            const nested = inspectScores(score, ignoredKeys)
            count += nested.count
            unsafe ||= nested.unsafe
        }
    }
    return { count, unsafe }
}

export async function assertFamilySafe(buffer: Buffer, contentType: string) {
    const apiUser = process.env.SIGHTENGINE_API_USER
    const apiSecret = process.env.SIGHTENGINE_API_SECRET
    if (!apiUser || !apiSecret) {
        throw new UploadError(503, "upload.safety_unavailable")
    }

    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), getSafetyTimeout())
    try {
        const form = new FormData()
        form.append("media", new Blob([Uint8Array.from(buffer)], { type: contentType }), "image")
        form.append("models", SIGHTENGINE_MODELS)
        form.append("api_user", apiUser)
        form.append("api_secret", apiSecret)

        const response = await fetch(getSafetyEndpoint(), {
            method: "POST",
            body: form,
            redirect: "error",
            signal: controller.signal,
        })
        if (!response.ok) {
            throw new Error(`Sightengine returned HTTP ${response.status}`)
        }

        const result: unknown = await response.json()
        if (!isRecord(result) || result.status !== "success") {
            throw new Error("Sightengine returned an invalid response")
        }

        const requiredModels = ["nudity", "weapon", "gore", "offensive"]
        if (!requiredModels.every((model) => isRecord(result[model]))) {
            throw new Error("Sightengine response is missing moderation results")
        }

        const modelScores = [
            inspectScores(result.nudity, ["none", "context"]),
            inspectScores(result.weapon),
            inspectScores(result.gore, ["type"]),
            inspectScores(result.offensive),
        ]
        if (modelScores.some(({ count }) => count === 0)) {
            throw new Error("Sightengine response is missing moderation scores")
        }
        if (modelScores.some(({ unsafe }) => unsafe)) {
            throw new UploadError(422, "upload.safety_rejected")
        }
    } catch (error) {
        if (error instanceof UploadError) throw error
        console.error("Image safety review failed", error)
        throw new UploadError(503, "upload.safety_unavailable")
    } finally {
        clearTimeout(timeout)
    }
}
