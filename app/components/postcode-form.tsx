"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import type { LookupMunicipality } from "@/lib/district.ts";

export function PostcodeForm({
  lookup,
  compact = false,
  error = false,
}: {
  lookup: Readonly<Record<string, readonly LookupMunicipality[]>>;
  compact?: boolean;
  error?: boolean;
}) {
  const router = useRouter();
  const inputId = compact ? "postcode-compact" : "postcode";
  const municipalityId = `${inputId}-municipality`;
  const streetId = `${inputId}-street`;
  const errorId = `${inputId}-error`;
  const municipalityRef = useRef<HTMLSelectElement>(null);
  const streetRef = useRef<HTMLSelectElement>(null);
  const [interaction, setInteraction] = useState<"keyboard" | "pointer">("pointer");
  const [postcode, setPostcode] = useState("");
  const [resolvedPostcode, setResolvedPostcode] = useState<string>();
  const [selectedMunicipality, setSelectedMunicipality] = useState("");
  const [selectedStreet, setSelectedStreet] = useState("");
  const [message, setMessage] = useState(
    error ? "Bitte gib eine gültige fünfstellige Postleitzahl ein." : "",
  );

  const matches = resolvedPostcode ? lookup[resolvedPostcode] ?? [] : [];
  const municipality =
    matches.length === 1
      ? matches[0]
      : matches.find((candidate) => candidate.slug === selectedMunicipality);
  const needsMunicipality = matches.length > 1;
  const needsStreet = Boolean(municipality?.streets.length);
  const isDisclosed = needsMunicipality || needsStreet;
  const shouldAnimate = interaction === "pointer";

  useEffect(() => {
    if (!resolvedPostcode) return;
    const control = matches.length > 1 ? municipalityRef.current : streetRef.current;
    control?.focus();
  }, [matches.length, resolvedPostcode]);

  function resetDisclosure(nextPostcode: string) {
    setPostcode(nextPostcode.replace(/\D/g, "").slice(0, 5));
    setResolvedPostcode(undefined);
    setSelectedMunicipality("");
    setSelectedStreet("");
    setMessage("");
  }

  function municipalityPath(value: LookupMunicipality) {
    const postcodeMatches = lookup[value.postalCode] ?? [];
    return postcodeMatches.length === 1 && value.streets.length === 0
      ? `/${value.postalCode}`
      : `/${value.postalCode}/${value.slug}`;
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!/^\d{5}$/.test(postcode)) {
      setMessage("Bitte gib eine gültige fünfstellige Postleitzahl ein.");
      return;
    }

    const postcodeMatches = lookup[postcode] ?? [];
    if (postcodeMatches.length === 0) {
      setMessage("Diese Postleitzahl liegt nicht im Rhein-Lahn-Kreis.");
      return;
    }

    if (resolvedPostcode !== postcode) {
      if (postcodeMatches.length === 1 && postcodeMatches[0].streets.length === 0) {
        router.push(municipalityPath(postcodeMatches[0]));
        return;
      }
      setResolvedPostcode(postcode);
      setMessage("");
      return;
    }

    const chosenMunicipality =
      postcodeMatches.length === 1
        ? postcodeMatches[0]
        : postcodeMatches.find((candidate) => candidate.slug === selectedMunicipality);
    if (!chosenMunicipality) return;

    const basePath = municipalityPath(chosenMunicipality);
    if (chosenMunicipality.streets.length === 0) {
      router.push(basePath);
      return;
    }

    const street = chosenMunicipality.streets.find(
      (candidate) => candidate.slug === selectedStreet,
    );
    if (street) router.push(`${basePath}/${street.slug}`);
  }

  const status = needsStreet
    ? "Bitte wähle die Straße oder den Ortsteil aus."
    : needsMunicipality
      ? `${matches.length} Orte gefunden. Bitte wähle den Ort aus.`
      : "";

  return (
    <form
      className={compact ? "postcode-form postcode-form--compact" : "postcode-form"}
      action="/suchen"
      method="get"
      onSubmit={submit}
      onPointerDown={() => {
        setInteraction("pointer");
      }}
      onKeyDown={() => {
        setInteraction("keyboard");
      }}
    >
      <div className="postcode-form__fields">
        <div className="postcode-form__field">
          <label htmlFor={inputId}>Postleitzahl</label>
          <input
            id={inputId}
            name="plz"
            type="text"
            inputMode="numeric"
            autoComplete="postal-code"
            pattern="[0-9]{5}"
            minLength={5}
            maxLength={5}
            placeholder="z. B. 56132"
            value={postcode}
            aria-invalid={Boolean(message) || undefined}
            aria-describedby={message ? errorId : undefined}
            onChange={(event) => resetDisclosure(event.target.value)}
            required
          />
        </div>

        {needsMunicipality ? (
          <div
            className={`lookup-disclosure${shouldAnimate ? " lookup-disclosure--animate" : ""}`}
          >
            <div className="lookup-disclosure__inner postcode-form__field">
            <label htmlFor={municipalityId}>Ort</label>
            <select
              ref={municipalityRef}
              id={municipalityId}
              value={selectedMunicipality}
              onChange={(event) => {
                setSelectedMunicipality(event.target.value);
                setSelectedStreet("");
              }}
              required
            >
              <option value="" disabled>Ort auswählen</option>
              {matches.map((candidate) => (
                <option key={candidate.slug} value={candidate.slug}>
                  {candidate.name}
                </option>
              ))}
            </select>
            </div>
          </div>
        ) : null}

        {needsStreet ? (
          <div
            className={`lookup-disclosure${shouldAnimate ? " lookup-disclosure--animate" : ""}`}
          >
            <div className="lookup-disclosure__inner postcode-form__field">
            <label htmlFor={streetId}>Straße oder Ortsteil</label>
            <select
              ref={streetRef}
              id={streetId}
              value={selectedStreet}
              onChange={(event) => setSelectedStreet(event.target.value)}
              required
            >
              <option value="" disabled>Straße auswählen</option>
              {municipality?.streets.map((street) => (
                <option key={street.slug} value={street.slug}>
                  {street.name}
                </option>
              ))}
            </select>
            </div>
          </div>
        ) : null}
      </div>

      <button type="submit">
        {isDisclosed && !municipality ? "Weiter" : "Termine anzeigen"}
      </button>

      <p className="sr-only" role="status" aria-live="polite">{status}</p>
      {message ? (
        <p id={errorId} className="form-message" role="alert">{message}</p>
      ) : null}
    </form>
  );
}
