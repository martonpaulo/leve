// Ties the calendars, the settings and the alerts together, as AppModel.swift does on macOS: one
// minute tick drives the top bar, the notifications, the full screen, the break and the voice.
// Every decision comes from rules.js, the Kit's copy; this file only reads GNOME and draws.

import Gio from 'gi://Gio';
import GLib from 'gi://GLib';

import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as MessageTray from 'resource:///org/gnome/shell/ui/messageTray.js';

import * as Copy from './copy.js';
import * as Rules from './rules.js';
import {CalendarReader} from './calendar.js';
import {Indicator} from './indicator.js';
import {BreakScreen, FullScreenAlert} from './overlay.js';
import {Speaker} from './speech.js';
import {microphoneInUse} from './microphone.js';
import {pauseAll, playingPlayers} from './media.js';
import {gnomeBreaksOn, pruneOverrides} from './parts.js';
import {MINUTE, SECOND, Zone, minuteStart} from './zone.js';

// A little past the minute, so the minute has turned when the tick reads the clock (AppModel).
const TICK_MARGIN_MS = 200;
const BREAK_REMINDERS = 'org.gnome.desktop.break-reminders';

function optional(minutes) {
    return minutes < 0 ? null : minutes;
}

export class Controller {
    constructor(extension) {
        this._extension = extension;
    }

    // ---- Lifecycle: everything made in start() is released in stop() -------------------------

    start() {
        this._settings = this._extension.getSettings();
        this._interface = new Gio.Settings({schema_id: 'org.gnome.desktop.interface'});
        const schemas = Gio.SettingsSchemaSource.get_default();
        this._breakReminders = schemas.lookup(BREAK_REMINDERS, true) ? new Gio.Settings({schema_id: BREAK_REMINDERS}) : null;
        this._icons = {
            leaf: Gio.icon_new_for_string(`${this._extension.path}/icons/leve-leaf-symbolic.svg`),
            moon: Gio.ThemedIcon.new('weather-clear-night-symbolic'),
            paused: Gio.ThemedIcon.new('notifications-disabled-symbolic'),
        };
        this.now = Date.now();
        this._zoneID = null;
        this._refreshZone();
        this._currentDay = this.zone.startOfDay(this.now);
        this._handledFullScreen = new Set();
        this._spokenAlerts = new Set();
        this._delivered = new Set();
        this._lastSpokenMinute = null;
        this._breakTracker = new Rules.BreakTracker(this.now);
        this._isBreakVisible = false;
        this._mediaPause = null;
        this._loggedBreakState = '';
        this._speaker = new Speaker();
        this._calendar = new CalendarReader(() => this._replan());
        this._alert = new FullScreenAlert({
            onJoin: event => this.join(event),
            onNeverForEvent: event => this._setOverride(event, 'noFullScreen'),
        });
        this._breakScreen = new BreakScreen({
            onDone: () => this._endBreak('taken'),
            onSkip: () => this._endBreak('skipped'),
            onLater: () => {
                this._isBreakVisible = false;
                this._breakTracker.defer();
                console.log('Leve: break postponed to the top bar');
                this._update();
            },
            onPauseMedia: () => this._pauseMedia(),
        });
        this._indicator = new Indicator(this);
        Main.panel.addToStatusArea(this._extension.uuid, this._indicator);
        this._settingsIds = [
            [this._settings, this._settings.connect('changed', () => this._replan())],
            [this._interface, this._interface.connect('changed::clock-format', () => this._update())],
        ];
        if (this._breakReminders)
            this._settingsIds.push([this._breakReminders, this._breakReminders.connect('changed', () => this._update())]);
        this._calendar.start(this.now, this.zone).catch(logError);
        this._update();
        this._scheduleTick();
        console.log(`Leve: started; speech ${this._speaker.program ?? 'missing'}`);
    }

