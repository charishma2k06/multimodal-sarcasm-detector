import { FFmpeg } from "@ffmpeg/ffmpeg";
import { toBlobURL } from "@ffmpeg/util";

let ffmpegInstance: FFmpeg | null = null;

/**
 * Returns a singleton instance of WASM FFmpeg,
 * loading it dynamically to prevent server-side rendering issues.
 */
export async function getFFmpeg(): Promise<FFmpeg> {
    if (ffmpegInstance) {
        return ffmpegInstance;
    }

    const ffmpeg = new FFmpeg();

    // Load FFmpeg resources from unpkg CDN
    const baseURL = "https://unpkg.com/@ffmpeg/core@0.12.6/dist/umd";

    await ffmpeg.load({
        coreURL: await toBlobURL(`${baseURL}/ffmpeg-core.js`, "text/javascript"),
        wasmURL: await toBlobURL(`${baseURL}/ffmpeg-core.wasm`, "application/wasm"),
    });

    ffmpegInstance = ffmpeg;
    return ffmpegInstance;
}

/**
 * Utility function to slice a video clip using FFmpeg WASM.
 * @param videoFile - Original input file
 * @param startSec - Start timestamp in seconds
 * @param durationSec - Duration of segment in seconds
 */
export async function sliceVideoClip(
    videoFile: File,
    startSec: number,
    durationSec: number
): Promise<Blob> {
    const ffmpeg = await getFFmpeg();

    const inputFileName = "input.mp4";
    const outputFileName = "output_slice.mp4";

    // Write file to FFmpeg virtual memory
    const fileData = new Uint8Array(await videoFile.arrayBuffer());
    await ffmpeg.writeFile(inputFileName, fileData);

    // Execute slice command: ffmpeg -ss [start] -i [input] -t [duration] -c copy [output]
    await ffmpeg.exec([
        "-ss",
        startSec.toString(),
        "-i",
        inputFileName,
        "-t",
        durationSec.toString(),
        "-c",
        "copy",
        outputFileName,
    ]);

    // Read resulting slice from virtual memory
    const data = await ffmpeg.readFile(outputFileName);
    const outputBlob = new Blob([data as unknown as BlobPart], { type: "video/mp4" });

    // Clean up virtual files
    await ffmpeg.deleteFile(inputFileName);
    await ffmpeg.deleteFile(outputFileName);

    return outputBlob;
}
