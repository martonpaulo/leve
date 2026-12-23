// The shared table (#50): every case of Tests/SharedCases/cases.json, which the Swift Kit's
// SharedCaseTests.swift checks too, against the extension's JavaScript rules.
import GLib from 'gi://GLib';

import {test} from './harness.js';
import {Zone} from '../leve@martonpaulo/lib/zone.js';
import * as Rules from '../leve@martonpaulo/lib/rules.js';

const here = GLib.path_get_dirname(GLib.filename_from_uri(import.meta.url)[0]);
const tablePath = GLib.build_filenamev([here, '..', '..', 'Tests', 'SharedCases', 'cases.json']);
const table = JSON.parse(new TextDecoder().decode(GLib.file_get_contents(tablePath)[1]));

/** The case's zone: UTC unless it names another. */
function zoneOf(item) {
    return item.timeZone ? new Zone(item.timeZone) : Zone.utc();
}

/** "10:00" on the fixture day, "2026-10-05T09:00" in the case's zone, or "…Z" in UTC. */
function date(text, item) {
    if (typeof text !== 'string')
        throw new Error(`${item.name}: no time in ${JSON.stringify(text)}`);
    let zone = zoneOf(item);
    let wall = text;
    if (wall.endsWith('Z')) {
        zone = Zone.utc();
        wall = wall.slice(0, -1);
    }
    if (!wall.includes('T'))
        wall = `${table.day}T${wall}`;
    const [year, month, day, hour, minute, second = 0] = wall.split(/[-T:]/).map(Number);
    return zone.fromParts({year, month, day, hour, minute, second});
}

function makeEvent(field, item) {
    const start = date(field.start, item);
    return {
        id: Rules.occurrenceID(field.title, start), title: field.title, start,
        end: start + (field.minutes ?? 30) * 60000, isAllDay: field.allDay ?? false,
        calendarID: 'work', calendarTitle: 'Work', link: null, availability: field.availability ?? 'busy',
    };
}

function events(item) {
    return (item.events ?? []).map(field => ({
        event: makeEvent(field, item),
        attention: Rules.resolveAttention(field.rule ?? 'everything', field.override ?? null),
    }));
}

function ids(titles, list, item) {
    return new Set((titles ?? []).map(title => {
        const found = list.find(e => e.event.title === title);
        if (!found)
            throw new Error(`${item.name}: no event ${title}`);
        return found.event.id;
    }));
}

function status(field, item) {
    switch (field.kind) {
    case 'clear': return {kind: 'clear'};
    case 'freeUntil': return {kind: 'freeUntil', date: date(field.date, item)};
    case 'upcoming': return {kind: 'upcoming', title: field.title, minutes: field.minutes};
    case 'ongoing': return {kind: 'ongoing', title: field.title, minutesLeft: field.minutesLeft, end: date(field.end, item)};
    default: throw new Error(`${item.name}: unknown status`);
    }
}

function group(key) {
    const cases = table[key];
    if (!Array.isArray(cases) || cases.length === 0)
        throw new Error(`cases.json has no group ${key}`);
    return cases;
}

const MINUTE = 60000;

test('attention', t => {
    for (const item of group('attention')) {
        const a = Rules.resolveAttention(item.rule, item.override);
        t.equal({listed: a.isListed, alerting: a.isAlerting, blocksScreen: a.blocksScreen}, item.expect, item.name);
    }
});

test('event properties', t => {
    for (const item of group('background'))
        t.equal(Rules.isBackground(makeEvent(item.event, item)), item.expect, item.name);
    for (const item of group('minutesUntilStart'))
        t.equal(Rules.minutesUntilStart(makeEvent(item.event, item), date(item.now, item)), item.expect, item.name);
    for (const item of group('identity')) {
        const event = makeEvent(item.event, item);
        t.equal({id: event.id, seriesID: Rules.seriesID(event), choiceKey: Rules.choiceKey(event, zoneOf(item))},
            item.expect, item.name);
    }
    for (const item of group('choiceKeyFromOccurrenceID'))
        t.equal(Rules.choiceKeyFromOccurrenceID(item.id, zoneOf(item)), item.expect, item.name);
    for (const item of group('displayOrder')) {
        const titles = events(item).map(e => e.event).sort(Rules.displayOrder).map(e => e.title);
        t.equal(titles, item.expect, item.name);
    }
});