    stop() {
        if (this._tickId)
            GLib.source_remove(this._tickId);
        this._tickId = 0;
        if (this._quitId)
            GLib.source_remove(this._quitId);
        this._quitId = 0;
        for (const [settings, id] of this._settingsIds)
            settings.disconnect(id);
        this._settingsIds = [];
        this._calendar.stop();
        this._alert.destroy();
        this._breakScreen.destroy();
        this._speaker.stop();
        this._mediaCancellable?.cancel();
        this._source?.destroy();
        this._source = null;
        this._indicator.destroy();
        this._indicator = null;
        this._settings = null;
        this._interface = null;
        this._breakReminders = null;
        this._calendar = null;
        this._alert = null;
        this._breakScreen = null;
        this._speaker = null;
        console.log('Leve: stopped');
    }

    _scheduleTick() {
        const delay = MINUTE - (Date.now() % MINUTE) + TICK_MARGIN_MS;
        this._tickId = GLib.timeout_add(GLib.PRIORITY_DEFAULT, delay, () => {
            this._tickId = 0;
            this.tick();
            this._scheduleTick();
            return GLib.SOURCE_REMOVE;
        });
    }

    // ---- Derived state ------------------------------------------------------------------------

    _refreshZone() {
        const id = GLib.TimeZone.new_local().get_identifier();
        if (id !== this._zoneID) {
            this._zoneID = id;
            this.zone = new Zone(id === 'UTC' || id.length === 0 ? 'UTC' : id);
        }
    }

    get clock() {
        return this._interface.get_string('clock-format');
    }

    _int(key) {
        return this._settings.get_int(key);
    }

    _bool(key) {
        return this._settings.get_boolean(key);
    }

    _rules() {
        return this._settings.get_value('calendar-rules').deepUnpack();
    }

    _overrides() {
        return this._settings.get_value('event-overrides').deepUnpack();
    }

    _override(event, overrides = this._overrides()) {
        return overrides[Rules.choiceKey(event, this.zone)] ?? null;
    }

    get attendedEvents() {
        const rules = this._rules();
        const overrides = this._overrides();
        return this._calendar.events.map(event => ({
            event,
            attention: Rules.resolveAttention(rules[event.calendarID] ?? Rules.CalendarRule.everything,
                this._override(event, overrides)),
        }));
    }

    get isPaused() {
        return this._settings.get_int64('paused-until') > this.now;
    }

    get _workHours() {
        return {
            startHour: this._int('work-start-hour'), endHour: this._int('work-end-hour'),
            weekdays: this._settings.get_value('work-days').deepUnpack(),
        };
    }

    get isOffWork() {
        return this._bool('show-work-hours') && !Rules.workHoursContain(this._workHours, this.now, this.zone);
    }

    /** Breaks are off while GNOME's own break reminders are on (#50). */
    get breaksOn() {
        return this._bool('breaks') && !gnomeBreaksOn(this._breakReminders?.get_strv('selected-breaks') ?? []);
    }

    get _breakSchedule() {
        if (!this.breaksOn)
            return null;
        return {workMinutes: this._int('break-work-minutes'), breakMinutes: this._int('break-length-minutes')};
    }

    get status() {
        return Rules.menuBarStatus(this.attendedEvents, this.now, this._int('countdown-minutes'));
    }

    icon(name) {
        return this._icons[name];
    }

    color(calendarID) {
        return this._calendar.calendars.find(c => c.id === calendarID)?.color ?? null;
    }

    /** What the top bar shows: the icon, the counter and the line, and what a screen reader says. */
    panelState() {
        const status = this.status;
        const text = Copy.panelStatus(status, this.now, this.zone, this.clock);
        const attended = this.attendedEvents;
        const count = this._bool('show-all-day-counter') ? Rules.pendingAllDayCount(attended, this.now) : 0;
        const counter = count > 0 ? Copy.allDayCounter(count) : null;
        const pending = this._breakTracker.isPending;
        let shown = null;
        if (Rules.showsPendingBreak(status, pending))
            shown = Copy.breakDue;
        else if (Rules.showsText(status, this._bool('show-free-until'), this._bool('show-nothing-else')))
            shown = text;
        const spoken = [];
        if (count > 0)
            spoken.push(Copy.allDayCounterSpoken(count));
        spoken.push(text);
        if (this.isOffWork)
            spoken.push(Copy.offWork);
        if (pending)
            spoken.push(Copy.breakDue);
        if (this.isPaused)
            spoken.push(Copy.pausedUntil(this._settings.get_int64('paused-until'), this.zone, this.clock));
        // The pause wins over off work: it is the state the owner set by hand (#17).
        const icon = this.isPaused ? 'paused' : this.isOffWork ? 'moon' : 'leaf';
        return {icon, counter, text: shown, accessibleName: spoken.join('. ')};
    }

