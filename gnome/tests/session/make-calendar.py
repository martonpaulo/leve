#!/usr/bin/env python3
"""Writes the made-up calendar of the session test into Evolution Data Server's built-in local
calendar of a throwaway XDG_DATA_HOME, with times from now, so the events come at known minutes.

    make-calendar.py DATA_HOME START_MINUTES

The first event starts START_MINUTES whole minutes after the current minute. Prints that start
as seconds since 1970. Every title is made up; nothing here comes from a real calendar.
"""
import datetime
import pathlib
import sys


def stamp(moment: datetime.datetime) -> str:
    return moment.strftime("%Y%m%dT%H%M%SZ")


def main(argv: list[str]) -> int:
    if len(argv) != 3:
        print(__doc__.strip(), file=sys.stderr)
        return 2
    data_home = pathlib.Path(argv[1])
    lead = int(argv[2])
    now = datetime.datetime.now(datetime.timezone.utc).replace(second=0, microsecond=0)
    start = now + datetime.timedelta(minutes=lead)
    today = datetime.datetime.now().date()
    events = [
        ("leve-test-1", "Standup", start, start + datetime.timedelta(minutes=15),
         "LOCATION:https://meet.google.com/abc-defg-hij\n"),
        ("leve-test-2", "Design review", start + datetime.timedelta(minutes=50),
         start + datetime.timedelta(minutes=80), "DESCRIPTION:Notes: https://zoom.us/j/1\n"),
        ("leve-test-3", "Focus block", start + datetime.timedelta(minutes=100),
         start + datetime.timedelta(minutes=400), ""),
    ]
    lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Leve//Session test//EN"]
    for uid, title, begin, end, extra in events:
        lines += ["BEGIN:VEVENT", f"UID:{uid}", f"DTSTAMP:{stamp(now)}", f"DTSTART:{stamp(begin)}",
                  f"DTEND:{stamp(end)}", f"SUMMARY:{title}"] + [x for x in extra.splitlines() if x] + ["END:VEVENT"]
    # A daily repeat that began yesterday, so today holds one of its occurrences.
    repeat = start + datetime.timedelta(minutes=30) - datetime.timedelta(days=1)
    lines += ["BEGIN:VEVENT", "UID:leve-test-4", f"DTSTAMP:{stamp(now)}", f"DTSTART:{stamp(repeat)}",
              f"DTEND:{stamp(repeat + datetime.timedelta(minutes=10))}", "SUMMARY:Daily check-in",
              "RRULE:FREQ=DAILY;COUNT=5", "END:VEVENT"]
    lines += ["BEGIN:VEVENT", "UID:leve-test-5", f"DTSTAMP:{stamp(now)}",
              f"DTSTART;VALUE=DATE:{today:%Y%m%d}", f"DTEND;VALUE=DATE:{today + datetime.timedelta(days=1):%Y%m%d}",
              "SUMMARY:Team holiday", "TRANSP:TRANSPARENT", "END:VEVENT"]
    lines.append("END:VCALENDAR")
    folder = data_home / "evolution" / "calendar" / "system"
    folder.mkdir(parents=True, exist_ok=True)
    (folder / "calendar.ics").write_text("\r\n".join(lines) + "\r\n", encoding="utf-8")
    print(int(start.timestamp()))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
