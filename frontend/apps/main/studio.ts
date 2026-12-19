import type { StudioPageData } from "../../../backend/types"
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

function sendAction(body: FormData, status: HTMLElement, successMessage = "Saved") {
    try {
        CreateRequest(actionEndpoint(), {}, "json")._send(body, (reply: unknown) => {
            if (!isStudioActionReply(reply)) {
                status.textContent = "The server returned an invalid response"
                return
            }
            if (!reply.ok) {
                status.textContent = reply.error || "Could not save your changes"
                return
            }
            status.textContent = successMessage
            window.setTimeout(() => location.reload(), 150)
        })
    } catch (error) {
        console.error("Studio request failed", error)
        status.textContent = "Could not reach the server"
    }
}

function bindActionForm(form: HTMLFormElement, status: HTMLElement) {
    listen(form, "submit", (event) => {
        event.preventDefault()
        const body = new FormData(form)
        sendAction(body, status)
    })
}

function createActionForm(action: string, controls: Node[], submitLabel: string) {
    const status = statusElement()
    const form = createElement("form", { className: "StudioForm" }, [
        createElement("input", { type: "hidden", name: "action", value: action }),
        ...controls,
        createElement("button", { type: "submit", textContent: submitLabel }),
        status,
    ])
    bindActionForm(form, status)
    return form
}

