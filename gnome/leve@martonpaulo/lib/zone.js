// Wall-clock arithmetic in one time zone, as Foundation's Calendar does it for the Swift Kit.
// Pure JavaScript with no gi:// import, so the rules and their tests run in any engine.

// The units of clock arithmetic, named once for every file of the extension.
const SECOND = 1000;
const HOUR_MINUTES = 60;
const DAY_HOURS = 24;
const HALF_DAY_HOURS = 12;
const WEEK_DAYS = 7;
const MINUTE = HOUR_MINUTES * SECOND;
const DAY = DAY_HOURS * HOUR_MINUTES * MINUTE;

const FIELDS = {
    year: 'numeric', month: 'numeric', day: 'numeric',
    hour: 'numeric', minute: 'numeric', second: 'numeric',
    weekday: 'short', hourCycle: 'h23',
};
// Intl names the weekday; the Kit numbers it as Foundation does, 1 for Sunday.
const WEEKDAYS = {Sun: 1, Mon: 2, Tue: 3, Wed: 4, Thu: 5, Fri: 6, Sat: 7};

export class Zone {
    /**
     * @param {string} [timeZone] - an IANA identifier; undefined is the system's zone
     */
    constructor(timeZone) {
        this.timeZone = timeZone;
        this._format = new Intl.DateTimeFormat('en-US', {...FIELDS, timeZone});
    }

    static utc() {
        return new Zone('UTC');
    }

    /** The wall-clock fields of an instant; `weekday` is 1 for Sunday, 7 for Saturday. */
    parts(ms) {
        const fields = {};
        for (const part of this._format.formatToParts(new Date(ms)))
            fields[part.type] = part.value;
        return {
            year: Number(fields.year), month: Number(fields.month), day: Number(fields.day),
            hour: Number(fields.hour) % DAY_HOURS, minute: Number(fields.minute), second: Number(fields.second),
            weekday: WEEKDAYS[fields.weekday],
        };
    }

    _offset(ms) {
        const p = this.parts(ms);
        const wall = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
        return wall - Math.floor(ms / SECOND) * SECOND;
    }

    /**
     * The instant of a wall-clock time. A time that happens twice, when clocks go back, is the
     * first one; a time that never happens, when clocks go forward, moves forward by the gap.
     */
    fromParts({year, month, day, hour = 0, minute = 0, second = 0}) {
        const guess = Date.UTC(year, month - 1, day, hour, minute, second);
        const offsets = [...new Set([this._offset(guess - DAY), this._offset(guess), this._offset(guess + DAY)])];
        const matches = offsets.map(offset => guess - offset).filter(ms => {
            const p = this.parts(ms);
            return p.year === year && p.month === month && p.day === day &&
                p.hour === hour && p.minute === minute && p.second === second;
        });
        if (matches.length > 0)
            return Math.min(...matches);
        return guess - Math.min(...offsets);
    }

    startOfDay(ms) {
        const {year, month, day} = this.parts(ms);
        return this.fromParts({year, month, day});
    }

    /** The start of the day `count` days after the day of `ms`. */
    addDays(ms, count) {
        const {year, month, day} = this.parts(ms);
        const date = new Date(Date.UTC(year, month - 1, day + count));
        return this.fromParts({year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate()});
    }

    /** The day of `ms` at `hour`:00. */
    atHour(ms, hour) {
        const {year, month, day} = this.parts(ms);
        return this.fromParts({year, month, day, hour});
    }

    /** "2026-10-03". */
    dayKey(ms) {
        const {year, month, day} = this.parts(ms);
        return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }

    isSameDay(a, b) {
        return this.dayKey(a) === this.dayKey(b);
    }
}

/** The start of the minute that holds `ms`; no zone in use today has an offset of seconds. */
export function minuteStart(ms) {
    return Math.floor(ms / MINUTE) * MINUTE;
}

export {SECOND, MINUTE, DAY, HOUR_MINUTES, HALF_DAY_HOURS, WEEK_DAYS};
