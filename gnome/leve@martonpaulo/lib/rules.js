// Leve's rules for the GNOME extension: a JavaScript copy of the Swift Kit (Sources/LeveKit), held
// to it by the shared table Tests/SharedCases/cases.json, which both test suites read (#50). Each
// function names the Kit's own. Change a rule in the Kit first, then here, then the table.
// Times are milliseconds since 1970; a `zone` is a Zone from zone.js. No gi:// import.

import {HALF_DAY_HOURS, HOUR_MINUTES, MINUTE, SECOND, WEEK_DAYS, minuteStart} from './zone.js';

// CalendarEvent.backgroundDuration
const BACKGROUND_DURATION = 4 * HOUR_MINUTES * MINUTE;
// AlertPlanner.fullScreenGrace
const FULL_SCREEN_GRACE = 5 * MINUTE;
// AlertPlanner.delivered: a reminder counts as fired two seconds after its time.
const DELIVERY_MARGIN = 2 * SECOND;
// OverlayDisplay.entrance: the fade-in and the sound's rise, in seconds.
const ENTRANCE_SECONDS = 2.5;

// CalendarRule, EventOverride and SpeechInterval, by the Kit's raw values.
export const CalendarRule = {everything: 'everything', noFullScreen: 'noFullScreen', menuOnly: 'menuOnly', ignore: 'ignore'};
export const EventOverride = {silenced: 'silenced', hidden: 'hidden', noFullScreen: 'noFullScreen'};
const QUARTER_HOUR = 15;
const HALF_HOUR = 30;
export const SpeechInterval = {off: 0, quarterHour: QUARTER_HOUR, halfHour: HALF_HOUR, hour: HOUR_MINUTES};

// ---- Attention.swift ------------------------------------------------------------------------

/** EventAttention.resolve */
export function resolveAttention(rule, override) {
    const ruleListed = rule !== CalendarRule.ignore;
    const ruleAlerting = rule === CalendarRule.everything || rule === CalendarRule.noFullScreen;
    switch (override) {
    case EventOverride.hidden:
        return {isListed: false, isAlerting: false, blocksScreen: false};
    case EventOverride.silenced:
        return {isListed: ruleListed, isAlerting: false, blocksScreen: false};
    case EventOverride.noFullScreen:
        return {isListed: ruleListed, isAlerting: ruleAlerting, blocksScreen: false};
    default:
        return {isListed: ruleListed, isAlerting: ruleAlerting, blocksScreen: rule === CalendarRule.everything};
    }
}

// ---- CalendarEvent.swift --------------------------------------------------------------------

/** CalendarEvent.isBackground */
export function isBackground(event) {
    return event.isAllDay || event.availability === 'unavailable' || event.end - event.start >= BACKGROUND_DURATION;
}

/** CalendarEvent.occurrenceID */
export function occurrenceID(eventIdentifier, start) {
    return `${eventIdentifier}@${Math.trunc(start / SECOND)}`;
}

function splitID(id) {
    const at = id.lastIndexOf('@');
    if (at < 0)
        return {base: id, seconds: null};
    const tail = id.slice(at + 1);
    const seconds = Number(tail);
    if (tail === '' || !Number.isFinite(seconds))
        return {base: id, seconds: null};
    return {base: id.slice(0, at), seconds};
}

/** CalendarEvent.seriesID */
export function seriesID(event) {
    return splitID(event.id).base;
}

/** CalendarEvent.choiceKey(calendar:) */
export function choiceKey(event, zone) {
    return `${splitID(event.id).base}@${zone.dayKey(event.start)}`;
}

/** CalendarEvent.choiceKey(fromOccurrenceID:calendar:) */
export function choiceKeyFromOccurrenceID(id, zone) {
    const {base, seconds} = splitID(id);
    if (seconds === null)
        return id;
    return `${base}@${zone.dayKey(seconds * SECOND)}`;
}

/** CalendarEvent.minutesUntilStart */
export function minutesUntilStart(event, now) {
    return Math.max(0, Math.ceil((event.start - now) / MINUTE));
}

/** CalendarEvent.displayOrder, as a comparator: all-day events first, then by start. */
export function displayOrder(lhs, rhs) {
    const rank = e => (e.isAllDay ? 0 : 1);
    return rank(lhs) - rank(rhs) || lhs.start - rhs.start;
}

export function isOngoing(event, now) {
    return event.start <= now && now < event.end;
}

export function hasEnded(event, now) {
    return event.end <= now;
}

// ---- MenuBarStatus.swift --------------------------------------------------------------------

