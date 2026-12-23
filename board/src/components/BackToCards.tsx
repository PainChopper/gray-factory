import { useEffect, useRef, type RefObject } from 'react';

const ZONE = 32;
const DWELL = 400;
const FADE = 400;
const AWAY = 4000;
const CONTROLS = 'button,a,input,textarea,select,summary,label,[role=button]';

/**
 * A big half-transparent button that comes up when the mouse rests at the top edge of the window while the task cards
 * are above it. It scrolls the page back to `scrollBeforePick`, and goes out when the mouse is led away.
 */
export function BackToCards({ scrollBeforePick }: { scrollBeforePick: RefObject<number> }) {
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const button = buttonRef.current!;
    const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let dwell: number | undefined;
    let arm: number | undefined;
    let away: number | undefined;
    let from = { x: 0, y: 0 };
    let reached = false;
    let pressed = false;

    const shown = () => button.classList.contains('on');
    const eligible = () => {
      const lanes = document.getElementById('lanes');
      return !!lanes && lanes.getBoundingClientRect().bottom < 60 && !document.querySelector('.under.full, .backdrop');
    };
    const stopDwell = () => {
      window.clearTimeout(dwell);
      dwell = undefined;
    };
    const hide = () => {
      stopDwell();
      window.clearTimeout(arm);
      window.clearTimeout(away);
      pressed = false;
      button.classList.remove('on', 'ready');
    };
    // Under the pointer, unless it would cover a control of the task header there: then in the middle of the window.
    const show = (x: number, y: number) => {
      stopDwell();
      if (!eligible()) return;
      const width = button.offsetWidth;
      const clamp = (left: number) => Math.max(8, Math.min(window.innerWidth - width - 8, left));
      const controls = [...document.querySelectorAll(`.d-head :is(${CONTROLS})`)].map((control) => control.getBoundingClientRect());
      const bottom = button.offsetTop + button.offsetHeight;
      let left = clamp(x - width / 2);
      if (controls.some((r) => r.right > left && r.left < left + width && r.top < bottom && r.bottom > button.offsetTop)) {
        left = clamp((window.innerWidth - width) / 2);
      }
      button.style.left = `${left}px`;
      from = { x, y };
      reached = false;
      button.classList.add('on');
      arm = window.setTimeout(() => button.classList.add('ready'), calm() ? 0 : FADE);
    };
    const over = (event: MouseEvent) => {
      const r = button.getBoundingClientRect();
      return event.clientX >= r.left && event.clientX <= r.right && event.clientY >= r.top && event.clientY <= r.bottom;
    };

    const move = (event: PointerEvent) => {
      window.clearTimeout(away);
      if (event.buttons) {
        if (!(pressed && over(event))) hide();
        return;
      }
      if (shown()) {
        if (over(event)) {
          reached = true;
          return;
        }
        // Once the pointer has been on the button, leaving it puts it out; before that the way to it stays open.
        const r = button.getBoundingClientRect();
        const onTheWay = event.clientX > Math.min(r.left, from.x) - 40 && event.clientX < Math.max(r.right, from.x) + 40 && event.clientY < r.bottom + 24;
        if (reached || !onTheWay) hide();
        return;
      }
      if (event.clientY < ZONE && !(event.target as Element).closest(CONTROLS) && eligible()) {
        dwell ??= window.setTimeout(show, DWELL, event.clientX, event.clientY);
      } else {
        stopDwell();
      }
    };
    const down = (event: PointerEvent) => {
      if (event.target === button) pressed = true;
      else hide();
    };
    // The pointer went above the page, to the tabs or the address bar: no moves arrive from there.
    const leave = (event: MouseEvent) => {
      if (event.clientY > ZONE || event.buttons) {
        hide();
        return;
      }
      window.clearTimeout(away);
      if (!shown()) show(event.clientX, 0);
      away = window.setTimeout(hide, AWAY);
    };
    const scroll = () => {
      if (!eligible()) hide();
    };
    const back = () => {
      hide();
      window.scrollTo({ top: scrollBeforePick.current, behavior: calm() ? 'auto' : 'smooth' });
    };

    window.addEventListener('pointermove', move);
    window.addEventListener('pointerdown', down, true);
    window.addEventListener('scroll', scroll);
    document.documentElement.addEventListener('mouseleave', leave);
    button.addEventListener('click', back);
    return () => {
      hide();
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerdown', down, true);
      window.removeEventListener('scroll', scroll);
      document.documentElement.removeEventListener('mouseleave', leave);
      button.removeEventListener('click', back);
    };
  }, [scrollBeforePick]);

  return (
    <button ref={buttonRef} type="button" className="back-to-cards">
      {'\u2191'} Back to cards?
    </button>
  );
}
