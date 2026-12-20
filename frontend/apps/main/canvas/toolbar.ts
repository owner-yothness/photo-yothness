import { createElement } from "../../shared/scripts/utils/document/create"
import type { StoryEditor } from "./editor"
import { pickImageFile } from "./image"
import type { EditorState } from "./state"
import { app, CreateRequest } from "../conf"

const FONTS = [
    "Arial",
    "Arial Black",
    "Book Antiqua",
    "Century Gothic",
    "Comic Sans MS",
    "Consolas",
    "Courier New",
    "Franklin Gothic Medium",
    "Georgia",
    "Garamond",
    "Impact",
    "Lucida Console",
    "Lucida Sans Unicode",
    "MS Gothic",
    "Palatino Linotype",
    "Segoe UI",
    "Tahoma",
    "Times New Roman",
    "Trebuchet MS",
    "Verdana",
    "serif",
    "sans-serif",
    "monospace",
]

interface Field {
    key: keyof EditorState
    label: string
    min: number
    max: number
    step: number
}

const FIELDS: Field[] = [
    { key: "zoom", label: "Zoom", min: 0.2, max: 3, step: 0.01 },
    { key: "radius", label: "Radius", min: 0, max: 200, step: 1 },
    { key: "blur", label: "Blur", min: 0, max: 8, step: 1 },
    { key: "shadow", label: "Shadow", min: 0, max: 120, step: 1 },
    { key: "dim", label: "Background dim", min: 0, max: 1.2, step: 0.01 },
]

function button(text: string, onClick: (() => void), icon?: string) {
    return createElement("button", { className: "UIToolbarButton" }, [
        createElement("i", { textContent: icon }),
        document.createTextNode(text),
    ], {
        click: onClick,
    })
}

interface UploadReply {
    ok: boolean
    error?: string
    href?: string
}

function isUploadReply(value: unknown): value is UploadReply {
    return typeof value === "object" && value !== null && "ok" in value && typeof value.ok === "boolean"
}

let uploadInProgress = false

function sendImage(image: Blob, filename: string, kind: string, status: HTMLElement) {
    status.textContent = `Uploading ${kind}`
    const formData = new FormData()
    formData.append("image", image, filename)

    const endpoint = new URL("/_/Run/Upload", location.origin)
    endpoint.searchParams.set("authuser", new URLSearchParams(location.search).get("au") || "0")
    endpoint.searchParams.set("hl", app[0])
    const request = CreateRequest(endpoint.href, {}, "json")
    request._send(formData, (response) => {
        if (!isUploadReply(response) || !response.ok) {
            console.error(`${kind} upload failed`, response)
            uploadInProgress = false
            status.textContent = isUploadReply(response)
                ? response.error || `${kind} upload failed`
                : `${kind} upload failed`
            return
        }
        if (!response.href || !/^\/post\/[A-Za-z0-9_-]+$/.test(response.href)) {
            console.error(`${kind} upload returned an invalid post link`)
            uploadInProgress = false
            status.textContent = "Upload succeeded, but the post link was invalid"
            return
        }
        status.textContent = "Upload complete. Opening post"
        location.assign(response.href)
    })
}

export function uploadImage(image: Blob, filename: string, kind: string, status: HTMLElement) {
    if (uploadInProgress) return
    uploadInProgress = true
    sendImage(image, filename, kind, status)
}

function uploadStoryImage(editor: StoryEditor, status: HTMLElement) {
    if (uploadInProgress) return
    uploadInProgress = true
    status.textContent = "Preparing story image"
    void editor._createImageBlob().then((blob) => {
        sendImage(blob, "story.png", "story", status)
    }).catch((error) => {
        console.error("Failed to prepare story image upload", error)
        uploadInProgress = false
        status.textContent = "Could not prepare story image"
    })
}

