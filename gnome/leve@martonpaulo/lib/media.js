// Pause Music and Videos on the break screen, through MPRIS, the standard media interface of Linux
// players and browsers. GNOME only: the Mac app has no such button (#53). Only the button pauses;
// nothing is resumed or started.

import Gio from 'gi://Gio';
import GLib from 'gi://GLib';

import {mediaPlayers} from './parts.js';

const PLAYER_PATH = '/org/mpris/MediaPlayer2';
const PLAYER_INTERFACE = 'org.mpris.MediaPlayer2.Player';
// A player that does not answer within this time is left alone.
const CALL_TIMEOUT_MS = 2000;

Gio._promisify(Gio.DBusConnection.prototype, 'call', 'call_finish');

async function call(bus, name, path, iface, method, parameters, cancellable) {
    return bus.call(name, path, iface, method, parameters, null, Gio.DBusCallFlags.NO_AUTO_START, CALL_TIMEOUT_MS,
        cancellable);
}

async function players(cancellable) {
    const bus = Gio.DBus.session;
    const reply = await call(bus, 'org.freedesktop.DBus', '/org/freedesktop/DBus', 'org.freedesktop.DBus',
        'ListNames', null, cancellable);
    return mediaPlayers(reply.deepUnpack()[0]);
}

async function isPlaying(name, cancellable) {
    try {
        const reply = await call(Gio.DBus.session, name, PLAYER_PATH, 'org.freedesktop.DBus.Properties', 'Get',
            new GLib.Variant('(ss)', [PLAYER_INTERFACE, 'PlaybackStatus']), cancellable);
        return reply.recursiveUnpack()[0] === 'Playing';
    } catch (error) {
        console.debug(`Leve: a player did not answer: ${error.message}`);
        return false;
    }
}

/** The players that play now. */
export async function playingPlayers(cancellable = null) {
    const names = await players(cancellable);
    const playing = await Promise.all(names.map(name => isPlaying(name, cancellable)));
    return names.filter((name, i) => playing[i]);
}

/** Pauses every player that plays; returns how many were paused and how many refused. */
export async function pauseAll(cancellable = null) {
    let paused = 0;
    let failed = 0;
    for (const name of await playingPlayers(cancellable)) {
        try {
            await call(Gio.DBus.session, name, PLAYER_PATH, PLAYER_INTERFACE, 'Pause', null, cancellable);
            paused++;
        } catch (error) {
            failed++;
            console.debug(`Leve: a player refused to pause: ${error.message}`);
        }
    }
    return {paused, failed};
}
