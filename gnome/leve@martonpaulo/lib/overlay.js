// The full-screen alert and the break, drawn by the extension over every monitor: the content on one
// monitor, the others only dimmed (OverlayDisplay.swift). The macOS counterparts are
// FullScreenOverlay.swift, FullScreenAlert.swift and BreakScreen.swift.

import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import Shell from 'gi://Shell';
import St from 'gi://St';

import * as Main from 'resource:///org/gnome/shell/ui/main.js';

import * as Copy from './copy.js';
import {entrance, overlayContent} from './rules.js';
import {MINUTE, SECOND} from './zone.js';

const BASE_COLOR = [20, 24, 32];
// How much of the calendar's color washes the dark base.
const TINT = 0.35;
// A calendar with no color washes the screen in GNOME's blue.
const DEFAULT_COLOR = [98, 160, 234];
const WASH_OPACITY = 0.96;
const OPAQUE = 255;
// The breathing circle shrinks to this scale and grows back, once per eight seconds.
const BREATH_SCALE = 0.7;
const BREATH_HALF_MS = 4000;
const CENTER = 0.5;

function rgb(hex) {
    const match = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i.exec(hex ?? '');
    return match ? match.slice(1, 4).map(h => parseInt(h, 16)) : DEFAULT_COLOR;
}

function wash(hex) {
    const tint = rgb(hex);
    const mixed = BASE_COLOR.map((base, i) => Math.round(base * (1 - TINT) + tint[i] * TINT));
    return `rgba(${mixed.join(', ')}, ${WASH_OPACITY})`;
}

function button(label, onClick, styleClass = 'leve-overlay-button') {
    const widget = new St.Button({label, style_class: `button ${styleClass}`, can_focus: true, x_expand: false});
    widget.connect('clicked', onClick);
    return widget;
}

/** Covers every monitor while shown; one monitor holds the content. */
class Overlay {
    constructor() {
        this._actors = [];
        this._grab = null;
        this._timerId = 0;
        this._monitorsId = 0;
        this._contentMonitor = null;
        this.isVisible = false;
    }

    /**
     * @param {{tint: string|null, build: (box: St.BoxLayout) => void, onKey: (symbol: number) => boolean,
     *     everySecond: (() => void)|null}} spec
     */
    _show(spec) {
        this._hideNow();
        this._spec = spec;
        this.isVisible = true;
        this._build();
        this._monitorsId = Main.layoutManager.connect('monitors-changed', () => this._build());
        if (spec.everySecond) {
            this._timerId = GLib.timeout_add(GLib.PRIORITY_DEFAULT, SECOND, () => {
                spec.everySecond();
                return GLib.SOURCE_CONTINUE;
            });
        }
    }

    _build() {
        this._release();
        const monitors = Main.layoutManager.monitors;
        const pointer = global.display.get_current_monitor();
        this._contentMonitor = overlayContent(monitors.map(m => m.index), this._contentMonitor, pointer);
        const fade = entrance(!St.Settings.get().enable_animations).fade;
        for (const monitor of monitors) {
            const actor = new St.Widget({
                style_class: 'leve-overlay', reactive: true, layout_manager: new Clutter.BinLayout(),
                x: monitor.x, y: monitor.y, width: monitor.width, height: monitor.height,
                style: `background-color: ${wash(this._spec.tint)};`, opacity: 0,
            });
            if (monitor.index === this._contentMonitor) {
                const box = new St.BoxLayout({
                    style_class: 'leve-overlay-content', orientation: Clutter.Orientation.VERTICAL,
                    x_align: Clutter.ActorAlign.CENTER, y_align: Clutter.ActorAlign.CENTER, reactive: true,
                    can_focus: true,
                });
                this._spec.build(box);
                actor.add_child(box);
                this._content = box;
            }
            Main.layoutManager.addTopChrome(actor);
            actor.ease({opacity: OPAQUE, duration: fade * SECOND, mode: Clutter.AnimationMode.EASE_OUT_QUAD});
            this._actors.push(actor);
        }
        if (this._content) {
            this._keys = new Clutter.KeyController();
            this._keys.connect('key-press', () => {
                const [, symbol] = this._keys.get_key();
                return this._spec.onKey(symbol) ? Clutter.EVENT_STOP : Clutter.EVENT_PROPAGATE;
            });
            this._content.add_action(this._keys);
            this._grab = Main.pushModal(this._content, {actionMode: Shell.ActionMode.SYSTEM_MODAL});
            this._content.grab_key_focus();
        }
    }

    _release() {
        if (this._grab) {
            Main.popModal(this._grab);
            this._grab = null;
        }
        for (const actor of this._actors) {
            Main.layoutManager.removeChrome(actor);
            actor.destroy();
        }
        this._actors = [];
        this._content = null;
        this._keys = null;
    }

