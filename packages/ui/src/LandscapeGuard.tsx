import React, { useEffect, useState } from 'react';

interface LandscapeGuardProps {
  children: React.ReactNode;
}

/**
 * Adaptive Pearl-White Arena Shell:
 * - Mobile Phones (width < 600px in portrait): enforces Landscape mode with a high-z-index
 *   frosted-white "Rotate Your Phone" overlay + Fullscreen Landscape Lock button.
 * - Tablets (width >= 600px) & Desktops: freely supports BOTH Portrait and Landscape as the user prefers!
 */
export const LandscapeGuard: React.FC<LandscapeGuardProps> = ({ children }) => {
  const [isPortraitPhone, setIsPortraitPhone] = useState(false);

  useEffect(() => {
    const checkOrientation = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      // Only lock smartphones (< 600px wide in portrait). Tablets (600px+ wide) support both!
      setIsPortraitPhone(w < 600 && h > w);
    };

    checkOrientation();
    window.addEventListener('resize', checkOrientation);
    window.addEventListener('orientationchange', checkOrientation);
    return () => {
      window.removeEventListener('resize', checkOrientation);
      window.removeEventListener('orientationchange', checkOrientation);
    };
  }, []);

  const requestLandscapeFullscreen = async () => {
    try {
      if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
      }
      const orient = screen.orientation as unknown as { lock?: (mode: string) => Promise<void> };
      if (orient && typeof orient.lock === 'function') {
        await orient.lock('landscape');
      }
    } catch {
      // Browser may require manual device rotation
    }
  };

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        height: '100dvh',
        overflow: 'hidden',
        userSelect: 'none',
        background:
          'radial-gradient(ellipse at 15% 10%, #FFFFFF 0%, #F1F5FF 48%, #EAEFFF 100%)',
        color: '#0F172A',
        paddingTop: 'env(safe-area-inset-top)',
        paddingBottom: 'env(safe-area-inset-bottom)',
        paddingLeft: 'env(safe-area-inset-left)',
        paddingRight: 'env(safe-area-inset-right)',
      }}
    >
      {children}

      {isPortraitPhone && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Rotate Your Phone to Landscape"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 99999,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '28px',
            textAlign: 'center',
            background: 'rgba(248, 250, 255, 0.96)',
            backdropFilter: 'blur(24px)',
            WebkitBackdropFilter: 'blur(24px)',
          }}
        >
          <div
            className="liquid-glass-elevated"
            style={{
              borderRadius: '28px',
              padding: '32px 26px',
              maxWidth: '340px',
              width: '100%',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '18px',
            }}
          >
            {/* Animated Phone Rotation SVG */}
            <svg width="88" height="88" viewBox="0 0 88 88" fill="none">
              <rect
                x="26"
                y="14"
                width="36"
                height="60"
                rx="9"
                stroke="#0284C7"
                strokeWidth="3.2"
                fill="rgba(14, 165, 233, 0.10)"
              />
              <circle cx="44" cy="65" r="2.5" fill="#0284C7" />
              <path
                d="M14 44C14 27.4315 27.4315 14 44 14"
                stroke="#EC4899"
                strokeWidth="3.2"
                strokeLinecap="round"
              />
              <path
                d="M74 44C74 60.5685 60.5685 74 44 74"
                stroke="#6366F1"
                strokeWidth="3.2"
                strokeLinecap="round"
              />
            </svg>
            <h2
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: '22px',
                fontWeight: 800,
                color: '#0F172A',
                margin: 0,
              }}
            >
              Rotate Phone to Landscape
            </h2>
            <p
              style={{
                fontSize: '13px',
                color: '#475569',
                lineHeight: 1.55,
                margin: 0,
              }}
            >
              Mobile par UUNOO widescreen landscape mode mein best experience deta hai. Apna phone sideways ghumayein!
            </p>
            <button
              type="button"
              onClick={requestLandscapeFullscreen}
              className="liquid-btn-primary"
              style={{
                padding: '13px 24px',
                borderRadius: '16px',
                fontWeight: 800,
                fontSize: '13px',
                cursor: 'pointer',
                width: '100%',
              }}
            >
              Enter Landscape Fullscreen
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
