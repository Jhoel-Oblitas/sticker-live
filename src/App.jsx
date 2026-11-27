import React, { useState, useRef, useEffect } from 'react';
import {
  Volume2,
  Upload,
  Mic,
  Image as ImageIcon,
  Film,
  Sparkles,
  Download,
  Send,
  QrCode,
  Users,
  Share2,
  Play,
  Pause,
  Check,
  CheckCheck,
  Copy,
  ShieldCheck,
  Smartphone,
  Scissors,
  Type,
  Wand2,
  RefreshCw,
  ArrowRight,
  AlertCircle,
  Zap,
  Music,
} from 'lucide-react';
import { APP_CONFIG } from './config';
import { generateAudioStickerMp4 } from './utils/stickerEngine';
import AudioRecorder from './components/AudioRecorder';
import WhatsAppGroupModal from './components/WhatsAppGroupModal';

const AUDIO_WAVE_BARS = [35, 68, 48, 90, 58, 82, 42, 95, 62, 76, 46, 88, 54, 72, 38, 84, 50, 66];

export default function App() {
  // Visual state
  const [visualFile, setVisualFile] = useState(null);
  const [visualUrl, setVisualUrl] = useState(null);
  const [isVideoOrGif, setIsVideoOrGif] = useState(false);
  const [fitMode, setFitMode] = useState('cover'); // 'cover' | 'contain'
  const [bgColor, setBgColor] = useState('#FFFFFF');
  const [topText, setTopText] = useState('');
  const [bottomText, setBottomText] = useState('');

  // Audio state
  const [audioMode, setAudioMode] = useState('upload'); // 'upload' | 'record'
  const [audioFile, setAudioFile] = useState(null);
  const [audioUrl, setAudioUrl] = useState(null);
  const [audioDuration, setAudioDuration] = useState(0);
  const [audioStart, setAudioStart] = useState(0);
  const [clipDuration, setClipDuration] = useState(APP_CONFIG.recommendedDurationSeconds);

  // Preview playback
  const [isPreviewPlaying, setIsPreviewPlaying] = useState(false);
  const previewAudioRef = useRef(null);
  const previewVideoRef = useRef(null);
  const previewStopTimerRef = useRef(null);

  // Generation state
  const [isGenerating, setIsGenerating] = useState(false);
  const [statusText, setStatusText] = useState('');
  const [progress, setProgress] = useState(0);
  const [errorMsg, setErrorMsg] = useState('');
  const [result, setResult] = useState(null);

  // UI modals & toasts
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [modalSendGuide, setModalSendGuide] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [sharedSite, setSharedSite] = useState(false);

  const resultSectionRef = useRef(null);
  const studioRef = useRef(null);

  useEffect(() => {
    return () => {
      if (visualUrl) URL.revokeObjectURL(visualUrl);
      if (audioUrl) URL.revokeObjectURL(audioUrl);
      if (result?.mp4Url) URL.revokeObjectURL(result.mp4Url);
      clearTimeout(previewStopTimerRef.current);
    };
  }, []);

  const handleVisualChange = (file) => {
    if (!file) return;
    setErrorMsg('');
    if (visualUrl) URL.revokeObjectURL(visualUrl);
    const url = URL.createObjectURL(file);
    const isAnim = file.type.startsWith('video/') || file.type === 'image/gif';
    setVisualFile(file);
    setVisualUrl(url);
    setIsVideoOrGif(isAnim);
    setResult(null);
  };

  const handleAudioFileChange = (file) => {
    if (!file) return;
    setErrorMsg('');
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    const url = URL.createObjectURL(file);
    setAudioFile(file);
    setAudioUrl(url);
    setAudioStart(0);
    setResult(null);

    const probe = document.createElement(file.type.startsWith('video/') ? 'video' : 'audio');
    probe.preload = 'metadata';
    probe.src = url;
    probe.onloadedmetadata = () => {
      const dur = Number.isFinite(probe.duration) ? probe.duration : 5;
      setAudioDuration(dur);
      setClipDuration(Math.min(APP_CONFIG.recommendedDurationSeconds, Math.max(1, Math.round(dur))));
    };
  };

  const handleAudioRecorded = (file, url) => {
    setErrorMsg('');
    setAudioFile(file);
    setAudioUrl(url);
    setAudioStart(0);
    setResult(null);
    if (url) {
      const probe = new Audio(url);
      probe.onloadedmetadata = () => {
        const dur = Number.isFinite(probe.duration) && probe.duration > 0 ? probe.duration : 5;
        setAudioDuration(dur);
        setClipDuration(Math.min(APP_CONFIG.maxDurationSeconds, Math.max(1, Math.ceil(dur))));
      };
    } else {
      setAudioDuration(0);
    }
  };

  const togglePreview = () => {
    if (!audioUrl) return;
    const audioEl = previewAudioRef.current;
    const videoEl = previewVideoRef.current;

    if (isPreviewPlaying) {
      clearTimeout(previewStopTimerRef.current);
      audioEl?.pause();
      videoEl?.pause();
      setIsPreviewPlaying(false);
      return;
    }

    if (audioEl) {
      audioEl.currentTime = audioStart;
      audioEl.play().catch(() => {});
    }
    if (videoEl) {
      videoEl.currentTime = 0;
      videoEl.play().catch(() => {});
    }
    setIsPreviewPlaying(true);

    previewStopTimerRef.current = setTimeout(() => {
      audioEl?.pause();
      videoEl?.pause();
      setIsPreviewPlaying(false);
    }, clipDuration * 1000);
  };

  const handleGenerate = async () => {
    if (!visualFile || !audioFile) {
      setErrorMsg('Sube una imagen o video en el Paso 1 y un audio o grabación en el Paso 2.');
      return;
    }

    setErrorMsg('');
    setIsGenerating(true);
    setProgress(8);
    setStatusText('Iniciando estudio de conversión...');

    if (isPreviewPlaying) {
      togglePreview();
    }

    try {
      const generated = await generateAudioStickerMp4({
        visualFile,
        visualUrl,
        isVideoOrGif,
        audioFile,
        audioStart,
        duration: clipDuration,
        fitMode,
        bgColor,
        topText,
        bottomText,
        onStatus: setStatusText,
        onProgress: (pct) => setProgress(Math.max(12, pct)),
      });

      if (result?.mp4Url) URL.revokeObjectURL(result.mp4Url);
      setResult(generated);
      setProgress(100);
      setStatusText('Sticker con audio listo');

      setTimeout(() => {
        resultSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 150);
    } catch (err) {
      console.error(err);
      setErrorMsg(
        err?.message || 'Ocurrió un error al generar el sticker. Prueba con otro archivo.'
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDownload = () => {
    if (!result?.mp4Url) return;
    const a = document.createElement('a');
    a.href = result.mp4Url;
    a.download = result.mp4File.name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleSendToGroup = async () => {
    if (result?.mp4File && navigator.canShare && navigator.canShare({ files: [result.mp4File] })) {
      try {
        await navigator.share({
          files: [result.mp4File],
          title: 'Mi Sticker con Audio',
          text: `Mira el sticker con audio que creé. Únete al grupo: ${APP_CONFIG.whatsappGroupUrl}`,
        });
        return;
      } catch (err) {
        if (err?.name === 'AbortError') return;
      }
    }
    setModalSendGuide(true);
    setQrModalOpen(true);
  };

  const handleCopyGroupLink = async () => {
    try {
      await navigator.clipboard.writeText(APP_CONFIG.whatsappGroupUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      // ignore
    }
  };

  const handleShareWebsite = async () => {
    const shareData = {
      title: `${APP_CONFIG.brandName} — Stickers con Audio para WhatsApp`,
      text: 'Crea tus propios stickers con audio para WhatsApp gratis aquí y compártelos en nuestro grupo:',
      url: window.location.href,
    };
    if (navigator.share) {
      try {
        await navigator.share(shareData);
        return;
      } catch {
        // ignore
      }
    }
    try {
      await navigator.clipboard.writeText(`${shareData.text} ${shareData.url}`);
      setSharedSite(true);
      setTimeout(() => setSharedSite(false), 2200);
    } catch {
      // ignore
    }
  };

  const maxStart = Math.max(0, Math.floor(audioDuration - 1));
  const canGenerate = Boolean(visualFile && audioFile && !isGenerating);

  return (
    <div className="min-h-screen cream-dots text-[#18181B]">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 border-b-[1.5px] border-[#18181B] bg-[#FFFDF9]/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
          <a href="#top" className="flex items-center gap-2.5">
            <div className="sticker-card-sm flex h-10 w-10 items-center justify-center rounded-xl bg-[#25D366] text-[#18181B]">
              <Volume2 className="h-5 w-5 stroke-[2.5]" />
            </div>
            <div>
              <span className="font-display block text-lg font-extrabold tracking-tight text-[#18181B] leading-none">
                {APP_CONFIG.brandName}
              </span>
              <span className="text-[11px] font-semibold text-[#52525B]">
                por {APP_CONFIG.creatorName}
              </span>
            </div>
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-semibold text-[#52525B]">
            <a href="#estudio" className="hover:text-[#18181B] transition">
              Estudio
            </a>
            <a href="#grupo" className="hover:text-[#18181B] transition">
              Grupo de WhatsApp
            </a>
            <a href="#como-funciona" className="hover:text-[#18181B] transition">
              Cómo funciona
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                setModalSendGuide(false);
                setQrModalOpen(true);
              }}
              className="sticker-btn inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-2 text-xs font-bold text-[#18181B] cursor-pointer"
            >
              <QrCode className="h-4 w-4 text-[#FF5A5F]" />
              <span className="hidden sm:inline">QR del Grupo</span>
            </button>

            <a
              href={APP_CONFIG.whatsappGroupUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="sticker-btn inline-flex items-center gap-1.5 rounded-xl bg-[#25D366] px-3.5 py-2 text-xs font-extrabold text-[#18181B]"
            >
              <Users className="h-4 w-4" />
              <span>Unirme al Grupo</span>
            </a>
          </div>
        </div>
      </header>

      <main id="top" className="mx-auto max-w-6xl px-4 pb-20 pt-8 sm:px-6 sm:pt-12">
        {/* 2-COLUMN HERO WITH INTERACTIVE STUDIO ON THE RIGHT */}
        <section id="estudio" className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start lg:gap-10">
          {/* LEFT COLUMN: Title, Subtitle, CTAs & 3 Feature Icons (left-aligned) */}
          <div className="lg:col-span-5 lg:sticky lg:top-24 text-left space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full border-[1.5px] border-[#18181B] bg-[#F3F0FF] px-3.5 py-1.5 text-xs font-bold text-[#18181B]">
              <Sparkles className="h-3.5 w-3.5 text-[#7C3AED]" />
              <span>Nuevo en WhatsApp • Gratis y sin registro</span>
            </div>

            <h1 className="font-display text-4xl font-black tracking-tight text-[#18181B] sm:text-5xl leading-[1.08]">
              Crea stickers con audio{' '}
              <span className="inline-block rounded-xl border-[1.5px] border-[#18181B] bg-[#E8F8F5] px-2.5 py-0.5 text-[#18181B]">
                asombrosos
              </span>{' '}
              en segundos.
            </h1>

            <p className="text-base text-[#52525B] leading-relaxed">
              Combina cualquier foto, meme, GIF o video con tu audio favorito o tu propia voz.
              Exporta tu archivo <strong className="text-[#18181B]">512×512</strong> listo para WhatsApp
              y compártelo en nuestra comunidad oficial.
            </p>

            {/* Primary Hero CTAs */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => studioRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                className="sticker-btn inline-flex items-center gap-2 rounded-2xl bg-[#25D366] px-5 py-3.5 text-sm font-extrabold text-[#18181B] cursor-pointer"
              >
                <Wand2 className="h-4 w-4" />
                <span>Empezar a crear</span>
                <ArrowRight className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setModalSendGuide(false);
                  setQrModalOpen(true);
                }}
                className="sticker-btn inline-flex items-center gap-2 rounded-2xl bg-white px-5 py-3.5 text-sm font-bold text-[#18181B] cursor-pointer"
              >
                <QrCode className="h-4 w-4 text-[#FF5A5F]" />
                <span>Ver QR del Grupo</span>
              </button>
            </div>

            {/* 3 Mini Feature Blocks (inspired by reference image bottom-left) */}
            <div className="grid grid-cols-3 gap-3 pt-4 border-t-[1.5px] border-[#18181B]/15">
              <div className="space-y-1.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl border-[1.5px] border-[#18181B] bg-[#E8F8F5] text-[#18181B]">
                  <Zap className="h-4 w-4" />
                </div>
                <p className="font-display text-xs font-extrabold text-[#18181B]">Instantáneo</p>
                <p className="text-[11px] text-[#52525B] leading-snug">Listo en pocos segundos</p>
              </div>

              <div className="space-y-1.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl border-[1.5px] border-[#18181B] bg-[#F3F0FF] text-[#18181B]">
                  <ShieldCheck className="h-4 w-4" />
                </div>
                <p className="font-display text-xs font-extrabold text-[#18181B]">Privado</p>
                <p className="text-[11px] text-[#52525B] leading-snug">Se procesa en tu equipo</p>
              </div>

              <div className="space-y-1.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl border-[1.5px] border-[#18181B] bg-[#FFF5F5] text-[#18181B]">
                  <Smartphone className="h-4 w-4" />
                </div>
                <p className="font-display text-xs font-extrabold text-[#18181B]">Universal</p>
                <p className="text-[11px] text-[#52525B] leading-snug">Android y iPhone</p>
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN: Interactive "Estudio de Creación" Card */}
          <div ref={studioRef} className="lg:col-span-7">
            <div className="sticker-card overflow-hidden rounded-3xl bg-white">
              {/* Studio Header Bar */}
              <div className="flex items-center justify-between border-b-[1.5px] border-[#18181B] bg-[#F3F0FF] px-5 py-3.5">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl border-[1.5px] border-[#18181B] bg-white text-[#18181B]">
                    <Music className="h-4 w-4 text-[#FF5A5F]" />
                  </span>
                  <div>
                    <h2 className="font-display text-sm font-extrabold text-[#18181B] leading-tight">
                      Estudio de Creación
                    </h2>
                    <p className="text-[11px] font-medium text-[#52525B]">
                      3 pasos simples para tu sticker con sonido
                    </p>
                  </div>
                </div>
                <span className="rounded-lg border-[1.5px] border-[#18181B] bg-white px-2.5 py-1 text-[11px] font-bold text-[#18181B]">
                  512×512 MP4
                </span>
              </div>

              <div className="p-4 sm:p-6 space-y-5">
                {/* PASO 1: SUBIR IMAGEN / VIDEO */}
                <div className="rounded-2xl border-[1.5px] border-[#18181B] bg-[#FFFDF9] p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-7 w-7 items-center justify-center rounded-lg border-[1.5px] border-[#18181B] bg-[#E8F8F5] font-display text-xs font-extrabold text-[#18181B]">
                        1
                      </span>
                      <div>
                        <h3 className="font-display text-sm font-extrabold text-[#18181B]">
                          Sube tu imagen, meme o video
                        </h3>
                        <p className="text-[11px] text-[#52525B]">JPG, PNG, WebP, GIF o MP4</p>
                      </div>
                    </div>
                    {visualFile && (
                      <span className="inline-flex items-center gap-1 rounded-full border-[1.5px] border-[#18181B] bg-[#25D366] px-2.5 py-0.5 text-[11px] font-bold text-[#18181B]">
                        <Check className="h-3 w-3" />
                        Listo
                      </span>
                    )}
                  </div>

                  <label className="group flex cursor-pointer items-center gap-3.5 rounded-2xl border-[1.5px] border-dashed border-[#18181B]/60 bg-white px-4 py-4 transition hover:border-[#18181B] hover:bg-[#E8F8F5]/50">
                    <input
                      type="file"
                      accept="image/*,video/*"
                      className="hidden"
                      onChange={(e) => handleVisualChange(e.target.files?.[0])}
                    />
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border-[1.5px] border-[#18181B] bg-[#E8F8F5] text-[#18181B]">
                      {visualFile ? (
                        isVideoOrGif ? <Film className="h-5 w-5" /> : <ImageIcon className="h-5 w-5" />
                      ) : (
                        <Upload className="h-5 w-5" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1 text-left">
                      <p className="truncate text-xs sm:text-sm font-bold text-[#18181B]">
                        {visualFile ? visualFile.name : 'Toca para elegir foto, meme o video'}
                      </p>
                      <p className="text-[11px] text-[#52525B]">
                        {visualFile
                          ? 'Toca de nuevo para cambiar el archivo'
                          : 'Ajuste automático cuadrado para WhatsApp'}
                      </p>
                    </div>
                  </label>

                  {/* Visual customization controls */}
                  {visualFile && (
                    <div className="mt-3 space-y-3 rounded-xl border-[1.5px] border-[#18181B]/20 bg-white p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#18181B]">Encuadre</span>
                        <div className="inline-flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => setFitMode('cover')}
                            className={`rounded-lg border-[1.5px] border-[#18181B] px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${
                              fitMode === 'cover' ? 'bg-[#25D366] text-[#18181B]' : 'bg-white text-[#52525B]'
                            }`}
                          >
                            Llenar
                          </button>
                          <button
                            type="button"
                            onClick={() => setFitMode('contain')}
                            className={`rounded-lg border-[1.5px] border-[#18181B] px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${
                              fitMode === 'contain' ? 'bg-[#25D366] text-[#18181B]' : 'bg-white text-[#52525B]'
                            }`}
                          >
                            Completo
                          </button>
                        </div>
                      </div>

                      {fitMode === 'contain' && (
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-[#18181B]">Fondo</span>
                          <div className="flex items-center gap-1.5">
                            {['#FFFFFF', '#FFFDF9', '#E8F8F5', '#F3F0FF', '#25D366', '#FF5A5F'].map((c) => (
                              <button
                                key={c}
                                type="button"
                                onClick={() => setBgColor(c)}
                                className={`h-6 w-6 rounded-full border-[1.5px] border-[#18181B] transition cursor-pointer ${
                                  bgColor === c ? 'scale-115 ring-2 ring-[#18181B] ring-offset-1' : ''
                                }`}
                                style={{ backgroundColor: c }}
                                aria-label={`Color de fondo ${c}`}
                              />
                            ))}
                          </div>
                        </div>
                      )}

                      {!isVideoOrGif && (
                        <div className="space-y-2 pt-2 border-t border-[#18181B]/10">
                          <div className="flex items-center gap-1.5 text-xs font-bold text-[#18181B]">
                            <Type className="h-3.5 w-3.5 text-[#7C3AED]" />
                            <span>Texto estilo meme (opcional)</span>
                          </div>
                          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                            <input
                              type="text"
                              maxLength={40}
                              value={topText}
                              onChange={(e) => setTopText(e.target.value)}
                              placeholder="Texto arriba"
                              className="w-full rounded-xl border-[1.5px] border-[#18181B] bg-[#FFFDF9] px-3 py-2 text-xs font-medium text-[#18181B] placeholder-[#71717A] focus:outline-none focus:ring-2 focus:ring-[#25D366]"
                            />
                            <input
                              type="text"
                              maxLength={40}
                              value={bottomText}
                              onChange={(e) => setBottomText(e.target.value)}
                              placeholder="Texto abajo"
                              className="w-full rounded-xl border-[1.5px] border-[#18181B] bg-[#FFFDF9] px-3 py-2 text-xs font-medium text-[#18181B] placeholder-[#71717A] focus:outline-none focus:ring-2 focus:ring-[#25D366]"
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* PASO 2: AÑADIR AUDIO CON ONDA VISUAL */}
                <div className="rounded-2xl border-[1.5px] border-[#18181B] bg-[#FFFDF9] p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-7 w-7 items-center justify-center rounded-lg border-[1.5px] border-[#18181B] bg-[#FF5A5F] font-display text-xs font-extrabold text-white">
                        2
                      </span>
                      <div>
                        <h3 className="font-display text-sm font-extrabold text-[#18181B]">
                          Añade el audio o graba tu voz
                        </h3>
                        <p className="text-[11px] text-[#52525B]">MP3, WAV, M4A o extrae sonido de un video</p>
                      </div>
                    </div>
                    {audioFile && (
                      <span className="inline-flex items-center gap-1 rounded-full border-[1.5px] border-[#18181B] bg-[#FF5A5F] px-2.5 py-0.5 text-[11px] font-bold text-white">
                        <Check className="h-3 w-3" />
                        Listo
                      </span>
                    )}
                  </div>

                  {/* Mode Switch */}
                  <div className="mb-3 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setAudioMode('upload')}
                      className={`sticker-btn flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-bold cursor-pointer ${
                        audioMode === 'upload'
                          ? 'bg-[#FF5A5F] text-white'
                          : 'bg-white text-[#18181B]'
                      }`}
                    >
                      <Upload className="h-3.5 w-3.5" />
                      <span>Subir Audio / Video</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setAudioMode('record')}
                      className={`sticker-btn flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-bold cursor-pointer ${
                        audioMode === 'record'
                          ? 'bg-[#FF5A5F] text-white'
                          : 'bg-white text-[#18181B]'
                      }`}
                    >
                      <Mic className="h-3.5 w-3.5" />
                      <span>Grabar Voz</span>
                    </button>
                  </div>

                  {audioMode === 'upload' ? (
                    <label className="group flex cursor-pointer flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border-[1.5px] border-dashed border-[#18181B]/60 bg-white px-4 py-4 transition hover:border-[#18181B] hover:bg-[#FFF5F5]">
                      <input
                        type="file"
                        accept="audio/*,video/*"
                        className="hidden"
                        onChange={(e) => handleAudioFileChange(e.target.files?.[0])}
                      />
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border-[1.5px] border-[#18181B] bg-[#FFF5F5] text-[#FF5A5F]">
                          <Volume2 className="h-5 w-5" />
                        </div>
                        <div className="min-w-0 text-left">
                          <p className="truncate text-xs sm:text-sm font-bold text-[#18181B]">
                            {audioFile ? audioFile.name : 'Toca para subir audio o video'}
                          </p>
                          <p className="text-[11px] text-[#52525B]">
                            Extraemos solo el sonido si subes un MP4
                          </p>
                        </div>
                      </div>

                      {/* Visual Waveform */}
                      <div className="flex h-8 items-center justify-center gap-1 shrink-0" aria-hidden="true">
                        {AUDIO_WAVE_BARS.slice(0, 14).map((h, i) => (
                          <span
                            key={i}
                            className={`w-1 rounded-full ${
                              audioFile
                                ? isPreviewPlaying
                                  ? 'bg-[#FF5A5F] wave-bar'
                                  : 'bg-[#FF5A5F]'
                                : 'bg-[#FF5A5F]/35'
                            }`}
                            style={{
                              height: `${Math.round((h / 100) * 28)}px`,
                              animationDelay: `${i * 70}ms`,
                            }}
                          />
                        ))}
                      </div>
                    </label>
                  ) : (
                    <AudioRecorder
                      maxSeconds={APP_CONFIG.maxDurationSeconds}
                      onAudioRecorded={handleAudioRecorded}
                    />
                  )}

                  {/* Audio Trim Sliders */}
                  {audioFile && (
                    <div className="mt-3 space-y-3 rounded-xl border-[1.5px] border-[#18181B]/20 bg-white p-3">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-[#18181B]">
                        <Scissors className="h-3.5 w-3.5 text-[#FF5A5F]" />
                        <span>Recorte de audio</span>
                      </div>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        {maxStart > 0 && (
                          <div>
                            <div className="mb-1 flex justify-between text-[11px]">
                              <span className="text-[#52525B]">Inicio:</span>
                              <span className="font-bold text-[#18181B]">{audioStart}s</span>
                            </div>
                            <input
                              type="range"
                              min={0}
                              max={maxStart}
                              step={0.5}
                              value={audioStart}
                              onChange={(e) => setAudioStart(Number(e.target.value))}
                              className="w-full cursor-pointer"
                            />
                          </div>
                        )}

                        <div className={maxStart > 0 ? '' : 'sm:col-span-2'}>
                          <div className="mb-1 flex justify-between text-[11px]">
                            <span className="text-[#52525B]">Duración:</span>
                            <span className="font-bold text-[#18181B]">
                              {clipDuration}s (máx. {APP_CONFIG.maxDurationSeconds}s)
                            </span>
                          </div>
                          <input
                            type="range"
                            min={1}
                            max={APP_CONFIG.maxDurationSeconds}
                            step={1}
                            value={clipDuration}
                            onChange={(e) => setClipDuration(Number(e.target.value))}
                            className="w-full cursor-pointer"
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* PASO 3: VISTA PREVIA EN BURBUJA DE CHAT CLARA ESTILO WHATSAPP */}
                <div className="rounded-2xl border-[1.5px] border-[#18181B] bg-[#FFFDF9] p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-7 w-7 items-center justify-center rounded-lg border-[1.5px] border-[#18181B] bg-[#F3F0FF] font-display text-xs font-extrabold text-[#18181B]">
                        3
                      </span>
                      <div>
                        <h3 className="font-display text-sm font-extrabold text-[#18181B]">
                          Vista previa en chat de WhatsApp
                        </h3>
                        <p className="text-[11px] text-[#52525B]">Prueba cómo se verá y sonará</p>
                      </div>
                    </div>

                    {audioUrl && (
                      <button
                        type="button"
                        onClick={togglePreview}
                        className="sticker-btn inline-flex items-center gap-1.5 rounded-xl bg-[#FF5A5F] px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
                      >
                        {isPreviewPlaying ? (
                          <>
                            <Pause className="h-3.5 w-3.5 fill-current" />
                            <span>Detener</span>
                          </>
                        ) : (
                          <>
                            <Play className="h-3.5 w-3.5 fill-current" />
                            <span>Probar {clipDuration}s</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>

                  {/* Light WhatsApp Chat Canvas */}
                  <div className="wa-light-chat rounded-2xl border-[1.5px] border-[#18181B] p-4">
                    <div className="flex justify-end">
                      {/* Outgoing Light Green WhatsApp Bubble */}
                      <div className="relative max-w-[230px] w-full rounded-2xl rounded-tr-sm border-[1.5px] border-[#18181B] bg-[#DCF8C6] p-2.5">
                        <div
                          className="relative aspect-square w-full overflow-hidden rounded-xl border-[1.5px] border-[#18181B]/20 flex items-center justify-center"
                          style={{ backgroundColor: fitMode === 'contain' ? bgColor : '#FFFFFF' }}
                        >
                          {visualUrl ? (
                            <>
                              {isVideoOrGif && visualFile?.type?.startsWith('video/') ? (
                                <video
                                  ref={previewVideoRef}
                                  src={visualUrl}
                                  muted
                                  loop
                                  playsInline
                                  className={`h-full w-full ${
                                    fitMode === 'cover' ? 'object-cover' : 'object-contain'
                                  }`}
                                />
                              ) : (
                                <img
                                  src={visualUrl}
                                  alt="Vista previa del sticker"
                                  className={`h-full w-full ${
                                    fitMode === 'cover' ? 'object-cover' : 'object-contain'
                                  }`}
                                />
                              )}

                              {!isVideoOrGif && topText && (
                                <div
                                  className="pointer-events-none absolute top-1.5 left-1.5 right-1.5 text-center font-black uppercase tracking-tight text-white leading-tight break-words"
                                  style={{
                                    fontSize: '1.05rem',
                                    textShadow:
                                      '-1.5px -1.5px 0 #18181B, 1.5px -1.5px 0 #18181B, -1.5px 1.5px 0 #18181B, 1.5px 1.5px 0 #18181B',
                                  }}
                                >
                                  {topText}
                                </div>
                              )}
                              {!isVideoOrGif && bottomText && (
                                <div
                                  className="pointer-events-none absolute bottom-1.5 left-1.5 right-1.5 text-center font-black uppercase tracking-tight text-white leading-tight break-words"
                                  style={{
                                    fontSize: '1.05rem',
                                    textShadow:
                                      '-1.5px -1.5px 0 #18181B, 1.5px -1.5px 0 #18181B, -1.5px 1.5px 0 #18181B, 1.5px 1.5px 0 #18181B',
                                  }}
                                >
                                  {bottomText}
                                </div>
                              )}
                            </>
                          ) : (
                            <div className="flex flex-col items-center justify-center p-4 text-center">
                              <div className="flex h-11 w-11 items-center justify-center rounded-xl border-[1.5px] border-[#18181B] bg-[#F3F0FF] text-[#18181B]">
                                <ImageIcon className="h-5 w-5" />
                              </div>
                              <p className="mt-2 text-[11px] font-semibold text-[#52525B]">
                                Tu sticker aparecerá aquí
                              </p>
                            </div>
                          )}

                          {/* Sound Indicator Badge on Sticker */}
                          <div className="absolute bottom-2 right-2 flex items-center gap-1 rounded-full border-[1.5px] border-[#18181B] bg-white px-2 py-0.5 text-[10px] font-extrabold text-[#18181B]">
                            <Volume2 className="h-3 w-3 text-[#FF5A5F]" />
                            <span>{clipDuration}s</span>
                          </div>
                        </div>

                        {/* Chat Timestamp & Double Check */}
                        <div className="mt-1.5 flex items-center justify-end gap-1 text-[10px] font-semibold text-[#52525B]">
                          <span>12:00</span>
                          <CheckCheck className="h-3.5 w-3.5 text-[#0284C7]" />
                        </div>
                      </div>
                    </div>
                  </div>

                  {audioUrl && <audio ref={previewAudioRef} src={audioUrl} className="hidden" />}
                </div>

                {/* Error Message */}
                {errorMsg && (
                  <div className="flex items-start gap-2 rounded-2xl border-[1.5px] border-[#FF5A5F] bg-[#FFF5F5] p-3 text-xs font-semibold text-[#B91C1C]">
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-[#FF5A5F]" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                {/* Progress Bar */}
                {isGenerating && (
                  <div className="space-y-2 rounded-2xl border-[1.5px] border-[#18181B] bg-[#E8F8F5] p-3.5">
                    <div className="flex items-center justify-between text-xs font-bold text-[#18181B]">
                      <span>{statusText}</span>
                      <span>{progress}%</span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full border-[1.5px] border-[#18181B] bg-white">
                      <div
                        className="h-full bg-[#25D366] transition-all duration-200"
                        style={{ width: `${progress}%` }}
                      />
                    </div>
                  </div>
                )}

                {/* Generate CTA Button */}
                <button
                  type="button"
                  disabled={!canGenerate}
                  onClick={handleGenerate}
                  className={`sticker-btn flex w-full items-center justify-center gap-2 rounded-2xl px-6 py-4 text-sm font-extrabold ${
                    canGenerate
                      ? 'bg-[#25D366] text-[#18181B] cursor-pointer'
                      : 'bg-[#E4E4E7] text-[#71717A] cursor-not-allowed opacity-80'
                  }`}
                >
                  {isGenerating ? (
                    <>
                      <RefreshCw className="h-4 w-4 animate-spin" />
                      <span>Generando sticker con audio...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4" />
                      <span>Crear Sticker con Audio</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* GENERATED RESULT SECTION */}
        {result && (
          <section
            ref={resultSectionRef}
            className="sticker-card mt-10 rounded-3xl bg-[#E8F8F5] p-5 sm:p-8"
          >
            <div className="grid grid-cols-1 gap-6 md:grid-cols-12 md:items-center">
              <div className="md:col-span-5 flex flex-col items-center">
                <span className="mb-3 inline-flex items-center gap-1.5 rounded-full border-[1.5px] border-[#18181B] bg-white px-3 py-1 text-xs font-extrabold text-[#18181B]">
                  <Check className="h-3.5 w-3.5 text-[#25D366]" />
                  Sticker con Audio generado
                </span>
                <div className="wa-light-chat sticker-card-sm w-full max-w-[260px] rounded-2xl p-3">
                  <div className="overflow-hidden rounded-xl border-[1.5px] border-[#18181B] bg-white">
                    <video
                      src={result.mp4Url}
                      controls
                      playsInline
                      loop
                      className="aspect-square w-full object-contain"
                    />
                  </div>
                </div>
              </div>

              <div className="md:col-span-7 space-y-4">
                <h3 className="font-display text-2xl font-extrabold text-[#18181B] sm:text-3xl">
                  Tu sticker está listo para WhatsApp
                </h3>
                <p className="text-sm text-[#52525B]">
                  Descárgalo en tu galería y súbelo al grupo oficial para compartirlo con toda la comunidad.
                </p>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={handleDownload}
                    className="sticker-btn flex items-center justify-center gap-2 rounded-2xl bg-[#25D366] px-5 py-4 text-sm font-extrabold text-[#18181B] cursor-pointer"
                  >
                    <Download className="h-5 w-5" />
                    <span>1. Descargar MP4</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleSendToGroup}
                    className="sticker-btn flex items-center justify-center gap-2 rounded-2xl bg-white px-5 py-4 text-sm font-extrabold text-[#18181B] cursor-pointer"
                  >
                    <Send className="h-5 w-5 text-[#25D366]" />
                    <span>2. Enviar al Grupo</span>
                  </button>
                </div>

                {/* 3-step micro guide */}
                <div className="rounded-2xl border-[1.5px] border-[#18181B] bg-white p-4">
                  <p className="font-display text-xs font-extrabold text-[#18181B] mb-2">
                    Cómo subirlo como Sticker en WhatsApp:
                  </p>
                  <div className="grid grid-cols-1 gap-2 text-xs text-[#52525B] sm:grid-cols-3">
                    <div className="rounded-xl bg-[#FFFDF9] border border-[#18181B]/15 p-2.5">
                      <strong className="text-[#18181B]">Paso 1:</strong> Toca Descargar MP4 para guardarlo en tu galería.
                    </div>
                    <div className="rounded-xl bg-[#FFFDF9] border border-[#18181B]/15 p-2.5">
                      <strong className="text-[#18181B]">Paso 2:</strong> Abre nuestro Grupo de WhatsApp y ve a Stickers.
                    </div>
                    <div className="rounded-xl bg-[#FFFDF9] border border-[#18181B]/15 p-2.5">
                      <strong className="text-[#18181B]">Paso 3:</strong> Pulsa Crear (+), elige el video y envíalo.
                    </div>
                  </div>
                </div>

                <div>
                  <button
                    type="button"
                    onClick={handleShareWebsite}
                    className="sticker-btn inline-flex items-center gap-2 rounded-xl bg-[#F3F0FF] px-4 py-2.5 text-xs font-bold text-[#18181B] cursor-pointer"
                  >
                    {sharedSite ? (
                      <>
                        <Check className="h-4 w-4 text-[#25D366]" />
                        <span>Enlace copiado para invitar</span>
                      </>
                    ) : (
                      <>
                        <Share2 className="h-4 w-4 text-[#7C3AED]" />
                        <span>Invitar amigos a crear stickers</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* COMMUNITY / WHATSAPP GROUP BENTO SECTION (with real QR & direct URL) */}
        <section id="grupo" className="mt-16">
          <div className="sticker-card overflow-hidden rounded-3xl bg-white p-6 sm:p-10">
            <div className="grid grid-cols-1 gap-8 md:grid-cols-12 md:items-center">
              <div className="md:col-span-7 space-y-5">
                <div className="inline-flex items-center gap-2 rounded-full border-[1.5px] border-[#18181B] bg-[#E8F8F5] px-3.5 py-1 text-xs font-extrabold text-[#18181B]">
                  <Users className="h-3.5 w-3.5 text-[#25D366]" />
                  <span>Comunidad Oficial en WhatsApp</span>
                </div>

                <h2 className="font-display text-3xl font-black text-[#18181B] sm:text-4xl leading-tight">
                  Únete al Grupo y comparte tus stickers con miles de personas
                </h2>

                <p className="text-sm text-[#52525B] leading-relaxed">
                  Todos los stickers con audio creados en esta web se comparten en nuestro grupo oficial.
                  Entra gratis, sube tus mejores creaciones y guarda los stickers más virales del día.
                </p>

                {/* Two mini pastel benefit cards (inspired by reference image) */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-2xl border-[1.5px] border-[#18181B] bg-[#E8F8F5] p-4">
                    <p className="font-display text-sm font-extrabold text-[#18181B]">
                      Stickers diarios
                    </p>
                    <p className="mt-1 text-xs text-[#52525B]">
                      Nuevos memes con sonido creados por la comunidad cada hora.
                    </p>
                  </div>
                  <div className="rounded-2xl border-[1.5px] border-[#18181B] bg-[#F3F0FF] p-4">
                    <p className="font-display text-sm font-extrabold text-[#18181B]">
                      Difusión inmediata
                    </p>
                    <p className="mt-1 text-xs text-[#52525B]">
                      Comparte tu creación y haz que se vuelva viral en otros chats.
                    </p>
                  </div>
                </div>

                <div className="flex flex-col gap-3 sm:flex-row sm:items-center pt-1">
                  <a
                    href={APP_CONFIG.whatsappGroupUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="sticker-btn inline-flex items-center justify-center gap-2 rounded-2xl bg-[#25D366] px-6 py-4 text-sm font-extrabold text-[#18181B]"
                  >
                    <Send className="h-4 w-4" />
                    <span>Entrar al Grupo de WhatsApp</span>
                    <ArrowRight className="h-4 w-4" />
                  </a>

                  <button
                    type="button"
                    onClick={handleCopyGroupLink}
                    className="sticker-btn inline-flex items-center justify-center gap-2 rounded-2xl bg-[#FFFDF9] px-5 py-4 text-xs font-bold text-[#18181B] cursor-pointer"
                  >
                    {copiedLink ? (
                      <>
                        <Check className="h-4 w-4 text-[#25D366]" />
                        <span>Enlace copiado</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-4 w-4 text-[#52525B]" />
                        <span>Copiar enlace</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Real QR Card */}
              <div className="md:col-span-5 flex flex-col items-center">
                <div className="sticker-card rounded-3xl bg-[#F3F0FF] p-5 text-center">
                  <div className="rounded-2xl border-[1.5px] border-[#18181B] bg-white p-3">
                    <img
                      src={APP_CONFIG.whatsappQrImage}
                      alt="Código QR para unirte al Grupo de WhatsApp de Stickers con Audio"
                      className="h-52 w-52 sm:h-56 sm:w-56 object-contain rounded-lg"
                    />
                  </div>
                  <p className="mt-3 font-display text-sm font-extrabold text-[#18181B]">
                    Escanea con tu celular
                  </p>
                  <p className="mt-0.5 text-xs text-[#52525B]">
                    Acceso directo al grupo oficial
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* HOW IT WORKS (3 PASTEL TACTILE CARDS) */}
        <section id="como-funciona" className="mt-16">
          <div className="mb-8 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
            <div>
              <h2 className="font-display text-2xl font-black text-[#18181B] sm:text-3xl">
                Todo lo que necesitas en 3 pasos
              </h2>
              <p className="mt-1 text-sm text-[#52525B]">
                Sin apps pesadas, sin marcas de agua y listo en segundos.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
            {[
              {
                num: '01',
                bg: 'bg-[#E8F8F5]',
                title: 'Sube foto, meme o video',
                desc: 'Elige cualquier imagen de tu galería, añade texto estilo meme si quieres, o sube un GIF o video.',
              },
              {
                num: '02',
                bg: 'bg-[#FFF5F5]',
                title: 'Ponle audio o graba tu voz',
                desc: 'Sube un MP3, extrae el sonido de un video viral o graba tu voz directo desde el micrófono.',
              },
              {
                num: '03',
                bg: 'bg-[#F3F0FF]',
                title: 'Descarga y envía al Grupo',
                desc: 'Generamos un MP4 512×512 compatible con WhatsApp. Toca Crear (+) en Stickers y compártelo.',
              },
            ].map((item) => (
              <div
                key={item.num}
                className={`sticker-card rounded-3xl ${item.bg} p-6`}
              >
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl border-[1.5px] border-[#18181B] bg-white font-display text-sm font-black text-[#18181B]">
                  {item.num}
                </span>
                <h3 className="mt-4 font-display text-lg font-extrabold text-[#18181B]">
                  {item.title}
                </h3>
                <p className="mt-2 text-xs text-[#52525B] leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </section>
      </main>

      {/* Clean Light Footer */}
      <footer className="border-t-[1.5px] border-[#18181B] bg-white py-8 text-center text-xs text-[#52525B]">
        <div className="mx-auto max-w-6xl px-4 space-y-2">
          <p className="font-display text-sm font-extrabold text-[#18181B]">
            {APP_CONFIG.brandName} — Creador gratuito de Stickers con Audio ·{' '}
            <span className="inline-block rounded-md border border-[#18181B] bg-[#F3F0FF] px-2 py-0.5 text-xs font-extrabold">
              {APP_CONFIG.creatorName}
            </span>
          </p>
          <p>
            Todo se procesa localmente en tu navegador. No guardamos tus fotos ni audios en ningún servidor.
          </p>
          <p className="text-[11px] text-[#71717A]">
            Herramienta independiente. No afiliada, asociada ni patrocinada por WhatsApp LLC ni Meta Platforms, Inc.
          </p>
        </div>
      </footer>

      {/* WhatsApp Group QR & Send Guide Modal */}
      <WhatsAppGroupModal
        isOpen={qrModalOpen}
        onClose={() => setQrModalOpen(false)}
        highlightSendGuide={modalSendGuide}
      />
    </div>
  );
}