/** MenuBarStatus.resolve: {kind: 'clear' | 'freeUntil' | 'upcoming' | 'ongoing', ...}. */
export function menuBarStatus(events, now, countdownMinutes) {
    const timed = events.filter(e => e.attention.isAlerting && !isBackground(e.event)).map(e => e.event);
    const ongoing = timed.filter(e => isOngoing(e, now)).sort((a, b) => a.end - b.end);
    if (ongoing.length > 0) {
        const current = ongoing[0];
        return {
            kind: 'ongoing', title: current.title,
            minutesLeft: Math.max(1, Math.ceil((current.end - now) / MINUTE)), end: current.end,
        };
    }
    const next = timed.filter(e => e.start > now).sort((a, b) => a.start - b.start)[0];
    if (!next)
        return {kind: 'clear'};
    const minutes = Math.max(1, minutesUntilStart(next, now));
    if (minutes <= countdownMinutes)
        return {kind: 'upcoming', title: next.title, minutes};
    return {kind: 'freeUntil', date: next.start};
}

/** MenuBarStatus.showsText */
export function showsText(status, freeUntil, nothingElse) {
    switch (status.kind) {
    case 'clear': return nothingElse;
    case 'freeUntil': return freeUntil;
    default: return true;
    }
}

/** MenuBarStatus.showsPendingBreak */
export function showsPendingBreak(status, isPending) {
    return (status.kind === 'clear' || status.kind === 'freeUntil') && isPending;
}

/** MenuBarStatus.pendingAllDayCount */
export function pendingAllDayCount(events, now) {
    return events.filter(e => e.attention.isListed && e.event.isAllDay && !hasEnded(e.event, now)).length;
}

// ---- AlertPlanner.swift ---------------------------------------------------------------------

/** AlertPlanner.reminders: [{event, fireDate}]. `delivered` is a Set of event ids. */
export function reminders(events, now, leadMinutes, delivered, fullScreenLeadMinutes = null) {
    if (leadMinutes === null || leadMinutes === undefined)
        return [];
    const planned = [];
    for (const {event, attention} of events) {
        if (!attention.isAlerting || isBackground(event) || !(event.start > now) || delivered.has(event.id))
            continue;
        const fireDate = Math.max(event.start - leadMinutes * MINUTE, now);
        if (attention.blocksScreen && fullScreenLeadMinutes !== null && fullScreenLeadMinutes !== undefined &&
            fireDate >= event.start - fullScreenLeadMinutes * MINUTE)
            continue;
        planned.push({event, fireDate});
    }
    return planned;
}

/** AlertPlanner.dueFullScreen */
export function dueFullScreen(events, now, leadMinutes, alreadyHandled) {
    if (leadMinutes === null || leadMinutes === undefined)
        return [];
    return events.filter(({event, attention}) => {
        if (!attention.blocksScreen || isBackground(event) || alreadyHandled.has(event.id))
            return false;
        const opens = event.start - leadMinutes * MINUTE;
        const closes = Math.min(event.start + FULL_SCREEN_GRACE, event.end);
        return opens <= now && now < closes;
    }).map(e => e.event).sort((a, b) => a.start - b.start);
}

/** AlertPlanner.dueSpokenAlerts */
export function dueSpokenAlerts(events, now, leadMinutes, alreadySpoken) {
    if (leadMinutes === null || leadMinutes === undefined)
        return [];
    return events.filter(({event, attention}) => {
        if (!attention.isAlerting || isBackground(event) || alreadySpoken.has(event.id))
            return false;
        const opens = event.start - leadMinutes * MINUTE;
        return opens <= now && now < event.start;
    }).map(e => e.event).sort((a, b) => a.start - b.start);
}

/** AlertPlanner.keepsFullScreen */
export function keepsFullScreen(eventID, events, now, paused) {
    if (paused)
        return false;
    const item = events.find(e => e.event.id === eventID);
    return Boolean(item) && item.attention.blocksScreen && !hasEnded(item.event, now);
}

/** AlertPlanner.delivered: the keys of `fireDates` (an object of id to time) that have fired. */
export function delivered(fireDates, now) {
    const firedBefore = now - DELIVERY_MARGIN;
    return new Set(Object.keys(fireDates).filter(key => fireDates[key] < firedBefore));
}

/** AlertPlanner.isInAlertingEvent */
export function isInAlertingEvent(events, now) {
    return events.some(e => e.attention.isAlerting && !isBackground(e.event) && isOngoing(e.event, now));
}

