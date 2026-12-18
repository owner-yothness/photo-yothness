import type { CreateScreenPost } from "../../../../backend/types"
import { getStorySize, STORY_HEIGHT, STORY_WIDTH } from "./config"
import { exportCanvas } from "./export"
import { StoryRenderer } from "./renderer"
import { loadImageBitmap, loadImageBitmapFromUrl } from "./image"
import {
    DEFAULT_STATE,
    DEFAULT_STATE_2,
    type EditorState,
    type ImageLayer,
    type TextLayer,
} from "./state"
import { createElement } from "../../shared/scripts/utils/document/create"
import { embedStoryExif, type StoryExifMetadata } from "./metadata"

type Listener = (state: EditorState, hasImage: boolean, focusText: boolean) => void

function canvasFont(layer: TextLayer) {
    const genericFonts = ["serif", "sans-serif", "monospace", "system-ui"]
    const family = genericFonts.indexOf(layer.fontFamily) !== -1
        ? layer.fontFamily
        : `"${layer.fontFamily}"`
    return `${layer.kind === "link" ? "600 " : ""}${layer.fontSize}px ${family}`
}

function textLayout(context: CanvasRenderingContext2D, layer: TextLayer) {
    context.font = canvasFont(layer)
    const lines = layer.kind === "link"
        ? [layer.text, layer.url ?? ""]
        : layer.text.split("\n")
    const lineHeight = layer.fontSize * 1.2
    const width = Math.max(0, ...lines.map((line) => context.measureText(line).width))
    const paddingX = layer.kind === "link" ? 22 : 12
    const paddingY = layer.kind === "link" ? 14 : 8
    return {
        lines,
        lineHeight,
        width,
        height: lineHeight * lines.length,
        paddingX,
        paddingY,
    }
}

function gridColumns(count: number) {
    if (count <= 2) return 1
    if (count <= 6) return 2
    return 3
}

function gridCell(index: number, count: number, width: number, height: number) {
    const columns = gridColumns(count)
    const rows = Math.ceil(count / columns)
    const row = Math.floor(index / columns)
    const column = index % columns
    const itemsInLastRow = count % columns || columns
    const centeredColumn = row === rows - 1 && itemsInLastRow < columns
        ? column + (columns - itemsInLastRow) / 2
        : column
    return {
        x: centeredColumn * width / columns,
        y: row * height / rows,
        width: width / columns,
        height: height / rows,
        columns,
    }
}

function postLabel(post: CreateScreenPost, maxLength: number) {
    const name = post.authorName || "Yothness creator"
    const handle = post.authorHandle ? ` · @${post.authorHandle}` : ""
    const label = `${name}${handle}`
    return label.length > maxLength ? `${label.slice(0, maxLength - 1)}…` : label
}

export class StoryEditor {
    readonly _state: EditorState = { ...DEFAULT_STATE }
    private _renderer: StoryRenderer
    private _textContext: CanvasRenderingContext2D
    private _activeTextContext: CanvasRenderingContext2D
    private _listeners = new Set<Listener>()
    private _raf = 0
    private _dragging = false
    private _draggingTextId: number | null = null
    private _draggingImageId: number | null = null
    private _textDragStartX = 0
    private _textDragStartY = 0
    private _textMoved = false
    private _nextTextId = 0
    private _exportMetadata: StoryExifMetadata | null = null

    constructor(
        readonly _canvas: HTMLCanvasElement,
        private _textCanvas: HTMLCanvasElement,
        private _activeTextCanvas: HTMLCanvasElement
    ) {
        this._renderer = new StoryRenderer(_canvas)
        const context = _textCanvas.getContext("2d")
        const activeContext = _activeTextCanvas.getContext("2d")
        if (!context || !activeContext) throw new Error("2D canvas is not supported")
        this._textContext = context
        this._activeTextContext = activeContext
        this._bindPointer()
        this._requestRender()
    }

    _subscribe(fn: Listener) {
        this._listeners.add(fn)
        fn(this._state, this._renderer.hasImage, false)
        return () => this._listeners.delete(fn)
    }

