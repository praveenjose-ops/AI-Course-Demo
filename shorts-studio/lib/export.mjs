import { drawFrame, loadFonts } from './render.mjs';

const FPS = 30;

export async function exportVideo({ project, timeline, images, audio, height = 1920, onProgress, signal }) {
  const mb = await import('mediabunny');
  const width = Math.round((height * 9) / 16);
  const quality = new mb.Quality({ bitrate: height >= 1920 ? 6e6 : 3.5e6 });
  const aq = new mb.Quality({ bitrate: 160000 });

  let format = new mb.Mp4OutputFormat({ fastStart: 'in-memory' });
  let ext = 'mp4';
  let vcodec = await mb.getFirstEncodableVideoCodec(['avc'], { width, height, quality });
  let acodec = await mb.getFirstEncodableAudioCodec(['aac', 'opus'], { numberOfChannels: 2, sampleRate: 48000, quality: aq });
  if (!vcodec || !acodec) {
    format = new mb.WebMOutputFormat();
    ext = 'webm';
    vcodec = await mb.getFirstEncodableVideoCodec(['vp9', 'vp8'], { width, height, quality });
    acodec = await mb.getFirstEncodableAudioCodec(['opus'], { numberOfChannels: 2, sampleRate: 48000, quality: aq });
  }
  if (!vcodec || !acodec) throw new Error('This browser cannot create video files. Please use a recent version of Chrome or Edge.');

  await loadFonts();
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { alpha: false });

  const target = new mb.BufferTarget();
  const output = new mb.Output({ format, target });
  const video = new mb.CanvasSource(canvas, { codec: vcodec, quality });
  const sound = new mb.AudioBufferSource({ codec: acodec, quality: aq });
  output.addVideoTrack(video, { frameRate: FPS });
  output.addAudioTrack(sound);
  const id = crypto.randomUUID();
  output.setMetadataTags({
    title: project.title,
    comment: `Created with Gyaan Shorts. ID ${id}.${project.aiLabel ? ' Contains AI-generated content.' : ''}`,
  });
  await output.start();
  try {
    const audioDone = sound.add(audio).then(() => sound.close());
    audioDone.catch(() => {});
    const frames = Math.ceil(timeline.duration * FPS);
    for (let f = 0; f < frames; f++) {
      if (signal?.aborted) throw new DOMException('Cancelled', 'AbortError');
      drawFrame(ctx, project, timeline, f / FPS, images);
      await video.add(f / FPS, 1 / FPS);
      if (f % 10 === 0) {
        onProgress?.(f / frames);
        await new Promise((r) => setTimeout(r, 0));
      }
    }
    video.close();
    await audioDone;
    await output.finalize();
  } catch (e) {
    await output.cancel().catch(() => {});
    throw e;
  }
  onProgress?.(1);
  return { blob: new Blob([target.buffer], { type: ext === 'mp4' ? 'video/mp4' : 'video/webm' }), ext };
}
