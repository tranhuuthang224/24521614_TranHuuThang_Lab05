import { memo, useEffect, useRef, useState } from 'react';
import RecoilTelemetryHud from './RecoilTelemetryHud.jsx';
import '../styles/Reels.css';

/**
 * Exercise 1.1 & Homework 1: 60fps Vertical ReelCard with IntersectionObserver,
 * guarded video.play().catch(), RecoilTelemetryHud overlay, CSS marquee, and WCAG 2.2 AA buttons.
 */
function ReelCardInner({
  reel,
  zone = 'SEA-SG',
  hasSigned = false,
  onEndorse,
  isEndorsing,
}) {
  const containerRef = useRef(null);
  const videoRef = useRef(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [muted, setMuted] = useState(true);
  const [tickerPaused, setTickerPaused] = useState(false);
  const isSynthetic = reel.videoUrl?.startsWith('synthetic://');

  // Synthesize a 60fps handcam telemetry stream on <video> when using local synthetic source
  useEffect(() => {
    const videoEl = videoRef.current;
    if (!videoEl || !isSynthetic) return undefined;

    if (typeof document === 'undefined') return undefined;
    const canvas = document.createElement('canvas');
    canvas.width = 540;
    canvas.height = 960;
    const ctx = canvas.getContext('2d');
    if (!ctx || typeof canvas.captureStream !== 'function') return undefined;

    let frame = 0;
    let rafId = 0;
    let active = true;

    const drawFrame = () => {
      if (!active) return;
      frame += 1;

      const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
      gradient.addColorStop(0, reel.player === 'Himass' ? '#0f172a' : '#1e1b4b');
      gradient.addColorStop(0.55, '#090d16');
      gradient.addColorStop(1, '#111827');
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.strokeStyle = 'rgba(56, 189, 248, 0.12)';
      ctx.lineWidth = 1;
      for (let x = 0; x <= canvas.width; x += 45) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, canvas.height);
        ctx.stroke();
      }
      for (let y = 0; y <= canvas.height; y += 45) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(canvas.width, y);
        ctx.stroke();
      }

      const cx = canvas.width / 2 + Math.sin(frame * 0.045) * 42;
      const cy = canvas.height * 0.44 + Math.cos(frame * 0.06) * 28;

      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(cx, cy, 48, 0, Math.PI * 2);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(cx - 64, cy);
      ctx.lineTo(cx + 64, cy);
      ctx.moveTo(cx, cy - 64);
      ctx.lineTo(cx, cy + 64);
      ctx.stroke();

      ctx.strokeStyle = reel.fps >= 59.4 ? '#34d399' : reel.fps >= 55 ? '#fbbf24' : '#f87171';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let x = 36; x <= canvas.width - 36; x += 8) {
        const y =
          canvas.height * 0.64 +
          Math.sin(x * 0.03 + frame * 0.08) * 18 +
          Math.cos(x * 0.015 - frame * 0.05) * 10;
        if (x === 36) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
      ctx.fillRect(28, 210, 290, 74);
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 20px monospace';
      ctx.fillText(`${reel.player.toUpperCase()} HANDCAM POV`, 44, 242);
      ctx.fillStyle = '#34d399';
      ctx.font = '16px monospace';
      ctx.fillText(
        `FRAME #${String(frame).padStart(5, '0')} @ ${reel.fps.toFixed(1)} FPS`,
        44,
        270
      );

      rafId = window.requestAnimationFrame(drawFrame);
    };

    const stream = canvas.captureStream(60);
    videoEl.srcObject = stream;
    drawFrame();

    return () => {
      active = false;
      window.cancelAnimationFrame(rafId);
      stream.getTracks().forEach((track) => track.stop());
      videoEl.srcObject = null;
    };
  }, [isSynthetic, reel.fps, reel.player]);

  // Exercise 1.1: Viewport Auto-Play Engine & Observer Lifecycle (threshold: 0.75)
  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          videoRef.current
            ?.play()
            .then(() => {
              setIsPlaying(true);
            })
            .catch((err) => {
              console.debug('Autoplay blocked', err);
              setMuted(true);
              setIsPlaying(false);
            });
        } else {
          videoRef.current?.pause();
          setIsPlaying(false);
        }
      },
      { threshold: 0.75 }
    );

    if (containerRef.current) {
      observer.observe(containerRef.current);
    }

    return () => observer.disconnect();
  }, []);

  const handleTogglePlay = () => {
    const videoEl = videoRef.current;
    if (!videoEl) return;
    if (videoEl.paused) {
      videoEl
        .play()
        .then(() => setIsPlaying(true))
        .catch((err) => {
          console.debug('Autoplay blocked', err);
          setMuted(true);
        });
    } else {
      videoEl.pause();
      setIsPlaying(false);
    }
  };

  const handleToggleMute = () => {
    const nextMuted = !muted;
    setMuted(nextMuted);
    if (videoRef.current) {
      videoRef.current.muted = nextMuted;
    }
  };

  const tickerContent =
    reel.tickerText ||
    `${reel.player} • ${reel.fps.toFixed(1)} FPS • Recoil ${reel.verticalRecoilDeg}° • ${reel.matchId} • `;

  return (
    <article
      ref={containerRef}
      className="reel-slide"
      aria-labelledby={`reel-title-${reel._id}`}
    >
      <video
        ref={videoRef}
        className="reel-video"
        src={isSynthetic ? undefined : reel.videoUrl}
        muted={muted}
        loop
        playsInline
        aria-label={`Handcam evidence reel: ${reel.title}`}
      />
      <div className="reel-scrim" aria-hidden="true" />

      <div className="reel-top-hud">
        <div className="reel-top-bar">
          <span className="reel-pill">
            {reel.player} &bull; {reel.stage}
          </span>
          <span className="reel-pill">Packet Loss: {reel.packetLossPct ?? 0}%</span>
        </div>

        <RecoilTelemetryHud telemetry={reel} zone={zone} />
      </div>

      <div className="reel-bottom-overlay">
        <div className="reel-main-row">
          <div className="reel-meta">
            <h3 id={`reel-title-${reel._id}`} className="reel-card-title">
              {reel.title}
            </h3>
            <p className="reel-card-summary">{reel.summary}</p>
          </div>

          <div className="reel-actions">
            <button
              type="button"
              className="reel-action-btn"
              aria-pressed={isPlaying}
              aria-label="Toggle reel playback"
              onClick={handleTogglePlay}
            >
              <span>Playback</span>
              <span aria-hidden="true">{isPlaying ? 'ON' : 'OFF'}</span>
            </button>

            <button
              type="button"
              className="reel-action-btn"
              aria-pressed={!muted}
              aria-label="Toggle reel audio"
              onClick={handleToggleMute}
            >
              <span>Audio</span>
              <span aria-hidden="true">{muted ? 'MUTED' : 'ON'}</span>
            </button>

            <button
              type="button"
              className="reel-action-btn reel-endorse-btn"
              aria-pressed={hasSigned}
              disabled={isEndorsing}
              onClick={() => onEndorse(reel._id)}
              aria-label={`Endorse petition for ${reel.title}`}
            >
              <span>{isEndorsing ? '...' : 'Endorse'}</span>
              <span aria-hidden="true">
                {hasSigned ? `SIGNED (${reel.endorsements})` : `(${reel.endorsements})`}
              </span>
            </button>
          </div>
        </div>

        <div className="reel-ticker-bar">
          <div className="ticker-viewport">
            <div
              className="ticker-track"
              data-paused={tickerPaused ? 'true' : 'false'}
            >
              <span>{tickerContent}</span>
              <span aria-hidden="true">{tickerContent}</span>
            </div>
          </div>
          <button
            type="button"
            className="ticker-toggle-btn"
            aria-pressed={tickerPaused}
            onClick={() => setTickerPaused((prev) => !prev)}
          >
            Pause Ticker
          </button>
        </div>
      </div>
    </article>
  );
}

export const ReelCard = memo(ReelCardInner);
export default ReelCard;
