import "../canvas.scss"
import "./editor.scss"
import { createElement } from "../../shared/scripts/utils/document/create"
import { fadeIn, slideOut } from "./animations"
import { STORY_HEIGHT, STORY_WIDTH } from "./config"
import { StoryEditor } from "./editor"
import { pickImageFile } from "./image"
import { createToolbar } from "./toolbar"
import type { CreateScreenData } from "../../../../backend/types"

let root: HTMLDivElement = null!
let editor: StoryEditor | null = null

function build() {
    const canvas = createElement(
        "canvas",
        { className: "UICanvas", width: STORY_WIDTH, height: STORY_HEIGHT },
        [],
        {
            dragover: (e) => e.preventDefault(),
            dragenter: () => root.classList.add("drop"),
            dragleave: () => root.classList.remove("drop"),
            drop: (e) => {
                e.preventDefault()
                root.classList.remove("drop")
                const file = (e as DragEvent).dataTransfer?.files?.[0]
                if (file) editor?._loadFile(file)
            },
        }
    ) as HTMLCanvasElement
    const textCanvas = createElement(
        "canvas",
        { className: "UICanvasText", width: STORY_WIDTH, height: STORY_HEIGHT }
    ) as HTMLCanvasElement
    const activeTextCanvas = createElement(
        "canvas",
        { className: "UICanvasTextActive", width: STORY_WIDTH, height: STORY_HEIGHT }
    ) as HTMLCanvasElement

    root = createElement("div", { className: "UICanvasContent" }, []) as HTMLDivElement

    try {
        editor = new StoryEditor(canvas, textCanvas, activeTextCanvas)
    } catch (err) {
        console.error(err)
        root.textContent = "Your browser does not support WebGL2: the editor will not work."
        return
    }

    const hint = createElement(
        "div",
        { className: "UICanvasHint", textContent: "Drag an image or click to open" },
        [],
        { click: () => pickImageFile((file) => editor!._loadFile(file)) }
    )
    const stage = createElement("div", { className: "UICanvasStage" }, [
        canvas,
        textCanvas,
        activeTextCanvas,
        hint,
    ])

    editor._subscribe((state, hasImage) => {
        hint.hidden = hasImage
        stage.toggleAttribute("editing-mode", state.selectedTextId !== null)
    })

    stage.append(...createToolbar(editor))
    root.appendChild(stage)
}

export async function OpenCanvas(data: CreateScreenData | null = null) {
    if (!root) build()
    document.body.appendChild(root)
    await fadeIn(root)
    const hint = root.querySelector<HTMLDivElement>(".UICanvasHint")
    if (data?.error) {
        if (hint) {
            hint.textContent = data.error
            hint.hidden = false
        }
        return
    }
    if (data?.posts.length) {
        if (hint) {
            hint.textContent = "Loading selected posts..."
            hint.hidden = false
        }
        try {
            await editor!._loadPosts(data.posts)
        } catch (error) {
            console.error("Failed to load selected posts into the canvas", error)
            if (hint) {
                hint.textContent = "Could not load the selected posts. Try again later."
                hint.hidden = false
            }
        }
    }
}

export async function closeCaseOpen() {
    if (!root?.parentElement) return
    await slideOut(root)
    root.parentElement?.removeChild(root)
}