    async _loadFile(file: File) {
        if (!file.type.startsWith("image/")) return false
        try {
            const bmp = await loadImageBitmap(file, this._renderer._maxTextureSize)
            this._setImageBitmap(bmp)
            bmp.close()
            this._exportMetadata = null
            this.changed()
            return true
        } catch (err) {
            console.error("Failed to load image", err)
            return false
        }
    }

    async _loadPosts(posts: CreateScreenPost[]) {
        if (!posts.length) throw new Error("No posts were selected")
        const bitmaps: ImageBitmap[] = []
        let gridBitmap: ImageBitmap | null = null
        try {
            for (const post of posts) {
                bitmaps.push(await loadImageBitmapFromUrl(post.imageSrc, this._renderer._maxTextureSize))
            }

            const bitmap = posts.length === 1
                ? bitmaps[0]
                : (gridBitmap = await this._createPostGrid(bitmaps))
            this._state.imageLayers.forEach((image) => image.bitmap.close())
            this._state.imageLayers = []
            this._state.texts = []
            this._state.selectedTextId = null
            this._state.selectedImageId = null
            const preset = posts.length === 1 ? DEFAULT_STATE : DEFAULT_STATE_2
            Object.assign(this._state, {
                zoom: preset.zoom,
                offsetX: preset.offsetX,
                offsetY: preset.offsetY,
                radius: preset.radius,
                blur: preset.blur,
                shadow: preset.shadow,
                dim: preset.dim,
                cover: preset.cover,
            })
            try {
                this._setImageBitmap(bitmap)
            } finally {
                if (gridBitmap) {
                    gridBitmap.close()
                    gridBitmap = null
                }
            }

            const columns = gridColumns(posts.length)
            this._state.texts = posts.map((post, index): TextLayer => {
                const cell = gridCell(index, posts.length, this._width, this._height)
                const fontSize = posts.length === 1 ? 30 : columns === 2 ? 18 : 13
                const maxLength = posts.length === 1 ? 52 : columns === 2 ? 24 : 16
                const id = ++this._nextTextId
                return {
                    id,
                    kind: "link",
                    text: postLabel(post, maxLength),
                    url: post.postHref,
                    fontFamily: "Arial",
                    fontSize,
                    color: "#222222",
                    x: cell.x + cell.width / 2,
                    y: cell.y + cell.height - (posts.length === 1 ? 100 : 48),
                }
            })
            this._exportMetadata = {
                description: posts.length === 1
                    ? posts[0].description || `Photo by ${posts[0].authorName}`
                    : `Grid composed from ${posts.length} Yothness posts`,
                artist: [...new Set(posts.map((post) =>
                    post.authorHandle ? `@${post.authorHandle}` : post.authorName
                ))].join(", "),
                comment: [
                    "Sources:",
                    ...posts.map((post) =>
                        `${new URL(post.postHref, location.origin).href} | ${new URL(post.authorProfileHref, location.origin).href}`
                    ),
                    "",
                    ...posts.map((post) => [
                        post.authorName,
                        post.authorHandle ? `@${post.authorHandle}` : "",
                        post.description.slice(0, 100),
                        `Posted: ${post.createdAt}`,
                    ].filter(Boolean).join("\n")),
                ].join("\n"),
            }
            this.changed()
        } finally {
            gridBitmap?.close()
            bitmaps.forEach((bitmap) => bitmap.close())
        }
    }

    _update(patch: Partial<EditorState>, focusText = false) {
        Object.assign(this._state, patch)
        if (patch.blur !== undefined) this._renderer._setBlur(this._state.blur)
        this.changed(focusText)
    }

    _resetView() {
        this._update({
            zoom: this._state.cover ? DEFAULT_STATE_2.zoom : DEFAULT_STATE.zoom,
            offsetX: 0,
            offsetY: 0,
        })
    }

    _togglePreset() {
        const preset = this._state.cover ? DEFAULT_STATE : DEFAULT_STATE_2
        this._update({
            zoom: preset.zoom,
            offsetX: preset.offsetX,
            offsetY: preset.offsetY,
            radius: preset.radius,
            blur: preset.blur,
            shadow: preset.shadow,
            dim: preset.dim,
            cover: preset.cover,
        })
    }

