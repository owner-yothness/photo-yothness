import FramewerkServer from "hono";
import Lang from "../../internationalization/language.json"
import { CreateScreenPost, DataPageRenderApplication, StudioPageData } from "../../types";
import { getDatabase } from "../../databases/sql";
import { AUTH_HOST } from "../../constants";
import { Auth$getDataLoginData } from "../auth/api";
import { createHash, randomBytes } from "crypto";
import { ContinuationDynamic, SearchParameters } from "../../infra/protobuf/_types";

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

export type SearchSort = 0 | 1 | 2
export type SearchType = 0 | 1 | 2 | 3

export interface SearchParametersValue {
    sort: SearchSort
    type: SearchType
}

export function encodeSearchParameters(sort: SearchSort, type: SearchType = 0): string {
    return Buffer.from(SearchParameters.encode({ sort, type }).finish()).toString("base64url")
}

export function decodeSearchParameters(token: string | null): SearchParametersValue {
    if (!token) return { sort: 0, type: 0 }
    if (token.length > 1_000 || !/^[A-Za-z0-9_-]+$/.test(token)) {
        console.warn("Invalid search parameters token")
        return { sort: 0, type: 0 }
    }
    try {
        const message = SearchParameters.decode(Buffer.from(token, "base64url"))
        const value = SearchParameters.toObject(message, { longs: Number }) as { sort?: unknown, type?: unknown }
        const sort = typeof value.sort === "number" && value.sort >= 0 && value.sort <= 2
            ? value.sort as SearchSort
            : 0
        const type = typeof value.type === "number" && value.type >= 0 && value.type <= 3
            ? value.type as SearchType
            : 0
        return { sort, type }
    } catch (error) {
        console.warn("Failed to decode search parameters token", error)
        return { sort: 0, type: 0 }
    }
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
    searchParams?: URLSearchParams,
    isPageRenderApplication?: boolean
): Promise<[-11, string] | DataPageRenderApplication> {
    const DL = await L;
    const data: DataPageRenderApplication = [null, null, null, null, null, null, null, [""]]
    const I18N = { ...Lang.en, ...Lang[hl as keyof typeof Lang] };
    const U = new URL(ctx.req.url)
    const isStudioRoute = path === "/studio" || path.startsWith("/studio/")

    if (!DL && (
        path === "/feed/you" ||
        path === "/feed/follow" ||
        path == "/create/profile_fisrt" ||
        path == "/studio/edit" ||
        isStudioRoute ||
        path === "/feed" ||
        path === "/create"
    )) {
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
            isNew ? I18N["profile.create.title"] : I18N["profile.update.title"],
            [
                [0, isNew ? I18N["profile.create.channel"] : "", "main"],
                [3, [
                    [2, I18N["profile.name"], "n"],
                    [0, "n", UD.name],
                    [2, I18N["profile.handle"], "h"],
                    [0, "h", "@" + UD.handle],
                    [1, isNew ? I18N["profile.create.submit"] : I18N["profile.publish"], "H"]
                ], ["data:,", "2daw"]],
            ],
            [
                I18N["model.close"]
            ]
        ]
    } else if (isStudioRoute) {
        const database = getDatabase()
        if (!["/studio", "/studio/posts", "/studio/albums", "/studio/analytics", "/studio/settings"].includes(path)) {
            return [-11, "/studio"]
        }
        const section = path === "/studio/posts"
            ? "posts"
            : path === "/studio/albums"
                ? "albums"
                : path === "/studio/analytics"
                    ? "analytics"
                    : path === "/studio/settings"
                        ? "settings"
                        : "home"
        const titles: Record<StudioPageData["section"], string> = {
            home: "Creator Studio",
            posts: "Posts and uploads",
            albums: "Albums and collections",
            analytics: "Analytics",
            settings: "Account settings",
        }
        const loadPosts = section === "posts" || section === "albums"
        const loadAlbums = section === "albums"
        const loadAnalytics = section === "analytics"
        const [studio] = await database`
            WITH profile_target AS (
                SELECT id, name, handle, hidden
                FROM photography.profile
                WHERE owner_id = ${DL!.user_id}
                LIMIT 1
            ),
            views_by_post AS (
                SELECT post_id, sum(view_count)::bigint AS views
                FROM photography.view_history_photo
                GROUP BY post_id
            ),
            profile_posts AS (
                SELECT
                    p.id::text AS id,
                    'https://beta-storage.vercel.app/' || p.storage_id || '=s600-c0xff0f0f0f-no-rj' AS image,
                    COALESCE(p.description, '') AS description,
                    COALESCE(p.alt, '') AS alt,
                    p.created_at,
                    COALESCE(v.views, 0)::bigint AS views,
                    COALESCE((to_jsonb(p)->>'cache_like')::bigint, 0)::bigint AS likes
                FROM photography.photo p
                JOIN profile_target target ON target.id = p.profile_id
                LEFT JOIN views_by_post v ON v.post_id = p.id::text
            ),
            post_metrics AS (
                SELECT
                    count(*)::int AS posts,
                    COALESCE(sum(views), 0)::bigint AS views,
                    COALESCE(sum(likes), 0)::bigint AS likes
                FROM profile_posts
            )
            SELECT
                target.id,
                target.name,
                target.handle,
                target.hidden,
                post_metrics.posts AS posts_count,
                post_metrics.views,
                post_metrics.likes,
                CASE WHEN ${loadPosts} THEN (
                    SELECT COALESCE(json_agg(json_build_object(
                        'id', selected.id,
                        'image', selected.image,
                        'description', selected.description,
                        'alt', selected.alt,
                        'createdAt', selected.created_at::text,
                        'views', selected.views
                    ) ORDER BY selected.created_at DESC), '[]'::json)
                    FROM (
                        SELECT *
                        FROM profile_posts
                        ORDER BY created_at DESC
                        LIMIT 100
                    ) selected
                ) ELSE '[]'::json END AS posts,
                CASE WHEN ${loadAlbums} THEN (
                    SELECT COALESCE(json_agg(json_build_object(
                        'id', album.id::text,
                        'name', album.name,
                        'count', COALESCE(album.content_count, 0)::int,
                        'cover', COALESCE(
                            'https://beta-storage.vercel.app/' || (
                                SELECT photo.storage_id
                                FROM photography.profile_album_contents content
                                JOIN photography.photo photo ON photo.id = content.photo_id
                                WHERE content.album_id = album.id
                                ORDER BY content.id DESC
                                LIMIT 1
                            ) || '=s600-c0xff0f0f0f-no-rj',
                            'data:,'
                        ),
                        'photos', COALESCE((
                            SELECT json_agg(content.photo_id::text ORDER BY content.id)
                            FROM photography.profile_album_contents content
                            WHERE content.album_id = album.id
                        ), '[]'::json)
                    ) ORDER BY album.created_at DESC), '[]'::json)
                    FROM photography.profile_album album
                    WHERE album.profile_id = target.id
                ) ELSE '[]'::json END AS albums,
                CASE WHEN ${loadAnalytics} THEN (
                    SELECT COALESCE(json_agg(json_build_array(daily.day, daily.views) ORDER BY daily.day), '[]'::json)
                    FROM (
                        SELECT
                            to_char(date_trunc('day', history.viewed_at), 'YYYY-MM-DD') AS day,
                            sum(history.view_count)::bigint AS views
                        FROM photography.view_history_photo history
                        JOIN photography.photo photo ON photo.id::text = history.post_id
                        WHERE photo.profile_id = target.id
                            AND history.viewed_at >= now() - interval '6 days'
                        GROUP BY date_trunc('day', history.viewed_at)
                    ) daily
                ) ELSE '[]'::json END AS "viewsByDay"
            FROM profile_target target
            CROSS JOIN post_metrics
        `
        if (!studio) {
            data[1] = [
                "Create a profile to use Studio",
                "Your creator workspace will be available after you create a profile.",
                "person",
                [["/create/profile_fisrt", I18N["require.profile.btn"]]]
            ]
        } else {
            const posts = Array.isArray(studio.posts) ? studio.posts : []
            const albums = Array.isArray(studio.albums) ? studio.albums : []
            const viewsByDay = Array.isArray(studio.viewsByDay) ? studio.viewsByDay : []
            data[11] = {
                section,
                title: titles[section],
                profile: {
                    name: String(studio.name || ""),
                    handle: String(studio.handle || ""),
                    hidden: studio.hidden === true,
                },
                posts: posts.map((post) => ({
                    ...post,
                    id: String(post.id),
                    image: String(post.image),
                    description: String(post.description),
                    alt: String(post.alt),
                    createdAt: String(post.createdAt),
                    views: Number(post.views),
                })),
                albums: albums.map((album) => ({
                    id: String(album.id),
                    name: String(album.name || ""),
                    count: Number(album.count),
                    cover: String(album.cover),
                    photos: Array.isArray(album.photos) ? album.photos.map(String) : [],
                })),
                metrics: {
                    posts: Number(studio.posts_count || 0),
                    views: Number(studio.views || 0),
                    likes: Number(studio.likes || 0),
                },
                viewsByDay: viewsByDay.map((row) =>
                    Array.isArray(row)
                        ? [String(row[0]), Number(row[1])]
                        : [String(row.day), Number(row.views)]
                ),
                accountUrl: `https://yothness.vercel.app/accounts?au=${au}&hl=${encodeURIComponent(hl)}`,
            }
            data[7][0] = `${titles[section]} - ${studio.name || "Yothness"}`
        }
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
                    ["/newless", I18N["feed.newless"]]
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
                    I18N["album.empty.title"],
                    I18N["album.empty.description"],
                    "\uf5a4",
                    []
                ]
            }
            if (isPageRenderApplication && data[2]?.length) {
                const dataEntity: any[] = []
                let o = 0
                for (const item of data[2]) {
                    if (item[0] !== 1) continue
                    if (o > 4) break
                    o++
                    dataEntity.push({
                        "@type": "ImageObject",
                        "name": item[4],
                        "contentUrl": item[2],
                        "thumbnailUrl": U.origin + item[1],
                    })
                }
                data[0] = [{
                    "@context": "https://schema.org",
                    "@type": "CollectionPage",
                    "name": ALBUM.name,
                    "description": `album of photos yothness`,
                    "url": "https://www.exemplo.com.br/album/nome-do-album",
                    "mainEntity": {
                        "@type": "ImageGallery",
                        "name": ALBUM.name,
                        "image": dataEntity
                    }
                }]
            }
        } else {
            data[1] = [
                I18N["album.not_found.title"],
                I18N["album.not_found.description"],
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
                ["Creator Studio", "B", "dashboard", null, [0, "/studio"]],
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
                data[6] = [[], I18N["create.invalid_ids"]]
            } else if (ids.length > 9) {
                data[6] = [[], I18N["create.max_posts"]]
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
                const createPosts: CreateScreenPost[] = posts.map((post): CreateScreenPost => [
                    String(post.id),
                    String(post.imageSrc),
                    String(post.description),
                    String(post.authorName),
                    String(post.authorHandle),
                    String(post.authorProfileHref),
                    String(post.postHref),
                    String(post.createdAt),
                ])
                data[6] = [createPosts, createPosts.length ? null : I18N["create.no_posts"]]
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
            data[7][0] = profile.description
                ? profile.description
                : I18N["post.default_title"].replace("{name}", profile.name)
            data[5] = [
                profile.id,
                [
                    [
                        data[7][0], [
                            [0, `https://beta-storage.vercel.app/${profile.storage_id}=s300-c0xff0f0f0f-no-rj`, 300],
                            [0, `https://beta-storage.vercel.app/${profile.storage_id}=s700-c0xff0f0f0f-no-rj`, 700],
                            [0, `https://beta-storage.vercel.app/${profile.storage_id}=s1200-c0xff0f0f0f-no-rj`, 1200],
                            [0, `https://beta-storage.vercel.app/${profile.storage_id}=s2200-c0xff0f0f0f-no-rj`, 2200],
                            [0, `https://beta-storage.vercel.app/${profile.storage_id}=s4200-c0xff0f0f0f-no-rj`, 4200],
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
        const parameters = decodeSearchParameters(searchParams?.get("pp") || null)
        const sort = parameters.sort
        const type = parameters.type
        data[10] = [
            ["Sort by", [
                [0, "Relevance"],
                [1, "Newest"],
                [2, "Most viewed"],
            ]],
            ["Search for", [
                [0, "All"],
                [1, "Profiles"],
                [2, "Posts"],
                [3, "Albums"],
            ]],
            "Apply",
            Array.from({ length: 12 }, (_, index) => {
                const tokenSort = (index % 3) as SearchSort
                const tokenType = (Math.floor(index / 3)) as SearchType
                return [tokenSort, tokenType, encodeSearchParameters(tokenSort, tokenType)]
            }),
            [sort, type],
        ]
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

                UNION ALL

                SELECT
                    3::int AS type,
                    COALESCE(a.name, '') AS name,
                    COALESCE(
                        'https://beta-storage.vercel.app/' || (
                            SELECT i.storage_id
                            FROM photography.profile_album_contents ac
                            JOIN photography.photo i ON i.id = ac.photo_id
                            WHERE ac.album_id = a.id
                            ORDER BY ac.id DESC
                            LIMIT 1
                        ) || '=s400-c0xff0f0f0f-no-rj',
                        'data:,'
                    ) AS prof,
                    '/album?list=' || a.id AS href,
                    '' AS handle,
                    'album:' || a.id::text AS entry_id,
                    a.created_at,
                    COALESCE(a.content_count, 0)::bigint AS views
                FROM photography.profile_album a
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
                AND (${type} = 0 OR (${type} = 1 AND type = 4) OR (${type} = 2 AND type = 1) OR (${type} = 3 AND type = 3))
                AND NOT (entry_id = ANY(${database.array(continuation.entries)}::text[]))
            ORDER BY
                CASE WHEN ${sort} = 0 THEN
                    CASE
                        WHEN lower(name) = lower(${query}) OR lower(handle) = lower(${query}) THEN 0
                        WHEN lower(name) LIKE lower(${query}) || '%'
                            OR lower(handle) LIKE lower(${query}) || '%' THEN 1
                        ELSE 2
                    END
                END ASC NULLS LAST,
                CASE WHEN ${sort} = 1 THEN created_at END DESC NULLS LAST,
                CASE WHEN ${sort} = 2 THEN views END DESC NULLS LAST,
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
            } else if (result.type === 3) {
                data[2].push([3, result.prof, result.href, result.name, 0, result.views])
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
            [1, "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 500 100'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0' y1='0' x2='1' y2='1'%3E%3Cstop offset='0%25' stop-color='%23fca5a5'/%3E%3Cstop offset='100%25' stop-color='%23f472b6'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='500' height='100' rx='0' fill='%23fff1f2'/%3E%3Crect x='220' y='20' width='60' height='60' rx='16' fill='url(%23g)'/%3E%3C/svg%3E", I18N["about.banner.alt"], "_a001"],

            [0, "Yothness Photo, " + I18N["about.h1"], "h1"],

            [0, I18N["about.tagline"], "h2"],
            [0, I18N["about.intro"], "p"],

            [0, I18N["about.perspective.title"], "h2"],
            [0, I18N["about.perspective.portfolio"], "p"],
            [0, I18N["about.perspective.interface"], "p"],
            [0, I18N["about.perspective.gallery"], "p"],

            [0, I18N["about.identity.title"], "h2"],
            [0, I18N["about.identity.space.title"], "h3"],
            [0, I18N["about.identity.space"], "p"],
            [0, I18N["about.identity.galleries.title"], "h3"],
            [0, I18N["about.identity.galleries"], "p"],
            [0, I18N["about.identity.discovery.title"], "h3"],
            [0, I18N["about.identity.discovery"], "p"],

            [0, I18N["about.visual.title"], "h2"],
            [0, I18N["about.visual.description"], "p"],
            [0, I18N["about.visual.tagline"], "p"],

            [0, I18N["about.platforms.title"], "h2"],
            [0, I18N["about.platforms.description"], "p"],
            [0, I18N["about.platforms.portfolio"], "p"],
            [0, I18N["about.platforms.purpose"], "p"],

            [0, I18N["about.community.title"], "h2"],
            [0, I18N["about.community.description"], "p"],

            [0, I18N["about.philosophy.title"], "h2"],
            [0, I18N["about.philosophy.description"], "p"],

            [0, I18N["about.welcome.title"], "h2"],
            [0, I18N["about.welcome.subtitle"], "h3"],
            [0, I18N["about.welcome.tagline"], "p"],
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
    EXISTS (
        SELECT 1
        FROM photography.profile_subscription subscription
        JOIN photography.profile follower ON follower.id = subscription.subscriber_id
        WHERE subscription.profile_id = _.id
            AND follower.owner_id = ${DL?.user_id ?? -1}
    ) AS is_following,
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
                        posts.item ORDER BY posts.created_at DESC
                    )
                    FROM (
                        SELECT
                            json_build_array(
                                1,
                                'https://beta-storage.vercel.app/' || photo.storage_id || '=s600',
                                '/post/' || photo.id
                            ) AS item,
                            photo.created_at
                        FROM photography.photo photo
                        WHERE photo.profile_id = _.id

                        UNION ALL

                        SELECT
                            json_build_array(
                                1,
                                'https://beta-storage.vercel.app/' || photo.storage_id || '=s600',
                                '/post/' || photo.id
                            ) AS item,
                            repost.created_at
                        FROM photography.photo_repost repost
                        JOIN photography.photo photo
                            ON photo.id::text = repost.post_id
                        WHERE to_regclass('photography.photo_repost') IS NOT NULL
                            AND repost.user_id = _.owner_id
                            AND photo.profile_id <> _.id
                    ) posts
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
            if (isPageRenderApplication) {
                data[0] = [
                    {
                        "@context": "https://schema.org",
                        "@type": "ProfilePage",
                        "name": userData.name,
                        "url": U.origin + "/@" + userData.handle,
                        "mainEntity": {
                            "@type": "Person",
                            "name": userData.name,
                            "url": U.origin + "/@" + userData.handle,
                            "description": userData.description || "",
                            "image": userData.image || "data:,",
                            "jobTitle": "Photographer",
                            "sameAs": [
                            ]
                        }
                    }
                ]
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
                DL && String(userData.owner_id) === String(DL.user_id)
                    ? []
                    : [[
                        userData.is_following ? I18N["u/followed"] : I18N["u/follow"],
                        userData.is_following ? "B" : "H",
                        null,
                        null,
                        [1, userData.id],
                        null,
                        "follow",
                        userData.is_following === true
                    ]],
                [
                    [I18N["u/home"], "/@" + userData.handle + ""],
                    [I18N["profile.posts"], "/@" + userData.handle + "/posts"],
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
                            element[1] = I18N[BD_I18N[element[1]]] || I18N["profile.posts"];
                        }
                    }
                    data[2] = d
                }
            } else {
                data[1] = [
                    I18N["profile.no_content"],
                    "",
                    "block",
                    userData.owner_id === DL?.user_id ? [["/create", I18N["u/create"]]] : []
                ]
            }
        } else {
            data[1] = [
                I18N["profile.not_found"],
                "",
                "person_off",
                []
            ]
        }
    }
    return data
}