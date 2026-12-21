import "../canvas.scss"
import "./editor.scss"
import { createElement } from "../../shared/scripts/utils/document/create"
import { fadeIn, slideOut } from "./animations"
import { STORY_HEIGHT, STORY_WIDTH } from "./config"
import { StoryEditor } from "./editor"
import { pickImageFile } from "./image"
import { createToolbar, uploadImage } from "./toolbar"
import type { CreateScreenData } from "../../../../backend/types/main"

let root: HTMLDivElement = null!
let editor: StoryEditor | null = null
let stage: HTMLDivElement = null!
let postPanel: HTMLElement = null!
let modeButtons: HTMLButtonElement[] = []

function setMode(mode: "post" | "story-post") {
    root.setAttribute("create-mode", mode)
    postPanel.hidden = mode !== "post"
    stage.hidden = mode !== "story-post"
    modeButtons.forEach((button, index) => {
        button.setAttribute("aria-pressed", String(mode === (index === 0 ? "post" : "story-post")))
    })
}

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
        root.textContent = "Dont su"
        return
    }

    const hint = createElement(
        "div",
        { className: "UICanvasHint", textContent: "?" },
        [],
        { click: () => pickImageFile((file) => editor!._loadFile(file)) }
    )
    stage = createElement("div", { className: "UICanvasStage" }, [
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

    const uploadStatus = createElement("span", { className: "UICreatePostStatus", role: "status" })
    postPanel = createElement("section", { className: "UICreatePostPanel", hidden: true }, [
        createElement("div", { className: "UICreatePostIcon", textContent: "add_photo_alternate" }),
        createElement("h1", { textContent: "Create a post" }),
        createElement("p", { textContent: "Upload an image at its original aspect ratio." }),
        createElement("button", { className: "UICreatePostButton", textContent: "Choose image" }, [], {
            click: () => pickImageFile((file) => uploadImage(file, file.name, "post", uploadStatus)),
        }),
        uploadStatus,
    ])
    modeButtons = ["Post", "Story post"].map((label, index) =>
        createElement("button", {
            type: "button",
            textContent: label,
        }, [], {
            click: () => setMode(index === 0 ? "post" : "story-post"),
        })
    )
    const modeToggle = createElement("div", {
        className: "UICreateModeToggle",
        role: "group",
        ariaLabel: "Create type",
    }, modeButtons)

    root.append(modeToggle, postPanel, stage)
    setMode("story-post")
}

export async function OpenCanvas(data: CreateScreenData | null = null) {
    if (!root) build()
    if (data?.[0].length || new URLSearchParams(location.search).has("r")) {
        setMode("story-post")
    }
    document.body.appendChild(root)
    await fadeIn(root)
    const hint = root.querySelector<HTMLDivElement>(".UICanvasHint")
    if (data?.[1]) {
        if (hint) {
            hint.textContent = data[1]
            hint.hidden = false
        }
        return
    }
    if (data?.[0].length) {
        if (hint) {
            hint.textContent = "..."
            hint.hidden = false
        }
        try {
            await editor!._loadPosts(data[0])
        } catch (error) {
            console.error("Failed to load selected posts into the canvas", error)
            if (hint) {
                hint.textContent = "?"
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
