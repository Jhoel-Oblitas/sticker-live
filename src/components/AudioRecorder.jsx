import React, { useState, useRef, useEffect } from 'react';
import { Mic, Square, RotateCcw, Volume2, AlertCircle } from 'lucide-react';

const WAVE_HEIGHTS = [38, 72, 52, 92, 60, 84, 44, 96, 56, 78, 42, 88, 64, 50, 80, 40];

export default function AudioRecorder({ maxSeconds = 10, onAudioRecorded }) {
  const [isRecording, setIsRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState('');
  const [recordedUrl, setRecordedUrl] = useState(null);

  const mediaRecorderRef = useRef(null);
  const chunksRef = useRef([]);
  const timerRef = useRef(null);
  const streamRef = useRef(null);

  useEffect(() => {
    return () => {
      clearInterval(timerRef.current);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
      if (recordedUrl) URL.revokeObjectURL(recordedUrl);
    };
  }, [recordedUrl]);

  const startRecording = async () => {
    setError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/mp4')
        ? 'audio/mp4'
        : '';

      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      chunksRef.current = [];

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.onstop = () => {
        const finalType = recorder.mimeType || 'audio/webm';
        const ext = finalType.includes('mp4') ? 'm4a' : 'webm';
        const blob = new Blob(chunksRef.current, { type: finalType });
        const file = new File([blob], `grabacion-voz-${Date.now()}.${ext}`, { type: finalType });
        const url = URL.createObjectURL(blob);
        setRecordedUrl(url);
        onAudioRecorded(file, url);
        if (streamRef.current) {
          streamRef.current.getTracks().forEach((t) => t.stop());
          streamRef.current = null;
        }
      };

      recorder.start();
      setIsRecording(true);
      setElapsed(0);

      const startedAt = Date.now();
      timerRef.current = setInterval(() => {
        const sec = (Date.now() - startedAt) / 1000;
        if (sec >= maxSeconds) {
          stopRecording();
        } else {
          setElapsed(sec);
        }
      }, 100);
    } catch (err) {
      console.error(err);
      setError('No pudimos acceder al micrófono. Revisa los permisos de tu navegador.');
    }
  };

  const stopRecording = () => {
    clearInterval(timerRef.current);
    setIsRecording(false);
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
  };

  const resetRecording = () => {
    if (recordedUrl) URL.revokeObjectURL(recordedUrl);
    setRecordedUrl(null);
    setElapsed(0);
    onAudioRecorded(null, null);
  };

  return (
    <div className="rounded-2xl border-[1.5px] border-[#18181B] bg-[#FFF5F5] p-4">
      {error && (
        <div className="mb-3 flex items-center gap-2 rounded-xl border-[1.5px] border-[#FF5A5F] bg-white px-3 py-2 text-xs font-medium text-[#B91C1C]">
          <AlertCircle className="h-4 w-4 shrink-0 text-[#FF5A5F]" />
          <span>{error}</span>
        </div>
      )}

      {!recordedUrl ? (
        <div className="flex flex-col items-center justify-center py-2 text-center">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={isRecording ? stopRecording : startRecording}
              className={`sticker-btn flex h-14 w-14 items-center justify-center rounded-2xl cursor-pointer ${
                isRecording
                  ? 'bg-[#18181B] text-white'
                  : 'bg-[#FF5A5F] text-white hover:bg-[#f0484d]'
              }`}
              aria-label={isRecording ? 'Detener grabación' : 'Grabar voz'}
            >
              {isRecording ? (
                <Square className="h-5 w-5 fill-white text-white" />
              ) : (
                <Mic className="h-6 w-6 stroke-[2.2]" />
              )}
            </button>

            {/* Visual Coral Waveform */}
            <div className="flex h-10 items-center gap-1" aria-hidden="true">
              {WAVE_HEIGHTS.map((h, i) => (
                <span
                  key={i}
                  className={`w-1.5 rounded-full transition-all ${
                    isRecording ? 'bg-[#FF5A5F] wave-bar' : 'bg-[#FF5A5F]/40'
                  }`}
                  style={{
                    height: `${Math.round((h / 100) * 34)}px`,
                    animationDelay: `${i * 75}ms`,
                  }}
                />
              ))}
            </div>
          </div>

          <p className="mt-3 text-xs font-bold text-[#18181B]">
            {isRecording
              ? `Grabando... ${elapsed.toFixed(1)}s / ${maxSeconds}s`
              : 'Toca el micrófono para grabar tu voz'}
          </p>
          <p className="mt-0.5 text-[11px] text-[#52525B]">
            {isRecording ? 'Toca el botón para detener' : `Hasta ${maxSeconds} segundos`}
          </p>

          {isRecording && (
            <div className="mt-3 h-2 w-full overflow-hidden rounded-full border border-[#18181B] bg-white">
              <div
                className="h-full bg-[#FF5A5F] transition-all duration-100"
                style={{ width: `${Math.min(100, (elapsed / maxSeconds) * 100)}%` }}
              />
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-[#18181B]">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg border-[1.5px] border-[#18181B] bg-[#FF5A5F] text-white">
                <Volume2 className="h-3.5 w-3.5" />
              </span>
              <span>Voz grabada ({elapsed.toFixed(1)}s)</span>
            </div>
            <button
              type="button"
              onClick={resetRecording}
              className="sticker-btn inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-1.5 text-xs font-bold text-[#18181B] cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Grabar de nuevo
            </button>
          </div>
          <audio src={recordedUrl} controls className="w-full h-9" />
        </div>
      )}
    </div>
  );
}
