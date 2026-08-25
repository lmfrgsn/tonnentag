import Link from "next/link";
import { PostcodeForm } from "./components/postcode-form";
import { POSTCODE_LOOKUP } from "@/lib/district.ts";

export default function NotFound() {
  return (
    <main id="main-content" className="not-found-page">
      <div className="not-found-card">
        <h1>Für diese Postleitzahl gibt es noch keine Termine.</h1>
        <p>
          Tonnentag unterstützt derzeit Postleitzahlen im Rhein-Lahn-Kreis.
        </p>
        <PostcodeForm lookup={POSTCODE_LOOKUP} compact />
        <Link href="/">Zur Startseite</Link>
      </div>
    </main>
  );
}
