// The demonstration on the home page (#60): one hour before an event. The leaf is a range from
// 0 (1:00 PM) to 1000 (2:00 PM). Its last part is slower, so the visitor sees the last minutes.
// The HTML holds the state of value 0, which stays when this script does not run.
{
  /** Seconds in a minute, and minutes in the hour that the leaf crosses. */
  const SIXTY = 60;
  /** Leve's own defaults: the countdown in minutes, the notification and the full screen in seconds. */
  const COUNTDOWN_MINUTES = 30;
  const NOTICE_SECONDS = 300;
  const FULL_SECONDS = 60;
  /** From this value to the last one, the leaf crosses only the last two minutes. */
  const SLOW_FROM = 700;
  const LAST = 1000;
  const SLOW_SECONDS = 120;
  /** It plays once to this value, 42 seconds before the event, in less than 5 seconds in all. */
  const PLAY_TO = 895;
  const PLAY_WAIT_MS = 700;
  const PLAY_MS = 4200;
  const HALF = 0.5;
  /** The part of the screen in view that starts it. */
  const IN_VIEW = 0.35;

  const $ = (id) => document.getElementById(`demo-${id}`);
  const range = $("time");
  const screen = $("screen");
  const caption = $("caption");

  const secondsLeft = (value) => {
    const hour = SIXTY * SIXTY;
    if (value <= SLOW_FROM) return hour - (value / SLOW_FROM) * (hour - SLOW_SECONDS);
    return SLOW_SECONDS * (1 - (value - SLOW_FROM) / (LAST - SLOW_FROM));
  };

  const captionFor = (seconds, minutes) => {
    if (seconds <= FULL_SECONDS) return "A calm screen covers your work";
    if (seconds <= NOTICE_SECONDS) return "A notification arrives first";
    return minutes > COUNTDOWN_MINUTES ? "You can work" : "The countdown starts";
  };

  const show = (value) => {
    const seconds = secondsLeft(value);
    const minutes = Math.max(1, Math.ceil(seconds / SIXTY));
    const passed = Math.floor(SIXTY - seconds / SIXTY);
    const whole = Math.round(seconds);
    const share = Math.min(1, seconds / FULL_SECONDS);

    range.value = value;
    range.style.setProperty("--done", `${value / 10}%`);
    $("line").textContent = seconds <= 0 ? "Now" : minutes > COUNTDOWN_MINUTES ? "Free until 2:00 PM" : `in ${minutes} min`;
    $("clock").textContent = passed >= SIXTY ? "2:00 PM" : `1:${String(passed).padStart(2, "0")} PM`;
    $("notice").textContent = minutes === 1 ? "in 1 minute" : `in ${minutes} minutes`;
    screen.classList.toggle("is-full", seconds <= FULL_SECONDS);
    screen.classList.toggle("is-notice", seconds > FULL_SECONDS && seconds <= NOTICE_SECONDS);
    $("seconds").textContent = whole <= 0 ? "Now" : whole >= SIXTY ? "1:00" : `0:${String(whole).padStart(2, "0")}`;
    $("arc").style.strokeDasharray = `${share * 100} 100`;
    $("arc").style.opacity = whole <= 0 ? 0 : 1;
    $("leaf").setAttribute("transform", `rotate(${share * 360} 100 100)`);
    const text = captionFor(seconds, minutes);
    if (caption.textContent !== text) caption.textContent = text;
    // In the last minute only the full screen counts, so its seconds are the value.
    const left = whole > 0 && seconds <= FULL_SECONDS ? `${whole} seconds left` : $("line").textContent;
    range.setAttribute("aria-valuetext", `${$("clock").textContent}, ${left}`);
  };

  // The visitor's first touch stops it.
  let frame = 0;
  let touched = false;
  const stop = () => {
    touched = true;
    cancelAnimationFrame(frame);
    // Only the visitor's own moves are announced, not the ones it makes alone.
    caption.setAttribute("aria-live", "polite");
  };

  // Only now can the visitor move the leaf, so only now does the page ask for it.
  range.disabled = false;
  $("ask").hidden = false;
  range.setAttribute("aria-describedby", $("ask").id);
  for (const event of ["pointerdown", "keydown"]) range.addEventListener(event, stop);
  range.addEventListener("input", () => {
    stop();
    show(Number(range.value));
  });

  if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
    show(PLAY_TO);
  } else {
    show(0);
    let start;
    const play = (now) => {
      start ??= now;
      const part = Math.min(1, Math.max(0, (now - start - PLAY_WAIT_MS) / PLAY_MS));
      show(PLAY_TO * (part < HALF ? 2 * part * part : 1 - 2 * (1 - part) ** 2));
      if (part < 1) frame = requestAnimationFrame(play);
    };
    new IntersectionObserver(
      (entries, observer) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        if (!touched) frame = requestAnimationFrame(play);
      },
      { threshold: IN_VIEW },
    ).observe(screen);
  }
}
