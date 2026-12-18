import FramewerkServer from "hono";
import Lang from "../../internationalization/language.json"
import { CreateScreenPost, DataPageRenderApplication } from "../../types";
import { getDatabase } from "../../databases/sql";
import { AUTH_HOST } from "../../constants";
import { Auth$getDataLoginData } from "./auth";
import { createHash, randomBytes } from "crypto";
import { ContinuationDynamic } from "../protobuf/_types";

interface SearchContinuation {
    entries: string[]
    lengthItemsReadyRender: number
}

function decodeSearchContinuation(token: string | null): SearchContinuation {
    if (!token) return { entries: [], lengthItemsReadyRender: 0 }
    if (
        token.length > 1_000_000 ||
        !/^[A-Za-z0-9_-]+$/.test(token)
    ) {
        throw new Error("Invalid search continuation token")
    }

    try {
        const message = ContinuationDynamic.decode(Buffer.from(token, "base64url"))
        const value = ContinuationDynamic.toObject(message, { longs: Number }) as {
            entries?: string[]
            lengthItemsReadyRender?: number
        }
        const lengthItemsReadyRender = Number(value.lengthItemsReadyRender || 0)
        if (
            !Array.isArray(value.entries) ||
            !value.entries.every((entry) => typeof entry === "string") ||
            !Number.isSafeInteger(lengthItemsReadyRender) ||
            lengthItemsReadyRender < 0
        ) {
            throw new Error("Invalid search continuation payload")
        }
        return { entries: value.entries, lengthItemsReadyRender }
    } catch (error) {
        console.error("Failed to decode search continuation token", error)
        throw new Error("Invalid search continuation token")
    }
}

function encodeSearchContinuation(value: SearchContinuation) {
    return Buffer.from(ContinuationDynamic.encode(value).finish()).toString("base64url")
}

const BD_I18N: Record<string, keyof typeof Lang.en> = {
    "YA": "u/album",
    "VR": "u/history"
}

function Look(data: DataPageRenderApplication[2]) {
    for (let index = 0; index < (data?.length || 0); index++) {
        data![index][1] = `https://beta-storage.vercel.app/${data![index][1]}=s600-c0xff0f0f0f-no-rj`
        data![index][2] = `/post/${data![index][2]}`
    }
    return data;
}

/**
 * 
 * @param path /..
 * @param hl en, jp, es, pt
 * @param clientName 0 = mobile | 1 = webpc | 2 = webmob | 3= tv
 */
