
export const STORY_WIDTH = 1080
export const STORY_HEIGHT = 1920
export const STORY_RATIO = 0.5625

export const BLUR_SCALE = 0.25

export function getStorySize(imageWidth: number, imageHeight: number) {
    const height = Math.max(imageWidth * STORY_RATIO, imageHeight)
    return {
        width: Math.round(height * STORY_RATIO),
        height: Math.round(height),
    }
}