export function createToolbar(editor: StoryEditor) {

    const inputs = new Map<keyof EditorState, HTMLInputElement>()

    const fields = FIELDS.map((f) => {
        const input = createElement(
            "input",
            { type: "range", min: String(f.min), max: String(f.max), step: String(f.step) },
            [],
            {
                input: (_e: Event, T: HTMLInputElement) =>
                    editor._update({ [f.key]: Number(T.value) }),
            }
        ) as HTMLInputElement
        inputs.set(f.key, input)
        return createElement("label", { className: "UIToolbarField" }, [
            createElement("span", { textContent: f.label }, []),
            input,
        ])
    })

    const textInput = createElement(
        "textarea",
        { placeholder: "Type your story text", className: "UIToolbarTextInput" },
        [],
        { input: (_e: Event, target: HTMLTextAreaElement) => editor._updateSelectedText({ text: target.value }) }
    ) as HTMLTextAreaElement
    const layerSelect = createElement(
        "select",
        { className: "UIToolbarSelect" },
        [createElement("option", { value: "", textContent: "Select a text layer" }, [])],
        {
            change: (_e: Event, target: HTMLSelectElement) =>
                editor._selectText(target.value ? Number(target.value) : null),
        }
    ) as HTMLSelectElement
    const linkInput = createElement(
        "input",
        { type: "url", placeholder: "https://your-link.com", className: "UIToolbarTextInput" },
        [],
        { input: (_e: Event, target: HTMLInputElement) => editor._updateSelectedText({ url: target.value }) }
    ) as HTMLInputElement
    const fontSelect = createElement(
        "select",
        { className: "UIToolbarSelect" },
        FONTS.map((font) => createElement("option", { value: font, textContent: font }, [])),
        { change: (_e: Event, target: HTMLSelectElement) => editor._updateSelectedText({ fontFamily: target.value }) }
    ) as HTMLSelectElement
    const fontSize = createElement(
        "input",
        { type: "range", min: "24", max: "240", step: "1" },
        [],
        { input: (_e: Event, target: HTMLInputElement) => editor._updateSelectedText({ fontSize: Number(target.value) }) }
    ) as HTMLInputElement
    const textColor = createElement(
        "input",
        { type: "color" },
        [],
        { input: (_e: Event, target: HTMLInputElement) => editor._updateSelectedText({ color: target.value }) }
    ) as HTMLInputElement
    const presets = [
        { label: "Classic", font: "Arial" },
        { label: "Modern", font: "Arial Black" },
        { label: "Typewriter", font: "Courier New" },
        { label: "Elegant", font: "Georgia" },
    ]
    const presetButtons = presets.map(({ label, font }) => ({
        font,
        element: createElement("button", { className: "UICanvasFontPreset" }, [
            createElement("span", { textContent: "Aa" }, []),
            createElement("small", { textContent: label }, []),
        ], {
            click: () => editor._updateSelectedText({ fontFamily: font }),
        }),
    }))
    const linkField = createElement("label", { className: "UICanvasTextField" }, [
        createElement("span", { textContent: "Link URL" }, []),
        linkInput,
    ])
    const textControls = createElement("div", { className: "UICanvasTextControls" }, [
        createElement("header", { className: "UICanvasTextTopBar" }, [
            button("Cancel", () => editor._selectText(null), "close"),
            createElement("strong", { textContent: "Edit text" }, []),
            button("Done", () => editor._selectText(null), "check"),
        ]),
        createElement("section", { className: "UICanvasTextPanel" }, [
            createElement("div", { className: "UICanvasFontPresets" }, presetButtons.map(({ element }) => element)),
            createElement("label", { className: "UICanvasTextField" }, [
                createElement("span", { textContent: "Text" }, []),
                textInput,
            ]),
            linkField,
            createElement("div", { className: "UICanvasTextOptions" }, [
                createElement("label", { className: "UICanvasTextField" }, [
                    createElement("span", { textContent: "Font" }, []),
                    fontSelect,
                ]),
                createElement("label", { className: "UICanvasTextField" }, [
                    createElement("span", { textContent: "Size" }, []),
                    fontSize,
                ])
            ]),
            createElement("div", { className: "UICanvasTextBottomRow" }, [
                createElement("label", { className: "UICanvasTextField" }, [
                    createElement("span", { textContent: "Layer" }, []),
                    layerSelect,
                ]),
                createElement("label", { className: "UICanvasTextField UICanvasColorField" }, [
                    createElement("span", { textContent: "Color" }, []),
                    textColor,
                ]),
                button("Delete", () => editor.removeSelectedText(), "delete"),
            ]),
        ]),
    ], {
        click: (event: Event, target: HTMLDivElement) => {
            if (event.target === target) editor._selectText(null)
        },
    })

    const actions = [
        button("Canvas Open", () => pickImageFile((file) => editor._loadFile(file))),
        button("Center image", () => editor._resetView()),
        button("Add text", () => editor._addText()),
        button("Delete text", () => editor.removeSelectedText()),
        button("Export PNG", () => editor._export("image/png")),
        button("Export JPG", () => editor._export("image/jpeg")),
    ]
    const presetIcon = createElement("i", { textContent: "fit_screen" }, [])
    const presetButton = createElement(
        "button",
        { className: "UIToolbarButton" },
        [presetIcon],
        { click: () => editor._togglePreset() }
    )
    const removeImageButton = button(
        "Remove image",
        () => editor.removeSelectedImage(),
        "delete"
    )
    const addImageButton = button(
        "Add image",
        () => pickImageFile((file) => void editor._addImage(file)),
        "add_photo_alternate"
    )
    addImageButton.title = "Add image layer"
    addImageButton.setAttribute("aria-label", "Add image layer")

    editor._subscribe((state, _hasImage, focusText) => {
        for (const [key, input] of inputs) input.value = String(state[key])
        removeImageButton.disabled = state.selectedImageId === null
        const presetLabel = state.cover ? "Framed layout" : "Fill canvas"
        presetIcon.textContent = state.cover ? "crop_free" : "fit_screen"
        presetButton.title = presetLabel
        presetButton.setAttribute("aria-label", presetLabel)
        presetButton.setAttribute("aria-pressed", String(state.cover))
        while (layerSelect.firstChild) layerSelect.removeChild(layerSelect.firstChild)
        layerSelect.append(
            createElement("option", { value: "", textContent: "Select a text layer" }, [])
        )
        state.texts.forEach((text, index) => {
            layerSelect.append(
                createElement(
                    "option",
                    {
                        value: String(text.id),
                        textContent: `${text.kind === "link" ? "Link" : "Text"} ${index + 1}`,
                    },
                    []
                )
            )
        })
        layerSelect.value = state.selectedTextId === null ? "" : String(state.selectedTextId)
        layerSelect.disabled = state.texts.length === 0
        const selected = state.texts.find((text) => text.id === state.selectedTextId)
        textControls.toggleAttribute("editing-mode", !!selected)
        const textValue = selected?.text ?? ""
        if (textInput.value !== textValue) textInput.value = textValue
        const urlValue = selected?.url ?? ""
        if (linkInput.value !== urlValue) linkInput.value = urlValue
        linkField.hidden = selected?.kind !== "link"
        const fontValue = selected?.fontFamily ?? FONTS[0]
        if (fontSelect.value !== fontValue) fontSelect.value = fontValue
        presetButtons.forEach(({ font, element }) =>
            element.classList.toggle("active", selected?.fontFamily === font)
        )
        const sizeValue = String(selected?.fontSize ?? 72)
        if (fontSize.value !== sizeValue) fontSize.value = sizeValue
        const colorValue = selected?.color ?? "#ffffff"
        if (textColor.value !== colorValue) textColor.value = colorValue
        textInput.placeholder = selected?.kind === "link" ? "Link label" : "Type your story text"
        linkInput.disabled = selected?.kind !== "link"
        for (const control of [textInput, fontSelect, fontSize, textColor]) {
            control.disabled = !selected
        }
        if (focusText && selected) {
            if (selected.kind === "link") linkInput.focus()
            else textInput.focus()
        }
    })

    createElement("div", { className: "UIToolbar" }, [...fields, ...actions])

    const nodes: Node[] = [
        textControls
    ]
    nodes.push(createElement("div", {
        className: "UICanvasTL"
    }, [
        button("Center image", () => editor._resetView(), "\ue5d5"),
        button("Add text", () => editor._addText(), "\ue262"),
        button("Add link", () => editor._addLink(), "link"),
        addImageButton,
        removeImageButton,
        presetButton,
    ]))


    const uploadStatus = createElement("span", { className: "UICanvasUploadStatus", role: "status" })
    nodes.push(createElement("div", {
        className: "UICanvasBottom"
    }, [
        button("Save image", () => editor._export("image/jpeg"), "save"),
        button("Share story", () => {
            void editor._share().catch((err) => console.error("Failed to share story image", err))
        }, "share"),
        button("Upload story", () => uploadStoryImage(editor, uploadStatus), "upload"),
        uploadStatus,
    ]))

    return nodes
}
