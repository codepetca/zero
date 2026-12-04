'use client';

import {memo, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent} from 'react';
import {Icon} from './Icon';

const DAY = 86_400_000;
const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export const countdownMilestoneIcons = {
  startsAt: 'flag',
  submissionsCloseAt: 'clock',
  testPublishDueAt: 'upload',
} as const;

// The first milestone wins the icon. Details always list every milestone in time order.
const milestones = [
  ['submissionsCloseAt', 'Submissions close', countdownMilestoneIcons.submissionsCloseAt],
  ['testPublishDueAt', 'Test publish due', countdownMilestoneIcons.testPublishDueAt],
  ['startsAt', 'Jam starts', countdownMilestoneIcons.startsAt],
  ['galleryRevealAt', 'Gallery opens', 'play'],
  ['registrationClosesAt', 'Registration closes', 'square-off'],
  ['registrationOpensAt', 'Registration opens', 'square-arrow-right-enter'],
  ['submissionsOpenAt', 'Submissions open', 'upload'],
] as const;

const dayLabel = new Intl.DateTimeFormat('en-US', {
  timeZone: 'UTC', weekday: 'long', month: 'short', day: 'numeric',
});
const monthLabel = new Intl.DateTimeFormat('en-US', {
  timeZone: 'UTC', month: 'long', year: 'numeric',
});
const shortMonthLabel = new Intl.DateTimeFormat('en-US', {timeZone: 'UTC', month: 'short'});

function dateFormatter(timezone: string) {
  return new Intl.DateTimeFormat('en-US', {timeZone: timezone, year: 'numeric', month: 'numeric', day: 'numeric'});
}

function dateNumber(value: number, formatter: Intl.DateTimeFormat) {
  const parts = Object.fromEntries(formatter.formatToParts(value).map(part => [part.type, part.value]));
  return Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day));
}

function firstDayOfMonth(day: number) {
  return new Date(day).setUTCDate(1);
}

function firstDayOfWeek(day: number) {
  return day - new Date(day).getUTCDay() * DAY;
}

function makeCalendar(schedule: Record<string, string>, timezone: string) {
  const dateFormat = dateFormatter(timezone);
  const timeFormat = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone, hour: 'numeric', minute: '2-digit', hour12: true, timeZoneName: 'short',
  });
  const byDay = new Map<number, {icon: typeof milestones[number][2]; events: CalendarEvent[]}>();
  for (const [key, label, icon] of milestones) {
    const iso = schedule[key];
    const timestamp = Date.parse(iso);
    if (!Number.isFinite(timestamp)) continue;
    const day = dateNumber(timestamp, dateFormat);
    const group = byDay.get(day) ?? {icon, events: []};
    group.events.push({label, iso, timestamp, time: timeFormat.format(timestamp)});
    byDay.set(day, group);
  }
  for (const group of byDay.values()) group.events.sort((a, b) => a.timestamp - b.timestamp);
  const months = [...new Set([...byDay.keys()].map(firstDayOfMonth))].sort((a, b) => a - b);
  return {months, byDay};
}

type CalendarEvent = {label: string; iso: string; timestamp: number; time: string};
type CalendarDays = ReturnType<typeof makeCalendar>['byDay'];
type Detail = {day: number; source: 'hover' | 'focus' | 'tap'};

export const JamCalendar = memo(function JamCalendar({schedule, timezone}: {
  schedule: Record<string, string>;
  timezone: string;
}) {
  const {months, byDay} = useMemo(() => makeCalendar(schedule, timezone), [schedule, timezone]);
  const monthCount = months.length;
  const [page, setPage] = useState(0);
  const [today, setToday] = useState<number | null>(null);
  useEffect(() => {
    if (!monthCount) return;
    const formatter = dateFormatter(timezone);
    const update = () => setToday(dateNumber(Date.now(), formatter));
    update();
    const timer = window.setInterval(update, 60_000);
    document.addEventListener('visibilitychange', update);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', update);
    };
  }, [monthCount, timezone]);
  if (!monthCount) return null;
  const currentPage = Math.min(page, Math.max(0, monthCount - 2));
  const visibleMonths = months.slice(currentPage, currentPage + 2);
  const hasPrevious = currentPage > 0;
  const hasNext = currentPage + 2 < monthCount;

  return <div className="jam-calendar" role="region" aria-label="Jam calendar" data-two-months={visibleMonths.length === 2 || undefined}>
    {monthCount > 2 && <nav className="jam-calendar-nav" aria-label="Schedule months">
      <button type="button" aria-label="Previous schedule month" aria-disabled={!hasPrevious}
        onClick={() => {if (hasPrevious) setPage(currentPage - 1);}}><Icon name="chevron-left"/></button>
      <span className="sr-only" aria-live="polite">
        {visibleMonths.map(month => monthLabel.format(month)).join(' and ')}
      </span>
      <button type="button" aria-label="Next schedule month" aria-disabled={!hasNext}
        onClick={() => {if (hasNext) setPage(currentPage + 1);}}><Icon name="chevron-right"/></button>
    </nav>}
    <CalendarGrid key={visibleMonths.join(':')} months={visibleMonths} byDay={byDay} today={today}/>
  </div>;
});

