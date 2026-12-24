
/** @module OP_MAIN_UPLOAD.METADATA */
import sharp from "sharp";
const size = 64;

export default async function MakeAUploadOnStorageDataBase_Metadata(
    buffer: Buffer<ArrayBuffer> | ArrayBuffer,
    T: "M" | "S" | "SM"
) {
    const image = sharp(buffer);

    const [stats, metadata, pixels] = await Promise.all([
        (T == "SM" || T == "S") && image.clone().stats(),
        (T == "SM" || T == "M") && image.clone().metadata(),
        T === "SM" && image.resize(size, size, { fit: "fill" })
            .greyscale()
            .raw()
            .toBuffer()
    ]);

    let hash = 0n;

    if (pixels) {
        const dct = (u: number, v: number) => {
            let sum = 0;

            for (let y = 0; y < size; y++) {
                for (let x = 0; x < size; x++) {
                    sum +=
                        pixels[y * size + x] *
                        Math.cos(((2 * x + 1) * u * Math.PI) / (2 * size)) *
                        Math.cos(((2 * y + 1) * v * Math.PI) / (2 * size));
                }
            }

            return sum;
        };

        const values: number[] = [];

        for (let y = 0; y < 8; y++) {
            for (let x = 0; x < 8; x++) {
                values.push(dct(x, y));
            }
        }

        const sorted = [...values.slice(1)].sort((a, b) => a - b);
        const median = sorted[Math.floor(sorted.length / 2)];

        let hash = 0n;

        for (let i = 0; i < 64; i++) {
            if (values[i] > median) {
                hash |= 1n << BigInt(i);
            }
        }

    }


    return {
        contentId: hash.toString(16).padStart(16, "0"),
        aspect: metadata ? metadata.width / metadata.height : undefined,
        dominant: stats ? ((stats.dominant.r << 16) | (stats.dominant.g << 8) | stats.dominant.b) : undefined
    };
}
