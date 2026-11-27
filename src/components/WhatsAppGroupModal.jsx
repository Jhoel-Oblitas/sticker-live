import React, { useState } from 'react';
import { X, ExternalLink, Copy, Check, Users, Sparkles } from 'lucide-react';
import { APP_CONFIG } from '../config';

export default function WhatsAppGroupModal({ isOpen, onClose, highlightSendGuide = false }) {
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(APP_CONFIG.whatsappGroupUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // fallback ignored
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#18181B]/40 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="sticker-card relative w-full max-w-md overflow-hidden rounded-3xl bg-[#FFFDF9]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b-[1.5px] border-[#18181B] bg-[#E8F8F5] px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border-[1.5px] border-[#18181B] bg-[#25D366] text-[#18181B]">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-base font-extrabold text-[#18181B]">
                Grupo Oficial de Stickers
              </h3>
              <p className="text-xs text-[#52525B]">Comparte y descubre stickers con audio</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="sticker-btn flex h-9 w-9 items-center justify-center rounded-xl bg-white text-[#18181B] cursor-pointer"
            aria-label="Cerrar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 space-y-5 text-center">
          {highlightSendGuide && (
            <div className="rounded-2xl border-[1.5px] border-[#18181B] bg-[#F3F0FF] p-3.5 text-left">
              <p className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-[#18181B]">
                <Sparkles className="h-3.5 w-3.5 text-[#7C3AED]" />
                Cómo enviarlo al grupo en 10 segundos
              </p>
              <ol className="mt-2 space-y-1.5 text-xs text-[#18181B] list-decimal list-inside">
                <li>Asegúrate de haber tocado <strong>Descargar MP4</strong>.</li>
                <li>Entra al grupo con el botón de abajo o escaneando el QR.</li>
                <li>En el chat toca <strong>Stickers → Crear (+)</strong>, elige el video y envíalo.</li>
              </ol>
            </div>
          )}

          {/* QR Code */}
          <div className="sticker-card-sm mx-auto inline-block rounded-2xl bg-white p-3">
            <img
              src={APP_CONFIG.whatsappQrImage}
              alt="Código QR del Grupo de WhatsApp"
              className="h-48 w-48 sm:h-52 sm:w-52 object-contain rounded-lg"
            />
          </div>

          <p className="text-xs text-[#52525B]">
            Escanea el código QR con la cámara de tu celular o entra directo con el botón:
          </p>

          {/* Actions */}
          <div className="space-y-3">
            <a
              href={APP_CONFIG.whatsappGroupUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="sticker-btn flex w-full items-center justify-center gap-2 rounded-2xl bg-[#25D366] px-5 py-3.5 text-sm font-extrabold text-[#18181B]"
            >
              <ExternalLink className="h-4 w-4" />
              Abrir Grupo de WhatsApp
            </a>

            <button
              type="button"
              onClick={handleCopy}
              className="sticker-btn flex w-full items-center justify-center gap-2 rounded-2xl bg-white px-5 py-3 text-xs font-bold text-[#18181B] cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4 text-[#25D366]" />
                  Enlace copiado
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4 text-[#52525B]" />
                  Copiar enlace del grupo
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
