import type { StudioI18n, StudioPageData } from "../../../backend/types/main"
import { createElement } from "../shared/scripts/utils/document/create"
import { listen } from "../shared/scripts/utils/events/simple"
import { app, CreateRequest } from "./conf"

interface StudioActionReply {
    ok: boolean
    error?: string
}

function isStudioActionReply(value: unknown): value is StudioActionReply {
    return typeof value === "object" && value !== null && "ok" in value && typeof value.ok === "boolean"
}

function statusElement() {
    return createElement("span", { className: "StudioStatus", role: "status" })
}

function actionEndpoint() {
    const endpoint = new URL("/_/Run/StudioAction", location.origin)
    endpoint.searchParams.set("authuser", new URLSearchParams(location.search).get("au") || "0")
    endpoint.searchParams.set("hl", app[0])
    return endpoint.href
}

function sendAction(body: FormData, status: HTMLElement, text: StudioI18n[0]) {
    try {
        CreateRequest(actionEndpoint(), {}, "json")._send(body, (reply: unknown) => {
            if (!isStudioActionReply(reply)) {
                status.textContent = text[0]
                return
            }
            if (!reply.ok) {
                status.textContent = reply.error || text[1]
                return
            }
            status.textContent = text[2]
            window.setTimeout(() => location.reload(), 150)
        })
    } catch (error) {
        console.error("Studio request failed", error)
        status.textContent = text[3]
    }
}

function bindActionForm(form: HTMLFormElement, status: HTMLElement, text: StudioI18n[0]) {
    listen(form, "submit", (event) => {
        event.preventDefault()
        const body = new FormData(form)
        sendAction(body, status, text)
    })
}

function createActionForm(action: string, controls: Node[], submitLabel: string, text: StudioI18n[0]) {
    const status = statusElement()
    const form = createElement("form", { className: "StudioForm" }, [
        createElement("input", { type: "hidden", name: "action", value: action }),
        ...controls,
        createElement("button", { type: "submit", textContent: submitLabel }),
        status,
    ])
    bindActionForm(form, status, text)
    return form
}

function createNavigation([label, tabs]: StudioPageData[8]) {
    return createElement("nav", { className: "StudioNav", ariaLabel: label }, tabs.map(([href, text]) =>
        createElement("a", {
            href,
            textContent: text,
            ...(location.pathname === href ? { ariaCurrent: "page" } : {}),
        })
    ))
}

function createMetric(label: string, value: number) {
    return createElement("article", { className: "StudioMetric" }, [
        createElement("span", { textContent: label }),
        createElement("strong", { textContent: value.toLocaleString() }),
    ])
}

function renderOverview(data: StudioPageData) {
    const text = data[9][1]
    return createElement("div", { className: "StudioPanel" }, [
        createElement("h2", { textContent: text[0].replace("{name}", data[2][0] || text[1]) }),
        createElement("div", { className: "StudioMetrics" }, [
            createMetric(text[2], data[5][0]),
            createMetric(text[3], data[5][1]),
            createMetric(text[4], data[5][2]),
        ]),
        createElement("div", { className: "StudioQuickLinks" }, [
            createElement("a", { href: "/create", textContent: text[5] }),
            createElement("a", { href: "/studio/posts", textContent: text[6] }),
            createElement("a", { href: "/studio/albums", textContent: text[7] }),
        ]),
    ])
}

