// Whether a call holds the microphone, read from the sound server through the Shell's own mixer
// control, the one its microphone icon reads. Leve opens no stream and never listens.

import Gvc from 'gi://Gvc';

import * as Volume from 'resource:///org/gnome/shell/ui/status/volume.js';

import {isMicrophoneInUse} from './parts.js';

/** True while an app records; false when the sound server is not running. */
export function microphoneInUse() {
    const control = Volume.getMixerControl();
    if (control.get_state() !== Gvc.MixerControlState.READY)
        return false;
    return isMicrophoneInUse(
        control.get_sources().map(source => ({running: source.state === Gvc.MixerStreamState.RUNNING})),
        control.get_source_outputs().map(output => ({applicationId: output.get_application_id()})));
}
