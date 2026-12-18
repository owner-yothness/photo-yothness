export interface EditorState {
    zoom: number
    offsetX: number
    offsetY: number
    radius: number
    blur: number
    shadow: number
    dim: number
    cover: boolean
    texts: TextLayer[]
    selectedTextId: number | null
    imageLayers: ImageLayer[]
    selectedImageId: number | null
}

export interface ImageLayer {
    id: number
    bitmap: ImageBitmap
    x: number
    y: number
    width: number
    height: number
}

export interface TextLayer {
    id: number
    kind: "text" | "link"
    text: string
    url?: string
    fontFamily: string
    fontSize: number
    color: string
    x: number
    y: number
}

export const DEFAULT_STATE: Readonly<EditorState> = {
    zoom: 0.9,
    offsetX: 0,
    offsetY: 0,
    radius: 24,
    blur: 4,
    shadow: 40,
    dim: 0.8,
    cover: false,
    texts: [],
    selectedTextId: null,
    imageLayers: [],
    selectedImageId: null,
}
export const DEFAULT_STATE_2: Readonly<EditorState> = {
    zoom: 1,
    offsetX: 0,
    offsetY: 0,
    radius: 0,
    blur: 0,
    shadow: 0,
    dim: 0,
    cover: true,
    texts: [],
    selectedTextId: null,
    imageLayers: [],
    selectedImageId: null,
}
