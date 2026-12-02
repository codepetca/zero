'use client';

import {memo, useMemo} from 'react';

const DAY = 86_400_000;
const WEEK = 7 * DAY;
const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const milestones = [
  ['registrationOpensAt', 'Reg. opens', 'Registration opens'],
  ['registrationClosesAt', 'Reg. closes', 'Registration closes'],
  ['startsAt', 'Starts', 'Jam starts'],
  ['submissionsOpenAt', 'Publish opens', 'Submissions open'],
  ['testPublishDueAt', 'Test publish', 'Test publish due'],
  ['submissionsCloseAt', 'Due', 'Submissions due'],
  ['galleryRevealAt', 'Play Jams', 'Play Jams opens'],
  ['lateSubmissionsCloseAt', 'Late submissions due', 'Late submissions due'],
] as const;

function dateNumber(value: number, formatter: Intl.DateTimeFormat) {
  const parts = Object.fromEntries(formatter.formatToParts(value).map(part => [part.type, part.value]));
  return Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day));
}

function weekStart(day: number) {
  return day - ((new Date(day).getUTCDay() + 6) % 7) * DAY;
}

const dayLabel = new Intl.DateTimeFormat('en-US', {timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric'});
const rangeLabel = new Intl.DateTimeFormat('en-US', {timeZone: 'UTC', month: 'short', day: 'numeric'});

export function jamCalendarToday(now: number, timezone: string) {
  return dateNumber(now, new Intl.DateTimeFormat('en-US', {timeZone: timezone, year: 'numeric', month: 'numeric', day: 'numeric'}));
}

export const JamCalendar = memo(function JamCalendar({schedule, timezone, today}: {
  schedule: Record<string, string>;
  timezone: string;
  today: number | null;
}) {
  const calendar = useMemo(() => {
    const dateFormat = new Intl.DateTimeFormat('en-US', {timeZone: timezone, year: 'numeric', month: 'numeric', day: 'numeric'});
    const timeFormat = new Intl.DateTimeFormat('en-US', {timeZone: timezone, hour: 'numeric', minute: '2-digit', hour12: true});
    const dates = milestones.flatMap(([key, label, spokenLabel]) => {
      const timestamp = Date.parse(schedule[key]);
      // The kickoff label conveys both milestones when publishing opens at kickoff.
      if (!Number.isFinite(timestamp) || key === 'submissionsOpenAt' && timestamp === Date.parse(schedule.startsAt)) return [];
      const time = timeFormat.format(timestamp).replace(':00', '').replace(/\s+/g, ' ').toLowerCase();
      return [{key, label, spokenLabel, time, day: dateNumber(timestamp, dateFormat), iso: schedule[key]}];
    });
    if (!dates.length) return null;
    const first = Math.min(...dates.map(date => date.day));
    const lastMilestone = Math.max(...dates.map(date => date.day));
    const hasReveal = dates.some(date => date.key === 'galleryRevealAt');
    return {dates, first: weekStart(first), last: lastMilestone + (hasReveal ? 3 * DAY : 0),
      start: Number.isFinite(Date.parse(schedule.startsAt)) ? dateNumber(Date.parse(schedule.startsAt), dateFormat) : first,
      due: !Number.isFinite(Date.parse(schedule.submissionsCloseAt))
        ? lastMilestone : dateNumber(Date.parse(schedule.submissionsCloseAt), dateFormat)};
  }, [schedule, timezone]);
  if (!calendar) return null;
  const {first, last, start, due, dates} = calendar;
  const lastWeek = weekStart(last);
  // A multi-year span remains readable and bounded around its milestones and the current week.
  const weeks = lastWeek - first < 52 * WEEK
    ? Array.from({length: (lastWeek - first) / WEEK + 1}, (_, index) => first + index * WEEK)
    : [...new Set([first, lastWeek, ...dates.map(date => weekStart(date.day)),
      ...(today !== null && today >= first && today <= last ? [weekStart(today)] : [])])].sort((a, b) => a - b);

  return <section className="jam-calendar" aria-labelledby="jam-calendar-heading">
    <div className="jam-calendar-heading">
      <h2 id="jam-calendar-heading">Jam calendar</h2>
      <span>{rangeLabel.format(first)} – {rangeLabel.format(last)} · {timezone}</span>
    </div>
    <table aria-label="Jam dates by week">
      <thead><tr>{weekdays.map(day => <th scope="col" key={day}>{day}</th>)}</tr></thead>
      <tbody>{weeks.map((week, index) => {
        const cells = Array.from({length: 7}, (_, column) => week + column * DAY);
        const preceding = weeks[index - 1];
        return <CalendarWeek key={week} gap={preceding !== undefined && week - preceding > WEEK}>
          {cells.map(day => {
            if (day > last) return <td key={day} data-blank aria-hidden="true"/>;
            const events = dates.filter(date => date.day === day);
            const past = today === null || day < today;
            if (past && day < start && !events.length) return <td key={day} data-blank aria-hidden="true"/>;
            const open = day >= start && day <= due;
            return <td key={day} data-open={open || undefined} data-past={past || undefined}
              aria-current={today === day ? 'date' : undefined}>
              <time className="jam-calendar-day" dateTime={new Date(day).toISOString().slice(0, 10)}>
                <span aria-hidden="true">{new Date(day).getUTCDate()}</span>
                <span className="sr-only">{dayLabel.format(day)}{past ? ', past date' : ''}{open ? ', jam open day' : ''}</span>
              </time>
              {events.map(event => <span className="jam-calendar-event" data-milestone={event.key} key={event.key}>
                <span aria-hidden="true">{event.label}</span><span className="sr-only">{event.spokenLabel}</span>
                {' '}<time dateTime={event.iso}>{event.time}</time>
              </span>)}
            </td>;
          })}
        </CalendarWeek>;
      })}</tbody>
    </table>
  </section>;
});

function CalendarWeek({gap, children}: {gap: boolean; children: React.ReactNode}) {
  return <>{gap && <tr><td colSpan={7} className="jam-calendar-gap" aria-label="Weeks without milestones">…</td></tr>}<tr>{children}</tr></>;
}
