// The GNOME-only decisions of the extension: what the system parts report, read the way Leve needs.
// They have no twin in the Swift Kit, since macOS reads other sources. Pure JavaScript, no gi://.

/** The programs that can say the time, in the order Leve tries them. */
export const SPEECH_PROGRAMS = ['spd-say', 'espeak-ng', 'espeak'];

/**
 * The speech program to run, or null when none is installed. The text comes after `--`, so a
 * title that starts with "-" is never read as an option.
 *
 * @param {(name: string) => string|null} find - the program's path, as GLib.find_program_in_path gives it
 * @returns {{program: string, argv: (text: string) => string[]}|null}
 */
export function speechProgram(find) {
    for (const name of SPEECH_PROGRAMS) {
        const path = find(name);
        if (path)
            return {program: name, argv: text => [path, '--', text]};
    }
    return null;
}

/**
 * Whether an app records from a microphone, as GNOME Shell decides for its own microphone icon
 * (js/ui/status/volume.js, InputIndicator): a source runs and a recording stream is not a volume
 * meter. A call holds the microphone, so breaks wait (#9 on macOS, AppModel.checkBreak).
 */
export function isMicrophoneInUse(sources, outputs) {
    const meters = ['org.gnome.VolumeControl', 'org.PulseAudio.pavucontrol'];
    return sources.some(source => source.running) && outputs.some(output => !meters.includes(output.applicationId));
}

/** GNOME's own break reminders (Settings › Wellbeing) are on when any break type is selected. */
export function gnomeBreaksOn(selectedBreaks) {
    return selectedBreaks.length > 0;
}

/** The media players on the session bus: the MPRIS names. */
export function mediaPlayers(busNames) {
    return busNames.filter(name => name.startsWith('org.mpris.MediaPlayer2.')).sort();
}

/**
 * An event's availability, as the Kit's `Availability` names it, from its iCalendar fields:
 * TRANSP:TRANSPARENT is free; Microsoft's busy status OOF is out of office (`unavailable`).
 */
export function availability({transparent, busyStatus, tentative}) {
    const status = (busyStatus ?? '').toUpperCase();
    if (status === 'OOF')
        return 'unavailable';
    if (status === 'FREE' || transparent)
        return 'free';
    if (status === 'TENTATIVE' || tentative)
        return 'tentative';
    return 'busy';
}

/**
 * Whether an event is listed at all: cancelled events and events the owner declined are left out,
 * as on macOS (CalendarStore.reload).
 */
export function isAttended({cancelled, declinedByMe}) {
    return !cancelled && !declinedByMe;
}

/**
 * Today's events as Leve keeps them: timed events of today and of tomorrow's first hour (for their
 * alerts only), and all-day events of today; sorted for the menu.
 */
export function todaysEvents(events, dayStart, dayEnd, lookaheadMs, order) {
    return events
        .filter(e => e.end > dayStart && (e.isAllDay ? e.start < dayEnd : e.start < dayEnd + lookaheadMs))
        .sort(order);
}

/** The choices for today: a choice whose day has passed is dropped at the first tick of a new day. */
export function pruneOverrides(overrides, todayKey) {
    return Object.fromEntries(Object.entries(overrides).filter(([key]) => key.slice(key.lastIndexOf('@') + 1) >= todayKey));
}
