// Spoken time through a speech program, since GNOME includes none. Without one the part says it is
// missing (Settings › Alerts) and speaks nothing.

import Gio from 'gi://Gio';
import GLib from 'gi://GLib';

import {speechProgram} from './parts.js';

export class Speaker {
    constructor() {
        this._program = speechProgram(name => GLib.find_program_in_path(name));
        this._current = null;
    }

    /** The program's name, or null when none is installed. */
    get program() {
        return this._program?.program ?? null;
    }

    /** Says `text`, replacing what is still being said. Never through a shell. */
    say(text) {
        if (!this._program)
            return false;
        this.stop();
        const process = Gio.Subprocess.new(this._program.argv(text),
            Gio.SubprocessFlags.STDOUT_SILENCE | Gio.SubprocessFlags.STDERR_SILENCE);
        this._current = process;
        process.wait_async(null, () => {
            if (this._current === process)
                this._current = null;
        });
        return true;
    }

    stop() {
        this._current?.force_exit();
        this._current = null;
    }
}
