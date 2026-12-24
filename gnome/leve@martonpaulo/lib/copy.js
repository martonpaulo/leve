// Every visible word of Leve on GNOME, in English like the macOS app (Sources/Leve/App/Copy.swift),
// with the same wording. Pure JavaScript with no gi:// import, so the tests run it anywhere.

import {SpeechInterval, minutesUntilStart} from './rules.js';
import {HALF_DAY_HOURS, HOUR_MINUTES, SECOND} from './zone.js';

// Copy.short: how many characters of a title the top bar keeps.
const SHORT_TITLE = 24;

const WEEKDAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const untitledEvent = 'Untitled event';
export const appName = 'Leve';
export const offWork = 'Off work';
export const today = 'Today';
export const noMoreEvents = 'No more events today';
export const allDay = 'All day';
export const hiddenEvents = 'Hidden events';
export const alertsOffForEvent = 'Turn Off Alerts for This Event';
export const alertsBackOn = 'Turn Alerts Back On';
export const noFullScreenInMenu = 'Don’t Show Full Screen';
export const fullScreenBackOn = 'Show Full Screen Again';
export const hideEvent = 'Hide This Event';
export const dismissAllDay = 'Dismiss';
export const pause = 'Pause Alerts';
export const pauseThirtyMinutes = 'For 30 Minutes';
export const pauseOneHour = 'For 1 Hour';
export const pauseUntilTomorrow = 'Until Tomorrow';
export const resume = 'Resume Alerts';
export const takeBreakNow = 'Take a Break Now';
export const settings = 'Settings…';
export const quit = 'Quit Leve';
export const calendarsUnavailable = 'Leve cannot read the calendars';
export const now = 'Now';
export const startingNow = 'Starting now';
export const breakTitle = 'Stop. Breathe. Look away.';
export const breakSkip = 'Skip This Break';
export const breakLater = 'Take It Later';
export const breakDue = 'Break due';
export const pauseMediaNow = 'Pause Music and Videos';
export const joinAction = 'Join';
export const close = 'Close';
export const noFullScreenForEvent = 'Don’t Show Full Screen for This Event';

/** "2:00 PM" or "14:00", by GNOME's clock format. */
export function time(ms, zone, clock) {
    const {hour, minute} = zone.parts(ms);
    const mm = String(minute).padStart(2, '0');
    if (clock === '24h')
        return `${String(hour).padStart(2, '0')}:${mm}`;
    const twelve = hour % HALF_DAY_HOURS === 0 ? HALF_DAY_HOURS : hour % HALF_DAY_HOURS;
    return `${twelve}:${mm} ${hour < HALF_DAY_HOURS ? 'AM' : 'PM'}`;
}

/** "Mon". */
export function weekday(ms, zone) {
    return WEEKDAY_NAMES[zone.parts(ms).weekday - 1];
}

/** The top bar has little room: a long title is cut to keep the countdown visible. */
export function short(title, limit = SHORT_TITLE) {
    const characters = [...title];
    return characters.length <= limit ? title : `${characters.slice(0, limit - 1).join('').trim()}…`;
}

/** "20 min left" within the hour; past it "until 5:00 PM", or "until Fri" on another day. */
export function timeLeft(minutes, end, nowMs, zone, clock) {
    if (minutes < HOUR_MINUTES)
        return `${minutes} min left`;
    // An event that ends at midnight still ends today.
    if (zone.isSameDay(end - SECOND, nowMs))
        return `until ${time(end, zone, clock)}`;
    return `until ${weekday(end, zone)}`;
}

/** The menu's line: the status with the event's name. */
export function status(value, nowMs, zone, clock) {
    switch (value.kind) {
    case 'clear': return 'Nothing else today';
    case 'freeUntil': return `Free until ${time(value.date, zone, clock)}`;
    case 'upcoming': return `${short(value.title)} in ${value.minutes} min`;
    default: return `${short(value.title)} · ${timeLeft(value.minutesLeft, value.end, nowMs, zone, clock)}`;
    }
}

/** The top bar's text: the status without the event's name, so a shared screen never shows it (#4). */
export function panelStatus(value, nowMs, zone, clock) {
    switch (value.kind) {
    case 'upcoming': return `in ${value.minutes} min`;
    case 'ongoing': return timeLeft(value.minutesLeft, value.end, nowMs, zone, clock);
    default: return status(value, nowMs, zone, clock);
    }
}

/** "Working until 6:00 PM", or "Off work until Mon 9:00 AM" when the change is on another day. */
export function workLine(isOffWork, change, nowMs, zone, clock) {
    if (change === null)
        return isOffWork ? offWork : 'Working';
    let when = time(change, zone, clock);
    if (!zone.isSameDay(change, nowMs))
        when = `${weekday(change, zone)} ${when}`;
    return isOffWork ? `Off work until ${when}` : `Working until ${when}`;
}

export function pausedUntil(ms, zone, clock) {
    return `Alerts paused until ${time(ms, zone, clock)}`;
}

