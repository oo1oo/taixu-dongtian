import { useEffect, useState } from 'react';
import { Compass, Flame, Moon, Sun, X } from 'lucide-react';
import type { SageArtwork } from '../data/artworks';

interface ArtworkLightboxProps {
  artwork: SageArtwork;
  onClose: () => void;
  onAskSage?: (sageId: string) => void;
  onTravel?: (scenarioId: string) => void;
}

export function ArtworkLightbox({
  artwork,
  onClose,
  onAskSage,
  onTravel,
}: ArtworkLightboxProps) {
  const [edition, setEdition] = useState<'light' | 'dark'>('light');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const imgSrc = edition === 'light' ? artwork.lightSrc : artwork.darkSrc;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="panel lightbox-panel"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label={artwork.title}
      >
        <div className="lightbox-header">
          <div>
            <div className="font-calligraphy" style={{ fontSize: 28, letterSpacing: 4, color: '#f6ebd2', lineHeight: 1.15 }}>
              {artwork.title}
            </div>
            <div className="font-kai" style={{ fontSize: 13.5, color: 'var(--gold)', letterSpacing: 1.5, marginTop: 2 }}>
              {artwork.subtitle}
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <div className="iso-pill-bar">
              <button
                className={`iso-mini-btn ${edition === 'light' ? 'active' : ''}`}
                onClick={() => setEdition('light')}
              >
                <Sun size={12} /> 宋画宣纸
              </button>
              <button
                className={`iso-mini-btn ${edition === 'dark' ? 'active' : ''}`}
                onClick={() => setEdition('dark')}
              >
                <Moon size={12} /> 黑漆描金
              </button>
            </div>
            <button className="icon-btn" onClick={onClose} aria-label="关闭鉴赏">
              <X size={16} />
            </button>
          </div>
        </div>

        <div className={`lightbox-mount ${edition === 'light' ? 'is-light' : 'is-dark'}`}>
          <img src={imgSrc} alt={artwork.title} className="lightbox-img" />
        </div>

        <div className="lightbox-footer">
          <p className="font-kai lightbox-colophon">“{artwork.colophon}”</p>
          <div style={{ display: 'flex', gap: 8, flexShrink: 0, flexWrap: 'wrap' }}>
            {onAskSage && (
              <button
                className="btn-ghost"
                style={{ padding: '6px 14px', fontSize: 13 }}
                onClick={() => {
                  onClose();
                  onAskSage(artwork.sageId);
                }}
              >
                <Flame size={13} /> 向先贤问道
              </button>
            )}
            {onTravel && (
              <button
                className="btn-gold"
                style={{ padding: '6px 14px', fontSize: 13 }}
                onClick={() => {
                  onClose();
                  onTravel(artwork.scenarioId);
                }}
              >
                <Compass size={13} /> 启封卷轴
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
