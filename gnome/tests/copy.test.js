// The words on GNOME match Copy.swift on macOS, for the same status.
import {test} from './harness.js';
import {Zone} from '../leve@martonpaulo/lib/zone.js';
import * as Copy from '../leve@martonpaulo/lib/copy.js';

const utc = Zone.utc();
const at = (hour, minute = 0, day = 3) => Date.UTC(2026, 9, day, hour, minute);
const standup = {title: 'Standup', start: at(10), end: at(10, 30), isAllDay: false};

test('the top bar never names the event', t => {
    t.equal(Copy.panelStatus({kind: 'upcoming', title: 'Standup', minutes: 12}, at(9, 48), utc, '12h'), 'in 12 min',
        'upcoming');
    t.equal(Copy.panelStatus({kind: 'ongoing', title: 'Standup', minutesLeft: 20, end: at(10, 30)}, at(10, 10), utc,
        '12h'), '20 min left', 'ongoing');
    t.equal(Copy.panelStatus({kind: 'freeUntil', date: at(14)}, at(9), utc, '12h'), 'Free until 2:00 PM', 'free');
    t.equal(Copy.panelStatus({kind: 'clear'}, at(18), utc, '12h'), 'Nothing else today', 'clear');
});

test('the menu line names it, cut when long', t => {
    t.equal(Copy.status({kind: 'upcoming', title: 'Standup', minutes: 12}, at(9, 48), utc, '12h'), 'Standup in 12 min',
        'upcoming');
    t.equal(Copy.status({kind: 'upcoming', title: 'A very long meeting title that goes on', minutes: 3}, at(9), utc,
        '12h'), 'A very long meeting tit… in 3 min', 'cut');
    t.equal(Copy.status({kind: 'ongoing', title: 'Standup', minutesLeft: 20, end: at(10, 30)}, at(10, 10), utc, '24h'),
        'Standup · 20 min left', 'ongoing');
});

test('a long event says when it ends', t => {
    t.equal(Copy.timeLeft(90, at(17), at(15, 30), utc, '12h'), 'until 5:00 PM', 'today');
    t.equal(Copy.timeLeft(90, at(17), at(15, 30), utc, '24h'), 'until 17:00', '24-hour clock');
    t.equal(Copy.timeLeft(600, at(0, 0, 4), at(15), utc, '12h'), 'until 12:00 AM', 'ends at midnight');
    t.equal(Copy.timeLeft(3000, at(10, 0, 5), at(15), utc, '12h'), 'until Mon', 'another day');
});

test('working hours line', t => {
    t.equal(Copy.workLine(false, at(18), at(10), utc, '12h'), 'Working until 6:00 PM', 'working');
    t.equal(Copy.workLine(true, at(9, 0, 5), at(10), utc, '12h'), 'Off work until Mon 9:00 AM', 'off work');
    t.equal(Copy.workLine(true, null, at(10), utc, '12h'), 'Off work', 'never changes');
});

test('notification and rows', t => {
    t.equal(Copy.notificationTitle(standup, at(9, 55)), 'Standup (in 5 min)', 'in 5 min');
    t.equal(Copy.notificationTitle(standup, at(10)), 'Standup (now)', 'now');
    t.equal(Copy.eventRow(standup, 'silenced', utc, '12h'), '10:00 AM  Standup (alerts off)', 'silenced row');
    t.equal(Copy.timeRange(standup, utc, '24h'), '10:00 – 10:30', 'range');
    t.equal(Copy.join('googleMeet'), 'Join Google Meet', 'join');
    t.equal(Copy.join('other'), 'Open Link', 'other link');
    t.equal(Copy.clock(299.2), '5:00', 'countdown rounds up');
    t.equal(Copy.breakLeft(241), '5 min of break left', 'break left');
});