    _hideNow() {
        if (this._timerId)
            GLib.source_remove(this._timerId);
        this._timerId = 0;
        if (this._monitorsId)
            Main.layoutManager.disconnect(this._monitorsId);
        this._monitorsId = 0;
        this._release();
        this.isVisible = false;
    }

    destroy() {
        this._hideNow();
    }
}

/** The calm full screen just before an event: Join, Close, or no full screen for this event. */
export class FullScreenAlert extends Overlay {
    constructor({onJoin, onNeverForEvent}) {
        super();
        this._onJoin = onJoin;
        this._onNeverForEvent = onNeverForEvent;
        this.event = null;
    }

    present(event, color, zone, clock) {
        this.event = event;
        let countdown;
        const update = () => {
            const seconds = (event.start - Date.now()) / SECOND;
            countdown.text = seconds > 0 ? Copy.startsIn(seconds) : Copy.startingNow;
        };
        this._show({
            tint: color,
            build: box => {
                box.add_child(new St.Label({text: event.title, style_class: 'leve-overlay-title'}));
                box.add_child(new St.Label({text: Copy.timeRange(event, zone, clock), style_class: 'leve-overlay-line'}));
                countdown = new St.Label({style_class: 'leve-overlay-countdown'});
                box.add_child(countdown);
                update();
                const buttons = new St.BoxLayout({style_class: 'leve-overlay-buttons', x_align: Clutter.ActorAlign.CENTER});
                if (event.link)
                    buttons.add_child(button(Copy.join(event.link.provider), () => this._join(), 'leve-overlay-button leve-overlay-default'));
                buttons.add_child(button(Copy.close, () => this.dismiss()));
                box.add_child(buttons);
                const never = button(Copy.noFullScreenForEvent, () => {
                    this._onNeverForEvent(event);
                    this.dismiss();
                }, 'leve-overlay-link');
                never.x_align = Clutter.ActorAlign.CENTER;
                box.add_child(never);
            },
            onKey: symbol => {
                if (symbol === Clutter.KEY_Escape) {
                    this.dismiss();
                    return true;
                }
                if ((symbol === Clutter.KEY_Return || symbol === Clutter.KEY_KP_Enter) && event.link) {
                    this._join();
                    return true;
                }
                return false;
            },
            everySecond: update,
        });
    }

    _join() {
        const event = this.event;
        this.dismiss();
        this._onJoin(event);
    }

    /** Closes it; the event stays handled, so it does not come back. */
    dismiss() {
        this.event = null;
        this._hideNow();
    }
}

/** "Stop. Breathe. Look away.", with Skip This Break, Take It Later and Pause Music and Videos. */
export class BreakScreen extends Overlay {
    constructor({onDone, onSkip, onLater, onPauseMedia}) {
        super();
        this._handlers = {onDone, onSkip, onLater, onPauseMedia};
    }

    present(minutes, offersPause) {
        const ends = Date.now() + minutes * MINUTE;
        let left;
        const update = () => {
            const seconds = (ends - Date.now()) / SECOND;
            if (seconds <= 0) {
                this._finish('onDone');
                return;
            }
            left.text = Copy.breakLeft(seconds);
        };
        this._show({
            tint: null,
            build: box => {
                const circle = new St.Widget({style_class: 'leve-breath', x_align: Clutter.ActorAlign.CENTER});
                circle.set_pivot_point(CENTER, CENTER);
                box.add_child(circle);
                if (St.Settings.get().enable_animations) {
                    circle.ease({
                        scale_x: BREATH_SCALE, scale_y: BREATH_SCALE, duration: BREATH_HALF_MS, mode: Clutter.AnimationMode.EASE_IN_OUT_SINE,
                        repeatCount: -1, autoReverse: true,
                    });
                }
                box.add_child(new St.Label({text: Copy.breakTitle, style_class: 'leve-overlay-title'}));
                left = new St.Label({style_class: 'leve-overlay-line'});
                box.add_child(left);
                update();
                const buttons = new St.BoxLayout({style_class: 'leve-overlay-buttons', x_align: Clutter.ActorAlign.CENTER});
                buttons.add_child(button(Copy.breakSkip, () => this._finish('onSkip')));
                buttons.add_child(button(Copy.breakLater, () => this._finish('onLater')));
                if (offersPause) {
                    const pauseButton = button(Copy.pauseMediaNow, () => {
                        pauseButton.reactive = false;
                        this._handlers.onPauseMedia();
                    });
                    buttons.add_child(pauseButton);
                }
                box.add_child(buttons);
            },
            onKey: () => false,
            everySecond: update,
        });
    }

    _finish(handler) {
        this._hideNow();
        this._handlers[handler]();
    }

    /** Gone at once, as when an event's full screen takes its place; its time counts as work. */
    dismissSilently() {
        this._hideNow();
    }
}