test('menu bar', t => {
    for (const item of group('menuBarStatus')) {
        t.equal(Rules.menuBarStatus(events(item), date(item.now, item), item.countdownMinutes),
            status(item.expect, item), item.name);
    }
    for (const item of group('showsText'))
        t.equal(Rules.showsText(status(item.status, item), item.freeUntil, item.nothingElse), item.expect, item.name);
    for (const item of group('showsPendingBreak'))
        t.equal(Rules.showsPendingBreak(status(item.status, item), item.pending), item.expect, item.name);
    for (const item of group('pendingAllDayCount'))
        t.equal(Rules.pendingAllDayCount(events(item), date(item.now, item)), item.expect, item.name);
});

test('alerts', t => {
    for (const item of group('reminders')) {
        const list = events(item);
        const planned = Rules.reminders(list, date(item.now, item), item.leadMinutes,
            ids(item.delivered, list, item), item.fullScreenLeadMinutes ?? null);
        t.equal(planned.map(p => ({title: p.event.title, fireDate: p.fireDate})),
            item.expect.map(e => ({title: e.title, fireDate: date(e.fireDate, item)})), item.name);
    }
    for (const item of group('dueFullScreen')) {
        const list = events(item);
        const due = Rules.dueFullScreen(list, date(item.now, item), item.leadMinutes, ids(item.handled, list, item));
        t.equal(due.map(e => e.title), item.expect, item.name);
    }
    for (const item of group('dueSpokenAlerts')) {
        const list = events(item);
        const due = Rules.dueSpokenAlerts(list, date(item.now, item), item.leadMinutes, ids(item.spoken, list, item));
        t.equal(due.map(e => e.title), item.expect, item.name);
    }
    for (const item of group('keepsFullScreen')) {
        const list = events(item);
        const id = list.find(e => e.event.title === item.eventTitle)?.event.id ?? 'absent';
        t.equal(Rules.keepsFullScreen(id, list, date(item.now, item), item.paused), item.expect, item.name);
    }
    for (const item of group('delivered')) {
        const fireDates = Object.fromEntries(Object.entries(item.fireDates).map(([k, v]) => [k, date(v, item)]));
        t.equal([...Rules.delivered(fireDates, date(item.now, item))].sort(), item.expect, item.name);
    }
    for (const item of group('isInAlertingEvent'))
        t.equal(Rules.isInAlertingEvent(events(item), date(item.now, item)), item.expect, item.name);
});

test('speech', t => {
    for (const item of group('shouldSayTime')) {
        const say = Rules.shouldSayTime({
            now: date(item.now, item), interval: item.interval,
            hours: {startHour: item.hours[0], endHour: item.hours[1]},
            paused: item.paused ?? false, away: item.away ?? false, events: events(item),
            lastSpokenMinute: item.lastSpokenMinute ? date(item.lastSpokenMinute, item) : null, zone: zoneOf(item),
        });
        t.equal(say, item.expect, item.name);
    }
    for (const item of group('spokenTime'))
        t.equal(Rules.spokenPhrase(date(item.now, item), zoneOf(item)), item.expect, item.name);
    for (const item of group('eventPhrase'))
        t.equal(Rules.eventPhrase(item.title, item.minutes), item.expect, item.name);
    for (const item of group('speechInterval'))
        t.equal(Rules.isSpeechBoundary(item.interval, date(item.now, item), zoneOf(item)), item.expect, item.name);
    for (const item of group('speechHours')) {
        const hours = {startHour: item.hours[0], endHour: item.hours[1]};
        t.equal(Rules.speechHoursContain(hours, date(item.now, item), zoneOf(item)), item.expect, item.name);
    }
});

