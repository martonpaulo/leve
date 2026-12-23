// The GNOME-only decisions: speech program, microphone, GNOME's breaks, players, calendar fields.
import {test} from './harness.js';
import * as Parts from '../leve@martonpaulo/lib/parts.js';
import {displayOrder} from '../leve@martonpaulo/lib/rules.js';

test('spoken time says it is missing without a speech program', t => {
    t.equal(Parts.speechProgram(() => null), null, 'none installed');
    const espeak = Parts.speechProgram(name => (name === 'espeak-ng' ? '/usr/bin/espeak-ng' : null));
    t.equal(espeak.program, 'espeak-ng', 'espeak-ng found');
    t.equal(espeak.argv('-v Standup'), ['/usr/bin/espeak-ng', '--', '-v Standup'], 'a title is never an option');
    const both = Parts.speechProgram(name => `/usr/bin/${name}`);
    t.equal(both.program, 'spd-say', 'Speech Dispatcher first');
});

test('a call holds the microphone', t => {
    const running = [{running: true}];
    t.ok(Parts.isMicrophoneInUse(running, [{applicationId: 'org.example.Call'}]), 'an app records');
    t.equal(Parts.isMicrophoneInUse(running, [{applicationId: 'org.PulseAudio.pavucontrol'}]), false, 'a volume meter');
    t.equal(Parts.isMicrophoneInUse([{running: false}], [{applicationId: 'org.example.Call'}]), false, 'no source runs');
    t.equal(Parts.isMicrophoneInUse(running, []), false, 'nothing records');
});

test('GNOME break reminders turn Leve breaks off', t => {
    t.equal(Parts.gnomeBreaksOn([]), false, 'none selected');
    t.ok(Parts.gnomeBreaksOn(['movement']), 'movement breaks');
    t.ok(Parts.gnomeBreaksOn(['eyesight']), 'eyesight breaks');
});

test('players are the MPRIS names', t => {
    t.equal(Parts.mediaPlayers(['org.gnome.Shell', 'org.mpris.MediaPlayer2.b', ':1.4', 'org.mpris.MediaPlayer2.a']),
        ['org.mpris.MediaPlayer2.a', 'org.mpris.MediaPlayer2.b'], 'filtered and sorted');
});

test('calendar fields', t => {
    t.equal(Parts.availability({transparent: false}), 'busy', 'busy');
    t.equal(Parts.availability({transparent: true}), 'free', 'transparent');
    t.equal(Parts.availability({transparent: false, busyStatus: 'OOF'}), 'unavailable', 'out of office');
    t.equal(Parts.availability({transparent: false, tentative: true}), 'tentative', 'tentative');
    t.equal(Parts.isAttended({cancelled: true, declinedByMe: false}), false, 'cancelled');
    t.equal(Parts.isAttended({cancelled: false, declinedByMe: true}), false, 'declined');
    t.ok(Parts.isAttended({cancelled: false, declinedByMe: false}), 'attended');
});

test("today's events: tomorrow's first hour for alerts, all-day events of today only", t => {
    const day = 0;
    const end = 24 * 3600e3;
    const hour = 3600e3;
    const events = [
        {title: 'late', start: end + 30 * 60e3, end: end + 40 * 60e3, isAllDay: false},
        {title: 'too late', start: end + 2 * hour, end: end + 3 * hour, isAllDay: false},
        {title: 'tomorrow all day', start: end, end: end + 24 * hour, isAllDay: true},
        {title: 'today all day', start: day, end, isAllDay: true},
        {title: 'yesterday', start: day - 2 * hour, end: day - hour, isAllDay: false},
        {title: 'morning', start: 9 * hour, end: 10 * hour, isAllDay: false},
    ];
    t.equal(Parts.todaysEvents(events, day, end, hour, displayOrder).map(e => e.title),
        ['today all day', 'morning', 'late'], 'kept');
});

test("yesterday's choices are dropped", t => {
    const kept = Parts.pruneOverrides({'a@2026-10-02': 'hidden', 'b@2026-10-03': 'silenced', 'c@x@2026-10-04': 'hidden'},
        '2026-10-03');
    t.equal(kept, {'b@2026-10-03': 'silenced', 'c@x@2026-10-04': 'hidden'}, 'pruned');
});
