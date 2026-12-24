// Asks the headless test Shell what Leve shows, through org.gnome.Shell.Eval, which only a Shell
// started with --unsafe-mode answers, and takes its pictures. Run only inside
// the private D-Bus session of `scripts/gnome-test.sh --session`; it never reaches the session in use.
//
//   gjs -m probe.js state | open-menu | close-menu | dismiss-alert | take-break | press-pause | windows |
//       close-windows | press-quit | leftovers | collect
//   gjs -m probe.js shot FILE
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import System from 'system';

const UUID = 'leve@martonpaulo';

// Shared by every snippet: find actors by style class, and the visible text under an actor.
const PRELUDE = `
const uuid = '${UUID}';
const ext = Main.extensionManager.lookup(uuid);
const find = (actor, cls, out = []) => {
    if (actor.has_style_class_name && actor.has_style_class_name(cls)) out.push(actor);
    for (const child of actor.get_children()) find(child, cls, out);
    return out;
};
const texts = actor => {
    const out = [];
    const walk = a => {
        if (!a.visible) return;
        // A label's text is read once, not again from the text actor inside it.
        if (typeof a.get_text === 'function' && a.get_text()) { out.push(a.get_text()); return; }
        if (typeof a.get_label === 'function' && a.get_label()) { out.push(a.get_label()); return; }
        for (const child of a.get_children()) walk(child);
    };
    walk(actor);
    return out;
};
const controller = () => ext.stateObj._controller;
`;

const SNIPPETS = {
    state: `(() => {
        const indicator = Main.panel.statusArea[uuid];
        const sources = Main.messageTray.getSources().filter(s => s.title === 'Leve');
        const overlays = find(global.stage, 'leve-overlay');
        return {
            state: ext ? ext.state : null, error: ext ? String(ext.error ?? '') : 'not found',
            panel: indicator ? texts(indicator) : null,
            accessibleName: indicator ? indicator.accessible_name : null,
            notifications: sources.flatMap(s => s.notifications.map(n => ({title: n.title, body: n.body}))),
            overlays: overlays.length, monitors: Main.layoutManager.monitors.length,
            overlayText: overlays.flatMap(o => texts(o)), modalCount: Main.modalCount,
        };
    })()`,
    'open-menu': `(() => {
        Main.overview.hide();
        const indicator = Main.panel.statusArea[uuid];
        indicator.menu.open(false);
        const items = indicator.menu._getMenuItems();
        const first = items.find(i => i.menu && i.label && /Standup/.test(i.label.text));
        if (first) first.setSubmenuShown(true);
        return texts(indicator.menu.box);
    })()`,
    // The menu item itself, as a click on it does.
    'press-quit': `(() => {
        const items = Main.panel.statusArea[uuid].menu._getMenuItems();
        const last = items[items.length - 1];
        if (last.label?.text !== 'Quit Leve') return false;
        last.activate(null);
        return true;
    })()`,
    'close-menu': `(() => { Main.panel.statusArea[uuid].menu.close(false); return true; })()`,
    'dismiss-alert': `(() => { controller()._alert.dismiss(); return find(global.stage, 'leve-overlay').length; })()`,
    'take-break': `(() => { controller().takeBreakNow(); return true; })()`,
    'press-pause': `(() => {
        const button = find(global.stage, 'leve-overlay-button').find(b => b.label === 'Pause Music and Videos');
        if (!button) return false;
        button.emit('clicked', 1);
        return true;
    })()`,
    windows: `global.get_window_actors().map(a => a.meta_window.get_title() ?? '')`,
    'close-windows': `(() => {
        global.get_window_actors().forEach(a => a.meta_window.delete(global.get_current_time()));
        return true;
    })()`,
    // A full collection, as the Shell runs by itself: an object that ends badly there ends the Shell.
    collect: `(() => { imports.system.gc(); return true; })()`,
    leftovers: `(() => {
        const classes = ['leve-panel', 'leve-overlay', 'leve-calendar-dot', 'leve-breath', 'leve-menu-note'];
        return {
            statusArea: Object.keys(Main.panel.statusArea).filter(k => k.includes('leve')),
            actors: Object.fromEntries(classes.map(c => [c, find(global.stage, c).length])),
            sources: Main.messageTray.getSources().filter(s => s.title === 'Leve').length,
            modalCount: Main.modalCount, state: ext ? ext.state : null,
        };
    })()`,
};

function call(name, path, iface, method, parameters) {
    return Gio.DBus.session.call_sync(name, path, iface, method, parameters, null, Gio.DBusCallFlags.NONE, 10000, null);
}

function evaluate(code) {
    const [ok, json] = call('org.gnome.Shell', '/org/gnome/Shell', 'org.gnome.Shell', 'Eval',
        new GLib.Variant('(s)', [PRELUDE + code])).deepUnpack();
    if (!ok)
        throw new Error(`Eval failed: ${json}`);
    return json;
}

const [command, argument] = ARGV;
try {
    if (command === 'shot') {
        const [ok] = call('org.gnome.Shell.Screenshot', '/org/gnome/Shell/Screenshot', 'org.gnome.Shell.Screenshot',
            'Screenshot', new GLib.Variant('(bbs)', [false, false, argument])).deepUnpack();
        print(JSON.stringify({shot: ok, file: argument}));
    } else if (command in SNIPPETS) {
        print(evaluate(SNIPPETS[command]));
    } else {
        printerr(`unknown command ${command}`);
        System.exit(2);
    }
} catch (error) {
    printerr(String(error));
    System.exit(1);
}
