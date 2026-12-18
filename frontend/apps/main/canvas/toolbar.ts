import { createElement } from "../../shared/scripts/utils/document/create"
import type { StoryEditor } from "./editor"
import { pickImageFile } from "./image"
import type { EditorState } from "./state"
import { app, CreateRequest, i18n } from "../conf"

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
    { key: "zoom", label: i18n("canvas.zoom"), min: 0.2, max: 3, step: 0.01 },
    { key: "radius", label: i18n("canvas.radius"), min: 0, max: 200, step: 1 },
    { key: "blur", label: i18n("canvas.blur"), min: 0, max: 8, step: 1 },
    { key: "shadow", label: i18n("canvas.shadow"), min: 0, max: 120, step: 1 },
    { key: "dim", label: i18n("canvas.background"), min: 0, max: 1.2, step: 0.01 },
]

function button(text: string, onClick: (() => void), icon?: string) {
    return createElement("button", { className: "UIToolbarButton" }, [
        createElement("i", { textContent: icon }),
        document.createTextNode(text),
    ], {
        click: onClick,
    })
}

interface StoryUploadReply {
    ok: boolean
    error?: string
    href?: string
}

function isStoryUploadReply(value: unknown): value is StoryUploadReply {
    return typeof value === "object" && value !== null && "ok" in value && typeof value.ok === "boolean"
}

let uploadInProgress = false