    async _addImage(file: File) {
        if (!file.type.startsWith("image/")) return false
        try {
            const bitmap = await loadImageBitmap(file, this._renderer._maxTextureSize)
            const scale = Math.min(
                (this._width * 0.45) / bitmap.width,
                (this._height * 0.45) / bitmap.height
            )
            const width = bitmap.width * scale
            const height = bitmap.height * scale
            const index = this._state.imageLayers.length % 5
            const id = this._state.imageLayers.reduce(
                (maximum, image) => Math.max(maximum, image.id),
                0
            ) + 1
            this._update({
                imageLayers: [
                    ...this._state.imageLayers,
                    {
                        id,
                        bitmap,
                        x: this._width / 2 + (index - 2) * 32,
                        y: this._height / 2 + (index - 2) * 32,
                        width,
                        height,
                    },
                ],
                selectedImageId: id,
                selectedTextId: null,
            })
            return true
        } catch (err) {
            console.error("Failed to load overlay image", err)
            return false
        }
    }

    _addText() {
        const id = ++this._nextTextId
        const slot = this._state.texts.length % 25
        const column = slot % 5
        const row = Math.floor(slot / 5)
        this._update({
            texts: [
                ...this._state.texts,
                {
                    id,
                    kind: "text",
                    text: "Enter Text",
                    fontFamily: "Arial",
                    fontSize: 72,
                    color: "#ffffff",
                    x: this._width / 2 + (column - 2) * 180,
                    y: this._height / 2 + (row - 2) * 210,
                },
            ],
            selectedTextId: id,
            selectedImageId: null,
        }, true)
    }

    _addLink() {
        const id = ++this._nextTextId
        const slot = this._state.texts.length % 25
        const column = slot % 5
        const row = Math.floor(slot / 5)
        this._update({
            texts: [
                ...this._state.texts,
                {
                    id,
                    kind: "link",
                    text: "Open link",
                    url: "https://instagram.com",
                    fontFamily: "Arial",
                    fontSize: 32,
                    color: "#222222",
                    x: this._width / 2 + (column - 2) * 180,
                    y: this._height / 2 + (row - 2) * 210,
                },
            ],
            selectedTextId: id,
            selectedImageId: null,
        }, true)
    }

    _selectText(id: number | null) {
        this._update({ selectedTextId: id, selectedImageId: null }, true)
    }

    _updateSelectedText(patch: Partial<Omit<TextLayer, "id">>) {
        const selectedTextId = this._state.selectedTextId
        if (selectedTextId === null) return
        this._update({
            texts: this._state.texts.map((text) =>
                text.id === selectedTextId ? { ...text, ...patch } : text
            ),
        })
    }

    removeSelectedText() {
        const selectedTextId = this._state.selectedTextId
        if (selectedTextId === null) return
        this._update({
            texts: this._state.texts.filter((text) => text.id !== selectedTextId),
            selectedTextId: null,
        })
    }

    removeSelectedImage() {
        const selectedImageId = this._state.selectedImageId
        if (selectedImageId === null) return
        const selected = this._state.imageLayers.find((image) => image.id === selectedImageId)
        selected?.bitmap.close()
        this._update({
            imageLayers: this._state.imageLayers.filter((image) => image.id !== selectedImageId),
            selectedImageId: null,
        })
    }

    async _export(type: "image/png" | "image/jpeg" = "image/png") {
        try {
            await exportCanvas(this._createCompositeCanvas(), type, "story", this._exportMetadata)
        } finally {
            this._renderText(true)
        }
    }

    async _share() {
        try {
            const blob = await this._createImageBlob()

            const file = new File([blob], "story.png", { type: "image/png" })
            const shareData: ShareData = {
                files: [file],
                title: "Story image",
                text: "Shared from Yothness Photo",
            }
            if (
                typeof navigator.share === "function" &&
                typeof navigator.canShare === "function" &&
                navigator.canShare(shareData)
            ) {
                try {
                    await navigator.share(shareData)
                } catch (err) {
                    if (err instanceof DOMException && err.name === "AbortError") return
                    throw err
                }
            } else {
                await exportCanvas(
                    this._createCompositeCanvas(),
                    "image/png",
                    "story",
                    this._exportMetadata
                )
            }
        } finally {
            this._renderText(true)
        }
    }

