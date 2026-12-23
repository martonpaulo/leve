// A made-up media player for the session test: it says it plays over MPRIS and writes "paused" to
// FILE when asked to pause, so the test sees Pause Music and Videos work. Never a real player.
//
//   gjs -m fake-player.js FILE
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';

const [file] = ARGV;
const PLAYER = `<node>
  <interface name="org.mpris.MediaPlayer2">
    <property name="Identity" type="s" access="read"/>
  </interface>
  <interface name="org.mpris.MediaPlayer2.Player">
    <method name="Pause"/>
    <property name="PlaybackStatus" type="s" access="read"/>
  </interface>
</node>`;

let status = 'Playing';
const root = Gio.DBusExportedObject.wrapJSObject(PLAYER.replace(/<interface name="org.mpris.MediaPlayer2.Player">[\s\S]*?<\/interface>/, ''),
    {Identity: 'Leve test player'});
const player = Gio.DBusExportedObject.wrapJSObject(PLAYER.replace(/<interface name="org.mpris.MediaPlayer2">[\s\S]*?<\/interface>/, ''), {
    get PlaybackStatus() {
        return status;
    },
    Pause() {
        status = 'Paused';
        GLib.file_set_contents(file, 'paused\n');
    },
});
root.export(Gio.DBus.session, '/org/mpris/MediaPlayer2');
player.export(Gio.DBus.session, '/org/mpris/MediaPlayer2');
Gio.DBus.session.own_name('org.mpris.MediaPlayer2.leveTest', Gio.BusNameOwnerFlags.NONE, null, null);
new GLib.MainLoop(null, false).run();
