// Reads today's events from Evolution Data Server, where GNOME keeps its calendars and its online
// accounts. Read-only: Leve never writes an event. The macOS counterpart is CalendarStore.swift.

import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import ECal from 'gi://ECal?version=2.0';
import EDataServer from 'gi://EDataServer';
import ICalGLib from 'gi://ICalGLib';

import {MINUTE, SECOND} from './zone.js';
import {displayOrder, occurrenceID, resolveMeetingLink} from './rules.js';
import {availability, isAttended, todaysEvents} from './parts.js';
import {untitledEvent} from './copy.js';

Gio._promisify(EDataServer.SourceRegistry, 'new', 'new_finish');
Gio._promisify(ECal.Client, 'connect', 'connect_finish');
Gio._promisify(ECal.Client.prototype, 'get_object_list_as_comps', 'get_object_list_as_comps_finish');
Gio._promisify(ECal.Client.prototype, 'get_view', 'get_view_finish');
Gio._promisify(EDataServer.Client.prototype, 'get_backend_property', 'get_backend_property_finish');

// Timed events in tomorrow's first hour come too, for their alerts only (CalendarStore.lookahead).
const LOOKAHEAD = 60 * MINUTE;
// How long a calendar may take to connect, in seconds; an online account can be slow to answer.
const CONNECT_SECONDS = 30;
// A burst of changes, such as a sync, reloads once.
const RELOAD_DELAY_MS = 500;

function toTimet(ms) {
    return Math.floor(ms / SECOND);
}

function icalUTC(ms) {
    return ICalGLib.Time.new_from_timet_with_zone(toTimet(ms), 0, ICalGLib.Timezone.get_utc_timezone()).as_ical_string();
}

/** Milliseconds for an iCalendar time; a date or a floating time is read in the local zone. */
function instant(time, zone) {
    if (time.is_date())
        return zone.fromParts({year: time.get_year(), month: time.get_month(), day: time.get_day()});
    if (time.is_utc())
        return time.as_timet() * SECOND;
    const tz = time.get_timezone();
    if (tz)
        return time.as_timet_with_zone(tz) * SECOND;
    return zone.fromParts({
        year: time.get_year(), month: time.get_month(), day: time.get_day(),
        hour: time.get_hour(), minute: time.get_minute(), second: time.get_second(),
    });
}

function text(value) {
    if (!value)
        return null;
    return typeof value === 'string' ? value : value.get_value();
}

export class CalendarReader {
    /**
     * @param {() => void} onChange - called after a reload that changed the events or calendars
     */
    constructor(onChange) {
        this._onChange = onChange;
        this.events = [];
        this.calendars = [];
        this.available = true;
        this._clients = new Map();
        this._views = [];
        this._registryIds = [];
        this._shutdownId = 0;
        this._reloadId = 0;
        this._cancellable = null;
        this._range = null;
    }

    /** Connects to the calendars and loads today's events, for the day of `now` in `zone`. */
    async start(now, zone) {
        this._cancellable = new Gio.Cancellable();
        this._zone = zone;
        // The Shell does not turn extensions off when the session ends, and stop() must still run.
        this._shutdownId = global.connect('shutdown', () => this.stop());
        try {
            this._registry = await EDataServer.SourceRegistry.new(this._cancellable);
        } catch (error) {
            if (!error.matches?.(Gio.IOErrorEnum, Gio.IOErrorEnum.CANCELLED)) {
                this.available = false;
                console.warn(`Leve: no calendar registry: ${error.message}`);
                this._onChange();
            }
            return;
        }
        for (const signal of ['source-added', 'source-removed', 'source-changed', 'source-enabled', 'source-disabled'])
            this._registryIds.push(this._registry.connect(signal, () => this._queueReload(true)));
        await this.reload(now, zone, true);
    }

    stop() {
        if (this._shutdownId)
            global.disconnect(this._shutdownId);
        this._shutdownId = 0;
        this._cancellable?.cancel();
        this._cancellable = null;
        if (this._reloadId)
            GLib.source_remove(this._reloadId);
        this._reloadId = 0;
        for (const id of this._registryIds)
            this._registry.disconnect(id);
        this._registryIds = [];
        this._stopViews();
        this._clients.clear();
        // Ended here, never by the collector: the registry's dispose runs a main loop, and a main loop
        // inside a collection ends the Shell.
        this._registry?.run_dispose();
        this._registry = null;
    }

    _stopViews() {
        for (const {view, ids} of this._views) {
            for (const id of ids)
                view.disconnect(id);
            try {
                view.stop();
            } catch (error) {
                console.debug(`Leve: a calendar view did not stop: ${error.message}`);
            }
        }
        this._views = [];
    }

    _queueReload(sourcesChanged = false) {
        this._sourcesChanged ||= sourcesChanged;
        if (this._reloadId)
            return;
        this._reloadId = GLib.timeout_add(GLib.PRIORITY_DEFAULT, RELOAD_DELAY_MS, () => {
            this._reloadId = 0;
            const changed = this._sourcesChanged;
            this._sourcesChanged = false;
            this.reload(Date.now(), this._zone, changed).catch(logError);
            return GLib.SOURCE_REMOVE;
        });
    }