    async _createImageBlob(type: "image/png" | "image/jpeg" = "image/png") {
        try {
            const output = this._createCompositeCanvas()
            const blob = await new Promise<Blob | null>((resolve) =>
                output.toBlob(resolve, type, 0.95)
            )
            if (!blob) throw new Error("Unable to create the story image")
            return this._exportMetadata
                ? await embedStoryExif(blob, this._exportMetadata)
                : blob
        } finally {
            this._renderText(true)
        }
    }

    dispose() {
        cancelAnimationFrame(this._raf)
        this._listeners.clear()
        this._state.imageLayers.forEach((image) => image.bitmap.close())
        this._renderer._dispose()
    }

    private _createCompositeCanvas() {
        this._renderer._render(this._state)
        this._renderText(false)
        const output = createElement("canvas")
        output.width = this._width
        output.height = this._height
        const context = output.getContext("2d")
        if (!context) throw new Error("2D canvas is not supported")
        context.drawImage(this._canvas, 0, 0)
        context.drawImage(this._textCanvas, 0, 0)
        return output
    }

    private _setImageBitmap(bitmap: ImageBitmap) {
        const previousWidth = this._width
        const previousHeight = this._height
        const { width, height } = getStorySize(bitmap.width, bitmap.height)
        this._renderer._setCanvasSize(width, height)
        this._textCanvas.width = width
        this._textCanvas.height = height
        this._activeTextCanvas.width = width
        this._activeTextCanvas.height = height
        this._state.texts = this._state.texts.map((text) => ({
            ...text,
            x: (text.x * width) / previousWidth,
            y: (text.y * height) / previousHeight,
        }))
        this._state.imageLayers = this._state.imageLayers.map((image) => ({
            ...image,
            x: (image.x * width) / previousWidth,
            y: (image.y * height) / previousHeight,
            width: (image.width * width) / previousWidth,
            height: (image.height * height) / previousHeight,
        }))
        this._renderer._setImage(bitmap)
        this._state.zoom = this._state.cover ? DEFAULT_STATE_2.zoom : DEFAULT_STATE.zoom
        this._state.offsetX = 0
        this._state.offsetY = 0
    }

    private async _createPostGrid(images: ImageBitmap[]) {
        const { width, height } = getStorySize(STORY_WIDTH, STORY_HEIGHT)
        const grid = createElement("canvas")
        grid.width = width
        grid.height = height
        const context = grid.getContext("2d")
        if (!context) throw new Error("2D canvas is not supported")
        context.fillStyle = "#111111"
        context.fillRect(0, 0, width, height)

        const gutter = 8
        images.forEach((image, index) => {
            const cell = gridCell(index, images.length, width, height)
            const x = cell.x + gutter / 2
            const y = cell.y + gutter / 2
            const tileWidth = cell.width - gutter
            const tileHeight = cell.height - gutter
            const scale = Math.max(tileWidth / image.width, tileHeight / image.height)
            const sourceWidth = tileWidth / scale
            const sourceHeight = tileHeight / scale
            const sourceX = (image.width - sourceWidth) / 2
            const sourceY = (image.height - sourceHeight) / 2
            context.drawImage(
                image,
                sourceX,
                sourceY,
                sourceWidth,
                sourceHeight,
                x,
                y,
                tileWidth,
                tileHeight
            )
        })
        return createImageBitmap(grid)
    }

    private changed(focusText = false) {
        this._listeners.forEach((fn) =>
            fn(this._state, this._renderer.hasImage, focusText)
        )
        this._requestRender()
    }

    private _requestRender() {
        if (this._raf) return
        this._raf = requestAnimationFrame(() => {
            this._raf = 0
            this._renderer._render(this._state)
            this._renderText(true)
        })
    }

