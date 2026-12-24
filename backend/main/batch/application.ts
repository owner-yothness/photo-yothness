import FramewerkServer from "hono";
import { CreateScreenI18n, CreateScreenPost, DataPageRenderApplication, PageExtraData, PageRenderResult, StudioAlbumItem, StudioI18n, StudioPageData, StudioPostItem } from "../../types/main";
import { getDatabase } from "../../database/context.sql";
import { AUTH_HOST } from "../../constants";
import { createHash, randomBytes } from "crypto";
import { ContinuationDynamic, SearchParameters } from "../../proto/proto.lockups";
import I18N_DATA from "../internationalization/main";
import { Auth$getDataLoginData } from "../authentication/api";
import { Auth$$getProfileData } from "../authentication/auth";
import { UserDataLogin } from "../../proto/proto.config";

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

const BD_I18N: Record<string, keyof typeof I18N_DATA.en> = {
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
    L: null | UserDataLogin["users"][0] | Promise<null | UserDataLogin["users"][0]> = Auth$getDataLoginData(ctx, au ?? 0),
    searchParams?: URLSearchParams,
    isPageRenderApplication?: boolean
): Promise<PageRenderResult> {
    const w = Auth$$getProfileData(ctx)
    if (w === 0) {
        const U = new URL(ctx.req.url);
        U.pathname = path
        return [-11, `${AUTH_HOST}&hl=${hl}&continue=${encodeURIComponent(U.origin + "/handle_login?next=" + encodeURIComponent(U.href))}`]
    }

    const USER_DATA = Auth$$getProfileData(ctx)
    const DL = await L;
    const data: DataPageRenderApplication = [null, null, null, null, null, null, null, [""]]
    const I18N = I18N_DATA[hl as keyof typeof I18N_DATA]
    const U = new URL(ctx.req.url)
    const isStudioRoute = path === "/studio" || path.startsWith("/studio/")
    let extra: PageExtraData | undefined

    if ((!DL || USER_DATA == 0 || !USER_DATA) && (
        path === "/feed/you" ||
        path === "/create/album" ||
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
            I18N["sigin.subtitle"],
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
        const UD = USER_DATA ? (await getDatabase()`select name, handle from photography.profile u where u.owner_id = ${parseInt(USER_DATA[1], 32)} and u.id = ${USER_DATA[2]}`)[0] : {}

        data[9] = [
            isNew ? I18N["profile.create.title"] : I18N["profile.update.title"],
            [
                [0, isNew ? I18N["profile.create.title"] : "", "main"],
                [3, [
                    [2, I18N["profile.name"], "n"],
                    [0, "n", UD.name],
                    [2, I18N["profile.handle"], "h"],
                    [0, "h", "@" + UD.handle],
                    [1, isNew ? I18N["u/create"] : I18N["profile.publish"], "H"]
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
        const titles: Record<StudioPageData[0], string> = {
            home: "Creator Studio",
            posts: I18N["u/post_and_uploads"],
            albums: "Albums and collections",
            analytics: I18N["u/analytics"],
            settings: I18N["u/account_settings"],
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
                    SELECT COALESCE(json_agg(json_build_array(
                        selected.id,
                        selected.image,
                        selected.description,
                        selected.alt,
                        selected.created_at::text,
                        selected.views
                    ) ORDER BY selected.created_at DESC), '[]'::json)
                    FROM (
                        SELECT *
                        FROM profile_posts
                        ORDER BY created_at DESC
                        LIMIT 100
                    ) selected
                ) ELSE '[]'::json END AS posts,
                CASE WHEN ${loadAlbums} THEN (
                    SELECT COALESCE(json_agg(json_build_array(
                        album.id::text,
                        album.name,
                        COALESCE(album.content_count, 0)::int,
                        COALESCE(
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
                        COALESCE((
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
                I18N["u/create.prof.studio"],
                I18N["u/create.prof.studio.desc"],
                "person",
                [["/create/profile_fisrt", I18N["require.profile.btn"]]]
            ]
        } else {
            const posts = Array.isArray(studio.posts) ? studio.posts : []
            const albums = Array.isArray(studio.albums) ? studio.albums : []
            const viewsByDay = Array.isArray(studio.viewsByDay) ? studio.viewsByDay : []
            extra = [1, [
                section,
                titles[section],
                [
                    String(studio.name || ""),
                    String(studio.handle),
                    studio.hidden === true,
                ],
                posts.map((post): StudioPostItem => [
                    String(post[0]),
                    String(post[1]),
                    String(post[2]),
                    String(post[3]),
                    String(post[4]),
                    Number(post[5]),
                ]),
                albums.map((album): StudioAlbumItem => [
                    String(album[0]),
                    String(album[1] || ""),
                    Number(album[2]),
                    String(album[3]),
                    Array.isArray(album[4]) ? album[4].map(String) : [],
                ]),
                [
                    Number(studio.posts_count || 0),
                    Number(studio.views || 0),
                    Number(studio.likes || 0),
                ],
                viewsByDay.map((row) => [String(row[0]), Number(row[1])]),
                `https://yothness.vercel.app/accounts?au=${au}&hl=${encodeURIComponent(hl)}`,
                [
                    I18N["l/studio_sections"],
                    [
                        ["/studio", I18N["u/overview"]],
                        ["/studio/posts", I18N["u/post_and_uploads"]],
                        ["/studio/albums", "Albums and collections"],
                        ["/studio/analytics", I18N["u/analytics"]],
                        ["/studio/settings", I18N["u/settings"]],
                    ],
                ],
                [
                    [
                        "The server returned an invalid response",
                        "Could not save your changes",
                        "Saved",
                        "Could not reach the server",
                    ],
                    [
                        "{name}",
                        "creator",
                        "Posts",
                        "Views",
                        "Likes",
                        "Create a story",
                        "Manage posts",
                        "Manage collections",
                    ],
                    [
                        "Upload a photo",
                        "JPEG, PNG, WebP or AVIF. Uploads are checked before publishing.",
                        "Upload",
                        "Choose an image to upload",
                        "Upload failed",
                        I18N["u/yours_posts"],
                        "Caption",
                        "Image description",
                        "Save",
                        "{view}",
                        "No posts yet. Upload your first photo above.",
                    ],
                    [
                        "Collection name",
                        "Create collection",
                        "Choose one of your posts",
                        "Add photo",
                        "Delete collection",
                        'Delete "{name}"? Its collection entries will be removed; photos will remain.',
                        "Rename",
                        "{count} photos",
                        "Included posts",
                        "Remove {description}",
                        "Your collections",
                        "Create collections and add your published photos.",
                        "No collections yet.",
                    ],
                    [
                        "Published posts",
                        "Total views",
                        "Total likes",
                        "last 7 days",
                        "No views recorded in the last 7 days.",
                    ],
                    [
                        "Profile visibility",
                        "Profile is hidden",
                        "Profile is public",
                        "Your profile is hidden from public profile pages.",
                        "Your profile and published work can be discovered by visitors.",
                        "Make profile public",
                        "Hide profile",
                        I18N["u/account_management"],
                        I18N["u/account_management.desc"],
                        I18N["u/manager_account"],
                    ],
                    [
                        "YOTHNESS PHOTO",
                        "?",
                        I18N["u/see_profile"],
                    ],
                ],
            ]]
            data[7][0] = `${titles[section]} - ${studio.name}`
        }
    } else if (path == "/") {
        if (DL) {
            const [homeFeed] = await getDatabase()`
                WITH viewer AS (
                    SELECT id
                    FROM photography.profile
                    WHERE owner_id = ${DL.user_id}
                    LIMIT 1
                ),
                viewed AS (
                    SELECT photo.id, photo.content_id
                    FROM photography.view_history_photo history
                    JOIN viewer ON viewer.id = history.user_id
                    JOIN photography.photo photo ON photo.id = history.post_id
                    ORDER BY history.viewed_at DESC
                    LIMIT 100
                ),
                candidates AS (
                    SELECT
                        photo.id,
                        photo.storage_id,
                        photo.created_at,
                        profile.name,
                        history.post_id IS NOT NULL AS has_viewed,
                        (
                            SELECT MIN(bit_count((('x' || encode(photo.content_id, 'hex'))::bit varying) # (('x' || encode(viewed.content_id, 'hex'))::bit varying)))
                            FROM viewed
                            WHERE photo.content_id IS NOT NULL
                                AND viewed.content_id IS NOT NULL
                        ) AS related_distance
                    FROM photography.photo photo
                    JOIN photography.profile profile ON profile.id = photo.profile_id
                    LEFT JOIN viewer ON true
                    LEFT JOIN photography.view_history_photo history
                        ON history.user_id = viewer.id
                        AND history.post_id = photo.id
                    WHERE NOT profile.hidden
                )
                SELECT json_agg(
                    json_build_array(1, public_posts.image, public_posts.href, public_posts.name)
                    ORDER BY
                        CASE
                            WHEN NOT public_posts.has_viewed AND public_posts.related_distance BETWEEN 1 AND 12 THEN 0
                            WHEN NOT public_posts.has_viewed THEN 1
                            ELSE 2
                        END,
                        CASE
                            WHEN NOT public_posts.has_viewed
                                AND public_posts.related_distance BETWEEN 1 AND 12
                                THEN public_posts.related_distance
                        END ASC NULLS LAST,
                        public_posts.created_at DESC
                ) AS items
                FROM (
                    SELECT
                        'https://beta-storage.vercel.app/' || storage_id || '=s600-c0xff0f0f0f-no-rj' AS image,
                        '/post/' || id AS href,
                        name,
                        created_at,
                        has_viewed,
                        related_distance
                    FROM candidates
                    ORDER BY
                        CASE
                            WHEN NOT has_viewed AND related_distance BETWEEN 1 AND 12 THEN 0
                            WHEN NOT has_viewed THEN 1
                            ELSE 2
                        END,
                        CASE
                            WHEN NOT has_viewed AND related_distance BETWEEN 1 AND 12
                                THEN related_distance
                        END ASC NULLS LAST,
                        created_at DESC
                    LIMIT 32
                ) public_posts
            `
            data[2] = Array.isArray(homeFeed?.items) ? homeFeed.items as any : []
        }
        if (!DL || !data[2]?.length) {
            data[4] = [
                [0, I18N["home.title"], "h1"],
                [0, I18N["home.subtitle"], "oen"]
            ]
        }
    } else if (path == "/feed") {
        const sqData = await getDatabase()`
            SELECT json_agg(json_build_array(1, image, href, name)) AS _
            FROM (
                SELECT
                    'https://beta-storage.vercel.app/' || photo.storage_id || '=s600-c0xff0f0f0f-no-rj' AS image,
                    '/post/' || photo.id AS href,
                    profile.name,
                    photo.created_at
                FROM photography.photo photo
                JOIN photography.profile profile ON profile.id = photo.profile_id
                WHERE NOT profile.hidden
                ORDER BY photo.created_at DESC
            ) public_posts
        `
        data[2] = sqData[0]?._ as any;
    } else if (path == "/create/album") {
        data[9] = [
            I18N["album.new.title"],
            [
                [3, [
                    [2, I18N["u/title"], "n"],
                    [0, "n", "", I18N["title.choose"]],
                    [1, I18N["u/create"], "H"]
                ], ["data:,", "2daw"]],
            ],
            [
                I18N["model.close"]
            ]
        ]



    } else if (path == "/feed/follow") {
        data[2] = (await getDatabase()`
            SELECT json_agg(json_build_array(0, public_posts.image)) AS _
            FROM (
                SELECT
                    'https://beta-storage.vercel.app/' || photo.storage_id || '=s300-c0xff0f0f0f-no-rj' AS image
                FROM photography.photo photo
                JOIN photography.profile creator ON creator.id = photo.profile_id
                JOIN photography.profile_subscription subscription
                    ON subscription.profile_id = creator.id
                JOIN photography.profile viewer ON viewer.id = subscription.subscriber_id
                WHERE viewer.owner_id = ${DL!.user_id}
                    AND NOT creator.hidden
                ORDER BY photo.created_at DESC
            ) public_posts
        `)[0]._

        if (!data[2]?.length) {
            data[1] = [
                I18N["feed.none"],
                I18N["feed.none/desc"],
                "dynamic_feed",
                [

                ]
            ]
        }

    } else if (path == "/album") {
        const list = searchParams?.get("list");
        if (!list) return [-11, "/"];

        const [ALBUM] = await getDatabase()`
            SELECT
                album.name,
                (
                    SELECT json_agg(json_build_array(1, image, href))
                    FROM (
                        SELECT
                            'https://beta-storage.vercel.app/' || photo.storage_id || '=s400-c0xff0f0f0f-no-rj' AS image,
                            '/post/' || photo.id AS href
                        FROM photography.profile_album_contents contents
                        JOIN photography.photo photo ON photo.id = contents.photo_id
                        JOIN photography.profile creator ON creator.id = photo.profile_id
                        WHERE contents.album_id = album.id
                            AND NOT creator.hidden
                        LIMIT 32
                    ) visible_photos
                ) AS c
            FROM photography.profile_album album
            JOIN photography.profile owner ON owner.id = album.profile_id
            WHERE album.id = ${list}
                AND NOT owner.hidden
        `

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
                    where NOT a.hidden OR a.owner_id = ${DL!.user_id}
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
        data[2] = USER_DATA_INTO.content || [];
        // @ts-ignore
        (data[2]![1][2] ??= []).unshift([3, "data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2024%2024%22%20height%3D%2224px%22%20width%3D%2224px%22%20fill%3D%22%23fff%22%3E%3Cg%20transform%3D%22translate%287.2%207.2%29%20scale%280.4%29%22%3E%3Cpath%20d%3D%22M4%2C16q-0.42%2C0-0.71-0.29T3%2C15t0.29-0.71T4%2C14H9q0.43%2C0%200.71%2C0.29T10%2C15T9.71%2C15.71T9%2C16H4Zm0-4q-0.42%2C0-0.71-0.29Q3%2C11.43%203%2C11t0.29-0.71T4%2C10h9q0.43%2C0%200.71%2C0.29T14%2C11t-0.29%2C0.71T13%2C12H4ZM4%2C8Q3.58%2C8%203.29%2C7.71Q3%2C7.43%203%2C7T3.29%2C6.29T4%2C6h9q0.43%2C0%200.71%2C0.29T14%2C7T13.71%2C7.71T13%2C8H4ZM16.29%2C19.71Q16%2C19.43%2016%2C19V16H13q-0.42%2C0-0.71-0.29T12%2C15t0.29-0.71T13%2C14h3V11q0-0.43%200.29-0.71T17%2C10t0.71%2C0.29T18%2C11v3h3q0.43%2C0%200.71%2C0.29T22%2C15t-0.29%2C0.71T21%2C16H18v3q0%2C0.43-0.29%2C0.71T17%2C20t-0.71-0.29Z%22%2F%3E%3C%2Fg%3E%3C%2Fsvg%3E", "/create/album", I18N["album.new"], 0x888888, -1])
        for (const element of data[2]!) {
            element[1] = BD_I18N[element[1]] ? I18N[BD_I18N[element[1]]] : element[1]
            element
        }
    } else if (path == "/create") {
        const [w] = await getDatabase()`select storage_id from photography.profile where id = ${(USER_DATA as any)[2]} and not hidden`
        if (w) {
            const createI18n: CreateScreenI18n = [
                [I18N["u/post"], I18N["profile.picture"]],
                I18N["profile.picture.change"],
                I18N["u/back"],
                I18N["u/publish"],
                I18N["upload.post"],
                I18N["upload.post/desc"],
                I18N["u/drop"]
            ]
            data[6] = [[], [
                "",
                [
                    `https://beta-storage.vercel.app/${w.storage_id}=s600-c`,
                    "/_/Run/Upload/Profile",
                    "/_/Run/Upload",
                ]
            ], createI18n]
        } else {
            data[1] = [
                I18N["require.profile.alert"],
                "",
                "\uf3dd",
                [["/create/profile_fisrt", I18N["require.profile.btn"]]]
            ]
        }
    } else if (path.startsWith("/post/")) {
        path = path.slice(6);
        const UID = DL?.user_id || -1
        const database = getDatabase()
        const [profile] = await database`
            SELECT
                a.name,
                a.handle,
                p.base_color,
                p.id,
                p.storage_id,
                a.storage_id AS sid,
                p.description,
                p.content_id::text AS content_id,
                COALESCE((to_jsonb(p)->>'cache_like')::bigint, 0) AS cache_like,
                COALESCE((to_jsonb(p)->>'cache_dislike')::bigint, 0) AS cache_dislike,
                (
                    SELECT viewer.id
                    FROM photography.profile viewer
                    WHERE ${UID} <> -1
                        AND viewer.owner_id = ${UID}
                    LIMIT 1
                ) AS viewer_id,
                (a.owner_id = ${UID}) AS is_owner
            FROM photography.photo p
            JOIN photography.profile a ON p.profile_id = a.id
            WHERE p.id = ${path}
                AND (NOT a.hidden OR a.owner_id = ${UID})
        `
        if (profile) {
            const D = profile.viewer_id ? `p=${profile.id}&v=${profile.viewer_id}&l=${Date.now()}` : null

            data[7][0] = profile.description
                ? profile.description
                : I18N["post.default_title"].replace("$NAME", profile.name)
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
                [Number(profile.cache_like || 0), Number(profile.cache_dislike || 0)],
                profile.is_owner === true,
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
        extra = [0, [
            [I18N["u/sort_by"], [
                [0, "Relevance"],
                [1, "Newest"],
                [2, "Most viewed"],
            ]],
            ["Search for", [
                [0, I18N["u/all"]],
                [1, "Profiles"],
                [2, "Posts"],
                [3, I18N["u/album"]],
            ]],
            "Apply",
            Array.from({ length: 12 }, (_, index) => {
                const tokenSort = (index % 3) as SearchSort
                const tokenType = (Math.floor(index / 3)) as SearchType
                return [tokenSort, tokenType, encodeSearchParameters(tokenSort, tokenType)]
            }),
            [sort, type],
        ]]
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
                WHERE NOT p.hidden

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
                JOIN photography.profile owner ON owner.id = p.profile_id
                    AND NOT owner.hidden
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
                            JOIN photography.profile image_owner ON image_owner.id = i.profile_id
                            WHERE ac.album_id = a.id
                                AND NOT image_owner.hidden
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
                JOIN photography.profile owner ON owner.id = a.profile_id
                    AND NOT owner.hidden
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
            [1, "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 500 100'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0' y1='0' x2='1' y2='1'%3E%3Cstop offset='0%25' stop-color='%23fca5a5'/%3E%3Cstop offset='100%25' stop-color='%23f472b6'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='500' height='100' rx='0' fill='%23fff1f2'/%3E%3Crect x='220' y='20' width='60' height='60' rx='16' fill='url(%23g)'/%3E%3C/svg%3E", "", "_a001"],

            [0, I18N["about.title"], "h1"],
            [0, I18N["about.span"], "wadl"],
            [2, "Company: Yotheness", "https://yothness.vercel.app"],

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
                                            JOIN photography.profile image_owner ON image_owner.id = i.profile_id
                                            WHERE ac.album_id = a.id
                                                AND NOT image_owner.hidden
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
                                        JOIN photography.profile image_owner ON image_owner.id = i.profile_id
                                        WHERE ac.album_id = a.id
                                            AND NOT image_owner.hidden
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
                        JOIN photography.profile source_profile
                            ON source_profile.id = photo.profile_id
                            AND NOT source_profile.hidden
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
                                    JOIN photography.profile image_owner ON image_owner.id = i.profile_id
                                    WHERE ac.album_id = a.id
                                        AND NOT image_owner.hidden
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
                                JOIN photography.profile image_owner ON image_owner.id = i.profile_id
                                WHERE ac.album_id = a.id
                                    AND NOT image_owner.hidden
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
WHERE (
    (${ID} <> '' AND _.id = ${ID})
    OR (${HANDLE} <> '' AND _.handle = ${HANDLE})
    OR (${NAME} <> '' AND _.name ILIKE ${NAME})
)
    AND (NOT _.hidden OR _.owner_id = ${DL?.user_id ?? -1})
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
                    [I18N["u/posts"], "/@" + userData.handle + "/posts"],
                    [I18N["u/album"], "/@" + userData.handle + "/albums"],
                    [I18N["u/collaborations"], "/@" + userData.handle + "/collabs"],
                ]
            ]
            data[7] = [
                userData.name,
                " ",
                `https://beta-storage.vercel.app/${userData.storage_id}=s420-c-no-rj`,
                " ",
                "/@" + userData.handle,
                "summary"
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
                            element[1] = I18N[BD_I18N[element[1]]] || I18N["u/posts"];
                        }
                    }
                    data[2] = d
                }
            } else {
                data[1] = [
                    I18N["u/no_content"],
                    "",
                    "block",
                    userData.owner_id === DL?.user_id ? [["/create", I18N["u/create"]]] : []
                ]
            }
        } else {
            data[1] = [
                I18N["u/user_not_found"],
                "",
                "person_off",
                []
            ]
        }
    }
    return [data, extra]
}