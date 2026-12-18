import { createElement } from "../../shared/scripts/utils/document/create"
import { app, CreateRequest, i18n } from "../conf"

interface PostActionReply {
    ok: boolean
    error?: string
    likes?: number
    dislikes?: number
    liked?: boolean
    disliked?: boolean
    reposted?: boolean
}

function isPostActionReply(value: unknown): value is PostActionReply {
    return typeof value === "object" && value !== null && "ok" in value
}

export function createPostActions(postId: string, initialCounts: [number, number]) {
    let likes = initialCounts[0]
    let dislikes = initialCounts[1]
    let liked = false
    let disliked = false
    let reposted = false
    let busy = false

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

    const render = () => {
        likeButton.textContent = `${i18n("post.like")} · ${likes}`
        dislikeButton.textContent = `${i18n("post.dislike")} · ${dislikes}`
        repostButton.textContent = reposted ? i18n("post.reposted") : i18n("post.repost")
        likeButton.setAttribute("aria-pressed", String(liked))
        dislikeButton.setAttribute("aria-pressed", String(disliked))
        repostButton.setAttribute("aria-pressed", String(reposted))
        likeButton.toggleAttribute("selected", liked)
        dislikeButton.toggleAttribute("selected", disliked)
        repostButton.toggleAttribute("selected", reposted)
    }

    const storyButton = createElement("button", { type: "button", textContent: i18n("post.repost_story") }, [], {
        click: () => {
            const target = `/create?r=${encodeURIComponent(postId)}`
            window.history.pushState({ url: target }, document.title, target)
            window.dispatchEvent(new PopStateEvent("popstate"))
        },
    })

    const shareButton = createElement("button", { type: "button", textContent: i18n("post.share") }, [], {
        click: async () => {
            const url = new URL(`/post/${encodeURIComponent(postId)}`, location.origin).href
            try {
                if (typeof navigator.share === "function") {
                    await navigator.share({ title: "Yothness Photo", url })
                } else if (navigator.clipboard?.writeText) {
                    await navigator.clipboard.writeText(url)
                    status.textContent = i18n("post.link_copied")
                } else {
                    status.textContent = url
                }
            } catch (error) {
                if (error instanceof DOMException && error.name === "AbortError") return
                console.error("Failed to share post", error)
                status.textContent = i18n("post.share_failed")
            }
        },
    })

    function sendAction(action: "status" | "like" | "dislike" | "repost") {
        if (busy) return
        busy = true
        likeButton.disabled = true
        dislikeButton.disabled = true
        repostButton.disabled = true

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
            likeButton.disabled = false
            dislikeButton.disabled = false
            repostButton.disabled = false
            if (!reply || !reply.ok) {
                if (action !== "status") {
                    status.textContent = reply?.error || i18n("post.action_failed")
                }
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
    return createElement("div", { className: "PostActions" }, [
        shareButton,
        likeButton,
        dislikeButton,
        repostButton,
        storyButton,
        status,
    ])
}