/** AlertPlanner.shouldSayTime */
export function shouldSayTime({now, interval, hours, paused, away, events, lastSpokenMinute, zone}) {
    if (!isSpeechBoundary(interval, now, zone) || !speechHoursContain(hours, now, zone) || paused || away ||
        isInAlertingEvent(events, now))
        return false;
    return minuteStart(now) !== lastSpokenMinute;
}

// ---- SpokenTime.swift -----------------------------------------------------------------------

const BOUNDARIES = {
    [SpeechInterval.off]: [],
    [SpeechInterval.quarterHour]: [0, QUARTER_HOUR, HALF_HOUR, HALF_HOUR + QUARTER_HOUR],
    [SpeechInterval.halfHour]: [0, HALF_HOUR],
    [SpeechInterval.hour]: [0],
};

/** SpeechInterval.isBoundary */
export function isSpeechBoundary(interval, now, zone) {
    return (BOUNDARIES[interval] ?? []).includes(zone.parts(now).minute);
}

/** SpeechHours.contains: both ends included; a start after the end spans midnight. */
export function speechHoursContain({startHour, endHour}, now, zone) {
    const {hour, minute} = zone.parts(now);
    const at = hour * HOUR_MINUTES + minute;
    const start = startHour * HOUR_MINUTES;
    const end = endHour * HOUR_MINUTES;
    if (start <= end)
        return start <= at && at <= end;
    return at >= start || at <= end;
}

/** SpokenTime.phrase: "It's 10 o'clock", "It's 10:30", on a 12-hour clock with no AM or PM. */
export function spokenPhrase(now, zone) {
    const {hour, minute} = zone.parts(now);
    const twelve = hour % HALF_DAY_HOURS === 0 ? HALF_DAY_HOURS : hour % HALF_DAY_HOURS;
    if (minute === 0)
        return `It's ${twelve} o'clock`;
    return `It's ${twelve}:${String(minute).padStart(2, '0')}`;
}

/** SpokenTime.eventPhrase */
export function eventPhrase(title, minutes) {
    return minutes === 1 ? `${title} in one minute` : `${title} in ${minutes} minutes`;
}

// ---- WorkHours.swift ------------------------------------------------------------------------

/** WorkHours.contains: the start included, the end not; a night span belongs to its first day. */
export function workHoursContain({startHour, endHour, weekdays}, now, zone) {
    if (startHour === endHour)
        return false;
    const {hour, minute, weekday} = zone.parts(now);
    const at = hour * HOUR_MINUTES + minute;
    const start = startHour * HOUR_MINUTES;
    const end = endHour * HOUR_MINUTES;
    const days = new Set(weekdays);
    if (start < end)
        return days.has(weekday) && start <= at && at < end;
    // 1 (Sunday) follows 7 (Saturday).
    const previousWeekday = (weekday + WEEK_DAYS - 2) % WEEK_DAYS + 1;
    return (at >= start && days.has(weekday)) || (at < end && days.has(previousWeekday));
}

/** WorkHours.nextChange: the next moment `workHoursContain` changes, or null. */
export function workHoursNextChange(hours, now, zone) {
    const current = workHoursContain(hours, now, zone);
    // A week and a day reach the next start from any moment, even across a whole weekend.
    for (let offset = 0; offset <= 8; offset++) {
        const day = zone.addDays(now, offset);
        const boundaries = [hours.startHour, hours.endHour].sort((a, b) => a - b).map(h => zone.atHour(day, h));
        for (const boundary of boundaries) {
            if (boundary > now && workHoursContain(hours, boundary, zone) !== current)
                return boundary;
        }
    }
    return null;
}

// ---- BreakTracker.swift ---------------------------------------------------------------------

// The minute tick is one minute apart, so a shorter gap is never time away (BreakTracker.shortestGapAway).
const SHORTEST_GAP_AWAY = 2 * MINUTE;

/** BreakTracker: counts the time worked since the last break. */
export class BreakTracker {
    constructor(now) {
        this.workStart = now;
        this.isPending = false;
        this._lastTick = null;
    }

    /**
     * Updates the count for this tick and returns true when the break should appear now.
     *
     * @param {number} now - the tick's time
     * @param {{idleSeconds: number, isBusy: boolean, eventStartsSoon: boolean, isPaused: boolean}} context
     * @param {{workMinutes: number, breakMinutes: number}} schedule
     */
    isDue(now, context, schedule) {
        const breakMs = schedule.breakMinutes * MINUTE;
        const gap = this._lastTick === null ? 0 : now - this._lastTick;
        this._lastTick = now;
        if (gap >= Math.max(breakMs, SHORTEST_GAP_AWAY) || (!context.isBusy && context.idleSeconds * SECOND >= breakMs)) {
            this.restart(now);
            return false;
        }
        if (context.isBusy || context.eventStartsSoon || context.isPaused || this.isPending)
            return false;
        return now - this.workStart >= schedule.workMinutes * MINUTE;
    }