function renderPosts(data: StudioPageData) {
    const commonText = data[9][0]
    const text = data[9][2]
    const uploadStatus = statusElement()
    const uploadInput = createElement("input", {
        type: "file",
        name: "image",
        accept: "image/jpeg,image/png,image/webp,image/avif",
        required: true,
    }) as HTMLInputElement
    const uploadForm = createElement("form", { className: "StudioUploadForm" }, [
        createElement("div", {}, [
            createElement("h2", { textContent: text[0] }),
            createElement("p", { textContent: text[1] }),
        ]),
        uploadInput,
        createElement("button", { type: "submit", textContent: text[2] }),
        uploadStatus,
    ])
    listen(uploadForm, "submit", (event) => {
        event.preventDefault()
        const file = uploadInput.files?.[0]
        if (!file) {
            uploadStatus.textContent = text[3]
            return
        }
        const body = new FormData()
        body.append("image", file, file.name)
        const endpoint = new URL("/_/Run/Upload", location.origin)
        endpoint.searchParams.set("authuser", new URLSearchParams(location.search).get("au") || "0")
        endpoint.searchParams.set("hl", app[0])
        uploadInput.disabled = true
        try {
            CreateRequest(endpoint.href, {}, "json")._send(body, (reply: unknown) => {
                if (!isStudioActionReply(reply)) {
                    uploadStatus.textContent = commonText[0]
                    uploadInput.disabled = false
                    return
                }
                if (!reply.ok) {
                    uploadStatus.textContent = reply.error || text[4]
                    uploadInput.disabled = false
                    return
                }
                location.assign("/studio/posts")
            })
        } catch (error) {
            console.error("Studio photo upload failed", error)
            uploadStatus.textContent = commonText[3]
            uploadInput.disabled = false
        }
    })

    return createElement("div", { className: "StudioPanel" }, [
        uploadForm,
        createElement("h2", { textContent: text[5] }),
        ...(data[3].length
            ? data[3].map((post) => {
                const description = createElement("textarea", {
                    name: "description",
                    maxLength: 500,
                    value: post[2],
                    ariaLabel: text[6],
                }) as HTMLTextAreaElement
                const alt = createElement("input", {
                    name: "alt",
                    type: "text",
                    maxLength: 150,
                    value: post[3],
                    ariaLabel: text[7],
                }) as HTMLInputElement
                const form = createActionForm("update_post", [
                    createElement("input", { type: "hidden", name: "postId", value: post[0] }),
                    createElement("label", {}, [
                        document.createTextNode(text[6]),
                        description,
                    ]),
                    createElement("label", {}, [
                        document.createTextNode(text[7]),
                        alt,
                    ]),
                ], text[8], commonText)
                return createElement("article", { className: "StudioPost" }, [
                    createElement("a", { href: `/post/${encodeURIComponent(post[0])}` }, [
                        createElement("img", { src: post[1], alt: post[3] }),
                    ]),
                    createElement("div", {}, [
                        createElement("div", { className: "StudioPostMeta" }, [
                            createElement("span", { textContent: new Date(post[4]).toLocaleDateString() }),
                            createElement("span", {
                                textContent: text[9].replace("{count}", post[5].toLocaleString()),
                            }),
                        ]),
                        form,
                    ]),
                ])
            })
            : [createElement("p", { className: "StudioEmpty", textContent: text[10] })]),
    ])
}

function renderAlbums(data: StudioPageData) {
    const commonText = data[9][0]
    const text = data[9][3]
    const nameInput = createElement("input", {
        type: "text",
        name: "name",
        maxLength: 80,
        placeholder: text[0],
        required: true,
    })
    const createForm = createActionForm("album_create", [nameInput], text[1], commonText)
    const albums = data[4].map((album) => {
        const renameForm = createActionForm("album_rename", [
            createElement("input", { type: "hidden", name: "albumId", value: album[0] }),
            createElement("input", {
                type: "text",
                name: "name",
                maxLength: 80,
                value: album[1],
                required: true,
                ariaLabel: text[0],
            }),
        ], text[6], commonText)
        const addForm = createActionForm("album_add_photo", [
            createElement("input", { type: "hidden", name: "albumId", value: album[0] }),
            createElement("select", { name: "postId", required: true }, [
                    createElement("option", { value: "", textContent: text[2] }),
                ...data[3].map((post) => createElement("option", {
                    value: post[0],
                        textContent: post[2] || post[0],
                })),
            ]),
        ], text[3], commonText)
        const deleteStatus = statusElement()
        const deleteButton = createElement("button", {
            type: "button",
            className: "StudioDangerButton",
            textContent: text[4],
        }, [], {
            click: () => {
                if (!window.confirm(text[5].replace("{name}", album[1]))) return
                const body = new FormData()
                body.set("action", "album_delete")
                body.set("albumId", album[0])
                sendAction(body, deleteStatus, commonText)
            },
        })
        return createElement("article", { className: "StudioAlbum" }, [
            createElement("img", { src: album[3], alt: "" }),
            createElement("div", { className: "StudioAlbumDetails" }, [
                createElement("div", { className: "StudioPostMeta" }, [
                    createElement("strong", { textContent: album[1] }),
                    createElement("span", { textContent: text[7].replace("{count}", String(album[2])) }),
                ]),
                renameForm,
                addForm,
                ...(album[4].length
                    ? [createElement("div", { className: "StudioAlbumPhotos" }, [
                        createElement("strong", { textContent: text[8] }),
                        ...album[4].map((postId) => {
                            const post = data[3].find((item) => item[0] === postId)
                            const removeButton = createElement("button", {
                                type: "button",
                                textContent: text[9].replace("{description}", post?.[2] || postId),
                            }, [], {
                                click: () => {
                                    const body = new FormData()
                                    body.set("action", "album_remove_photo")
                                    body.set("albumId", album[0])
                                    body.set("postId", postId)
                                    sendAction(body, deleteStatus, commonText)
                                },
                            })
                            return removeButton
                        }),
                    ])]
                    : []),
                deleteButton,
                deleteStatus,
            ]),
        ])
    })
    return createElement("div", { className: "StudioPanel" }, [
        createElement("h2", { textContent: text[10] }),
        createElement("p", { textContent: text[11] }),
        createForm,
        ...(albums.length ? albums : [createElement("p", { className: "StudioEmpty", textContent: text[12] })]),
    ])
}