    /** What the menu lists. */
    menuState() {
        const lines = [];
        const status = this.status;
        if (!this._calendar.available)
            lines.push(Copy.calendarsUnavailable);
        else if (status.kind !== 'clear')
            lines.push(Copy.status(status, this.now, this.zone, this.clock));
        if (this._bool('show-work-hours')) {
            const change = Rules.workHoursNextChange(this._workHours, this.now, this.zone);
            lines.push(Copy.workLine(this.isOffWork, change, this.now, this.zone, this.clock));
        }
        if (this.isPaused)
            lines.push(Copy.pausedUntil(this._settings.get_int64('paused-until'), this.zone, this.clock));
        const tomorrow = this.zone.addDays(this._currentDay, 1);
        const attended = this.attendedEvents;
        const rules = this._rules();
        const overrides = this._overrides();
        const listed = attended.filter(e => e.attention.isListed && !Rules.hasEnded(e.event, this.now));
        const events = listed.filter(e => !e.event.isAllDay && e.event.start < tomorrow).map(e => ({
            event: e.event, override: this._override(e.event, overrides),
            rule: rules[e.event.calendarID] ?? Rules.CalendarRule.everything,
        }));
        const allDay = this._bool('show-all-day') ? listed.filter(e => e.event.isAllDay) : [];
        const hidden = this._calendar.events.filter(e => this._override(e, overrides) === 'hidden' &&
            !Rules.hasEnded(e, this.now) && e.start < tomorrow);
        return {lines, events, allDay, hidden, paused: this.isPaused, breaksOn: this.breaksOn};
    }

    // ---- The tick -----------------------------------------------------------------------------

    tick() {
        this.now = Date.now();
        this._refreshZone();
        // The one midnight trigger: a new day reloads today's events and forgets yesterday's.
        const today = this.zone.startOfDay(this.now);
        if (today !== this._currentDay) {
            this._currentDay = today;
            this._handledFullScreen.clear();
            this._spokenAlerts.clear();
            this._delivered.clear();
            const kept = pruneOverrides(this._overrides(), this.zone.dayKey(this.now));
            this._settings.set_value('event-overrides', new GLib.Variant('a{ss}', kept));
            this._calendar.reload(this.now, this.zone).catch(logError);
        }
        if (this._settings.get_int64('paused-until') !== 0 && !this.isPaused)
            this._settings.set_int64('paused-until', 0);
        this._checkNotifications();
        this._checkFullScreen();
        this._checkBreak();
        this._speakUpcomingIfDue();
        this._speakIfDue();
        this._update();
    }

    /** A setting, a choice or the calendar changed. */
    _replan() {
        if (!this._indicator)
            return;
        this.now = Date.now();
        this._checkNotifications();
        this._checkFullScreen();
        this._update();
    }

    _update() {
        this._indicator?.update();
    }

    // ---- Notifications ------------------------------------------------------------------------

    _checkNotifications() {
        if (this.isPaused)
            return;
        const planned = Rules.reminders(this.attendedEvents, this.now, optional(this._int('reminder-lead-minutes')),
            this._delivered, optional(this._int('full-screen-lead-minutes')));
        for (const {event, fireDate} of planned) {
            if (fireDate > this.now)
                continue;
            this._delivered.add(event.id);
            this._notify(event);
        }
    }

    _notify(event) {
        if (!this._source) {
            this._source = new MessageTray.Source({title: Copy.appName, icon: this._icons.leaf});
            this._source.connect('destroy', () => {
                this._source = null;
            });
            Main.messageTray.add(this._source);
        }
        const notification = new MessageTray.Notification({
            source: this._source, title: Copy.notificationTitle(event, this.now),
            body: Copy.timeRange(event, this.zone, this.clock), urgency: MessageTray.Urgency.HIGH,
        });
        if (event.link)
            notification.addAction(Copy.join(event.link.provider), () => this.join(event));
        this._source.addNotification(notification);
        console.log(`Leve: notification for an event at ${Copy.time(event.start, this.zone, '24h')}`);
    }

