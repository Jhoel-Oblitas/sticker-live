import { FFmpeg } from '@ffmpeg/ffmpeg';
import { fetchFile, toBlobURL } from '@ffmpeg/util';

let ffmpegInstance = null;
let loadPromise = null;

const CORE_CDNS = [
  'https://unpkg.com/@ffmpeg/core@0.12.6/dist/esm',
  'https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.6/dist/esm',
];

/**
 * Loads single-threaded FFmpeg.wasm (no SharedArrayBuffer / COOP-COEP required).
 * Works across desktop Chrome/Edge/Firefox and mobile Android/iOS Safari.
 */
export async function getFFmpeg(onProgress) {
  if (ffmpegInstance && ffmpegInstance.loaded) {
    return ffmpegInstance;
  }
  if (loadPromise) {
    return loadPromise;
  }

  loadPromise = (async () => {
    const ffmpeg = new FFmpeg();
    if (onProgress) {
      ffmpeg.on('progress', ({ progress }) => {
        const pct = Math.max(0, Math.min(100, Math.round(progress * 100)));
        onProgress(pct);
      });
    }

    let lastError = null;
    for (const baseURL of CORE_CDNS) {
      try {
        const coreURL = await toBlobURL(`${baseURL}/ffmpeg-core.js`, 'text/javascript');
        const wasmURL = await toBlobURL(`${baseURL}/ffmpeg-core.wasm`, 'application/wasm');
        await ffmpeg.load({ coreURL, wasmURL });
        ffmpegInstance = ffmpeg;
        return ffmpeg;
      } catch (err) {
        lastError = err;
        console.warn(`Failed to load FFmpeg core from ${baseURL}:`, err);
      }
    }

    loadPromise = null;
    throw new Error(
      `No se pudo cargar el motor de video en el navegador. Verifica tu conexión. (${lastError?.message || 'Error'})`
    );
  })();

  return loadPromise;
}

/**
 * Renders a static image onto a 512x512 canvas with optional fit/cover, background color, and meme text.
 */
export async function renderStaticImageToPngBlob({
  imageUrl,
  fitMode = 'cover', // 'cover' | 'contain'
  bgColor = '#000000',
  topText = '',
  bottomText = '',
  size = 512,
}) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');

      // Background
      ctx.fillStyle = bgColor;
      ctx.fillRect(0, 0, size, size);

      const scale =
        fitMode === 'cover'
          ? Math.max(size / img.width, size / img.height)
          : Math.min(size / img.width, size / img.height);

      const drawWidth = img.width * scale;
      const drawHeight = img.height * scale;
      const dx = (size - drawWidth) / 2;
      const dy = (size - drawHeight) / 2;

      ctx.drawImage(img, dx, dy, drawWidth, drawHeight);

      // Draw optional meme texts
      const drawMemeText = (text, yPos, baseline) => {
        if (!text || !text.trim()) return;
        const clean = text.trim().toUpperCase();
        let fontSize = 46;
        ctx.font = `900 ${fontSize}px Impact, "Plus Jakarta Sans", Arial Black, sans-serif`;
        while (ctx.measureText(clean).width > size - 36 && fontSize > 22) {
          fontSize -= 2;
          ctx.font = `900 ${fontSize}px Impact, "Plus Jakarta Sans", Arial Black, sans-serif`;
        }
        ctx.textAlign = 'center';
        ctx.textBaseline = baseline;
        ctx.lineWidth = Math.max(4, Math.round(fontSize * 0.14));
        ctx.strokeStyle = '#000000';
        ctx.lineJoin = 'round';
        ctx.fillStyle = '#FFFFFF';
        ctx.strokeText(clean, size / 2, yPos, size - 28);
        ctx.fillText(clean, size / 2, yPos, size - 28);
      };

      drawMemeText(topText, 24, 'top');
      drawMemeText(bottomText, size - 24, 'bottom');

      canvas.toBlob(
        (blob) => {
          if (blob) resolve(blob);
          else reject(new Error('No se pudo procesar la imagen.'));
        },
        'image/png',
        1
      );
    };
    img.onerror = () => reject(new Error('Error al leer la imagen seleccionada.'));
    img.src = imageUrl;
  });
}

function getFileExtension(file, fallback) {
  if (!file?.name) return fallback;
  const parts = file.name.split('.');
  if (parts.length < 2) return fallback;
  return parts.pop().toLowerCase().replace(/[^a-z0-9]/g, '') || fallback;
}

/**
 * Generates a WhatsApp-ready 512x512 H.264 + AAC MP4 file combining visual media + audio.
 */
