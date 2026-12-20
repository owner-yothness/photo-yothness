import { createElement } from "../../shared/scripts/utils/document/create"
import { app, CreateRequest } from "../conf"

interface PostActionReply {
    ok: boolean
    error?: string
    likes?: number
    dislikes?: number
    liked?: boolean
    disliked?: boolean
    reposted?: boolean
    deleted?: boolean
}

function isPostActionReply(value: unknown): value is PostActionReply {
    return typeof value === "object" && value !== null &&
        "ok" in value && typeof value.ok === "boolean"
}

interface PostActionsOptions {
    canDelete?: boolean
    nextPostHref?: string | null
    ownerHref?: string
    autoNext?: boolean
}

function navigateTo(href: string) {
    window.history.pushState({ url: href }, document.title, href)
    window.dispatchEvent(new PopStateEvent("popstate"))
}

export function createPostActions(
    postId: string,
    initialCounts: [number, number],
    options: PostActionsOptions = {}
) {
    let likes = initialCounts[0]
    let dislikes = initialCounts[1]
    let liked = false
    let disliked = false
    let reposted = false
    let busy = false
    let nextTimer: number | null = null

    const status = createElement("span", { className: "PostActionStatus", role: "status" })
    const likeButton = createElement("button", { type: "button" }, [], {
        click: () => sendAction("like"),
    })
    const dislikeButton = createElement("button", { type: "button" }, [], {
        click: () => sendAction("dislike"),
    })
    const repostButton = createElement("button", { type: "button" }, [], {
        click: () => sendAction("repost"),
    })
    const actionButtons = [likeButton, dislikeButton, repostButton]
    let deleteButton: HTMLButtonElement | null = null
    if (options.canDelete) {
        deleteButton = createElement("button", {
            type: "button",
            textContent: "Delete post",
            className: "PostDeleteButton",
        }, [], {
            click: () => {
                if (!window.confirm("Delete this post? Its stored image will be removed after two months.")) return
                cancelAutoNext()
                sendAction("delete")
            },
        })
        actionButtons.push(deleteButton)
    }

    const nextStatus = createElement("span", { className: "PostNextStatus", role: "status" })
    const openNextButton = createElement("button", {
        type: "button",
        textContent: "Open related post",
    }, [], {
        click: () => {
            if (options.nextPostHref) navigateTo(options.nextPostHref)
        },
    })
    const cancelNextButton = createElement("button", {
        type: "button",
        textContent: "Cancel",
    }, [], {
        click: () => cancelAutoNext(),
    })
    const nextPostHref = options.nextPostHref && /^\/post\/[A-Za-z0-9_-]+$/.test(options.nextPostHref)
        ? options.nextPostHref
        : null
    const nextPanel = nextPostHref
        ? createElement("div", { className: "PostNextRelated" }, [
            nextStatus,
            openNextButton,
            cancelNextButton,
        ])
        : null

    function cancelAutoNext() {
        if (nextTimer !== null) {
            window.clearInterval(nextTimer)
            nextTimer = null
        }
        cancelNextButton.hidden = true
        if (nextStatus.textContent) nextStatus.textContent = "Automatic next canceled"
    }

    const render = () => {
        likeButton.textContent = `Like · ${likes}`
        dislikeButton.textContent = `Dislike · ${dislikes}`
        repostButton.textContent = reposted ? "Reposted" : "Repost"
        likeButton.setAttribute("aria-pressed", String(liked))
        dislikeButton.setAttribute("aria-pressed", String(disliked))
        repostButton.setAttribute("aria-pressed", String(reposted))
        likeButton.toggleAttribute("selected", liked)
        dislikeButton.toggleAttribute("selected", disliked)
        repostButton.toggleAttribute("selected", reposted)
    }

    const storyButton = createElement("button", { type: "button", textContent: "Repost to story" }, [], {
        click: () => {
            const target = `/create?r=${encodeURIComponent(postId)}`
            navigateTo(target)
        },
    })

    const shareButton = createElement("button", { type: "button", textContent: "Share" }, [], {
        click: async () => {
            const url = new URL(`/post/${encodeURIComponent(postId)}`, location.origin).href
            try {
                if (typeof navigator.share === "function") {
                    await navigator.share({ title: "Yothness Photo", url })
                } else if (navigator.clipboard?.writeText) {
                    await navigator.clipboard.writeText(url)
                    status.textContent = "Link copied"
                } else {
                    status.textContent = url
                }
            } catch (error) {
                if (error instanceof DOMException && error.name === "AbortError") return
                console.error("Failed to share post", error)
                status.textContent = "Could not share this post"
            }
        },
    })

    function sendAction(action: "status" | "like" | "dislike" | "repost" | "delete") {
        if (busy) return
        busy = true
        actionButtons.forEach((button) => { button.disabled = true })

        const body = new FormData()
        body.set("action", action)
        body.set("postId", postId)
        const endpoint = new URL("/_/Run/PostAction", location.origin)
        endpoint.searchParams.set(
            "authuser",
            new URLSearchParams(location.search).get("au") || "0"
        )
        endpoint.searchParams.set("hl", app[0])

        const finish = (reply: PostActionReply | null) => {
            busy = false
            actionButtons.forEach((button) => { button.disabled = false })
            if (!reply || !reply.ok) {
                if (action !== "status") {
                    status.textContent = reply?.error || "Post action failed"
                }
                return
            }
            if (action === "delete" && reply.deleted) {
                status.textContent = "Post deleted"
                navigateTo(options.ownerHref || "/")
                return
            }
            likes = Number(reply.likes ?? likes)
            dislikes = Number(reply.dislikes ?? dislikes)
            liked = reply.liked === true
            disliked = reply.disliked === true
            reposted = reply.reposted === true
            status.textContent = ""
            render()
        }

        try {
            CreateRequest(endpoint.href, {}, "json")._send(body, (response) => {
                finish(isPostActionReply(response) ? response : null)
            })
        } catch (error) {
            console.error("Failed to send post action", error)
            finish(null)
        }
    }

    render()
    sendAction("status")
    const contents: Node[] = [
        shareButton,
        likeButton,
        dislikeButton,
        repostButton,
        storyButton,
    ]
    if (deleteButton) contents.push(deleteButton)
    if (nextPanel) contents.push(nextPanel)
    contents.push(status)
    const actions = createElement("div", { className: "PostActions" }, contents)

    if (nextPanel && options.autoNext) {
        let seconds = 15
        nextStatus.textContent = `Next related post in ${seconds} seconds`
        nextTimer = window.setInterval(() => {
            if (!actions.isConnected) {
                cancelAutoNext()
                return
            }
            seconds -= 1
            if (seconds <= 0) {
                cancelAutoNext()
                navigateTo(nextPostHref!)
                return
            }
            nextStatus.textContent = `Next related post in ${seconds} seconds`
        }, 1_000)
    } else if (nextPanel) {
        nextStatus.textContent = "Related post"
        cancelNextButton.hidden = true
    }

    return actions
}