    // ---- Full screen and break ----------------------------------------------------------------

    _checkFullScreen() {
        const attended = this.attendedEvents;
        if (this._alert.event) {
            if (Rules.keepsFullScreen(this._alert.event.id, attended, this.now, this.isPaused))
                return;
            this._alert.dismiss();
        }
        if (this.isPaused)
            return;
        const due = Rules.dueFullScreen(attended, this.now, optional(this._int('full-screen-lead-minutes')),
            this._handledFullScreen);
        if (due.length === 0)
            return;
        const event = due[0];
        this._handledFullScreen.add(event.id);
        console.log(`Leve: full screen for an event at ${Copy.time(event.start, this.zone, '24h')}`);
        // The event wins; its time counts as work, so the break comes back after it.
        this._breakScreen.dismissSilently();
        this._isBreakVisible = false;
        this._mediaPause = null;
        global.display.get_sound_player().play_from_theme('message-new-instant', Copy.appName, null);
        this._alert.present(event, this.color(event.calendarID), this.zone, this.clock);
    }

    _checkBreak() {
        const schedule = this._breakSchedule;
        if (!schedule) {
            // Turning breaks on starts a fresh count.
            this._breakTracker.restart(this.now);
            this._logBreakState('off');
            return;
        }
        if (this._breakScreen.isVisible)
            return;
        const attended = this.attendedEvents;
        const inEvent = Rules.isInAlertingEvent(attended, this.now);
        const inCall = microphoneInUse();
        const context = {
            idleSeconds: global.backend.get_core_idle_monitor().get_idletime() / SECOND,
            isBusy: this._alert.isVisible || inEvent || inCall,
            eventStartsSoon: Rules.BreakTracker.eventStartsSoon(attended, this.now, schedule.breakMinutes),
            isPaused: this.isPaused,
        };
        const countStart = this._breakTracker.workStart;
        const due = this._breakTracker.isDue(this.now, context, schedule);
        const worked = Math.trunc((this.now - countStart) / MINUTE);
        if (this._breakTracker.workStart !== countStart)
            console.log(`Leve: away ${Math.trunc(context.idleSeconds * SECOND / MINUTE)} min after ${worked} min of work: count restarted`);
        let state = 'counting';
        if (this._alert.isVisible)
            state = 'waiting: event full screen';
        else if (inEvent)
            state = 'waiting: in an event';
        else if (inCall)
            state = 'waiting: call (microphone in use)';
        else if (context.eventStartsSoon)
            state = 'waiting: an event starts soon';
        else if (context.isPaused)
            state = 'waiting: alerts paused';
        else if (this._breakTracker.isPending)
            state = 'waiting: pending in the top bar';
        this._logBreakState(state);
        if (due) {
            console.log(`Leve: break shown after ${worked} min of work`);
            this._presentBreak(schedule.breakMinutes).catch(logError);
        }
    }

    _logBreakState(state) {
        if (state === this._loggedBreakState)
            return;
        this._loggedBreakState = state;
        const worked = Math.trunc((this.now - this._breakTracker.workStart) / MINUTE);
        console.log(`Leve: break ${state}, ${worked} min of work so far`);
    }

    /** "Take a Break Now": a real break, which restarts the count like the others (#9). */
    takeBreakNow() {
        if (!this.breaksOn || this._breakScreen.isVisible)
            return;
        console.log('Leve: break taken from the menu');
        this._presentBreak(this._int('break-length-minutes')).catch(logError);
    }

    async _presentBreak(minutes) {
        this._isBreakVisible = true;
        this._mediaCancellable = new Gio.Cancellable();
        let offersPause = false;
        try {
            offersPause = (await playingPlayers(this._mediaCancellable)).length > 0;
        } catch (error) {
            console.debug(`Leve: the players could not be read: ${error.message}`);
        }
        if (!this._breakScreen)
            return;
        console.log(`Leve: pause button ${offersPause ? 'shown' : 'not shown: nothing plays'}`);
        if (this._bool('break-sound'))
            global.display.get_sound_player().play_from_theme('complete', Copy.appName, null);
        this._breakScreen.present(minutes, offersPause);
    }