function uploadStoryImage(editor: StoryEditor, status: HTMLElement) {
    if (uploadInProgress) return
    uploadInProgress = true
    status.textContent = i18n("canvas.upload.preparing")
    void editor._createImageBlob().then((blob) => {
        const formData = new FormData()
        formData.append("image", blob, "story.png")

        const endpoint = new URL("/_/Run/Upload", location.origin)
        endpoint.searchParams.set("authuser", new URLSearchParams(location.search).get("au") || "0")
        endpoint.searchParams.set("hl", app[0])
        const request = CreateRequest(endpoint.href, {}, "json")
        request._send(formData, (response) => {
            if (!isStoryUploadReply(response) || !response.ok) {
                console.error("Story image upload failed", response)
                uploadInProgress = false
                status.textContent = isStoryUploadReply(response)
                    ? response.error || i18n("canvas.upload.failed")
                    : i18n("canvas.upload.failed")
                return
            }
            if (!response.href || !/^\/post\/[A-Za-z0-9_-]+$/.test(response.href)) {
                console.error("Story image upload returned an invalid post link")
                uploadInProgress = false
                status.textContent = i18n("canvas.upload.invalid_link")
                return
            }
            status.textContent = i18n("canvas.upload.complete")
            location.assign(response.href)
        })
    }).catch((error) => {
        console.error("Failed to prepare story image upload", error)
        uploadInProgress = false
        status.textContent = i18n("canvas.upload.prepare_failed")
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
        { placeholder: i18n("canvas.text.placeholder"), className: "UIToolbarTextInput" },
        [],
        { input: (_e: Event, target: HTMLTextAreaElement) => editor._updateSelectedText({ text: target.value }) }
    ) as HTMLTextAreaElement
    const layerSelect = createElement(
        "select",
        { className: "UIToolbarSelect" },
        [createElement("option", { value: "", textContent: i18n("canvas.layer.select") }, [])],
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
        { label: i18n("canvas.preset.classic"), font: "Arial" },
        { label: i18n("canvas.preset.modern"), font: "Arial Black" },
        { label: i18n("canvas.preset.typewriter"), font: "Courier New" },
        { label: i18n("canvas.preset.elegant"), font: "Georgia" },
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
        createElement("span", { textContent: i18n("canvas.link_url") }, []),
        linkInput,
    ])
    const textControls = createElement("div", { className: "UICanvasTextControls" }, [
        createElement("header", { className: "UICanvasTextTopBar" }, [
            button(i18n("canvas.cancel"), () => editor._selectText(null), "close"),
            createElement("strong", { textContent: i18n("canvas.edit_text") }, []),
            button(i18n("canvas.done"), () => editor._selectText(null), "check"),
        ]),
        createElement("section", { className: "UICanvasTextPanel" }, [
            createElement("div", { className: "UICanvasFontPresets" }, presetButtons.map(({ element }) => element)),
            createElement("label", { className: "UICanvasTextField" }, [
                createElement("span", { textContent: i18n("canvas.text") }, []),
                textInput,
            ]),
            linkField,
            createElement("div", { className: "UICanvasTextOptions" }, [
                createElement("label", { className: "UICanvasTextField" }, [
                    createElement("span", { textContent: i18n("canvas.font") }, []),
                    fontSelect,
                ]),
                createElement("label", { className: "UICanvasTextField" }, [
                    createElement("span", { textContent: i18n("canvas.size") }, []),
                    fontSize,
                ])
            ]),
            createElement("div", { className: "UICanvasTextBottomRow" }, [
                createElement("label", { className: "UICanvasTextField" }, [
                    createElement("span", { textContent: i18n("canvas.layer") }, []),
                    layerSelect,
                ]),
                createElement("label", { className: "UICanvasTextField UICanvasColorField" }, [
                    createElement("span", { textContent: i18n("canvas.color") }, []),
                    textColor,
                ]),
                button(i18n("canvas.delete"), () => editor.removeSelectedText(), "delete"),
            ]),
        ]),
    ], {
        click: (event: Event, target: HTMLDivElement) => {
            if (event.target === target) editor._selectText(null)
        },
    })

    const actions = [
        button(i18n("canvas.open"), () => pickImageFile((file) => editor._loadFile(file))),
        button(i18n("canvas.center"), () => editor._resetView()),
        button(i18n("canvas.add_text"), () => editor._addText()),
        button(i18n("canvas.delete_text"), () => editor.removeSelectedText()),
        button(i18n("canvas.export_png"), () => editor._export("image/png")),
        button(i18n("canvas.export_jpg"), () => editor._export("image/jpeg")),
    ]
    const presetIcon = createElement("i", { textContent: "fit_screen" }, [])
    const presetButton = createElement(
        "button",
        { className: "UIToolbarButton" },
        [presetIcon],
        { click: () => editor._togglePreset() }
    )
    const removeImageButton = button(
        i18n("canvas.remove_image"),
        () => editor.removeSelectedImage(),
        "delete"
    )
    const addImageButton = button(
        i18n("canvas.add_image"),
        () => pickImageFile((file) => void editor._addImage(file)),
        "add_photo_alternate"
    )
    addImageButton.title = i18n("canvas.add_image_layer")
    addImageButton.setAttribute("aria-label", i18n("canvas.add_image_layer"))

    editor._subscribe((state, _hasImage, focusText) => {
        for (const [key, input] of inputs) input.value = String(state[key])
        removeImageButton.disabled = state.selectedImageId === null
        const presetLabel = state.cover ? i18n("canvas.layout.framed") : i18n("canvas.layout.fill")
        presetIcon.textContent = state.cover ? "crop_free" : "fit_screen"
        presetButton.title = presetLabel
        presetButton.setAttribute("aria-label", presetLabel)
        presetButton.setAttribute("aria-pressed", String(state.cover))
        while (layerSelect.firstChild) layerSelect.removeChild(layerSelect.firstChild)
        layerSelect.append(
            createElement("option", { value: "", textContent: i18n("canvas.layer.select") }, [])
        )
        state.texts.forEach((text, index) => {
            layerSelect.append(
                createElement(
                    "option",
                    {
                        value: String(text.id),
                        textContent: `${i18n(text.kind === "link" ? "canvas.type.link" : "canvas.type.text")} ${index + 1}`,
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
        textInput.placeholder = selected?.kind === "link" ? i18n("canvas.link_label") : i18n("canvas.text.placeholder")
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
        button(i18n("canvas.center"), () => editor._resetView(), "\ue5d5"),
        button(i18n("canvas.add_text"), () => editor._addText(), "\ue262"),
        button(i18n("canvas.add_link"), () => editor._addLink(), "link"),
        addImageButton,
        removeImageButton,
        presetButton,
    ]))


    const uploadStatus = createElement("span", { className: "UICanvasUploadStatus", role: "status" })
    nodes.push(createElement("div", {
        className: "UICanvasBottom"
    }, [
        button(i18n("canvas.save"), () => editor._export("image/jpeg"), "save"),
        button(i18n("canvas.share"), () => {
            void editor._share().catch((err) => console.error("Failed to share story image", err))
        }, "share"),
        button(i18n("canvas.upload"), () => uploadStoryImage(editor, uploadStatus), "upload"),
        uploadStatus,
    ]))

    return nodes
}