    restart(now) {
        this.workStart = now;
        this.isPending = false;
    }

    /** "Take It Later": the break waits in the panel until the owner takes it. */
    defer() {
        this.isPending = true;
    }

    /** BreakTracker.eventStartsSoon */
    static eventStartsSoon(events, now, minutes) {
        const limit = now + minutes * MINUTE;
        return events.some(e => e.attention.isAlerting && !isBackground(e.event) &&
            e.event.start > now && e.event.start <= limit);
    }
}

// ---- OverlayDisplay.swift -------------------------------------------------------------------

/** OverlayDisplay.content: which monitor shows the alert or the break; the others only dim. */
export function overlayContent(connected, previous, pointer) {
    if (previous !== null && connected.includes(previous))
        return previous;
    if (pointer !== null && connected.includes(pointer))
        return pointer;
    return connected.length > 0 ? connected[0] : null;
}

/** OverlayDisplay.entrance, in seconds. */
export function entrance(reduceMotion) {
    return {fade: reduceMotion ? 0 : ENTRANCE_SECONDS, soundRise: ENTRANCE_SECONDS};
}

// ---- MeetingLink.swift ----------------------------------------------------------------------

/** MeetingProvider.detect */
export function detectProvider(text) {
    const value = text.toLowerCase();
    if (value.includes('meet.google.com'))
        return 'googleMeet';
    if (value.includes('teams.microsoft.com') || value.includes('teams.live.com') || value.includes('msteams:'))
        return 'microsoftTeams';
    if (value.includes('zoom.us') || value.includes('zoom.com'))
        return 'zoom';
    if (value.includes('webex.com'))
        return 'webex';
    return 'other';
}

const WEB_SCHEMES = new Set(['https', 'http', 'msteams', 'zoommtg']);

function isWebLink(url) {
    const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(url);
    return Boolean(scheme) && WEB_SCHEMES.has(scheme[1].toLowerCase());
}

// The Linux pattern of MeetingLink.swift. ICU's \w there is Unicode; JavaScript's is ASCII, so \w
// becomes the class ICU means.
const W = String.raw`\p{Alphabetic}\p{M}\p{Nd}\p{Pc}\u200c\u200d`;
const LINK = new RegExp(
    String.raw`(?<![${W}@./+\-])(?:(?:https?|msteams|zoommtg)://[^\s<>"]+` +
    String.raw`|(?:www\.[${W}\-]+(?:\.[${W}\-]+)+|(?:[${W}\-]+\.)*(?:meet\.google\.com|teams\.microsoft\.com` +
    String.raw`|teams\.live\.com|zoom\.us|zoom\.com|webex\.com))(?![${W}@\-]|\.[${W}])(?:[/?:#][^\s<>"]*)?)`,
    'giu');
const TRAILING = new Set([...".,;!…'’”»]}"]);

// What Foundation's URL(string:) does to an address: characters a URL may not hold are
// percent-encoded as UTF-8, and nothing else changes, not even the case of the scheme or host.
function encodeAddress(address) {
    return address.replace(/[^\x21-\x7e]|[{}|\\^`]/gu, char => encodeURIComponent(char));
}

function count(text, char) {
    return [...text].filter(c => c === char).length;
}

/** MeetingLink.extractURLs: the web links in a text, in order. */
export function extractURLs(text) {
    if (!text)
        return [];
    const found = [];
    for (const match of text.matchAll(LINK)) {
        const address = [...match[0]];
        while (address.length > 0) {
            const last = address[address.length - 1];
            const joined = address.join('');
            const closesNothing = last === ')' && count(joined, '(') < count(joined, ')');
            if (!TRAILING.has(last) && !closesNothing)
                break;
            address.pop();
        }
        const joined = address.join('');
        const url = encodeAddress(joined.includes('://') ? joined : `https://${joined}`);
        if (isWebLink(url))
            found.push(url);
    }
    return found;
}

/** MeetingLink.resolve: {url, provider} or null. */
export function resolveMeetingLink(url, location, notes) {
    if (url && isWebLink(url))
        return {url, provider: detectProvider(url)};
    const found = [...extractURLs(location), ...extractURLs(notes)];
    const chosen = found.find(u => detectProvider(u) !== 'other') ?? found[0];
    return chosen ? {url: chosen, provider: detectProvider(chosen)} : null;
}
