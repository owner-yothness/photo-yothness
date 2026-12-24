import version from "../../out.json";

export const isDev = !process.env.VERCEL;
export const STATIC_PATH = isDev ? `http://localhost:8080/${version.v}/` : `/s/_/${version.v}/`;
export const IMAGE_FAVICON_MAIN = "/s/static/12/img/favicon.ico"
export const AUTH_HOST = `https://yothness.vercel.app/serviceLogin?${isDev ?"XXP=RUN&":""}source=yphoto`
export const USER_DATA_UAA = `https://yothness.vercel.app/widget/menu?${isDev ?"XXP=RUN&":""}source=yphoto`

export const MAX_UPLOAD_BYTES = 32 * 1024 * 1024
