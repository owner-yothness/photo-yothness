import sharp from "sharp";
import isFamilySafe from "./main.safety";
import MakeAUploadOnStorageDataBase_Metadata from "./main.info";
import MakeAUploadOnStorageDataBase_Storage from "./main.storage";
import { Auth$$getProfileData } from "../main/authentication/auth";

/** @module OP_MAIN_UPLOAD */
export default async function MakeAUploadOnStorageDataBase(storage_Id: string, file: File, typeOfImage: undefined | "M" | "S" | "SM", maxWidth = 6144): Promise<{
    error?: string;
    INFO?: {
        contentId: string;
        aspect: number | undefined;
        dominant: number | undefined;
    } | undefined;
    image_buffer?: Buffer<ArrayBuffer>;
}> {
    const DATA_ERR = await isFamilySafe(file);

    if (DATA_ERR && DATA_ERR.error) {
        return DATA_ERR
    }

    const buffer = Buffer.from(await file.arrayBuffer());

    const [INFO, SB] = await Promise.all([
        typeOfImage ? MakeAUploadOnStorageDataBase_Metadata(buffer, typeOfImage) : undefined,
        sharp(buffer)
            .rotate()
            .resize({
                width: maxWidth,
                withoutEnlargement: true,
                fit: 'inside'
            })
            .jpeg({
                quality: 90,
                mozjpeg: true,
                chromaSubsampling: '4:4:4'
            })
            .toBuffer()
    ])


    await MakeAUploadOnStorageDataBase_Storage(storage_Id, SB)



    return {
        error: undefined,
        INFO,
        image_buffer: SB
    };
}