function createNavigation(section: StudioPageData["section"]) {
    const links: Array<[string, string, StudioPageData["section"]]> = [
        ["/studio", "Overview", "home"],
        ["/studio/posts", "Posts and uploads", "posts"],
        ["/studio/albums", "Albums and collections", "albums"],
        ["/studio/analytics", "Analytics", "analytics"],
        ["/studio/settings", "Settings", "settings"],
    ]
    return createElement("nav", { className: "StudioNav", ariaLabel: "Studio sections" }, links.map(([href, label, key]) =>
        createElement("a", {
            href,
            textContent: label,
            ...(section === key ? { ariaCurrent: "page" } : {}),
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
    return createElement("div", { className: "StudioPanel" }, [
        createElement("p", { className: "StudioEyebrow", textContent: `@${data.profile.handle}` }),
        createElement("h2", { textContent: `Welcome, ${data.profile.name || "creator"}` }),
        createElement("div", { className: "StudioMetrics" }, [
            createMetric("Posts", data.metrics.posts),
            createMetric("Views", data.metrics.views),
            createMetric("Likes", data.metrics.likes),
        ]),
        createElement("div", { className: "StudioQuickLinks" }, [
            createElement("a", { href: "/create", textContent: "Create a story" }),
            createElement("a", { href: "/studio/posts", textContent: "Manage posts" }),
            createElement("a", { href: "/studio/albums", textContent: "Manage collections" }),
        ]),
    ])
}

function renderPosts(data: StudioPageData) {
    const uploadStatus = statusElement()
    const uploadInput = createElement("input", {
        type: "file",
        name: "image",
        accept: "image/jpeg,image/png,image/webp,image/avif",
        required: true,
    }) as HTMLInputElement
    const uploadForm = createElement("form", { className: "StudioUploadForm" }, [
        createElement("div", {}, [
            createElement("h2", { textContent: "Upload a photo" }),
            createElement("p", { textContent: "JPEG, PNG, WebP or AVIF. Uploads are checked before publishing." }),
        ]),
        uploadInput,
        createElement("button", { type: "submit", textContent: "Upload" }),
        uploadStatus,
    ])
    listen(uploadForm, "submit", (event) => {
        event.preventDefault()
        const file = uploadInput.files?.[0]
        if (!file) {
            uploadStatus.textContent = "Choose an image to upload"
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
                    uploadStatus.textContent = "The server returned an invalid response"
                    uploadInput.disabled = false
                    return
                }
                if (!reply.ok) {
                    uploadStatus.textContent = reply.error || "Upload failed"
                    uploadInput.disabled = false
                    return
                }
                location.assign("/studio/posts")
            })
        } catch (error) {
            console.error("Studio photo upload failed", error)
            uploadStatus.textContent = "Could not reach the server"
            uploadInput.disabled = false
        }
    })

    return createElement("div", { className: "StudioPanel" }, [
        uploadForm,
        createElement("h2", { textContent: "Your posts" }),
        ...(data.posts.length
            ? data.posts.map((post) => {
                const description = createElement("textarea", {
                    name: "description",
                    maxLength: 500,
                    value: post.description,
                    ariaLabel: "Post description",
                }) as HTMLTextAreaElement
                const alt = createElement("input", {
                    name: "alt",
                    type: "text",
                    maxLength: 150,
                    value: post.alt,
                    ariaLabel: "Image description for accessibility",
                }) as HTMLInputElement
                const form = createActionForm("update_post", [
                    createElement("input", { type: "hidden", name: "postId", value: post.id }),
                    createElement("label", {}, [
                        document.createTextNode("Caption"),
                        description,
                    ]),
                    createElement("label", {}, [
                        document.createTextNode("Image description"),
                        alt,
                    ]),
                ], "Save")
                return createElement("article", { className: "StudioPost" }, [
                    createElement("a", { href: `/post/${encodeURIComponent(post.id)}` }, [
                        createElement("img", { src: post.image, alt: post.alt }),
                    ]),
                    createElement("div", {}, [
                        createElement("div", { className: "StudioPostMeta" }, [
                            createElement("span", { textContent: new Date(post.createdAt).toLocaleDateString() }),
                            createElement("span", { textContent: `${post.views.toLocaleString()} views` }),
                        ]),
                        form,
                    ]),
                ])
            })
            : [createElement("p", { className: "StudioEmpty", textContent: "No posts yet. Upload your first photo above." })]),
    ])
}

function renderAlbums(data: StudioPageData) {
    const nameInput = createElement("input", {
        type: "text",
        name: "name",
        maxLength: 80,
        placeholder: "Collection name",
        required: true,
    })
    const createForm = createActionForm("album_create", [nameInput], "Create collection")
    const albums = data.albums.map((album) => {
        const renameForm = createActionForm("album_rename", [
            createElement("input", { type: "hidden", name: "albumId", value: album.id }),
            createElement("input", {
                type: "text",
                name: "name",
                maxLength: 80,
                value: album.name,
                required: true,
                ariaLabel: "Collection name",
            }),
        ], "Rename")
        const addForm = createActionForm("album_add_photo", [
            createElement("input", { type: "hidden", name: "albumId", value: album.id }),
            createElement("select", { name: "postId", required: true }, [
                createElement("option", { value: "", textContent: "Choose one of your posts" }),
                ...data.posts.map((post) => createElement("option", {
                    value: post.id,
                    textContent: post.description || `Photo ${post.id}`,
                })),
            ]),
        ], "Add photo")
        const deleteStatus = statusElement()
        const deleteButton = createElement("button", {
            type: "button",
            className: "StudioDangerButton",
            textContent: "Delete collection",
        }, [], {
            click: () => {
                if (!window.confirm(`Delete "${album.name}"? Its collection entries will be removed; photos will remain.`)) return
                const body = new FormData()
                body.set("action", "album_delete")
                body.set("albumId", album.id)
                sendAction(body, deleteStatus)
            },
        })
        return createElement("article", { className: "StudioAlbum" }, [
            createElement("img", { src: album.cover, alt: "" }),
            createElement("div", { className: "StudioAlbumDetails" }, [
                createElement("div", { className: "StudioPostMeta" }, [
                    createElement("strong", { textContent: album.name }),
                    createElement("span", { textContent: `${album.count} photos` }),
                ]),
                renameForm,
                addForm,
                ...(album.photos.length
                    ? [createElement("div", { className: "StudioAlbumPhotos" }, [
                        createElement("strong", { textContent: "Included posts" }),
                        ...album.photos.map((postId) => {
                            const post = data.posts.find((item) => item.id === postId)
                            const removeButton = createElement("button", {
                                type: "button",
                                textContent: `Remove ${post?.description || `photo ${postId}`}`,
                            }, [], {
                                click: () => {
                                    const body = new FormData()
                                    body.set("action", "album_remove_photo")
                                    body.set("albumId", album.id)
                                    body.set("postId", postId)
                                    sendAction(body, deleteStatus)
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
        createElement("h2", { textContent: "Your collections" }),
        createElement("p", { textContent: "Create collections and add your published photos." }),
        createForm,
        ...(albums.length ? albums : [createElement("p", { className: "StudioEmpty", textContent: "No collections yet." })]),
    ])
}

function renderAnalytics(data: StudioPageData) {
    return createElement("div", { className: "StudioPanel" }, [
        createElement("div", { className: "StudioMetrics" }, [
            createMetric("Published posts", data.metrics.posts),
            createMetric("Total views", data.metrics.views),
            createMetric("Total likes", data.metrics.likes),
        ]),
        createElement("h2", { textContent: "Views over the last 7 days" }),
        ...(data.viewsByDay.length
            ? [createElement("div", { className: "StudioViews" }, data.viewsByDay.map(([day, views]) =>
                createElement("div", {}, [
                    createElement("time", { dateTime: day, textContent: new Date(`${day}T00:00:00`).toLocaleDateString() }),
                    createElement("strong", { textContent: views.toLocaleString() }),
                ])
            ))]
            : [createElement("p", { className: "StudioEmpty", textContent: "No views recorded in the last 7 days." })]),
    ])
}

function renderSettings(data: StudioPageData) {
    const hiddenInput = createElement("input", {
        type: "hidden",
        name: "hidden",
        value: String(!data.profile.hidden),
    })
    const visibilityForm = createActionForm("visibility", [
        hiddenInput,
        createElement("div", {}, [
            createElement("strong", { textContent: data.profile.hidden ? "Profile is hidden" : "Profile is public" }),
            createElement("p", { textContent: data.profile.hidden
                ? "Your profile is hidden from public profile pages."
                : "Your profile and published work can be discovered by visitors." }),
        ]),
    ], data.profile.hidden ? "Make profile public" : "Hide profile")
    return createElement("div", { className: "StudioPanel" }, [
        createElement("h2", { textContent: "Profile visibility" }),
        visibilityForm,
        createElement("section", { className: "StudioAccountLink" }, [
            createElement("div", {}, [
                createElement("strong", { textContent: "Account management" }),
                createElement("p", { textContent: "Manage the sign-in and contact details for your account." }),
            ]),
            createElement("a", { href: data.accountUrl, textContent: "Open account settings" }),
        ]),
    ])
}

export function RenderStudio(
    element: HTMLElement,
    data: StudioPageData,
    navigate: (event: Event, anchor: HTMLAnchorElement) => void
) {
    const content = data.section === "posts"
        ? renderPosts(data)
        : data.section === "albums"
            ? renderAlbums(data)
            : data.section === "analytics"
                ? renderAnalytics(data)
                : data.section === "settings"
                    ? renderSettings(data)
                    : renderOverview(data)
    const page = createElement("div", { className: "StudioPage" }, [
        createElement("header", { className: "StudioHeader" }, [
            createElement("div", {}, [
                createElement("span", { className: "StudioEyebrow", textContent: "YOTHNESS PHOTO" }),
                createElement("h1", { textContent: data.title }),
                createElement("p", { textContent: `Creator workspace for @${data.profile.handle}` }),
            ]),
            createElement("a", { href: `/@${encodeURIComponent(data.profile.handle)}`, textContent: "View profile" }),
        ]),
        createNavigation(data.section),
        content,
    ])
    page.querySelectorAll<HTMLAnchorElement>("a").forEach((anchor) =>
        listen(anchor, "click", (event) => navigate(event, anchor))
    )
    element.appendChild(page)
}
