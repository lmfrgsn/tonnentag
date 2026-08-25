import { ImageResponse } from "next/og";
import { getBinColor } from "./bin-icon.ts";
import type { CollectionType } from "./domain.ts";

export function homeScreenIconResponse(
  type: CollectionType | undefined,
  size: number,
  cacheControl = "public, max-age=86400",
) {
  const color = getBinColor(type);
  const binWidth = Math.round(size * 0.43);
  const binHeight = Math.round(size * 0.57);
  const lidHeight = Math.max(8, Math.round(binHeight * 0.12));
  const bodyInset = Math.round(binWidth * 0.08);
  const wheelSize = Math.max(8, Math.round(binWidth * 0.13));

  return new ImageResponse(
    (
      <div
        style={{
          alignItems: "center",
          background: "#ffffff",
          display: "flex",
          height: "100%",
          justifyContent: "center",
          width: "100%",
        }}
      >
        <div
          style={{
            display: "flex",
            height: binHeight,
            position: "relative",
            width: binWidth,
          }}
        >
          <div
            style={{
              background: color,
              borderRadius: lidHeight / 2,
              display: "flex",
              height: lidHeight,
              left: 0,
              position: "absolute",
              top: 0,
              width: binWidth,
            }}
          />
          <div
            style={{
              background: color,
              borderBottomLeftRadius: Math.round(binWidth * 0.12),
              borderBottomRightRadius: Math.round(binWidth * 0.12),
              display: "flex",
              height: binHeight - lidHeight + 2,
              left: bodyInset,
              position: "absolute",
              top: lidHeight - 2,
              width: binWidth - bodyInset * 2,
            }}
          />
          <div
            style={{
              background: "rgba(255, 255, 255, 0.5)",
              borderRadius: size,
              display: "flex",
              height: Math.max(5, Math.round(binHeight * 0.045)),
              left: Math.round(binWidth * 0.31),
              position: "absolute",
              top: Math.round(binHeight * 0.32),
              width: Math.round(binWidth * 0.38),
            }}
          />
          <div
            style={{
              background: "#20211e",
              borderRadius: "50%",
              bottom: -Math.round(wheelSize * 0.2),
              display: "flex",
              height: wheelSize,
              position: "absolute",
              right: Math.round(binWidth * 0.08),
              width: wheelSize,
            }}
          />
        </div>
      </div>
    ),
    {
      width: size,
      height: size,
      headers: {
        "Cache-Control": cacheControl,
      },
    },
  );
}