function renderAnalytics(data: StudioPageData) {
    const text = data[9][4]
    return createElement("div", { className: "StudioPanel" }, [
        createElement("div", { className: "StudioMetrics" }, [
            createMetric(text[0], data[5][0]),
            createMetric(text[1], data[5][1]),
            createMetric(text[2], data[5][2]),
        ]),
        createElement("h2", { textContent: text[3] }),
        ...(data[6].length
            ? [createElement("div", { className: "StudioViews" }, data[6].map(([day, views]) =>
                createElement("div", {}, [
                    createElement("time", { dateTime: day, textContent: new Date(`${day}T00:00:00`).toLocaleDateString() }),
                    createElement("strong", { textContent: views.toLocaleString() }),
                ])
            ))]
            : [createElement("p", { className: "StudioEmpty", textContent: text[4] })]),
    ])
}

function renderSettings(data: StudioPageData) {
    const text = data[9][5]
    const commonText = data[9][0]
    const hidden = data[2][2]
    const hiddenInput = createElement("input", {
        type: "hidden",
        name: "hidden",
        value: String(!hidden),
    })
    const visibilityForm = createActionForm("visibility", [
        hiddenInput,
        createElement("div", {}, [
            createElement("strong", { textContent: hidden ? text[1] : text[2] }),
            createElement("p", { textContent: hidden
                ? text[3]
                : text[4] }),
        ]),
    ], hidden ? text[5] : text[6], commonText)
    return createElement("div", { className: "StudioPanel" }, [
        createElement("h2", { textContent: text[0] }),
        visibilityForm,
        createElement("section", { className: "StudioAccountLink" }, [
            createElement("div", {}, [
                createElement("strong", { textContent: text[7] }),
                createElement("p", { textContent: text[8] }),
            ]),
            createElement("a", { href: data[7], textContent: text[9] }),
        ]),
    ])
}

export function RenderStudio(
    element: HTMLElement,
    data: StudioPageData,
    navigate: (event: Event, anchor: HTMLAnchorElement) => void
) {
    const section = data[0]
    const text = data[9][6]
    const profileHandle = data[2][1]
    const content = section === "posts"
        ? renderPosts(data)
        : section === "albums"
            ? renderAlbums(data)
            : section === "analytics"
                ? renderAnalytics(data)
                : section === "settings"
                    ? renderSettings(data)
                    : renderOverview(data)
    const page = createElement("div", { className: "StudioPage" }, [
        createElement("header", { className: "StudioHeader" }, [
            createElement("div", {}, [
                createElement("span", { className: "StudioEyebrow", textContent: text[0] }),
                createElement("h1", { textContent: data[1] }),
                createElement("p", { textContent: text[1].replace("{handle}", profileHandle) }),
            ]),
            createElement("a", { href: `/@${encodeURIComponent(profileHandle)}`, textContent: text[2] }),
        ]),
        createNavigation(data[8]),
        content,
    ])
    page.querySelectorAll<HTMLAnchorElement>("a").forEach((anchor) =>
        listen(anchor, "click", (event) => navigate(event, anchor))
    )
    element.appendChild(page)
}
