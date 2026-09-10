export function createReminderPrompt(nextJsonUrl: string): string {
  return `Richte eine wiederkehrende Aufgabe ein, die täglich um 19:00 Uhr in der Zeitzone Europe/Berlin läuft.

Rufe bei jedem Lauf diese öffentliche JSON-URL neu ab:
${nextJsonUrl}

Verwende \`asOf\` aus der Antwort als heutigen Kalendertag.

- Wenn \`meta.stale\` wahr ist, warne mich, dass die Daten veraltet sind.
- Wenn \`next\` null ist, sende keine Erinnerung.
- Wenn \`next.date\` genau der Kalendertag nach \`asOf\` ist, sende genau eine kurze Erinnerung im Format „Für morgen rausstellen: {Tonnen}.“. Ersetze \`{Tonnen}\` durch alle Werte aus \`next.collections[].label\` und verbinde den letzten Eintrag natürlich mit „und“.
- Andernfalls sende keine Erinnerung.

Verwende bei jedem Lauf die frisch abgerufene Antwort und keine Daten aus früheren Antworten.`;
}

export function createReminderChatUrl(
  provider: "chatgpt" | "claude",
  prompt: string,
): string {
  const url = new URL(
    provider === "chatgpt" ? "https://chatgpt.com/" : "https://claude.ai/new",
  );
  url.searchParams.set("q", prompt);
  return url.toString();
}
