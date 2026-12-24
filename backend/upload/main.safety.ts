

const TIME_OUT = Number(process.env.IMAGE_SAFETY_TIMEOUT_MS || 10_000);
const MODELS = "nudity-2.1,weapon,gore-2.0,offensive"
const SCORE_THRESHOLD = 0.5
const OFF = true;


export interface SightengineResponse {
    status: "success" | "failure";

    request: {
        id: string;
        timestamp: number;
        operations: number;
    };
    weapon?: {
        classes: {
            firearm?: number;
            firearm_gesture?: number;
            firearm_toy?: number;
            knife?: number;
        };
    };
    offensive?: {
        prob?: number;
        classes?: {
            offensive?: number;
            "not-offensive"?: number;
        };
    };

    media?: {
        id: string;
        uri: string;
    };

    nudity?: {
        sexual_activity?: number;
        sexual_display?: number;
        erotica?: number;
        very_suggestive?: number;
        suggestive?: number;
        mildly_suggestive?: number;
        none?: number;
    };

    gore?: {
        prob: number;
    };

    error?: {
        type: string;
        code: number;
        message: string;
    };
}


export default async function isFamilySafe(file: File) {
    if (OFF) return;
    const apiUser = process.env.SIGHTENGINE_API_USER;
    const apiSecret = process.env.SIGHTENGINE_API_SECRET;

    if (!apiUser || !apiSecret) {
        throw new Error(`[SERVICE/UPLOAD/FAMILY_SAFE/MISSING_ACCESS_KEYS]`)
    }

    const form = new FormData()

    form.append("media", file, "image")
    form.append("models", MODELS)
    form.append("api_user", apiUser)
    form.append("api_secret", apiSecret)

    const res = await fetch("https://api.sightengine.com/1.0/check.json", {
        signal: AbortSignal.timeout(TIME_OUT),
        method: "POST",
        body: form,
        redirect: "error"
    })

    if (!res.ok) {
        throw new Error(`[SERVICE/UPLOAD/FAMILY_SAFE]: ${res.status}`)
    }

    const json: SightengineResponse = await res.json() || {};

    if (json.error || json.status !== "success") {
        throw new Error(`[SERVICE/UPLOAD/FAMILY_SAFE/ERR_API]: ${res.status}`)
    }


    if (
        json.nudity
    ) {
        if ((json.nudity.sexual_activity || 0) > SCORE_THRESHOLD) {
            return { error: "sexual_activity" }
        }
        if ((json.nudity.sexual_display || 0) > SCORE_THRESHOLD) {
            return { error: "sexual_display" }
        }
        if ((json.nudity.erotica || 0) > SCORE_THRESHOLD) {
            return { error: "erotica" }
        }
        if ((json.nudity.very_suggestive || 0) > SCORE_THRESHOLD) {
            return { error: "very_suggestive" }
        }
        if ((json.nudity.mildly_suggestive || 0) > SCORE_THRESHOLD) {
            return { error: "mildly_suggestive" }
        }
    } else if ((json.gore?.prob || 0) > SCORE_THRESHOLD) {
        return { error: "gore" }
    } else if (json.weapon?.classes && (json.weapon.classes.firearm || 0) > SCORE_THRESHOLD) {
        return { error: "firearm" }
    } else if (json.offensive && (json.offensive.prob || 0) > SCORE_THRESHOLD) {
        return { error: "offensive_content" }
    }



    return {}
}