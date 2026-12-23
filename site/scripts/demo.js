// The demonstration on the home page (#60, #61): one hour before an event. The leaf is a range from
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
  /** The time moves alone and starts again: the first part, the last two minutes, and a rest at the event. */
  const FIRST_MS = 7000;
  const LAST_MS = 9000;
  const REST_MS = 2500;
  /** After the visitor's last move, the time goes on from there. */
  const RESUME_MS = 3000;
  /** The still picture for a visitor who asks for less motion, 42 seconds before the event. */
  const STILL = 895;
  /** A key moves the leaf by this much; a pointer and the time move it smoothly. */
  const KEY_STEP = 10;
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
    const text = captionFor(seconds, minutes);
    if (caption.textContent !== text) caption.textContent = text;
    // In the last minute only the full screen counts, so its seconds are the value.
    const left = whole > 0 && seconds <= FULL_SECONDS ? `${whole} seconds left` : $("line").textContent;
    range.setAttribute("aria-valuetext", `${$("clock").textContent}, ${left}`);
  };

  const button = $("play");
  let playing = !matchMedia("(prefers-reduced-motion: reduce)").matches;
  let inView = false;
  let held = false;
  let value = playing ? 0 : STILL;
  let rest = 0;
  let last;
  let frame = 0;
  let resume = 0;

  const step = (now) => {
    const passed = now - (last ?? now);
    last = now;
    if (value < LAST) {
      value = Math.min(LAST, value + (value < SLOW_FROM ? (passed / FIRST_MS) * SLOW_FROM : (passed / LAST_MS) * (LAST - SLOW_FROM)));
      rest = 0;
      show(value);
    } else if ((rest += passed) > REST_MS) {
      value = 0;
    }
    frame = requestAnimationFrame(step);
  };

  /** The time moves only on a screen in view that the visitor neither stopped nor holds. */
  const update = () => {
    cancelAnimationFrame(frame);
    last = undefined;
    // Only the visitor's own moves are announced, not the ones it makes alone.
    caption.setAttribute("aria-live", playing ? "off" : "polite");
    button.classList.toggle("is-paused", !playing);
    button.setAttribute("aria-label", playing ? "Pause" : "Play");
    if (playing && inView && !held) frame = requestAnimationFrame(step);
  };

  const hold = () => {
    clearTimeout(resume);
    held = true;
    update();
  };

  const release = () => {
    clearTimeout(resume);
    resume = setTimeout(() => {
      held = false;
      update();
    }, RESUME_MS);
  };

  // Only now can the visitor move the leaf, so only now does the page ask for it.
  range.disabled = false;
  range.step = 1;
  $("ask").hidden = false;
  range.setAttribute("aria-describedby", "demo-hint");
  range.addEventListener("pointerdown", hold);
  for (const event of ["pointerup", "pointercancel"]) range.addEventListener(event, release);
  // A visitor who uses the keys reads each time at their own pace: the time stays until they press Play.
  range.addEventListener("keydown", (event) => {
    if (event.key === "Tab") return;
    range.step = KEY_STEP;
    playing = false;
    update();
  });
  range.addEventListener("pointerdown", () => {
    range.step = 1;
  });
  range.addEventListener("input", () => {
    value = Number(range.value);
    rest = 0;
    show(value);
  });
  button.addEventListener("click", () => {
    clearTimeout(resume);
    held = false;
    playing = !playing;
    range.step = 1;
    update();
  });

  show(value);
  update();
  new IntersectionObserver(
    (entries) => {
      inView = entries.at(-1).isIntersecting;
      update();
    },
    { threshold: IN_VIEW },
  ).observe(screen);
}