export async function PageHenadleData(
    ctx: FramewerkServer.Context,
    path: string,
    hl: string,
    clientName: 0 | 1 | 2 | 3,
    au: number,
    L = Auth$getDataLoginData(ctx, au ?? 0),
    searchParams?: URLSearchParams
): Promise<[-11, string] | DataPageRenderApplication> {
    const DL = await L;
    const data: DataPageRenderApplication = ["", null, null, null, null, null, null, [""]]
    const I18N = Lang[hl as "en"] || Lang.en;

    if (!DL && (
        path === "/feed/you" ||
        path === "/feed/follow" ||
        path == "/create/profile_fisrt" ||
        path == "/studio/edit" ||
        path === "/feed" ||
        path === "/create"
    )) {
        const U = new URL(ctx.req.url)
        U.pathname = path;
        data[1] = [
            I18N["signin.title"],
            path === "/feed/follow"
                ? I18N["signin.subtitle.follow"]
                : I18N["sigin.subtitle"],
            path === "/feed/follow" ? "favorite" : "person",
            [
                [`${AUTH_HOST}&hl=${hl}&continue=${encodeURIComponent(U.origin + "/handle_login?next=" + encodeURIComponent(U.href))}`, I18N["u/signin"]]
            ]
        ]
    } else if (
        path == "/create/profile_fisrt" ||
        path == "/studio/edit"
    ) {
        const isNew = path == "/create/profile_fisrt"
        const UD = isNew ? ({
            handle: (Math.random() * 0xffffffffffffff).toString(32),
            name: DL?.data?.name || ""
        }) : (await getDatabase()`select name, handle from photography.profile u where u.owner_id = ${DL!.user_id}`)[0]

        data[9] = [
            isNew ? "Create a new Profile" : "Update your profile",
            [
                [0, isNew ? "Create a new Channel" : "", "main"],
                [3, [
                    [2, "Name", "n"],
                    [0, "n", UD.name],
                    [2, "Handle", "h"],
                    [0, "h", "@" + UD.handle],
                    [1, isNew ? "Create" : "Publish updates", "H"]
                ], ["data:,", "2daw"]],
            ],
            [
                "Close Model"
            ]
        ]
    } else if (path == "/") {
        data[4] = [
            [0, I18N["home.title"], "h1"],
            [0, I18N["home.subtitle"], "oen"]
        ]
    } else if (path == "/feed") {
        const sqData = await getDatabase()`
        select json_agg(json_build_array("0", "1", "2", "3")) as _ from (select 1 as "0", 'https://beta-storage.vercel.app/' || c.storage_id || '=s600-c0xff0f0f0f-no-rj' as "1", ('/post/' || c.id) as "2", a.name as "3" from photography.photo c join photography.profile a on c.profile_id = a.id ORDER BY c.created_at DESC) `
        data[2] = sqData[0]?._ as any;
    } else if (path == "/feed/follow") {
        data[2] = (await getDatabase()`select json_agg(json_build_array(0, b)) as _ FROM (
        
        select 'https://beta-storage.vercel.app/' || p.storage_id || '=s300-c0xff0f0f0f-no-rj' as b from photography.photo p
        join photography.profile_subscription s on s.profile_id = p.id
        join photography.profile u on s.subscriber_id = u.id where u.owner_id = ${DL!.user_id}
        
        )`)[0]._

        if (!data[2]?.length) {
            data[1] = [
                I18N["feed.none"],
                I18N["feed.none/desc"],
                "dynamic_feed",
                [
                    ["/newless", "Newless"]
                ]
            ]
        }

    } else if (path == "/album") {
        const list = searchParams?.get("list");
        if (!list) return [-11, "/"];

        const [ALBUM] = await getDatabase()`select a.name, (select json_agg(json_build_array(type, prof, href)) as _ from (select 1 as type, p.description as name, 'https://beta-storage.vercel.app/' || p.storage_id || '=s400-c0xff0f0f0f-no-rj' as prof, '/post/' || p.id as href from photography.profile_album_contents o join photography.photo p on p.id = o.photo_id where o.album_id = ${list}) limit 32) as c from photography.profile_album a where a.id = ${list}`

        if (ALBUM) {
            data[2] = ALBUM.c
            data[8] = [
                ALBUM.name,
                []
            ]
            if (data[2]?.length) {
                data[8][2] = [
                    data[2][0][2] as any,
                    data[2][0][1],
                    1
                ]
            } else {
                data[1] = [
                    "This album is empty",
                    "here are no tracks in this album yet. Try adding some or explore other albums",
                    "\uf5a4",
                    []
                ]
            }
        } else {
            data[1] = [
                "The album has either been deleted or no longer exists",
                "Try searching for another album or check the spelling",
                "\ueb80",
                [["/", I18N["u/return_to_home"]]]
            ]
        }


    } else if (path == "/feed/you") {
        const [USER_DATA_INTO] = await getDatabase()`select p.storage_id, u.profile as user_storage_id, p.handle, u.name as uname, p.name,  (
            SELECT json_agg(json_build_array(0, "1", "2", path))
            FROM (
                select 0 as "0", 'VR' as "1", (select json_agg(a) from (
                    select 1 as "0", 'https://beta-storage.vercel.app/' || c.storage_id || '=s300-c0xff0f0f0f-no-rj' as "1", ('/post/' || c.id) as "2", a.name as "3" from photography.photo c join photography.profile a on c.profile_id = a.id
                    join photography.view_history_photo vhp on vhp.user_id = p.id and vhp.post_id = c.id
                    ORDER BY vhp.viewed_at DESC
                    limit 8
                ) a ) as "2", '' as path
                union all
                select 0 as "0", 'YA' as "1", (
                select json_agg(json_build_array(3,COALESCE('https://beta-storage.vercel.app/' || (select i.storage_id from photography.profile_album_contents c join photography.photo i on c.photo_id = i.id where c.album_id = a.id limit 1 ) || '=s300-c0xff0f0f0f-no-rj','data:,'),'/album?list=' || a.id,a.name,(select i.base_color from photography.profile_album_contents c join photography.photo i on c.photo_id = i.id where c.album_id = a.id ORDER BY c.id DESC limit 1),a.content_count)) from photography.profile_album a where p.id = a.profile_id limit 8
                ) as "2", '/feed/albums'
            )
        ) AS content, p.hidden from acc.users u left join photography.profile p on p.owner_id = u.id where u.id = ${DL!.user_id}`;
        const last: any = [I18N["u/manager_account"], "B", "account_circle", null, [0, "https://yothness.vercel.app/accounts?au=" + au + "&hl=" + hl]]
        const X = (!USER_DATA_INTO.hidden && USER_DATA_INTO.handle)
        data[3] = [
            [
                `https://beta-storage.vercel.app/${USER_DATA_INTO.storage_id || USER_DATA_INTO.user_storage_id}=s148-c0xff0f0f0f-no-rj`, "",
                X ? "/@" + USER_DATA_INTO.handle : undefined, true, true
            ],
            [USER_DATA_INTO.name || USER_DATA_INTO.uname, X ? [["@" + USER_DATA_INTO.handle]] : [[I18N["require.profile.alert"]]]],
            X ? [
                [I18N["u/see_profile"], "B", "person", null, [0, "/@" + USER_DATA_INTO.handle]],
                [I18N["u/edit_profile"], "B", "edit", null, [0, "/studio/edit"]],
                last
            ] : [[I18N["require.profile.btn"], "H", "person", null, [0, "/create/profile_fisrt"]], last]
        ]

        data[2] = USER_DATA_INTO.content || []
        for (const element of data[2]!) {
            element[1] = BD_I18N[element[1]] ? I18N[BD_I18N[element[1]]] : element[1]
            element
        }
    } else if (path == "/create") {
        const requestedIds = searchParams?.get("r")
        if (requestedIds) {
            const ids = [...new Set(requestedIds.split(",").map((id) => id.trim()))]
            const invalidId = ids.some((id) => !/^[A-Za-z0-9_-]{1,128}$/.test(id))
            if (invalidId) {
                data[6] = { posts: [], error: "The post list contains an invalid ID." }
            } else if (ids.length > 9) {
                data[6] = { posts: [], error: "Select up to 9 posts at a time." }
            } else {
                const database = getDatabase()
                const posts = await database`
                    SELECT
                        p.id::text AS id,
                        'https://beta-storage.vercel.app/' || COALESCE(p.storage_id, '') || '=s1200-c0xff0f0f0f-no-rj' AS "imageSrc",
                        COALESCE(p.description, '') AS description,
                        COALESCE(a.name, '') AS "authorName",
                        COALESCE(a.handle, '') AS "authorHandle",
                        COALESCE('/@' || a.handle, '') AS "authorProfileHref",
                        '/post/' || p.id::text AS "postHref",
                        COALESCE(p.created_at::text, '') AS "createdAt"
                    FROM photography.photo p
                    JOIN photography.profile a ON a.id = p.profile_id
                    WHERE p.id::text = ANY(${database.array(ids)}::text[])
                    ORDER BY array_position(${database.array(ids)}::text[], p.id::text)
                `
                const createPosts: CreateScreenPost[] = posts.map((post) => ({
                    id: String(post.id),
                    imageSrc: String(post.imageSrc),
                    description: String(post.description),
                    authorName: String(post.authorName),
                    authorHandle: String(post.authorHandle),
                    authorProfileHref: String(post.authorProfileHref),
                    postHref: String(post.postHref),
                    createdAt: String(post.createdAt),
                }))
                data[6] = {
                    posts: createPosts,
                    error: createPosts.length ? null : "No posts were found for those IDs.",
                }
            }
        } else {
            data[6] = null
        }
    } else if (path.startsWith("/post/")) {
        path = path.slice(6);
        const UID = DL?.user_id || -1
        const [profile] = await getDatabase()`select a.name,a.handle,p.base_color, p.id, p.storage_id, a.storage_id as sid , p.description, COALESCE((to_jsonb(p)->>'cache_like')::bigint, 0) as cache_like, COALESCE((to_jsonb(p)->>'cache_dislike')::bigint, 0) as cache_dislike, (select id from photography.profile where (${UID} <> -1 AND a.owner_id = ${UID})) as u_id from photography.photo p join photography.profile a on p.profile_id = a.id where p.id = ${path}`
        if (profile) {
            const D = profile.u_id ? `p=${profile.id}&v=${profile.u_id}&l=${Date.now()}` : null
            data[7][0] = profile.description ? profile.description : `Post of ${profile.name}'s`
            data[5] = [
                profile.id,
                [
                    [
                        data[7][0], [
                            [0, `https://beta-storage.vercel.app/${profile.storage_id}=s300-c0xff0f0f0f-no-rj`, 300],
                            [0, `https://beta-storage.vercel.app/${profile.storage_id}=s700-c0xff0f0f0f-no-rj`, 700],
                            [0, `https://beta-storage.vercel.app/${profile.storage_id}=s1200-c0xff0f0f0f-no-rj`, 1200],
                            [0, `https://beta-storage.vercel.app/${profile.storage_id}=s4200-c0xff0f0f0f-no-rj`, 2200],
                        ]
                    ]
                ],
                profile.description || "",
                [profile.name, "/@" + profile.handle, "@" + profile.handle, `https://beta-storage.vercel.app/${profile.sid}=s72-c-no-rj`],
                profile.base_color,
                undefined,
                D ? `${JSON.stringify([D, createHash("sha256").update(`${D}\n${process.env.PASS}`).digest("base64url")])}` : undefined,
                [Number(profile.cache_like || 0), Number(profile.cache_dislike || 0)]
            ]
        } else {

        }
    } else if (path == "/search") {
        const query = searchParams?.get("q")?.trim()
        if (!query) {
            return [-11, "/"]
        }
        const requestedSort = searchParams?.get("sort") || "relevance"
        const sort = ["relevance", "newest", "popular"].indexOf(requestedSort) !== -1
            ? requestedSort
            : "relevance"
        if (sort !== requestedSort) {
            console.warn("Unknown search sort option; using relevance", requestedSort)
        }
        const continuation = decodeSearchContinuation(searchParams?.get("continuation") || null)
        const database = getDatabase()
        const pageSize = 32
        const results = await database`
            WITH candidates AS (
                SELECT
                    4::int AS type,
                    COALESCE(p.name, '') AS name,
                    'https://beta-storage.vercel.app/' || COALESCE(p.storage_id, '') || '=s128-c0xff0f0f0f-no-rj' AS prof,
                    '/@' || p.handle AS href,
                    '@' || p.handle AS handle,
                    'profile:' || p.id::text AS entry_id,
                    NULL::timestamptz AS created_at,
                    0::bigint AS views
                FROM photography.profile p

                UNION ALL

                SELECT
                    1::int AS type,
                    COALESCE(p.description, '') AS name,
                    'https://beta-storage.vercel.app/' || COALESCE(p.storage_id, '') || '=s400-c0xff0f0f0f-no-rj' AS prof,
                    '/post/' || p.id AS href,
                    '' AS handle,
                    'photo:' || p.id::text AS entry_id,
                    p.created_at,
                    COALESCE(v.views, 0)::bigint AS views
                FROM photography.photo p
                LEFT JOIN (
                    SELECT post_id, SUM(view_count) AS views
                    FROM photography.view_history_photo
                    GROUP BY post_id
                ) v ON v.post_id = p.id
            )
            SELECT
                type,
                prof,
                href,
                name,
                handle,
                entry_id,
                created_at,
                views,
                CASE
                    WHEN lower(name) = lower(${query}) OR lower(handle) = lower(${query}) THEN 0
                    WHEN lower(name) LIKE lower(${query}) || '%'
                        OR lower(handle) LIKE lower(${query}) || '%' THEN 1
                    ELSE 2
                END AS relevance
            FROM candidates
            WHERE (name || ' ' || href || ' ' || handle) ILIKE '%' || ${query} || '%'
                AND NOT (entry_id = ANY(${database.array(continuation.entries)}::text[]))
            ORDER BY
                CASE WHEN ${sort} = 'relevance' THEN
                    CASE
                        WHEN lower(name) = lower(${query}) OR lower(handle) = lower(${query}) THEN 0
                        WHEN lower(name) LIKE lower(${query}) || '%'
                            OR lower(handle) LIKE lower(${query}) || '%' THEN 1
                        ELSE 2
                    END
                END ASC NULLS LAST,
                CASE WHEN ${sort} = 'newest' THEN created_at END DESC NULLS LAST,
                CASE WHEN ${sort} = 'popular' THEN views END DESC NULLS LAST,
                created_at DESC NULLS LAST,
                entry_id ASC
            LIMIT ${pageSize + 1}
        `
        const hasMore = results.length > pageSize
        const page = results.slice(0, pageSize)
        data[2] = []
        for (const result of page) {
            if (result.type === 4) {
                data[2].push([4, result.prof, result.href, 0, result.name, result.handle])
            } else {
                data[2].push([1, result.prof, result.href, 0, result.name, result.handle])
            }
        }
        if (hasMore) {
            data[2].push([
                9,
                encodeSearchContinuation({
                    entries: continuation.entries.concat(page.map((item) => item.entry_id)),
                    lengthItemsReadyRender: continuation.lengthItemsReadyRender + page.length,
                }),
            ])
        }

        data[7][0] = `${query}`

        if (data[2]!.length === 0) {
            data[1] = [
                I18N["search.not-found"],
                I18N["search.not-found/desc"],
                "search_off",
                [["/", I18N["u/return_to_home"]]]
            ]
        }

    } else if (path == "/about") {
        data[7][0] = I18N["about.title"]
        data[4] = [
            [1, "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 500 100'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0' y1='0' x2='1' y2='1'%3E%3Cstop offset='0%25' stop-color='%23fca5a5'/%3E%3Cstop offset='100%25' stop-color='%23f472b6'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='500' height='100' rx='0' fill='%23fff1f2'/%3E%3Crect x='220' y='20' width='60' height='60' rx='16' fill='url(%23g)'/%3E%3C/svg%3E", "Light pink background with a small rounded square featuring a red-to-pink gradient in the center", "_a001"],

            [0, "Yothness Photo, " + I18N["about.h1"], "h1"],

            [0, "Photography, Reimagined.", "h2"],
            [0, "Yothness Photo is a modern photography and visual discovery platform designed for creators, photographers, and people who appreciate the art of capturing moments. Inspired by platforms like VSCO, Yothness takes the experience further with a more refined, contemporary, and design-driven approach, creating a space where photography feels more personal, expressive, and immersive.", "p"],

            [0, "A New Perspective on Visual Sharing", "h2"],
            [0, "Yothness reimagines what a photography platform can be. Combining the simplicity of a portfolio with the atmosphere of a visual community, it offers an experience that feels clean, sophisticated, and effortless.", "p"],
            [0, "Its interface embraces modern design principles, thoughtful layouts, elegant typography, subtle interactions, and a carefully curated visual experience. Instead of overwhelming users with unnecessary elements, Yothness puts photography at the center of everything.", "p"],
            [0, "The result is a platform that feels less like a traditional social network and more like a digital gallery — a place where images can breathe, creativity can flow, and visual stories can unfold naturally.", "p"],

            [0, "Your Photography, Your Identity", "h2"],
            [0, "A Personal Creative Space", "h3"],
            [0, "Every creator deserves a space that represents more than just their photographs. Yothness gives users the opportunity to build a visual identity through their images, collections, and personal aesthetic.", "p"],
            [0, "Curated Galleries", "h3"],
            [0, "Organize your photography into beautiful collections and visual stories. From cinematic landscapes and street photography to portraits, architecture, fashion, and everyday moments, each gallery becomes an extension of your creative vision.", "p"],
            [0, "Discover New Perspectives", "h3"],
            [0, "Explore a constantly evolving world of visual inspiration. Discover photographers, creative styles, unexpected compositions, and new ways of seeing the world through a thoughtfully designed discovery experience.", "p"],

            [0, "Designed Around the Visual Experience", "h2"],
            [0, "Yothness believes that the interface should complement the photography, never compete with it. The platform embraces a modern editorial aesthetic, combining spacious compositions, minimal navigation, sophisticated visual hierarchy, and immersive image presentation.", "p"],
            [0, "Less noise. More expression. Better photography experiences.", "p"],

            [0, "Beyond Traditional Photography Platforms", "h2"],
            [0, "While platforms like VSCO helped shape the modern creative photography community, Yothness explores a new direction: a more contemporary, immersive, and design-focused interpretation of that experience.", "p"],
            [0, "It brings together the feeling of a personal photography portfolio, the inspiration of a creative community, and the simplicity of a modern visual platform.", "p"],
            [0, "Yothness isn't about chasing engagement or filling a feed with endless content. It's about creating an environment where quality, individuality, and artistic expression matter.", "p"],

            [0, "A Community Without Creative Limits", "h2"],
            [0, "Photography connects people through perspectives, emotions, and experiences. Yothness aims to bring those connections together in a space where creativity is appreciated and individuality is encouraged.", "p"],

            [0, "The Philosophy Behind Yothness", "h2"],
            [0, "Yothness is built around a simple idea: photography deserves a better digital home. A place where design meets creativity. Where technology enhances artistic expression. Where personal collections feel like exhibitions, profiles feel like portfolios, and discovering photography becomes an experience of its own.", "p"],

            [0, "Welcome to Yothness Photo.", "h2"],
            [0, "Your perspective. Your aesthetic. Your visual world.", "h3"],
            [0, "Yothness Photo — See differently.", "p"],
        ]
    } else {

        const PATH = path.split("/")

        let NEXT = ""
        let ID = ""
        let HANDLE = ""
        let NAME = ""

        const FIRST = PATH[1] || ""

        if (FIRST === "c") {
            ID = PATH[2] || ""
            NEXT = PATH[3] || ""
        } else if (FIRST[0] === "@") {
            HANDLE = FIRST.slice(1)
            NEXT = PATH[2] || ""
        } else {
            NAME = FIRST
            NEXT = PATH[2] || ""
        }
        const [userData] = await getDatabase()`
SELECT
    _.name,
    _.handle,
    _.cache_photo,
    _.cache_subscription,
    _.storage_id,
    _.owner_id,
    _.id,
    (
        SELECT
            CASE
                WHEN ${NEXT || "featured"} = 'featured' THEN (
                    SELECT json_agg(
                        json_build_array(
                            0,
                            CASE
                                WHEN content.type = 1 THEN 'PA'
                                WHEN content.type = 3 THEN 'YA'
                            END,
                            content.items,
                            '/@' || _.handle || '/' ||
                            CASE
                                WHEN content.type = 1 THEN 'posts'
                                WHEN content.type = 3 THEN 'albums'
                            END
                        )
                    )
                    FROM (
                        SELECT
                            type,
                            json_agg(item ORDER BY sort_date DESC) AS items
                        FROM (
                            SELECT
                                1 AS type,
                                json_build_array(
                                    1,
                                    'https://beta-storage.vercel.app/' || c.storage_id || '=s300',
                                    '/post/' || c.id
                                ) AS item,
                                c.created_at AS sort_date
                            FROM (
                                SELECT *
                                FROM photography.photo r
                                WHERE r.profile_id = _.id
                                ORDER BY r.created_at DESC
                                LIMIT 16
                            ) c

                            UNION ALL

                            SELECT
                                3 AS type,
                                json_build_array(
                                    3,
                                    COALESCE(
                                        'https://beta-storage.vercel.app/' || (
                                            SELECT i.storage_id
                                            FROM photography.profile_album_contents ac
                                            JOIN photography.photo i ON ac.photo_id = i.id
                                            WHERE ac.album_id = a.id
                                            ORDER BY ac.id DESC
                                            LIMIT 1
                                        ) || '=s300-c0xff0f0f0f-no-rj',
                                        'data:,'
                                    ),
                                    '/album?list=' || a.id,
                                    a.name,
                                    (
                                        SELECT i.base_color
                                        FROM photography.profile_album_contents ac
                                        JOIN photography.photo i ON ac.photo_id = i.id
                                        WHERE ac.album_id = a.id
                                        ORDER BY ac.id DESC
                                        LIMIT 1
                                    ),
                                    a.content_count
                                ) AS item,
                                a.created_at AS sort_date
                            FROM (
                                SELECT r.*
                                FROM photography.profile_album r
                                WHERE r.profile_id = _.id
                                ORDER BY r.created_at DESC
                                LIMIT 16
                            ) a
                        ) items
                        GROUP BY type
                        ORDER BY type
                    ) content
                )

                WHEN ${NEXT} = 'posts' THEN (
                    SELECT json_agg(
                        json_build_array(
                            1,
                            'https://beta-storage.vercel.app/' || c.storage_id || '=s600',
                            '/post/' || c.id
                        )
                        ORDER BY c.created_at DESC
                    )
                    FROM (
                        SELECT *
                        FROM photography.photo
                        WHERE profile_id = _.id
                        ORDER BY created_at DESC
                        LIMIT 24
                    ) c
                )

                WHEN ${NEXT} = 'albums' THEN (
                    SELECT json_agg(
                        json_build_array(
                            3,
                            COALESCE(
                                'https://beta-storage.vercel.app/' || (
                                    SELECT i.storage_id
                                    FROM photography.profile_album_contents ac
                                    JOIN photography.photo i ON ac.photo_id = i.id
                                    WHERE ac.album_id = a.id
                                    ORDER BY ac.id DESC
                                    LIMIT 1
                                ) || '=s300-c0xff0f0f0f-no-rj',
                                'data:,'
                            ),
                            '/album?list=' || a.id,
                            a.name,
                            (
                                SELECT i.base_color
                                FROM photography.profile_album_contents ac
                                JOIN photography.photo i ON ac.photo_id = i.id
                                WHERE ac.album_id = a.id
                                ORDER BY ac.id DESC
                                LIMIT 1
                            ),
                            a.content_count
                        )
                        ORDER BY a.created_at DESC
                    )
                    FROM (
                        SELECT *
                        FROM photography.profile_album
                        WHERE profile_id = _.id
                        ORDER BY created_at DESC
                        LIMIT 24
                    ) a
                )
            END
    ) AS content
FROM photography.profile _
WHERE
    (${ID} <> '' AND _.id = ${ID})
    OR (${HANDLE} <> '' AND _.handle = ${HANDLE})
    OR (${NAME} <> '' AND _.name ILIKE ${NAME})
LIMIT 1;`
        if (userData) {
    if (NEXT === "posts") {
        const [repostSchema] = await getDatabase()`SELECT to_regclass('photography.photo_repost') IS NOT NULL AS enabled`
        if (repostSchema?.enabled) {
            const repostedPosts = await getDatabase()`
                SELECT json_build_array(
                    1,
                    'https://beta-storage.vercel.app/' || posts.storage_id || '=s600',
                    '/post/' || posts.id
                ) AS item
                FROM (
                    SELECT p.storage_id, p.id, p.created_at
                    FROM photography.photo p
                    WHERE p.profile_id = ${userData.id}

                    UNION ALL

                    SELECT p.storage_id, p.id, r.created_at
                    FROM photography.photo_repost r
                    JOIN photography.photo p ON p.id::text = r.post_id
                    WHERE r.user_id = ${userData.owner_id}
                        AND p.profile_id <> ${userData.id}
                ) posts
                ORDER BY posts.created_at DESC
                LIMIT 24
            `
            userData.content = repostedPosts.map((post) => post.item)
        }
    }
            data[3] = [
                [
                    `https://beta-storage.vercel.app/${userData.storage_id}=s71-c0xff0f0f0f-no-rj`, ""
                ],
                [userData.name, [
                    ["@" + userData.handle],
                    [userData.cache_subscription + "", "", "group"],
                    [userData.cache_photo + "", "", "\ue413"],
                ]],
                [[I18N["u/follow"], "H", null, null, [1, ""], [I18N["u/followed"], "B", null, null, [1, ""]]]],
                [
                    [I18N["u/home"], "/@" + userData.handle + ""],
                    ["Posts", "/@" + userData.handle + "/posts"],
                    [I18N["u/album"], "/@" + userData.handle + "/albums"],
                    [I18N["u/collaborations"], "/@" + userData.handle + "/collabs"],
                ]
            ]
            data[2] = userData.content || []
            if (data[2]!.length) {
                if ((NEXT || "featured") == 'featured') {
                    const d = new Array;
                    for (let index = 0; index < data[2]!.length; index++) {
                        const element = data[2]![index];
                        if (element[0] != 0 || element[2]?.length) {
                            d.push(element)
                        }
                        if (element[0] == 0) {
                            element[1] = I18N[BD_I18N[element[1]]] || "Posts";
                        }
                    }
                    data[2] = d
                }
            } else {
                data[1] = [
                    "No content",
                    "",
                    "block",
                    userData.owner_id === DL?.user_id ? [["/create", I18N["u/create"]]] : []
                ]
            }
        } else {
            data[1] = [
                "User Don't",
                "",
                "person_off",
                []
            ]
        }
    }
    return data
}