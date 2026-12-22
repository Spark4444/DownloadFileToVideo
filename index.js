import { spawn } from "child_process";
import { access, mkdir, rm } from "fs/promises";
import { createWriteStream } from "fs";
import { dirname, join } from "path";
import { fileURLToPath } from "url";
import { pipeline } from "stream/promises";
import ffmpegPath from "ffmpeg-static";

const sourceUrl = "";
const outputFile = "output/output.mp4";

const projectDirectory = dirname(fileURLToPath(import.meta.url));
const temporaryDirectory = join(projectDirectory, ".temp");
const downloadedAudio = join(temporaryDirectory, "audio.mp3");
const coverPath = join(projectDirectory, "img/cover.jpg");
const outputPath = join(projectDirectory, outputFile);

async function main() {
  try {
    await access(coverPath);
  } catch {
    throw new Error(`Cover image not found: ${coverPath}`);
  }

  await mkdir(temporaryDirectory, { recursive: true });

  const response = await fetch(sourceUrl);
  if (!response.ok || !response.body) {
    throw new Error(`Download failed: ${response.status}.`);
  }

  const fileStream = createWriteStream(downloadedAudio);
  await pipeline(response.body, fileStream);

  const argumentsList = [
    "-y",
    "-loop",
    "1",
    "-i",
    coverPath,
    "-i",
    downloadedAudio,
    "-vf",
    "scale=1920:1080:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:(oh-ih)/2",
    "-c:v",
    "libx264",
    "-tune",
    "stillimage",
    "-pix_fmt",
    "yuv420p",
    "-c:a",
    "libmp3lame",
    "-b:a",
    "192k",
    "-shortest",
    "-movflags",
    "+faststart",
    outputPath,
  ];
    await new Promise((resolve, reject) => {
        const process = spawn(ffmpegPath, argumentsList, {
        stdio: ["ignore", "inherit", "inherit"],
        });

        process.on("error", reject);
        process.on("close", (code) => {
        if (code === 0) {
            resolve();
        } else {
            reject(new Error(`FFmpeg exited with code ${code}.`));
        }
        });
    });

  console.log(`Created ${outputPath}`);
}

try {
  await main();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await rm(temporaryDirectory, { recursive: true, force: true });
}