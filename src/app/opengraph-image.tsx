import { ImageResponse } from "next/og";

export const alt = "Haawi - self-custodial giving funds on QDay Aevum";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#2A5CE6",
          color: "#ffffff",
          padding: "64px 72px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              width: 64,
              height: 64,
              borderRadius: 16,
              background: "rgba(255,255,255,0.16)",
              fontSize: 38,
              fontWeight: 700,
            }}
          >
            H
          </div>
          <div
            style={{
              display: "flex",
              fontSize: 34,
              fontWeight: 600,
              letterSpacing: -1,
            }}
          >
            Haawi
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div
            style={{
              display: "flex",
              fontSize: 88,
              fontWeight: 700,
              lineHeight: 1.02,
              letterSpacing: -3,
              maxWidth: 920,
            }}
          >
            Your giving fund. Your keys.
          </div>
          <div
            style={{
              display: "flex",
              fontSize: 30,
              lineHeight: 1.35,
              color: "rgba(255,255,255,0.78)",
              maxWidth: 800,
            }}
          >
            Deposit tUSD8, grant to any registered nonprofit, and sign every
            grant from your wallet.
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            fontSize: 24,
            color: "rgba(255,255,255,0.66)",
          }}
        >
          <div style={{ display: "flex" }}>
            Self-custodial giving on QDay Aevum
          </div>
          <div style={{ display: "flex" }}>Testnet</div>
        </div>
      </div>
    ),
    { ...size },
  );
}