export function allDayCounter(count) {
    return `(${count})`;
}

export function allDayCounterSpoken(count) {
    return count === 1 ? 'One all-day event' : `${count} all-day events`;
}

export function hiddenEventCount(count) {
    return count === 1 ? 'One event' : `${count} events`;
}

export function eventRow(event, override, zone, clock) {
    const start = event.isAllDay ? allDay : time(event.start, zone, clock);
    const row = `${start}  ${event.title}`;
    switch (override) {
    case 'silenced': return `${row} (alerts off)`;
    case 'noFullScreen': return `${row} (no full screen)`;
    default: return row;
    }
}

export function timeRange(event, zone, clock) {
    return event.isAllDay ? allDay : `${time(event.start, zone, clock)} – ${time(event.end, zone, clock)}`;
}

export function join(provider) {
    switch (provider) {
    case 'googleMeet': return 'Join Google Meet';
    case 'microsoftTeams': return 'Join Microsoft Teams';
    case 'zoom': return 'Join Zoom';
    case 'webex': return 'Join Webex';
    default: return 'Open Link';
    }
}

/** The notification's title: "Standup (in 5 min)", or "Standup (now)". */
export function notificationTitle(event, nowMs) {
    const minutes = minutesUntilStart(event, nowMs);
    return minutes === 0 ? `${event.title} (now)` : `${event.title} (in ${minutes} min)`;
}

/** A countdown such as "4:59", rounded up so it never shows 0:00 early. */
export function clock(seconds) {
    const whole = Math.ceil(seconds);
    return `${Math.floor(whole / HOUR_MINUTES)}:${String(whole % HOUR_MINUTES).padStart(2, '0')}`;
}

export function startsIn(seconds) {
    return `Starts in ${Math.ceil(seconds / HOUR_MINUTES)} min`;
}

export function breakLeft(seconds) {
    return `${Math.ceil(seconds / HOUR_MINUTES)} min of break left`;
}

export function rule(value) {
    switch (value) {
    case 'everything': return 'All alerts';
    case 'noFullScreen': return 'No full screen';
    case 'menuOnly': return 'No alerts';
    default: return 'Hidden';
    }
}

export function minutesBefore(minutes) {
    return minutes === 0 ? 'When it starts' : `${minutes} min before`;
}

export function speechInterval(minutes) {
    switch (minutes) {
    case SpeechInterval.quarterHour: return 'Every 15 minutes';
    case SpeechInterval.halfHour: return 'Every 30 minutes';
    case SpeechInterval.hour: return 'Every hour';
    default: return 'Off';
    }
}

// Settings words, as in Copy.swift where the macOS app has the same row.
export const prefs = {
    general: 'General', alerts: 'Alerts', breaks: 'Breaks', calendars: 'Calendars',
    menuBarSection: 'Top bar', countdown: 'Show countdown', off: 'Off',
    showFreeUntil: 'Show “Free until”', showFreeUntilNote: 'When no event is close, the top bar shows only the leaf.',
    showNothingElse: 'Show “Nothing else today”',
    showNothingElseNote: 'When today has no more events, the top bar shows only the leaf.',
    showAllDay: 'Show all-day events', showAllDayNote: 'Listed in their own section, without alerts.',
    showAllDayCounter: 'Show all-day event counter',
    showAllDayCounterNote: 'Shows how many all-day events are left today, such as (2), beside the leaf.',
    showWorkHours: 'Show working hours', showWorkHoursNote: 'Outside them, the leaf becomes a moon.',
    workStart: 'Working hours start', workEnd: 'Working hours end', workDays: 'Work days',
    alertsSection: 'Before an event', notification: 'Notification', fullScreen: 'Full screen',
    alertsFooter: 'Full screen covers every display until you join or close it (Esc). When it comes at the time of the notification, it replaces it.',
    speechSection: 'Spoken time', speakTime: 'Say the time', speechFrom: 'From', speechTo: 'To',
    sayUpcoming: 'Say upcoming events',
    speechFooter: 'Leve stays quiet during events and while alerts are paused. Upcoming events are said at any hour.',
    speechMissing: 'Spoken time needs a speech program, which GNOME does not include. Install Speech Dispatcher (spd-say) or eSpeak NG (espeak-ng), then turn Leve off and on.',
    takeBreaks: 'Remind me to take breaks', takeBreaksNote: 'Stop, breathe and look away for a few minutes.',
    breakWork: 'Work for', breakLength: 'Break for', breakSound: 'Play a soft sound',
    breakFooter: 'Time away from the computer counts as a break. Breaks wait during events and calls (any app using the microphone), then come right after.',
    gnomeBreaksOn: 'GNOME’s own break reminders are on, so Leve asks for no break. Turn them off in Settings › Wellbeing to use Leve’s breaks, which wait for your meetings.',
    noCalendars: 'No calendars found. Add an account in Settings › Online Accounts, or a calendar in GNOME Calendar.',
    minutes: m => `${m} min`,
};
