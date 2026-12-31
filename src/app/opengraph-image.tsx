import { ImageResponse } from "next/og";

export const runtime = "edge";
export const alt = "Codeship | Auto Push LeetCode to GitHub & Top-3 Solutions — Made by Vivek";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "56px 64px",
          backgroundColor: "#060608",
          position: "relative",
          color: "#f8fafc",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            position: "absolute",
            top: -120,
            left: -100,
            width: 560,
            height: 560,
            background: "radial-gradient(circle, rgba(99,102,241,0.28) 0%, rgba(0,0,0,0) 70%)",
          }}
        />
        <div
          style={{
            position: "absolute",
            bottom: -140,
            right: -80,
            width: 580,
            height: 580,
            background: "radial-gradient(circle, rgba(16,185,129,0.22) 0%, rgba(0,0,0,0) 70%)",
          }}
        />

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            width: "56%",
            zIndex: 10,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 22 }}>
            <div
              style={{
                display: "flex",
                padding: "8px 18px",
                borderRadius: 999,
                background: "rgba(99,102,241,0.16)",
                border: "1px solid rgba(129,140,248,0.35)",
                color: "#a5b4fc",
                fontSize: 18,
                fontWeight: 700,
              }}
            >
              Codeship · Manifest V3
            </div>
            <div
              style={{
                display: "flex",
                padding: "8px 16px",
                borderRadius: 999,
                background: "rgba(16,185,129,0.12)",
                border: "1px solid rgba(16,185,129,0.32)",
                color: "#34d399",
                fontSize: 16,
                fontWeight: 700,
              }}
            >
              Top-3 Solutions
            </div>
          </div>

          <div
            style={{
              fontSize: 54,
              fontWeight: 800,
              lineHeight: 1.08,
              letterSpacing: "-0.035em",
              marginBottom: 18,
            }}
          >
            Ship LeetCode to GitHub &amp; LinkedIn
          </div>

          <div
            style={{
              fontSize: 22,
              color: "#a1a1aa",
              lineHeight: 1.45,
              marginBottom: 34,
            }}
          >
            Network-level capture, themed snapshots, and similarity-clustered Top-3 solutions.
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 24 }}>
            <div style={{ display: "flex", padding: "10px 18px", borderRadius: 12, background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)", color: "#ffa116", fontSize: 18, fontWeight: 700 }}>
              LeetCode
            </div>
            <div style={{ color: "#71717a", fontSize: 22 }}>→</div>
            <div style={{ display: "flex", padding: "10px 18px", borderRadius: 12, background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)", color: "#ffffff", fontSize: 18, fontWeight: 700 }}>
              GitHub
            </div>
            <div style={{ color: "#71717a", fontSize: 22 }}>→</div>
            <div style={{ display: "flex", padding: "10px 18px", borderRadius: 12, background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)", color: "#38bdf8", fontSize: 18, fontWeight: 700 }}>
              LinkedIn
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 18, color: "#cbd5e1" }}>
            <span>Made by Vivek</span>
            <span style={{ color: "#64748b" }}>·</span>
            <span style={{ color: "#818cf8", fontWeight: 700 }}>thisisvivek.in</span>
          </div>
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            width: "40%",
            backgroundColor: "#0d1117",
            border: "1px solid rgba(255,255,255,0.12)",
            borderRadius: 20,
            padding: "24px 26px",
            boxShadow: "0 24px 60px rgba(0,0,0,0.55)",
            zIndex: 10,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 18 }}>
            <div style={{ display: "flex", gap: 8 }}>
              <div style={{ width: 12, height: 12, borderRadius: 999, background: "#ff5f56" }} />
              <div style={{ width: 12, height: 12, borderRadius: 999, background: "#ffbd2e" }} />
              <div style={{ width: 12, height: 12, borderRadius: 999, background: "#27c93f" }} />
            </div>
            <div style={{ fontSize: 15, color: "#8b949e", fontFamily: "monospace" }}>
              two-sum.cpp · Rank #1
            </div>
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 6,
              fontFamily: "monospace",
              fontSize: 17,
              color: "#e6edf3",
              lineHeight: 1.5,
              marginBottom: 22,
            }}
          >
            <span style={{ color: "#ff7b72" }}>unordered_map&lt;int, int&gt; seen;</span>
            <span>for (int i = 0; i &lt; n; ++i) &#123;</span>
            <span style={{ paddingLeft: 18 }}>int need = target - nums[i];</span>
            <span style={{ paddingLeft: 18, color: "#79c0ff" }}>if (seen.count(need))</span>
            <span style={{ paddingLeft: 36, color: "#7ee787" }}>return &#123;seen[need], i&#125;;</span>
            <span style={{ paddingLeft: 18 }}>seen[nums[i]] = i;</span>
            <span>&#125;</span>
          </div>

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div
              style={{
                display: "flex",
                padding: "6px 14px",
                borderRadius: 999,
                background: "rgba(16,185,129,0.16)",
                border: "1px solid rgba(16,185,129,0.35)",
                color: "#34d399",
                fontSize: 15,
                fontWeight: 700,
              }}
            >
              ACCEPTED · 4 ms
            </div>
            <div style={{ fontSize: 15, color: "#94a3b8" }}>42 similar matched</div>
          </div>
        </div>
      </div>
    ),
    { ...size }
  );
}
