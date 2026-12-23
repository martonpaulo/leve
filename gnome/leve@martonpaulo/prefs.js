// Leve's preferences on GNOME: General, Alerts, Breaks and Calendars, as the macOS Settings
// window has them (SettingsPanes.swift), with GNOME's own controls.

import Adw from 'gi://Adw';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Gtk from 'gi://Gtk';
import EDataServer from 'gi://EDataServer';

import {ExtensionPreferences} from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

import * as Copy from './lib/copy.js';
import {gnomeBreaksOn, speechProgram} from './lib/parts.js';

const P = Copy.prefs;
// The choices the macOS app offers (Preferences.swift); -1 is off.
const REMINDER_LEADS = [-1, 1, 2, 5, 10, 15];
const FULL_SCREEN_LEADS = [-1, 0, 1, 2, 5];
const COUNTDOWNS = [15, 30, 60];
const INTERVALS = [0, 15, 30, 60];
const SPOKEN_ALERTS = [-1, 1, 2, 5];
const BREAK_WORK = [25, 55, 90];
const BREAK_LENGTH = [1, 5, 10];
const RULES = ['everything', 'noFullScreen', 'menuOnly', 'ignore'];
const WEEKDAYS = [[2, 'Mon'], [3, 'Tue'], [4, 'Wed'], [5, 'Thu'], [6, 'Fri'], [7, 'Sat'], [1, 'Sun']];
const BREAK_REMINDERS = 'org.gnome.desktop.break-reminders';
const LAST_HOUR = 23;
const DAY_SPACING = 4;

Gio._promisify(EDataServer.SourceRegistry, 'new', 'new_finish');

function switchRow(settings, key, title, subtitle = null) {
    const row = new Adw.SwitchRow({title, subtitle: subtitle ?? ''});
    settings.bind(key, row, 'active', Gio.SettingsBindFlags.DEFAULT);
    return row;
}

/** A row with one choice among integer values, stored in an integer key. */
function choiceRow(settings, key, title, values, name) {
    const row = new Adw.ComboRow({title, model: Gtk.StringList.new(values.map(name))});
    const sync = () => {
        const index = values.indexOf(settings.get_int(key));
        row.selected = index < 0 ? 0 : index;
    };
    sync();
    row.connect('notify::selected', () => {
        if (values[row.selected] !== settings.get_int(key))
            settings.set_int(key, values[row.selected]);
    });
    settings.connect(`changed::${key}`, sync);
    return row;
}

function hourRow(settings, key, title) {
    const row = Adw.SpinRow.new_with_range(0, LAST_HOUR, 1);
    row.title = title;
    settings.bind(key, row, 'value', Gio.SettingsBindFlags.DEFAULT);
    return row;
}

function noteRow(text) {
    const row = new Adw.ActionRow({title: text, activatable: false});
    row.add_css_class('property');
    row.set_title_lines(0);
    return row;
}

function off(minutes) {
    return minutes < 0 ? P.off : Copy.minutesBefore(minutes);
}

export default class LevePreferences extends ExtensionPreferences {
    fillPreferencesWindow(window) {
        const settings = this.getSettings();
        window.add(this._general(settings));
        window.add(this._alerts(settings));
        window.add(this._breaks(settings));
        window.add(this._calendars(settings, window));
    }

    _general(settings) {
        const page = new Adw.PreferencesPage({title: P.general, icon_name: 'preferences-system-symbolic'});
        const bar = new Adw.PreferencesGroup({title: P.menuBarSection});
        bar.add(choiceRow(settings, 'countdown-minutes', P.countdown, COUNTDOWNS, P.minutes));
        bar.add(switchRow(settings, 'show-free-until', P.showFreeUntil, P.showFreeUntilNote));
        bar.add(switchRow(settings, 'show-nothing-else', P.showNothingElse, P.showNothingElseNote));
        bar.add(switchRow(settings, 'show-all-day', P.showAllDay, P.showAllDayNote));
        bar.add(switchRow(settings, 'show-all-day-counter', P.showAllDayCounter, P.showAllDayCounterNote));
        page.add(bar);

        const work = new Adw.PreferencesGroup({title: P.showWorkHours, description: P.showWorkHoursNote});
        work.add(switchRow(settings, 'show-work-hours', P.showWorkHours));
        work.add(hourRow(settings, 'work-start-hour', P.workStart));
        work.add(hourRow(settings, 'work-end-hour', P.workEnd));
        const days = new Adw.ActionRow({title: P.workDays});
        const box = new Gtk.Box({spacing: DAY_SPACING, valign: Gtk.Align.CENTER});
        for (const [number, name] of WEEKDAYS) {
            const toggle = new Gtk.ToggleButton({label: name});
            const sync = () => {
                toggle.active = settings.get_value('work-days').deepUnpack().includes(number);
            };
            sync();
            toggle.connect('toggled', () => {
                const current = new Set(settings.get_value('work-days').deepUnpack());
                if (toggle.active === current.has(number))
                    return;
                if (toggle.active)
                    current.add(number);
                else
                    current.delete(number);
                settings.set_value('work-days', new GLib.Variant('ai', [...current].sort()));
            });
            settings.connect('changed::work-days', sync);
            box.append(toggle);
        }
        days.add_suffix(box);
        work.add(days);
        page.add(work);
        return page;
    }

