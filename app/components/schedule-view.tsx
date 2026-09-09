import Link from "next/link";
import type { CSSProperties } from "react";
import type { NormalizedSchedule } from "@/lib/domain.ts";
import {
  formatGermanDate,
  relativeGermanDate,
  todayInTimeZone,
} from "@/lib/date.ts";
import { groupCollectionsByDate } from "@/lib/schedule.ts";
import { createScheduleJsonLd } from "@/lib/seo.ts";
import { createReminderPrompt } from "@/lib/reminder.ts";
import { getSiteUrl } from "@/lib/site.ts";
import { CollectionIcon, CollectionIconWithNeighbour } from "./icons";
import { JsonLd } from "./json-ld";
import { ReminderSetup } from "./reminder-setup";

function formatCheckedDate(value: string, timeZone: string) {
  return new Intl.DateTimeFormat("de-DE", {
    timeZone,
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(value));
}

export function ScheduleView({
  schedule,
  canonicalPath,
}: {
  schedule: NormalizedSchedule;
  canonicalPath: string;
}) {
  const today = todayInTimeZone(schedule.location.timezone);
  const future = schedule.collections.filter((collection) => collection.date >= today);
  const groups = groupCollectionsByDate(future);
  const next = groups[0];
  const upcoming = groups.slice(1, 6);
  const nextJsonUrl = new URL(`${canonicalPath}/next.json`, getSiteUrl()).toString();

  return (
    <main id="main-content" className="schedule-page">
      <JsonLd data={createScheduleJsonLd(schedule, canonicalPath)} />
      <div className="site-shell schedule-shell">
        <section className="location-heading" aria-labelledby="location-title">
          <h1 id="location-title">{schedule.location.name}</h1>
          {schedule.location.street ? (
            <p className="location-street">{schedule.location.street.name}</p>
          ) : null}
          <div className="location-meta">
            <p>{schedule.location.postalCode}</p>
            <Link href="/">Ort ändern</Link>
          </div>
        </section>

        {schedule.meta.stale ? (
          <div className="freshness-warning" role="status">
            Die Termine konnten seit mehr als acht Tagen nicht aktualisiert werden.
            Der letzte gültige Stand bleibt sichtbar.
          </div>
        ) : null}

        {next ? (
          <section className="next-card" aria-labelledby="next-heading">
            <div className="next-card__topline">
              <p id="next-heading">Als Nächstes</p>
              <span>{relativeGermanDate(next.date, today)}</span>
            </div>
            <div className="next-card__collections">
              {next.collections.map((collection, index) => (
                <div
                  className="next-collection"
                  key={collection.id}
                  style={{
                    "--neighbour-delay": `${5 + (9 / next.collections.length) * index}s`,
                  } as CSSProperties}
                >
                  <CollectionIconWithNeighbour type={collection.type} />
                  <div>
                    <h2>{collection.label}</h2>
                    {collection.type === "unknown" ? (
                      <p className="source-label">{collection.sourceLabel}</p>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
            <p className="next-card__date">
              {formatGermanDate(next.date, {
                weekday: "long",
                day: "numeric",
                month: "long",
              })}
            </p>
          </section>
        ) : (
          <section className="empty-schedule">
            <h2>Keine weiteren Termine im aktuellen Kalender</h2>
            <p>Der neue Jahreskalender wird bei der nächsten Aktualisierung übernommen.</p>
          </section>
        )}

        <section className="upcoming" aria-labelledby="upcoming-heading">
          <div className="section-heading">
            <h2 id="upcoming-heading">Danach</h2>
            <span className="year-label">{today.slice(0, 4)}</span>
          </div>
          <ol className="upcoming-list">
            {upcoming.map(({ date, collections }) => (
              <li key={date}>
                <time dateTime={date} className="date-tile">
                  <strong>{formatGermanDate(date, { day: "2-digit" })}</strong>
                  <span className="date-tile__month">
                    {formatGermanDate(date, { month: "short" }).replace(".", "")}
                  </span>
                  <span className="date-tile__accents" aria-hidden="true">
                    {collections.map((collection) => (
                      <i
                        className={`date-tile__accent date-tile__accent--${collection.type}`}
                        key={collection.id}
                      />
                    ))}
                  </span>
                </time>
                <div className="upcoming-list__details">
                  <p>{formatGermanDate(date, { weekday: "long" })}</p>
                  <div className="collection-chips">
                    {collections.map((collection) => (
                      <span key={collection.id} className={`collection-chip collection-chip--${collection.type}`}>
                        <CollectionIcon type={collection.type} />
                        {collection.label}
                      </span>
                    ))}
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <ReminderSetup prompt={createReminderPrompt(nextJsonUrl)} />

        <footer className="source-info">
          <div className="source-meta">
            <span>
              Stand: <time dateTime={schedule.meta.fetchedAt}>{formatCheckedDate(schedule.meta.fetchedAt, schedule.location.timezone)}</time>
            </span>
            <span>
              Quelle:{" "}
              <a href={schedule.location.source.url} target="_blank" rel="noreferrer">
                {schedule.location.district}
              </a>
            </span>
          </div>
          <details>
            <summary>Großer Restabfallbehälter?</summary>
            <p className="source-note">
              Die angezeigten Termine gelten nur für Restabfalltonnen bis 240 Liter.
              Termine für 1.100-Liter-Behälter sind hier nicht enthalten.
            </p>
          </details>
        </footer>
      </div>
    </main>
  );
}