test('breaks', t => {
    for (const item of group('breakTracker')) {
        const tracker = new Rules.BreakTracker(date(item.start, item));
        const schedule = {workMinutes: item.work, breakMinutes: item.break};
        for (const step of item.steps) {
            const context = {
                idleSeconds: step.idle ?? 0, isBusy: step.busy ?? false,
                eventStartsSoon: step.soon ?? false, isPaused: step.paused ?? false,
            };
            let ticks = [];
            if (step.tick) {
                ticks = [date(step.tick, item)];
            } else if (step.ticks) {
                for (let m = date(step.ticks[0], item); m <= date(step.ticks[1], item); m += MINUTE)
                    ticks.push(m);
            } else if (step.defer) {
                tracker.defer();
            } else if (step.restart) {
                tracker.restart(date(step.restart, item));
            }
            for (const tick of ticks)
                t.equal(tracker.isDue(tick, context, schedule), step.due, `${item.name} at ${new Date(tick).toISOString()}`);
            if (step.pending !== undefined)
                t.equal(tracker.isPending, step.pending, `${item.name}: pending`);
            if (step.workStart !== undefined)
                t.equal(tracker.workStart, date(step.workStart, item), `${item.name}: work start`);
        }
    }
    for (const item of group('eventStartsSoon'))
        t.equal(Rules.BreakTracker.eventStartsSoon(events(item), date(item.now, item), item.minutes), item.expect, item.name);
});

test('work hours', t => {
    for (const item of group('workHours')) {
        const hours = {startHour: item.hours[0], endHour: item.hours[1], weekdays: item.weekdays};
        const now = date(item.now, item);
        t.equal(Rules.workHoursContain(hours, now, zoneOf(item)), item.expect.contains, item.name);
        if ('nextChange' in item.expect) {
            const expected = item.expect.nextChange === null ? null : date(item.expect.nextChange, item);
            t.equal(Rules.workHoursNextChange(hours, now, zoneOf(item)), expected, `${item.name}: next change`);
        }
    }
});

test('meeting links', t => {
    for (const item of group('meetingLink')) {
        const link = Rules.resolveMeetingLink(item.url ?? null, item.location ?? null, item.notes ?? null);
        if (item.expect === null) {
            t.equal(link, null, item.name);
            continue;
        }
        t.equal(link?.provider, item.expect.provider, `${item.name}: provider`);
        if (item.expect.url) {
            t.equal(link?.url, item.expect.url, item.name);
        } else {
            const parts = /^[a-z][\w+.-]*:\/\/([^/?#:]+)(?::\d+)?([^?#]*)/i.exec(link?.url ?? '');
            t.equal({host: parts?.[1], path: parts?.[2]}, {host: item.expect.host, path: item.expect.path}, item.name);
        }
    }
});

test('overlays', t => {
    for (const item of group('overlayDisplay'))
        t.equal(Rules.overlayContent(item.connected, item.previous, item.pointer), item.expect, item.name);
    for (const item of group('entrance'))
        t.equal(Rules.entrance(item.reduceMotion), item.expect, item.name);
});

test('every group of the table is read', t => {
    const read = ['attention', 'background', 'minutesUntilStart', 'identity', 'choiceKeyFromOccurrenceID',
        'displayOrder', 'menuBarStatus', 'showsText', 'showsPendingBreak', 'pendingAllDayCount', 'reminders',
        'dueFullScreen', 'dueSpokenAlerts', 'keepsFullScreen', 'delivered', 'isInAlertingEvent', 'shouldSayTime',
        'spokenTime', 'eventPhrase', 'speechInterval', 'speechHours', 'breakTracker', 'eventStartsSoon',
        'workHours', 'meetingLink', 'overlayDisplay', 'entrance'];
    const groups = Object.keys(table).filter(key => Array.isArray(table[key]) && key !== 'about');
    t.equal(groups.sort(), read.sort(), 'groups');
});