    /** Reloads today's events; tells the owner only when something changed. */
    async reload(now, zone, sourcesChanged = false) {
        if (!this._registry)
            return;
        this._zone = zone;
        const cancellable = this._cancellable;
        const dayStart = zone.startOfDay(now);
        const dayEnd = zone.addDays(now, 1);
        const rangeChanged = this._range?.dayStart !== dayStart;
        this._range = {dayStart, dayEnd};
        const sources = this._registry.list_sources(EDataServer.SOURCE_EXTENSION_CALENDAR)
            .filter(source => source.get_enabled());
        const calendars = sources.map(source => ({
            id: source.get_uid(), title: source.get_display_name(),
            color: source.get_extension(EDataServer.SOURCE_EXTENSION_CALENDAR).get_color() ?? null,
            group: this._registry.ref_source(source.get_parent() ?? '')?.get_display_name() ?? '',
        })).sort((a, b) => `${a.group}\n${a.title}`.localeCompare(`${b.group}\n${b.title}`));

        if (sourcesChanged || rangeChanged) {
            this._stopViews();
            for (const uid of [...this._clients.keys()]) {
                if (!sources.some(source => source.get_uid() === uid))
                    this._clients.delete(uid);
            }
        }
        const sexp = `(occur-in-time-range? (make-time "${icalUTC(dayStart)}") (make-time "${icalUTC(dayEnd + LOOKAHEAD)}"))`;
        const found = [];
        for (const source of sources) {
            const calendar = calendars.find(c => c.id === source.get_uid());
            try {
                const client = await this._client(source, cancellable);
                if (sourcesChanged || rangeChanged || !this._views.some(v => v.uid === calendar.id))
                    await this._watch(calendar.id, client, sexp, cancellable);
                // GJS gives [list] for a calendar with events and [false, []] for an empty one.
                const reply = await client.client.get_object_list_as_comps(sexp, cancellable);
                const comps = reply.find(item => Array.isArray(item)) ?? [];
                found.push(...this._instances(comps, client, calendar, dayStart, dayEnd + LOOKAHEAD, zone));
            } catch (error) {
                if (error.matches?.(Gio.IOErrorEnum, Gio.IOErrorEnum.CANCELLED))
                    return;
                console.warn(`Leve: a calendar could not be read: ${error.message}`);
            }
        }
        if (cancellable?.is_cancelled())
            return;
        const events = todaysEvents(found, dayStart, dayEnd, LOOKAHEAD, displayOrder);
        const before = JSON.stringify([this.events, this.calendars]);
        this.events = events;
        this.calendars = calendars;
        if (JSON.stringify([events, calendars]) !== before)
            this._onChange();
    }

    async _client(source, cancellable) {
        const uid = source.get_uid();
        if (this._clients.has(uid))
            return this._clients.get(uid);
        const client = await ECal.Client.connect(source, ECal.ClientSourceType.EVENTS, CONNECT_SECONDS, cancellable);
        let addresses = [];
        try {
            const reply = await client.get_backend_property('cal-email-address', cancellable);
            const value = [reply].flat().find(item => typeof item === 'string') ?? '';
            addresses = value.split(',').map(a => a.trim().toLowerCase()).filter(Boolean);
        } catch (error) {
            console.debug(`Leve: a calendar has no owner address: ${error.message}`);
        }
        const entry = {client, addresses};
        this._clients.set(uid, entry);
        return entry;
    }

    /** A live view of the range, so an edit in any calendar app reloads at once. */
    async _watch(uid, {client}, sexp, cancellable) {
        const [view] = await client.get_view(sexp, cancellable);
        const ids = ['objects-added', 'objects-modified', 'objects-removed']
            .map(signal => view.connect(signal, () => this._queueReload()));
        view.start();
        this._views.push({uid, view, ids});
    }

    _instances(comps, {client, addresses}, calendar, rangeStart, rangeEnd, zone) {
        const events = [];
        const seen = new Set();
        for (const comp of comps) {
            const ical = comp.get_icalcomponent();
            const declinedByMe = (comp.get_attendees() ?? []).some(attendee => {
                const address = (attendee.get_value() ?? '').replace(/^mailto:/i, '').toLowerCase();
                return addresses.includes(address) && attendee.get_partstat() === ICalGLib.ParameterPartstat.DECLINED;
            });
            const cancelled = comp.get_status() === ICalGLib.PropertyStatus.CANCELLED;
            if (!isAttended({cancelled, declinedByMe}))
                continue;
            const notes = (comp.get_descriptions() ?? []).map(d => d.get_value()).join('\n');
            const link = resolveMeetingLink(comp.get_url() || null, text(comp.get_location()), notes || null);
            const title = (text(comp.get_summary()) ?? '').trim() || untitledEvent;
            const kind = availability({
                transparent: comp.get_transparency() === ECal.ComponentTransparency.TRANSPARENT,
                busyStatus: ECal.util_component_dup_x_property(ical, 'X-MICROSOFT-CDO-BUSYSTATUS'),
                tentative: comp.get_status() === ICalGLib.PropertyStatus.TENTATIVE,
            });
            const isRecurring = comp.has_recurrences() || comp.is_instance();
            // shortcut: repeats are expanded with the synchronous call, which reads only the
            // component and the calendar's time zones for one day; upgrade to an asynchronous
            // expansion if a profile ever shows it blocking the Shell.
            client.generate_instances_for_object_sync(ical, toTimet(rangeStart), toTimet(rangeEnd), null,
                (instance, start, end) => {
                    const startMs = instant(start, zone);
                    const endMs = instant(end, zone);
                    const id = occurrenceID(`${calendar.id}/${comp.get_uid()}`, startMs);
                    if (seen.has(id))
                        return true;
                    seen.add(id);
                    events.push({
                        id, title, start: startMs, end: Math.max(endMs, startMs), isAllDay: start.is_date(),
                        calendarID: calendar.id, calendarTitle: calendar.title, link, availability: kind, isRecurring,
                    });
                    return true;
                });
        }
        return events;
    }
}
