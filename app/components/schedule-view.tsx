import Link from "next/link";
import type { CSSProperties } from "react";
import type { NormalizedSchedule } from "@/lib/domain.ts";
import {
  formatGermanDate,
  relativeGermanDate,
  todayInTimeZone,
} from "@/lib/date.ts";
import { groupCollectionsByDate } from "@/lib/schedule.ts";
import { createScheduleJsonLd, type Breadcrumb } from "@/lib/seo.ts";
import {
  getAreaPath,
  getCanonicalPostcodePath,
  getMunicipalitiesByPostcode,
  getMunicipality,
} from "@/lib/district.ts";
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

function getLocationNavigation(schedule: NormalizedSchedule) {
  const { location } = schedule;
  const municipality = location.slug
    ? getMunicipality(location.postalCode, location.slug)
    : undefined;
  const hasPeers = getMunicipalitiesByPostcode(location.postalCode).length > 1;
  const breadcrumbs: Breadcrumb[] = [{ name: "Tonnentag", path: "/" }];
  if (hasPeers) {
    breadcrumbs.push({
      name: location.postalCode,
      path: getCanonicalPostcodePath(location.postalCode),
    });
  }
  if (municipality) {
    breadcrumbs.push({ name: location.name, path: getAreaPath(municipality) });
    if (location.street) {
      breadcrumbs.push({
        name: location.street.name,
        path: getAreaPath(municipality, location.street),
      });
    }
  }

  // The closest parent page that lists this page's siblings.
  const parent = location.street && municipality
    ? { label: `Andere Straße in ${location.name}`, path: getAreaPath(municipality) }
    : hasPeers
      ? { label: `Andere Orte (${location.postalCode})`, path: `/${location.postalCode}` }
      : undefined;
  return { breadcrumbs, parent };
}

/** "2026", or "2026/27" when a list runs into the next year (the source carries both). */
function yearSpan(dates: readonly { date: string }[], fallback: string) {
  const first = dates[0]?.date.slice(0, 4) ?? fallback;
  const last = dates.at(-1)?.date.slice(0, 4) ?? first;
  return first === last ? first : `${first}/${last.slice(2)}`;
}

function groupByMonth(dates: readonly { date: string }[]) {
  const months = new Map<string, string[]>();
  for (const { date } of dates) {
    const key = date.slice(0, 7);
    months.set(key, [...(months.get(key) ?? []), date]);
  }
  return [...months.keys()];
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
  const { breadcrumbs, parent } = getLocationNavigation(schedule);
  const placeName = schedule.location.street
    ? `${schedule.location.street.name}, ${schedule.location.name}`
    : schedule.location.name;
  const remainingMonths = groupByMonth(groups);
  const remainingYear = yearSpan(groups, today.slice(0, 4));
  const upcomingYear = yearSpan(upcoming, today.slice(0, 4));

  return (
    <main id="main-content" className="schedule-page">
      <JsonLd data={createScheduleJsonLd(schedule, canonicalPath, breadcrumbs)} />
      <div className="site-shell schedule-shell">
        <section className="location-heading" aria-labelledby="location-title">
          <h1 id="location-title">
            <span className="sr-only">Abfuhrtermine </span>
            {schedule.location.name}
            {schedule.location.street ? (
              <>
                <span className="sr-only">, </span>
                <span className="location-street">{schedule.location.street.name}</span>
              </>
            ) : null}
          </h1>
          <div className="location-meta">
            <p>{schedule.location.postalCode}</p>
            {parent ? <Link href={parent.path}>{parent.label}</Link> : null}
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
            <p>Sobald ein neuer Jahreskalender verfügbar ist, wird er hier übernommen.</p>
          </section>
        )}

        <section className="upcoming" aria-labelledby="upcoming-heading">
          <div className="section-heading">
            <h2 id="upcoming-heading">Danach</h2>
            <span className="year-label">{upcomingYear}</span>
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

        {groups.length > upcoming.length + 1 ? (
          <details className="full-schedule">
            <summary>Alle weiteren Termine {remainingYear} für {placeName}</summary>
            {remainingMonths.map((month) => {
              const monthGroups = groups.filter(({ date }) => date.startsWith(month));
              return (
                <section key={month} className="full-schedule__month">
                  <h3>{formatGermanDate(`${month}-01`, { month: "long", year: "numeric" })}</h3>
                  <ul>
                    {monthGroups.map(({ date, collections }) => (
                      <li key={date}>
                        <time dateTime={date}>
                          {formatGermanDate(date, { weekday: "short", day: "numeric", month: "short" })}
                        </time>
                        <span>{collections.map((collection) => collection.label).join(", ")}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })}
          </details>
        ) : null}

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
