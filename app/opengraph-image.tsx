import { ImageResponse } from "next/og";

export const alt =
  "Tonnentag – Welche Tonne kommt als Nächstes? Abfuhrtermine im Rhein-Lahn-Kreis";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const bins = [
  { color: "#444945", highlight: "#9ca09d" },
  { color: "#955c3f", highlight: "#d1aa94" },
  { color: "#3476ad", highlight: "#9cc5e6" },
  { color: "#edbc24", highlight: "#ffe27c" },
];

function Bin({ color, highlight }: { color: string; highlight: string }) {
  return (
    <div
      style={{
        display: "flex",
        position: "relative",
        width: 64,
        height: 92,
      }}
    >
      <div
        style={{
          display: "flex",
          position: "absolute",
          left: 5,
          top: 9,
          width: 54,
          height: 76,
          borderRadius: "5px 5px 10px 10px",
          background: color,
        }}
      />
      <div
        style={{
          display: "flex",
          position: "absolute",
          left: 0,
          top: 4,
          width: 64,
          height: 9,
          borderRadius: 5,
          background: color,
        }}
      />
      <div
        style={{
          display: "flex",
          position: "absolute",
          left: 19,
          top: 32,
          width: 27,
          height: 6,
          borderRadius: 4,
          background: highlight,
        }}
      />
      <div
        style={{
          display: "flex",
          position: "absolute",
          right: 2,
          bottom: 0,
          width: 14,
          height: 14,
          borderRadius: 999,
          background: "#20211e",
        }}
      />
    </div>
  );
}

export default function OpenGraphImage() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        background: "#ffffff",
        color: "#20211e",
        fontFamily: "Arial, sans-serif",
        padding: "64px 80px",
      }}
    >
      <div
        style={{
          display: "flex",
          fontSize: 30,
          fontWeight: 700,
          letterSpacing: "-0.02em",
          marginBottom: 52,
        }}
      >
        Tonnentag
      </div>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          width: 1000,
          height: 166,
          textAlign: "center",
          fontSize: 76,
          lineHeight: 1.04,
          fontWeight: 700,
          letterSpacing: "-0.055em",
        }}
      >
        <div style={{ display: "flex" }}>Welche Tonne</div>
        <div style={{ display: "flex" }}>kommt als Nächstes?</div>
      </div>
      <div
        style={{
          display: "flex",
          gap: 12,
          marginTop: 54,
        }}
        aria-label="Restabfall, Bioabfall, Altpapier und Gelbe Tonne"
      >
        {bins.map((bin) => (
          <Bin key={bin.color} {...bin} />
        ))}
      </div>
      <div
        style={{
          display: "flex",
          marginTop: 34,
          fontSize: 24,
          color: "#6f726d",
        }}
      >
        Abfuhrtermine im Rhein-Lahn-Kreis
      </div>
    </div>,
    size,
  );
}
