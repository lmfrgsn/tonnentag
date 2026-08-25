import type { CollectionType } from "@/lib/domain.ts";

export function BinIcon({ type }: { type: CollectionType }) {
  return (
    <span className={`bin-icon bin-icon--${type}`} aria-hidden="true">
      <i />
    </span>
  );
}

export function BinIconWithNeighbour({ type }: { type: CollectionType }) {
  return (
    <span className="bin-icon-stack" aria-hidden="true">
      <BinIcon type={type} />
      <span className={`bin-icon bin-icon--${type} bin-icon--neighbour`}>
        <i />
      </span>
    </span>
  );
}

export function SpecialWasteIcon() {
  return (
    <span className="special-waste-icon" aria-hidden="true">
      <svg viewBox="0 0 44 28" focusable="false">
        <path className="special-waste-icon__body" d="M2 6h25v17H2z" />
        <path className="special-waste-icon__body" d="M27 12h7l8 7v4H27z" />
        <path className="special-waste-icon__window" d="M30 14h3.2l4.4 4H30z" />
        <rect
          className="special-waste-icon__mark"
          x="11.5"
          y="11"
          width="7"
          height="7"
          rx="0.8"
          transform="rotate(45 15 14.5)"
        />
        <circle className="special-waste-icon__wheel" cx="10" cy="23.5" r="3" />
        <circle className="special-waste-icon__wheel" cx="34" cy="23.5" r="3" />
      </svg>
    </span>
  );
}

export function CollectionIcon({ type }: { type: CollectionType }) {
  return type === "unknown" ? <SpecialWasteIcon /> : <BinIcon type={type} />;
}

export function CollectionIconWithNeighbour({ type }: { type: CollectionType }) {
  return type === "unknown" ? (
    <SpecialWasteIcon />
  ) : (
    <BinIconWithNeighbour type={type} />
  );
}
