#!/usr/bin/env python3
"""Drives Leve in a headless GNOME Shell, inside the private D-Bus session that
`scripts/gnome-test.sh --session` opens, and checks what appears at each minute.

    drive.py        (environment: LEVE_ROOT, LEVE_REPO, LEVE_OUT, LEVE_ZIP)

Everything happens in LEVE_ROOT, the throwaway folder that holds HOME, the XDG folders and the
runtime folder of this session; the pictures and results go to LEVE_OUT. It never reaches the
session in use. Exits 1 when a check fails.
"""
from __future__ import annotations

import json
import os
import pathlib
import signal
import subprocess
import sys
import time

ROOT = pathlib.Path(os.environ["LEVE_ROOT"])
REPO = pathlib.Path(os.environ["LEVE_REPO"])
OUT = pathlib.Path(os.environ["LEVE_OUT"])
ZIP = os.environ["LEVE_ZIP"]
UUID = "leve@martonpaulo"
PROBE = REPO / "gnome/tests/session/probe.js"
DATA = pathlib.Path(os.environ["XDG_DATA_HOME"])
SCHEMAS = DATA / "gnome-shell/extensions" / UUID / "schemas"
# GNOME Shell's ExtensionState (js/misc/extensionUtils.js).
ACTIVE, INACTIVE = 1, 2
# The first event starts this many whole minutes after the current one; the notification comes two
# minutes before it and the full screen one minute before it.
START_MINUTES = 4
MONITORS = ["1280x800", "1024x768"]
WAYLAND = "wayland-0"

results: list[dict] = []


def check(name: str, ok: bool, detail: object) -> None:
    results.append({"check": name, "ok": bool(ok), "detail": detail})
    print(f"{'ok' if ok else 'FAILED'} - {name}: {json.dumps(detail)[:300]}", flush=True)


def run(*args: str, **kwargs) -> subprocess.CompletedProcess:
    return subprocess.run(list(args), capture_output=True, text=True, timeout=60, **kwargs)


def probe(*args: str):
    done = run("gjs", "-m", str(PROBE), *args)
    if done.returncode != 0:
        raise RuntimeError(done.stderr.strip())
    return json.loads(done.stdout)


def wait_for(condition, seconds: float, what: str):
    """Polls `condition` until it returns a true value, for at most `seconds`."""
    deadline = time.monotonic() + seconds
    last = None
    while time.monotonic() < deadline:
        try:
            last = condition()
            if last:
                return last
        except (RuntimeError, ValueError) as error:
            last = str(error)
        time.sleep(0.5)  # timing-independent: a poll with a deadline; the checks read state
    raise TimeoutError(f"{what}: {last}")


def wait_until(epoch: float) -> None:
    """Waits for a wall-clock moment the test calendar names."""
    while time.time() < epoch:
        time.sleep(min(1.0, epoch - time.time()))  # timing-independent: the moment is the input


def shot(name: str) -> None:
    path = OUT / name
    ok = probe("shot", str(path)).get("shot")
    check(f"picture {name}", ok and path.is_file(), str(path.relative_to(REPO)) if path.is_file() else None)


