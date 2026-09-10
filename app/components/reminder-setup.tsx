"use client";

import { useState } from "react";
import { createReminderChatUrl } from "@/lib/reminder.ts";

const providers = [
  { id: "chatgpt", name: "ChatGPT" },
  { id: "claude", name: "Claude" },
] as const;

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
          Öffne den fertigen Auftrag direkt in ChatGPT oder Claude. Dort nur
          noch absenden und die Erinnerung bestätigen.
        </p>
      </div>

      <div
        className="reminder-setup__providers"
        aria-label="KI-Assistent öffnen"
      >
        {providers.map((provider) => (
          <a
            href={createReminderChatUrl(provider.id, prompt)}
            key={provider.id}
            target="_blank"
            rel="noreferrer"
          >
            In {provider.name} öffnen
            <svg aria-hidden="true" viewBox="0 0 16 16">
              <path d="M5 11 11 5M6 5h5v5" />
            </svg>
            <span className="sr-only">
              {" "}(mit vorbereitetem Auftrag, neuer Tab)
            </span>
          </a>
        ))}
      </div>

      <button
        className="reminder-setup__copy-button"
        type="button"
        onClick={copyPrompt}
      >
        {copyState === "copied" ? "Auftrag kopiert ✓" : "Auftrag stattdessen kopieren"}
      </button>

      <p
        className={copyState === "failed" ? "reminder-setup__status" : "sr-only"}
        role="status"
        aria-live="polite"
      >
        {copyState === "copied"
          ? "Auftrag kopiert."
          : copyState === "failed"
            ? "Kopieren hat nicht geklappt. Kopiere den Auftrag unten manuell."
            : ""}
      </p>

      {copyState === "failed" ? <pre tabIndex={0}>{prompt}</pre> : null}
    </section>
  );
}
