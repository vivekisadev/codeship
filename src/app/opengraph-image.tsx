import { ImageResponse } from 'next/og';

export const runtime = 'edge';
export const alt = 'Codeship | Auto Push LeetCode to GitHub';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default async function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: '#09090b', // Matches the website's dark background
          position: 'relative',
        }}
      >
        {/* Background Mesh Orbs (Simulated with radial gradients) */}
        <div style={{ position: 'absolute', top: -100, left: -100, width: 600, height: 600, background: 'radial-gradient(circle, rgba(139,92,246,0.3) 0%, rgba(0,0,0,0) 70%)' }} />
        <div style={{ position: 'absolute', bottom: -100, right: -100, width: 600, height: 600, background: 'radial-gradient(circle, rgba(236,72,153,0.3) 0%, rgba(0,0,0,0) 70%)' }} />

        {/* Content */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 10,
          }}
        >
          <div
            style={{
              fontSize: 72,
              fontWeight: 800,
              color: '#ffffff',
              marginBottom: 16,
              letterSpacing: '-0.04em',
            }}
          >
            Codeship
          </div>
          
          <div
            style={{
              fontSize: 56,
              fontWeight: 700,
              color: '#ffffff',
              textAlign: 'center',
              lineHeight: 1.2,
              marginBottom: 32,
              padding: '0 40px',
            }}
          >
            Auto Push LeetCode to GitHub
          </div>

          <div
            style={{
              fontSize: 28,
              color: '#a1a1aa', // Zinc 400
              textAlign: 'center',
              maxWidth: 800,
              lineHeight: 1.5,
              marginBottom: 64,
            }}
          >
            The ultimate developer extension to sync competitive programming milestones to your professional portfolio.
          </div>

          {/* Connected Platforms Pill Array */}
          <div style={{ display: 'flex', gap: 24, alignItems: 'center' }}>
            <div style={{ display: 'flex', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 999, padding: '16px 36px', color: '#ffa116', fontSize: 24, fontWeight: 600 }}>
              LeetCode
            </div>
            <div style={{ color: '#52525b', fontSize: 32 }}>→</div>
            <div style={{ display: 'flex', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 999, padding: '16px 36px', color: '#ffffff', fontSize: 24, fontWeight: 600 }}>
              GitHub
            </div>
            <div style={{ color: '#52525b', fontSize: 32 }}>→</div>
            <div style={{ display: 'flex', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 999, padding: '16px 36px', color: '#0a66c2', fontSize: 24, fontWeight: 600 }}>
              LinkedIn
            </div>
          </div>
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