    private _renderText(showSelection: boolean) {
        this._textContext.clearRect(0, 0, this._width, this._height)
        this._activeTextContext.clearRect(0, 0, this._width, this._height)

        for (const image of this._state.imageLayers) {
            const left = image.x - image.width / 2
            const top = image.y - image.height / 2
            this._textContext.drawImage(image.bitmap, left, top, image.width, image.height)
            if (showSelection && image.id === this._state.selectedImageId) {
                this._textContext.save()
                this._textContext.strokeStyle = "#56a8ff"
                this._textContext.lineWidth = 3
                this._textContext.setLineDash([10, 8])
                this._textContext.strokeRect(left, top, image.width, image.height)
                this._textContext.restore()
            }
        }

        for (const layer of this._state.texts) {
            const activeLayer = showSelection && layer.id === this._state.selectedTextId
            this._drawTextLayer(
                activeLayer ? this._activeTextContext : this._textContext,
                layer
            )
        }
    }

    private _drawTextLayer(context: CanvasRenderingContext2D, layer: TextLayer) {
        const layout = textLayout(context, layer)
        context.textAlign = "center"
        context.textBaseline = "middle"
        if (layer.kind === "link") {
            const boxWidth = layout.width + layout.paddingX * 2
            const boxHeight = layout.height + layout.paddingY * 2
            context.save()
            context.shadowColor = "rgba(0, 0, 0, 0.18)"
            context.shadowBlur = 12
            context.shadowOffsetY = 3
            context.fillStyle = "#ffffff"
            context.beginPath()
            context.roundRect(
                layer.x - boxWidth / 2,
                layer.y - boxHeight / 2,
                boxWidth,
                boxHeight,
                boxHeight / 2
            )
            context.fill()
            context.restore()
            context.fillStyle = layer.color
            layout.lines.forEach((line, index) =>
                context.fillText(
                    line,
                    layer.x,
                    layer.y + (index - (layout.lines.length - 1) / 2) * layout.lineHeight
                )
            )
        } else {
            context.fillStyle = layer.color
            const firstLineY = layer.y - (layout.height - layout.lineHeight) / 2
            layout.lines.forEach((line, index) =>
                context.fillText(line, layer.x, firstLineY + index * layout.lineHeight)
            )
        }
    }