export async function generateAudioStickerMp4({
  visualFile,
  visualUrl,
  isVideoOrGif,
  audioFile,
  audioStart = 0,
  duration = 5,
  fitMode = 'cover',
  bgColor = '#000000',
  topText = '',
  bottomText = '',
  onStatus,
  onProgress,
}) {
  onStatus?.('Cargando motor de conversión...');
  const ffmpeg = await getFFmpeg((pct) => onProgress?.(pct));

  const safeDuration = Math.max(1, Math.min(10, Number(duration) || 5));
  const safeStart = Math.max(0, Number(audioStart) || 0);

  const audioExt = getFileExtension(audioFile, 'webm');
  const audioInputName = `input_audio.${audioExt}`;
  const outputName = 'sticker_con_audio.mp4';

  const filesToClean = [audioInputName, outputName];

  try {
    onStatus?.('Preparando audio...');
    await ffmpeg.writeFile(audioInputName, await fetchFile(audioFile));

    if (!isVideoOrGif) {
      // Static image path -> pre-rendered 512x512 PNG via Canvas (supports meme text + crop/fit cleanly)
      onStatus?.('Optimizando imagen a 512×512...');
      const pngBlob = await renderStaticImageToPngBlob({
        imageUrl: visualUrl,
        fitMode,
        bgColor,
        topText,
        bottomText,
        size: 512,
      });
      const imgInputName = 'input_frame.png';
      filesToClean.push(imgInputName);
      await ffmpeg.writeFile(imgInputName, await fetchFile(pngBlob));

      onStatus?.('Combinando imagen + audio en MP4...');
      const exitCode = await ffmpeg.exec([
        '-loop', '1',
        '-framerate', '15',
        '-i', imgInputName,
        '-ss', String(safeStart),
        '-t', String(safeDuration),
        '-i', audioInputName,
        '-map', '0:v:0',
        '-map', '1:a:0',
        '-c:v', 'libx264',
        '-preset', 'ultrafast',
        '-tune', 'stillimage',
        '-pix_fmt', 'yuv420p',
        '-c:a', 'aac',
        '-b:a', '128k',
        '-ar', '44100',
        '-ac', '2',
        '-t', String(safeDuration),
        '-shortest',
        '-movflags', '+faststart',
        outputName,
      ]);

      if (exitCode !== 0) {
        throw new Error('Error al codificar el video con audio.');
      }
    } else {
      // Animated GIF or Video path
      onStatus?.('Preparando video/GIF...');
      const visExt = getFileExtension(visualFile, 'mp4');
      const visInputName = `input_visual.${visExt}`;
      filesToClean.push(visInputName);
      await ffmpeg.writeFile(visInputName, await fetchFile(visualFile));

      const hexBg = (bgColor || '#000000').replace('#', '0x');
      const vfFilter =
        fitMode === 'cover'
          ? 'scale=512:512:force_original_aspect_ratio=increase,crop=512:512,fps=24'
          : `scale=512:512:force_original_aspect_ratio=decrease,pad=512:512:(ow-iw)/2:(oh-ih)/2:${hexBg},fps=24`;

      onStatus?.('Sincronizando video + audio en MP4...');
      const exitCode = await ffmpeg.exec([
        '-stream_loop', '-1',
        '-i', visInputName,
        '-ss', String(safeStart),
        '-t', String(safeDuration),
        '-i', audioInputName,
        '-map', '0:v:0',
        '-map', '1:a:0',
        '-vf', vfFilter,
        '-c:v', 'libx264',
        '-preset', 'ultrafast',
        '-pix_fmt', 'yuv420p',
        '-c:a', 'aac',
        '-b:a', '128k',
        '-ar', '44100',
        '-ac', '2',
        '-t', String(safeDuration),
        '-shortest',
        '-movflags', '+faststart',
        outputName,
      ]);

      if (exitCode !== 0) {
        throw new Error('Error al combinar el video/GIF con el audio.');
      }
    }

    onStatus?.('Finalizando archivo listo para WhatsApp...');
    const data = await ffmpeg.readFile(outputName);
    const mp4Blob = new Blob([data.buffer], { type: 'video/mp4' });
    const mp4Url = URL.createObjectURL(mp4Blob);
    const mp4File = new File([mp4Blob], `sticker-con-audio-${Date.now()}.mp4`, {
      type: 'video/mp4',
    });

    return { mp4Blob, mp4Url, mp4File };
  } finally {
    // Cleanup virtual FS
    for (const f of filesToClean) {
      try {
        await ffmpeg.deleteFile(f);
      } catch {
        // ignore
      }
    }
  }
}
