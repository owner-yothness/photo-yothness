import { databaseConfigured, getDatabase } from "../../databases/sql";

const MAX_URL_LENGTH = 2048;
const MAX_URL_BYTES = 1800;



export default async function LOG(type: string, target: string, rawUrl: string, query?: string): Promise<204 | 400 | 503> {
  if (!rawUrl || rawUrl.length > MAX_URL_LENGTH) {
    return 400;
  }

  if (process.env.NODE_ENV === "development") return 204;

  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    return 400;
  }

  if (
    Buffer.byteLength(url.href, "utf8") > MAX_URL_BYTES
  ) {
    return 400;
  }

  if (!databaseConfigured()) {
    return 503;
  }

  await getDatabase()`
    INSERT INTO extensions.logs (event_type, target, url, query)
    VALUES (${type}, ${target}, ${url.href}, ${query||""})
    ON CONFLICT (event_type, target, url) DO UPDATE
    SET occurrences = logs.occurrences + 1,
        updated_at = now()
  `;

  return 204;
}