    private _bindPointer() {
        const c = this._canvas

        c.addEventListener("pointerdown", (e) => {
            const rect = c.getBoundingClientRect()
            const x = ((e.clientX - rect.left) / rect.width) * this._width
            const y = ((e.clientY - rect.top) / rect.height) * this._height
            const selected = this._textAt(x, y)

            if (selected) {
                this._draggingTextId = selected.id
                this._textDragStartX = e.clientX
                this._textDragStartY = e.clientY
                this._textMoved = false
                c.setPointerCapture(e.pointerId)
                return
            }

            const selectedImage = this._imageAt(x, y)
            if (selectedImage) {
                this._draggingImageId = selectedImage.id
                this._textDragStartX = e.clientX
                this._textDragStartY = e.clientY
                this._textMoved = false
                this._update({ selectedImageId: selectedImage.id, selectedTextId: null })
                c.setPointerCapture(e.pointerId)
                return
            }

            if (
                this._state.selectedTextId !== null ||
                this._state.selectedImageId !== null
            ) {
                this._update({ selectedTextId: null, selectedImageId: null })
            }
            if (!this._renderer.hasImage) return
            this._dragging = true
            c.setPointerCapture(e.pointerId)
        })
        c.addEventListener("pointermove", (e) => {
            if (this._draggingImageId !== null) {
                if (!this._textMoved) {
                    const deltaX = e.clientX - this._textDragStartX
                    const deltaY = e.clientY - this._textDragStartY
                    if (Math.abs(deltaX) <= 3 && Math.abs(deltaY) <= 3) return
                    this._textMoved = true
                }
                const rect = c.getBoundingClientRect()
                const imageId = this._draggingImageId
                this._update({
                    imageLayers: this._state.imageLayers.map((image) =>
                        image.id === imageId
                            ? {
                                  ...image,
                                  x: image.x + (e.movementX * this._width) / rect.width,
                                  y: image.y + (e.movementY * this._height) / rect.height,
                              }
                            : image
                    ),
                })
                return
            }
            if (this._draggingTextId !== null) {
                if (!this._textMoved) {
                    const deltaX = e.clientX - this._textDragStartX
                    const deltaY = e.clientY - this._textDragStartY
                    if (Math.abs(deltaX) <= 3 && Math.abs(deltaY) <= 3) return
                    this._textMoved = true
                    if (
                        this._state.selectedTextId !== null ||
                        this._state.selectedImageId !== null
                    ) {
                        this._update({ selectedTextId: null, selectedImageId: null })
                    }
                }
                const rect = c.getBoundingClientRect()
                const textId = this._draggingTextId
                const text = this._state.texts.find((item) => item.id === textId)
                if (!text) return
                this._update({
                    texts: this._state.texts.map((item) =>
                        item.id === textId
                            ? {
                                  ...item,
                                  x: item.x + (e.movementX * this._width) / rect.width,
                                  y: item.y + (e.movementY * this._height) / rect.height,
                              }
                            : item
                    ),
                })
                return
            }
            if (!this._dragging) return
            const rect = c.getBoundingClientRect()
            this._update({
                offsetX: this._state.offsetX + (e.movementX * this._width) / rect.width,
                offsetY: this._state.offsetY + (e.movementY * this._height) / rect.height,
            })
        })
        const stop = () => {
            this._dragging = false
            this._draggingTextId = null
            this._draggingImageId = null
            this._textMoved = false
        }
        c.addEventListener("pointerup", () => {
            if (this._draggingTextId !== null && !this._textMoved) {
                this._update({
                    selectedTextId: this._draggingTextId,
                    selectedImageId: null,
                }, true)
            }
            stop()
        })
        c.addEventListener("pointercancel", () => {
            stop()
        })

        c.addEventListener(
            "wheel",
            (e) => {
                if (this._state.selectedImageId !== null) {
                    e.preventDefault()
                    const factor = Math.exp(-(e.deltaY * (e.ctrlKey ? 0.1 : 1)) * 0.0015)
                    this._update({
                        imageLayers: this._state.imageLayers.map((image) => {
                            if (image.id !== this._state.selectedImageId) return image
                            const maxWidth = Math.min(
                                this._width * 1.5,
                                (this._height * 1.5 * image.width) / image.height
                            )
                            const width = Math.max(
                                24,
                                Math.min(maxWidth, image.width * factor)
                            )
                            const scale = width / image.width
                            return {
                                ...image,
                                width,
                                height: image.height * scale,
                            }
                        }),
                    })
                    return
                }
                if (!this._renderer.hasImage) return
                e.preventDefault()
                const zoom = this._state.zoom * (Math.exp(-(e.deltaY * (e.ctrlKey ? .1 : 1)) * 0.0015))
                this._update({ zoom: Math.min(4, Math.max(0.2, zoom)) })
            },
            { passive: false }
        )
    }

    private _textAt(x: number, y: number) {
        for (let i = this._state.texts.length - 1; i >= 0; i--) {
            const layer = this._state.texts[i]
            const layout = textLayout(this._textContext, layer)
            if (
                x >= layer.x - layout.width / 2 - layout.paddingX &&
                x <= layer.x + layout.width / 2 + layout.paddingX &&
                y >= layer.y - layout.height / 2 - layout.paddingY &&
                y <= layer.y + layout.height / 2 + layout.paddingY
            ) {
                return layer
            }
        }
        return null
    }

    private _imageAt(x: number, y: number): ImageLayer | null {
        for (let i = this._state.imageLayers.length - 1; i >= 0; i--) {
            const image = this._state.imageLayers[i]
            if (
                x >= image.x - image.width / 2 &&
                x <= image.x + image.width / 2 &&
                y >= image.y - image.height / 2 &&
                y <= image.y + image.height / 2
            ) {
                return image
            }
        }
        return null
    }

    private get _width() {
        return this._canvas.width
    }

    private get _height() {
        return this._canvas.height
    }
}