    _endBreak(how) {
        this._isBreakVisible = false;
        this._breakTracker.restart(Date.now());
        console.log(`Leve: break ${how}: count restarted`);
        if (how === 'taken' && this._bool('break-sound'))
            global.display.get_sound_player().play_from_theme('complete', Copy.appName, null);
        this._update();
    }

    /** Pause Music and Videos: pauses the players that play; nothing is resumed after (#2, #20). */
    _pauseMedia() {
        pauseAll(this._mediaCancellable).then(({paused, failed}) => {
            console.log(`Leve: media pause (button): ${paused} paused, ${failed} refused`);
        }).catch(logError);
    }

    // ---- Speech -------------------------------------------------------------------------------

    _speakUpcomingIfDue() {
        const minutes = optional(this._int('spoken-alert-minutes'));
        if (this.isPaused || minutes === null)
            return;
        for (const event of Rules.dueSpokenAlerts(this.attendedEvents, this.now, minutes, this._spokenAlerts)) {
            this._spokenAlerts.add(event.id);
            const left = Math.max(1, Rules.minutesUntilStart(event, this.now));
            if (this._speaker.say(Rules.eventPhrase(event.title, left)))
                console.log('Leve: said an upcoming event');
        }
    }

    _speakIfDue() {
        // The break asks for quiet; the time is said again at the next boundary after it.
        if (this._breakScreen.isVisible)
            return;
        const say = Rules.shouldSayTime({
            now: this.now, interval: this._int('speech-interval'),
            hours: {startHour: this._int('speech-start-hour'), endHour: this._int('speech-end-hour')},
            paused: this.isPaused, away: Boolean(Main.screenShield?.locked), events: this.attendedEvents,
            lastSpokenMinute: this._lastSpokenMinute, zone: this.zone,
        });
        if (!say)
            return;
        this._lastSpokenMinute = minuteStart(this.now);
        if (this._speaker.say(Rules.spokenPhrase(this.now, this.zone)))
            console.log(`Leve: said the time with ${this._speaker.program}`);
    }

    // ---- Menu actions -------------------------------------------------------------------------

    join(event) {
        const url = event.link?.url;
        if (!url)
            return;
        try {
            Gio.AppInfo.launch_default_for_uri(url, global.create_app_launch_context(0, -1));
        } catch (error) {
            console.warn(`Leve: the link did not open: ${error.message}`);
        }
    }

    _setOverride(event, value) {
        const overrides = this._overrides();
        const key = Rules.choiceKey(event, this.zone);
        if (value === null)
            delete overrides[key];
        else
            overrides[key] = value;
        this._settings.set_value('event-overrides', new GLib.Variant('a{ss}', overrides));
    }

    toggleAlerts(event) {
        this._setOverride(event, this._override(event) === 'silenced' ? null : 'silenced');
    }

    toggleFullScreen(event) {
        this._setOverride(event, this._override(event) === 'noFullScreen' ? null : 'noFullScreen');
    }

    hide(event) {
        this._setOverride(event, 'hidden');
    }

    unhide(event) {
        this._setOverride(event, null);
    }

    pause(minutes) {
        this._settings.set_int64('paused-until', Date.now() + minutes * MINUTE);
    }

    pauseUntilTomorrow() {
        this._settings.set_int64('paused-until', this.zone.addDays(Date.now(), 1));
    }

    resume() {
        this._settings.set_int64('paused-until', 0);
    }

    openSettings() {
        this._extension.openPreferences();
    }

    // Turning the extension off is what quitting is on GNOME: it stays off, also after a new sign-in,
    // until Leve is opened again. It waits for the menu's own action to end, since it destroys the menu.
    quit() {
        this._quitId ||= GLib.idle_add(GLib.PRIORITY_DEFAULT_IDLE, () => {
            this._quitId = 0;
            Main.extensionManager.disableExtension(this._extension.uuid);
            return GLib.SOURCE_REMOVE;
        });
    }
}