    _alerts(settings) {
        const page = new Adw.PreferencesPage({title: P.alerts, icon_name: 'preferences-system-notifications-symbolic'});
        const before = new Adw.PreferencesGroup({title: P.alertsSection, description: P.alertsFooter});
        before.add(choiceRow(settings, 'reminder-lead-minutes', P.notification, REMINDER_LEADS, off));
        before.add(choiceRow(settings, 'full-screen-lead-minutes', P.fullScreen, FULL_SCREEN_LEADS, off));
        page.add(before);

        const speech = new Adw.PreferencesGroup({title: P.speechSection, description: P.speechFooter});
        if (!speechProgram(name => GLib.find_program_in_path(name)))
            speech.add(noteRow(P.speechMissing));
        speech.add(choiceRow(settings, 'speech-interval', P.speakTime, INTERVALS, Copy.speechInterval));
        speech.add(hourRow(settings, 'speech-start-hour', P.speechFrom));
        speech.add(hourRow(settings, 'speech-end-hour', P.speechTo));
        speech.add(choiceRow(settings, 'spoken-alert-minutes', P.sayUpcoming, SPOKEN_ALERTS, off));
        page.add(speech);
        return page;
    }

    _breaks(settings) {
        const page = new Adw.PreferencesPage({title: P.breaks, icon_name: 'preferences-desktop-screensaver-symbolic'});
        const group = new Adw.PreferencesGroup({title: P.breaks, description: P.breakFooter});
        const schemas = Gio.SettingsSchemaSource.get_default();
        if (schemas.lookup(BREAK_REMINDERS, true)) {
            const gnome = new Gio.Settings({schema_id: BREAK_REMINDERS});
            if (gnomeBreaksOn(gnome.get_strv('selected-breaks')))
                group.add(noteRow(P.gnomeBreaksOn));
        }
        group.add(switchRow(settings, 'breaks', P.takeBreaks, P.takeBreaksNote));
        group.add(choiceRow(settings, 'break-work-minutes', P.breakWork, BREAK_WORK, P.minutes));
        group.add(choiceRow(settings, 'break-length-minutes', P.breakLength, BREAK_LENGTH, P.minutes));
        group.add(switchRow(settings, 'break-sound', P.breakSound));
        page.add(group);
        return page;
    }

    _calendars(settings, window) {
        const page = new Adw.PreferencesPage({title: P.calendars, icon_name: 'x-office-calendar-symbolic'});
        const group = new Adw.PreferencesGroup({title: P.calendars});
        page.add(group);
        const cancellable = new Gio.Cancellable();
        window.connect('close-request', () => {
            cancellable.cancel();
            return false;
        });
        EDataServer.SourceRegistry.new(cancellable).then(registry => {
            const sources = registry.list_sources(EDataServer.SOURCE_EXTENSION_CALENDAR)
                .filter(source => source.get_enabled())
                .sort((a, b) => a.get_display_name().localeCompare(b.get_display_name()));
            if (sources.length === 0)
                group.add(noteRow(P.noCalendars));
            for (const source of sources) {
                const uid = source.get_uid();
                const parent = registry.ref_source(source.get_parent() ?? '')?.get_display_name() ?? '';
                const row = new Adw.ComboRow({
                    title: source.get_display_name(), subtitle: parent,
                    model: Gtk.StringList.new(RULES.map(Copy.rule)),
                });
                const rules = settings.get_value('calendar-rules').deepUnpack();
                row.selected = Math.max(0, RULES.indexOf(rules[uid] ?? 'everything'));
                row.connect('notify::selected', () => {
                    const current = settings.get_value('calendar-rules').deepUnpack();
                    current[uid] = RULES[row.selected];
                    settings.set_value('calendar-rules', new GLib.Variant('a{ss}', current));
                });
                group.add(row);
            }
        }).catch(error => {
            if (!error.matches?.(Gio.IOErrorEnum, Gio.IOErrorEnum.CANCELLED))
                group.add(noteRow(P.noCalendars));
        });
        return page;
    }
}
