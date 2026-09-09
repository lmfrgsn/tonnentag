"use client";

import { useState } from "react";

const providers = [
  { name: "ChatGPT", href: "https://chatgpt.com/" },
  { name: "Claude", href: "https://claude.ai/" },
];

export function ReminderSetup({
  prompt,
}: {
  prompt: string;
}) {
  const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">(
    "idle",
  );

  async function copyPrompt() {
    try {
      await navigator.clipboard.writeText(prompt);
      setCopyState("copied");
    } catch {
      setCopyState("failed");
    }
  }

  return (
    <section className="reminder-setup" aria-labelledby="reminder-heading">
      <div className="reminder-setup__copy">
        <h2 id="reminder-heading">Mit deiner KI erinnern lassen</h2>
        <p>
          Kopiere den fertigen Auftrag und sende ihn in einem neuen Chat.
        </p>
      </div>

      <ol className="reminder-setup__steps">
        <li className="reminder-setup__step">
          <span className="reminder-setup__step-number" aria-hidden="true">
            1
          </span>
          <div className="reminder-setup__step-content">
            <p className="reminder-setup__step-title">Auftrag kopieren</p>
            <button
              className="reminder-setup__copy-button"
              type="button"
              onClick={copyPrompt}
            >
              {copyState === "copied" ? (
                <>
                  <span aria-hidden="true">✓</span> Auftrag kopiert
                </>
              ) : (
                "Auftrag kopieren"
              )}
            </button>
            <p
              className={
                copyState === "failed"
                  ? "reminder-setup__status"
                  : "sr-only"
              }
              role="status"
              aria-live="polite"
            >
              {copyState === "copied"
                ? "Auftrag kopiert. Weiter mit Schritt 2."
                : copyState === "failed"
                  ? "Kopieren hat nicht geklappt. Kopiere den Auftrag unten manuell."
                  : ""}
            </p>
          </div>
        </li>

        <li className="reminder-setup__step">
          <span className="reminder-setup__step-number" aria-hidden="true">
            2
          </span>
          <div className="reminder-setup__step-content">
            <p className="reminder-setup__step-title">
              In einem neuen Chat einfügen und absenden
            </p>
            <div
              className="reminder-setup__providers"
              aria-label="KI-Assistent öffnen"
            >
              {providers.map((provider) => (
                <a
                  href={provider.href}
                  key={provider.name}
                  target="_blank"
                  rel="noreferrer"
                >
                  {provider.name} öffnen
                  <svg aria-hidden="true" viewBox="0 0 16 16">
                    <path d="M5 11 11 5M6 5h5v5" />
                  </svg>
                  <span className="sr-only"> (neuer Tab)</span>
                </a>
              ))}
            </div>
          </div>
        </li>
      </ol>

      {copyState === "failed" ? <pre tabIndex={0}>{prompt}</pre> : null}
    </section>
  );
}
