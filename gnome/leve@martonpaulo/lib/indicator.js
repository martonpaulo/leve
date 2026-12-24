// The top bar item and its menu: one short line, an icon, and today's events. The macOS
// counterpart is MenuContent.swift; the menu keeps its order and its words.

import Clutter from 'gi://Clutter';
import GObject from 'gi://GObject';
import St from 'gi://St';

import * as PanelMenu from 'resource:///org/gnome/shell/ui/panelMenu.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';

import * as Copy from './copy.js';
import {isBackground} from './rules.js';

// The menu opens centred under the item; Pause Alerts offers 30 minutes and an hour (AppModel.pause).
const MENU_ALIGNMENT = 0.5;
const PAUSE_SHORT = 30;
const PAUSE_LONG = 60;

function dot(color) {
    return new St.Widget({
        style_class: 'leve-calendar-dot', y_align: Clutter.ActorAlign.CENTER,
        style: `background-color: ${color ?? '#9a9996'};`,
    });
}

function label(text) {
    const item = new PopupMenu.PopupMenuItem(text, {reactive: false, can_focus: false});
    item.add_style_class_name('leve-menu-note');
    return item;
}

export const Indicator = GObject.registerClass(
class LeveIndicator extends PanelMenu.Button {
    /**
     * @param {object} model - the Controller: the state to show and the actions the menu calls
     */
    _init(model) {
        super._init(MENU_ALIGNMENT, Copy.appName);
        this._model = model;
        const box = new St.BoxLayout({style_class: 'panel-status-menu-box leve-panel'});
        this._icon = new St.Icon({style_class: 'system-status-icon'});
        this._counter = new St.Label({y_align: Clutter.ActorAlign.CENTER, style_class: 'leve-panel-counter'});
        this._text = new St.Label({y_align: Clutter.ActorAlign.CENTER, style_class: 'leve-panel-text'});
        box.add_child(this._icon);
        box.add_child(this._counter);
        box.add_child(this._text);
        this.add_child(box);
        this.menu.connect('open-state-changed', (menu, open) => {
            if (open)
                this.rebuild();
        });
    }

    /** The icon and the line; the menu is rebuilt only while closed, so an open submenu stays. */
    update() {
        const state = this._model.panelState();
        this._icon.gicon = this._model.icon(state.icon);
        this._counter.text = state.counter ?? '';
        this._counter.visible = Boolean(state.counter);
        this._text.text = state.text ?? '';
        this._text.visible = Boolean(state.text);
        this.accessible_name = state.accessibleName;
        if (!this.menu.isOpen)
            this.rebuild();
    }

    rebuild() {
        const m = this._model;
        const s = m.menuState();
        this.menu.removeAll();

        for (const line of s.lines)
            this.menu.addMenuItem(label(line));

        this.menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem(Copy.today));
        if (s.events.length === 0)
            this.menu.addMenuItem(label(Copy.noMoreEvents));
        for (const {event, override, rule} of s.events)
            this.menu.addMenuItem(this._eventItem(event, override, rule));

        if (s.allDay.length > 0) {
            this.menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem(Copy.allDay));
            for (const {event} of s.allDay)
                this.menu.addMenuItem(this._allDayItem(event));
        }

        if (s.hidden.length > 0) {
            this.menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem(Copy.hiddenEvents));
            const hidden = new PopupMenu.PopupSubMenuMenuItem(Copy.hiddenEventCount(s.hidden.length));
            for (const event of s.hidden) {
                const row = hidden.menu.addAction(Copy.eventRow(event, null, m.zone, m.clock), () => m.unhide(event));
                row.insert_child_at_index(dot(m.color(event.calendarID)), 0);
            }
            this.menu.addMenuItem(hidden);
        }

        this.menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());
        if (s.paused) {
            this.menu.addAction(Copy.resume, () => m.resume());
        } else {
            const pause = new PopupMenu.PopupSubMenuMenuItem(Copy.pause);
            pause.menu.addAction(Copy.pauseThirtyMinutes, () => m.pause(PAUSE_SHORT));
            pause.menu.addAction(Copy.pauseOneHour, () => m.pause(PAUSE_LONG));
            pause.menu.addAction(Copy.pauseUntilTomorrow, () => m.pauseUntilTomorrow());
            this.menu.addMenuItem(pause);
        }
        if (s.breaksOn)
            this.menu.addAction(Copy.takeBreakNow, () => m.takeBreakNow());
        this.menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());
        this.menu.addAction(Copy.settings, () => m.openSettings());
        this.menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());
        this.menu.addAction(Copy.quit, () => m.quit());
    }

    _eventItem(event, override, rule) {
        const m = this._model;
        const item = new PopupMenu.PopupSubMenuMenuItem(Copy.eventRow(event, override, m.zone, m.clock));
        item.insert_child_at_index(dot(m.color(event.calendarID)), 1);
        item.menu.addMenuItem(label(Copy.timeRange(event, m.zone, m.clock)));
        item.menu.addMenuItem(label(event.calendarTitle));
        if (event.link) {
            item.menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());
            item.menu.addAction(Copy.join(event.link.provider), () => m.join(event));
        }
        item.menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());
        // A background event (out of office, four hours or more) never alerts: nothing to turn off.
        if (!isBackground(event)) {
            item.menu.addAction(override === 'silenced' ? Copy.alertsBackOn : Copy.alertsOffForEvent,
                () => m.toggleAlerts(event));
            // Offered only where a full screen would come: a calendar with All alerts.
            if (rule === 'everything' && override !== 'silenced') {
                item.menu.addAction(override === 'noFullScreen' ? Copy.fullScreenBackOn : Copy.noFullScreenInMenu,
                    () => m.toggleFullScreen(event));
            }
        }
        item.menu.addAction(Copy.hideEvent, () => m.hide(event));
        return item;
    }

    _allDayItem(event) {
        const m = this._model;
        const item = new PopupMenu.PopupSubMenuMenuItem(event.title);
        item.insert_child_at_index(dot(m.color(event.calendarID)), 1);
        item.menu.addMenuItem(label(event.calendarTitle));
        if (event.link) {
            item.menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());
            item.menu.addAction(Copy.join(event.link.provider), () => m.join(event));
        }
        item.menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());
        // Dismiss hides it until the day ends; Hidden events brings it back.
        item.menu.addAction(Copy.dismissAllDay, () => m.hide(event));
        return item;
    }
});
