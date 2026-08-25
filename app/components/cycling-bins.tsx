"use client";

import { useEffect, useState, type CSSProperties } from "react";
import type { CollectionType } from "@/lib/domain.ts";

const INITIAL_ORDER: CollectionType[] = [
  "residual",
  "organic",
  "paper",
  "yellow",
];

type CyclePhase =
  | "idle"
  | "tipping"
  | "exiting"
  | "shifting"
  | "entering"
  | "settling";

export function CyclingBins() {
  const [order, setOrder] = useState(INITIAL_ORDER);
  const [departing, setDeparting] = useState<CollectionType>();
  const [phase, setPhase] = useState<CyclePhase>("idle");
  const [motionAllowed, setMotionAllowed] = useState(false);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: no-preference)");
    const update = () => {
      setMotionAllowed(media.matches);
      if (!media.matches) {
        setOrder(INITIAL_ORDER);
        setDeparting(undefined);
        setPhase("idle");
      }
    };

    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (!motionAllowed) return;

    let cancelled = false;
    let timeout: number | undefined;
    let currentOrder = [...INITIAL_ORDER];

    const wait = (duration: number) =>
      new Promise<void>((resolve) => {
        timeout = window.setTimeout(resolve, duration);
      });

    async function cycle() {
      await wait(5000);

      while (!cancelled) {
        const leaving = currentOrder.at(-1);
        if (!leaving) return;

        setDeparting(leaving);
        setPhase("tipping");
        await wait(450);
        if (cancelled) return;

        setPhase("exiting");
        await wait(1400);
        if (cancelled) return;

        currentOrder = [leaving, ...currentOrder.slice(0, -1)];
        setOrder(currentOrder);
        setPhase("shifting");
        await wait(500);
        if (cancelled) return;

        setPhase("entering");
        await wait(1400);
        if (cancelled) return;

        setPhase("settling");
        await wait(450);
        if (cancelled) return;

        setDeparting(undefined);
        setPhase("idle");
        await wait(2400);
      }
    }

    void cycle();
    return () => {
      cancelled = true;
      if (timeout) window.clearTimeout(timeout);
    };
  }, [motionAllowed]);

  return (
    <div
      className="bin-row bin-cycle"
      aria-label="Restabfall, Bioabfall, Altpapier und Gelbe Tonne"
    >
      {INITIAL_ORDER.map((type) => {
        const slot = order.indexOf(type);
        const isDeparting = type === departing;
        const className = isDeparting
          ? `mini-bin mini-bin--${type} cycling-bin cycling-bin--${phase}`
          : `mini-bin mini-bin--${type} cycling-bin`;
        const style = {
          "--bin-x": `${(slot - 1.5) * 1.95}rem`,
        } as CSSProperties;

        return (
          <span
            key={type}
            className={className}
            style={style}
            aria-hidden="true"
          >
            <i />
          </span>
        );
      })}
    </div>
  );
}
