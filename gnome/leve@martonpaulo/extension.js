// Leve on GNOME: today's time and today's events in the top bar (#50). Nothing is made before
// enable(), and disable() releases all of it, as GNOME's extension rules ask.

import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';

import {Controller} from './lib/controller.js';

export default class LeveExtension extends Extension {
    enable() {
        this._controller = new Controller(this);
        this._controller.start();
    }

    disable() {
        this._controller?.stop();
        this._controller = null;
    }
}