function CalendarGrid({months, byDay, today}: {months: number[]; byDay: CalendarDays; today: number | null}) {
  const id = useId();
  const region = useRef<HTMLDivElement>(null);
  const [start, laterMonth] = months;
  const combined = laterMonth !== undefined;
  const years = new Set(months.map(month => new Date(month).getUTCFullYear()));
  const milestoneDates = [...byDay.keys()].filter(day => months.includes(firstDayOfMonth(day)));
  const weeks = [...new Set(milestoneDates.map(firstDayOfWeek))].sort((a, b) => a - b);
  const rows = weeks.map(week => weekdays.map((_, column) => {
    const date = week + column * DAY;
    return months.includes(firstDayOfMonth(date)) ? date : null;
  }));
  const days = rows.flat().filter(day => day !== null);
  const monthRows = months.map(month => rows.findIndex(row =>
    row.some(day => day !== null && firstDayOfMonth(day) === month)));
  const [focusedDay, setFocusedDay] = useState<number | null>(null);
  const [detail, setDetail] = useState<Detail | null>(null);
  const activeDay = focusedDay !== null && days.includes(focusedDay) ? focusedDay
    : today !== null && days.includes(today) ? today : Math.min(...milestoneDates);

  useEffect(() => {
    if (!detail) return;
    const escape = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') setDetail(null);
    };
    const outside = (event: PointerEvent) => {
      if (event.target instanceof Node && !region.current?.contains(event.target)) setDetail(null);
    };
    document.addEventListener('keydown', escape);
    document.addEventListener('pointerdown', outside);
    return () => {
      document.removeEventListener('keydown', escape);
      document.removeEventListener('pointerdown', outside);
    };
  }, [detail]);

  function moveFocus(event: KeyboardEvent<HTMLButtonElement>, day: number, row: number, column: number) {
    let target: number | undefined;
    switch (event.key) {
      case 'ArrowLeft':
      case 'ArrowRight':
        target = days[days.indexOf(day) + (event.key === 'ArrowLeft' ? -1 : 1)];
        break;
      case 'ArrowUp':
      case 'ArrowDown': {
        const adjacent = rows[row + (event.key === 'ArrowUp' ? -1 : 1)];
        const available = adjacent?.filter(date => date !== null);
        if (available?.length) {
          target = adjacent[column] ?? (adjacent.slice(0, column).some(date => date !== null)
            ? available[available.length - 1] : available[0]);
        }
        break;
      }
      case 'Home':
        target = rows[row].find(date => date !== null) ?? undefined;
        break;
      case 'End': {
        const available = rows[row].filter(date => date !== null);
        target = available[available.length - 1];
        break;
      }
      default:
        return;
    }
    event.preventDefault();
    if (target !== undefined) region.current?.querySelector<HTMLButtonElement>(`[data-calendar-day="${target}"]`)?.focus();
  }

  const tooltip = detail && days.includes(detail.day) && <div className="jam-calendar-tooltip" aria-hidden="true">
    <time dateTime={new Date(detail.day).toISOString().slice(0, 10)}>{dayLabel.format(detail.day)}</time>
    {byDay.get(detail.day)?.events.map(event => <span key={event.label}>
      <strong>{event.label}</strong> <time dateTime={event.iso}>{event.time}</time>
    </span>)}
  </div>;

  return <div className="jam-calendar-month" ref={region}
    onPointerLeave={() => setDetail(current => current?.source === 'hover' ? null : current)}
    onBlur={event => {
      if (!event.currentTarget.contains(event.relatedTarget)) setDetail(current => current?.source === 'hover' ? current : null);
    }}>
    {!combined && <h2 id={id}>{monthLabel.format(start)}</h2>}
    <table role="grid" aria-labelledby={combined ? undefined : id}
      aria-label={combined ? months.map(month => monthLabel.format(month)).join(' and ') : undefined}>
      <thead><tr>
        {combined && <th className="jam-calendar-month-label jam-calendar-year" aria-hidden="true">
          {[...years].map(year => <span key={year}>{year}</span>)}
        </th>}
        {weekdays.map((weekday, column) =>
          <th scope="col" key={weekday} aria-label={weekday} data-weekend={column === 0 || column === 6 || undefined}>
            {weekday[0]}
          </th>)}
      </tr></thead>
      <tbody>{rows.map((row, week) => {
        const labels = months.filter((_, index) => monthRows[index] === week);
        return <tr key={weeks[week]}>
          {combined && <td className="jam-calendar-month-label" aria-hidden="true">
            {labels.map(month => <div key={month} title={monthLabel.format(month)}>
              {shortMonthLabel.format(month)}
            </div>)}
          </td>}
          {row.map((day, column) => {
            const weekday = weekdays[column];
            if (day === null) return <td key={weekday} aria-hidden="true"/>;
            const group = byDay.get(day);
            const label = [dayLabel.format(day), ...(group?.events.map(event => `${event.label}, ${event.time}`) ?? [])].join('. ');
            return <td key={weekday}>
              <button type="button" className="jam-calendar-day" aria-label={label}
                aria-current={day === today ? 'date' : undefined} tabIndex={day === activeDay ? 0 : -1}
                data-calendar-day={day} data-weekend={column === 0 || column === 6 || undefined}
                data-later-month={laterMonth !== undefined && day >= laterMonth || undefined}
                data-milestone={group?.icon} data-detail={detail?.day === day || undefined}
                onKeyDown={event => moveFocus(event, day, week, column)}
                onPointerEnter={event => {
                  if (event.pointerType === 'mouse') setDetail({day, source: 'hover'});
                }}
                onFocus={event => {
                  setFocusedDay(day);
                  if (event.currentTarget.matches(':focus-visible')) setDetail({day, source: 'focus'});
                }}
                onClick={() => setDetail(current => current?.day === day && current.source === 'tap' ? null : {day, source: 'tap'})}>
                {group ? <Icon name={group.icon}/> :
                  <span className="jam-calendar-day-number" aria-hidden="true">{new Date(day).getUTCDate()}</span>}
              </button>
              {combined && detail?.day === day && tooltip}
            </td>;
          })}
        </tr>;
      })}</tbody>
    </table>
    {!combined && tooltip}
  </div>;
}