def main() -> int:
    OUT.mkdir(parents=True, exist_ok=True)
    start = int(run(sys.executable, "-I", str(REPO / "gnome/tests/session/make-calendar.py"), str(DATA),
                    str(START_MINUTES)).stdout)
    installed = run("gnome-extensions", "install", "--force", ZIP)
    check("the extension installs in the throwaway data folder", installed.returncode == 0, installed.stderr.strip())

    for args in (["org.gnome.shell", "enabled-extensions", f"['{UUID}']"],
                 ["org.gnome.shell", "disable-user-extensions", "false"],
                 ["org.gnome.shell", "welcome-dialog-last-shown-version", "'9999'"]):
        run("gsettings", "set", *args)
    run("gsettings", "--schemadir", str(SCHEMAS), "set", "org.gnome.shell.extensions.leve", "reminder-lead-minutes", "2")

    # A stand-in speech program records what Leve says instead of playing sound in this session.
    bin_dir = ROOT / "bin"
    bin_dir.mkdir(exist_ok=True)
    spoken = ROOT / "spoken.txt"
    stub = bin_dir / "espeak-ng"
    stub.write_text(f'#!/bin/sh\nprintf "%s\\n" "$*" >> "{spoken}"\n', encoding="utf-8")
    stub.chmod(0o755)
    env = dict(os.environ, PATH=f"{bin_dir}:{os.environ['PATH']}")

    log = open(ROOT / "shell.log", "w", encoding="utf-8")
    shell_args = ["gnome-shell", "--headless", "--wayland", "--no-x11", "--unsafe-mode", "--wayland-display", WAYLAND]
    for size in MONITORS:
        shell_args += ["--virtual-monitor", size]
    shell = subprocess.Popen(shell_args, stdout=log, stderr=subprocess.STDOUT, env=env)
    player = None
    try:
        wait_for(lambda: probe("state"), 60, "the Shell answers")
        # The Shell enables extensions once its startup is complete; a failed one stays in ERROR (3).
        try:
            state = wait_for(lambda: (s := probe("state")) and s["state"] == ACTIVE and s, 30, "the extension is active")
        except TimeoutError:
            state = probe("state")
        check("the extension loads with no error", state["state"] == ACTIVE and state["error"] == "",
              {"state": state["state"], "error": state["error"]})
        state = wait_for(lambda: (s := probe("state")) and s["panel"] and any("min" in t for t in s["panel"]) and s,
                         30, "the events are read")
        check("the top bar counts down to the first event", any(t.startswith("in ") for t in state["panel"]),
              state["panel"])
        check("the top bar never names the event", not any("Standup" in t for t in state["panel"]), state["panel"])
        shot("1-top-bar.png")

        menu = probe("open-menu")
        wanted = ["Today", "Standup", "Design review", "Daily check-in", "All day", "Team holiday", "Join Google Meet",
                  "Pause Alerts", "Settings…", "Quit Leve"]
        check("the menu lists today's events, the all-day section and Join",
              all(any(w in line for line in menu) for w in wanted), menu)
        shot("2-menu.png")
        probe("close-menu")

        wait_until(start - 120 + 2)
        state = probe("state")
        check("the notification comes two minutes before",
              any(n["title"] == "Standup (in 2 min)" for n in state["notifications"]), state["notifications"])
        check("the top bar says 2 minutes then", "in 2 min" in state["panel"], state["panel"])
        shot("3-notification.png")
        said = spoken.read_text(encoding="utf-8") if spoken.exists() else ""
        check("the upcoming event is said, after --", "-- Standup in 2 minutes" in said, said.strip())

        wait_until(start - 60 + 2)
        state = probe("state")
        check("the full screen covers every monitor one minute before",
              state["overlays"] == state["monitors"] == len(MONITORS), {"overlays": state["overlays"]})
        check("the full screen names the event and offers Join",
              "Standup" in state["overlayText"] and "Join Google Meet" in state["overlayText"], state["overlayText"])
        check("the top bar says 1 minute then", "in 1 min" in state["panel"], state["panel"])
        # The picture waits for the 2.5-second fade-in to end (OverlayDisplay.entrance).
        wait_until(start - 60 + 5)
        shot("4-full-screen.png")
        check("closing the full screen releases it", probe("dismiss-alert") == 0 and probe("state")["modalCount"] == 0,
              "dismissed")

        # The preferences open in this session's display: the D-Bus service that draws them needs it.
        run("dbus-update-activation-environment", f"WAYLAND_DISPLAY={WAYLAND}")
        opened = run("gnome-extensions", "prefs", UUID)
        try:
            window = wait_for(lambda: (titles := probe("windows")) and any("Leve" in w for w in titles) and titles, 20,
                              "the preferences window opens")
            time.sleep(2)  # timing-independent: lets the window draw before the picture
            shot("5-preferences.png")
            check("the preferences open", True, window)
            probe("close-windows")
        except (TimeoutError, RuntimeError) as error:
            check("the preferences open", False, {"error": str(error), "prefs": opened.stderr.strip()})

        playing = ROOT / "player.txt"
        player = subprocess.Popen(["gjs", "-m", str(REPO / "gnome/tests/session/fake-player.js"), str(playing)])
        wait_for(lambda: "org.mpris.MediaPlayer2.leveTest" in run(
            "gdbus", "call", "--session", "--dest", "org.freedesktop.DBus", "--object-path", "/org/freedesktop/DBus",
            "--method", "org.freedesktop.DBus.ListNames").stdout, 10, "the test player is on the bus")
        probe("take-break")
        state = wait_for(lambda: (s := probe("state")) and s["overlays"] == len(MONITORS) and s, 10, "the break shows")
        time.sleep(3)  # timing-independent: lets the fade-in end before the picture; the checks read state
        check("the break covers every monitor and offers Pause Music and Videos",
              "Stop. Breathe. Look away." in state["overlayText"] and "Pause Music and Videos" in state["overlayText"],
              state["overlayText"])
        shot("6-break.png")
        probe("press-pause")
        paused = wait_for(lambda: playing.exists() and playing.read_text().strip(), 10, "the player pauses")
        check("Pause Music and Videos pauses the playing player", paused == "paused", paused)

        disabled = run("gnome-extensions", "disable", UUID)
        left = wait_for(lambda: (s := probe("leftovers")) and s["state"] == INACTIVE and s, 10, "the extension stops")
        check("turning it off leaves nothing in the top bar or on screen",
              not left["statusArea"] and not any(left["actors"].values()) and left["sources"] == 0
              and left["modalCount"] == 0, left | {"disable": disabled.returncode})
        children = run("pgrep", "-a", "-P", str(shell.pid)).stdout.split("\n")
        leve_children = [c for c in children if c and any(n in c for n in ("espeak", "spd-say", "gjs"))]
        check("turning it off leaves no Leve process", not leve_children, children)
        shot("7-turned-off.png")
        # A locked screen turns the extension off too, so the Shell must outlive the collection that follows.
        for _ in range(3):
            probe("collect")
        check("the Shell goes on after it collects what Leve left", shell.poll() is None, shell.poll())
        # Twice: the second time after Quit, so that the Shell also ends with Leve running, as when the
        # person logs out. Each time by the command that the Leve launcher runs.
        launcher = (REPO / "gnome/leve.desktop").read_text(encoding="utf-8")
        opens = next(line for line in launcher.splitlines() if line.startswith("Exec=")).removeprefix("Exec=").split()
        for quits in (True, False):
            run(*opens)
            wait_for(lambda: probe("state")["state"] == ACTIVE, 10, "the extension starts again")
            wait_for(lambda: any("min" in t for t in probe("state")["panel"] or []), 30, "the events are read again")
            if quits:
                probe("open-menu")
                pressed = probe("press-quit")
                left = wait_for(lambda: (s := probe("leftovers")) and s["state"] == INACTIVE and s, 10, "Leve quits")
                on = run("gnome-extensions", "list", "--enabled").stdout
                check("Quit Leve, the menu's last item, turns Leve off and leaves nothing",
                      pressed and UUID not in on and not left["statusArea"] and not any(left["actors"].values()),
                      left | {"pressed": pressed, "enabled": on})
    except (TimeoutError, RuntimeError, KeyError) as error:
        check("the session test ran to its end", False, str(error))
    finally:
        if player:
            player.terminate()
            player.wait(timeout=10)
        shell.terminate()
        try:
            shell.wait(timeout=20)
        except subprocess.TimeoutExpired:
            shell.kill()
            shell.wait(timeout=10)
        log.close()
    check("the Shell ends without a crash", shell.returncode in (0, -signal.SIGTERM), shell.returncode)

    text = (ROOT / "shell.log").read_text(encoding="utf-8", errors="replace")
    errors = [line for line in text.splitlines() if "JS ERROR" in line or (UUID in line and "rror" in line)
              or ("Leve:" in line and "WARNING" in line)]
    check("the Shell log has no JavaScript error and no Leve warning", not errors, errors[:10])
    check("the Shell log shows Leve starting and stopping",
          "Leve: started" in text and "Leve: stopped" in text,
          [line for line in text.splitlines() if "Leve:" in line][:40])
    (OUT / "results.json").write_text(json.dumps(results, indent=1) + "\n", encoding="utf-8")
    (OUT / "shell-leve.log").write_text(
        "\n".join(line for line in text.splitlines() if "Leve" in line or "leve@" in line) + "\n", encoding="utf-8")
    failed = [r["check"] for r in results if not r["ok"]]
    print(f"{len(results) - len(failed)} of {len(results)} checks passed", flush=True)
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
