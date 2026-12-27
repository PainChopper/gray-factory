import { useEffect, useRef, type RefObject } from 'react';
import { downWorth, edgeAt, upWorth, type Side } from './scrollRules';

const DWELL = 400;
const FADE = 400;
const AWAY = 4000;
const CONTROLS = 'button,a,input,textarea,select,summary,label,[role=button]';

/**
 * Two half-transparent buttons that come up when the mouse rests at an edge of the window. The top one, while the task
 * cards are above the window, scrolls the page back to `scrollBeforePick`. The bottom one, while the header of the
 * selected task is far below, scrolls to it and records the place it left in `scrollBeforePick`. Only one is up at a
 * time, and it goes out when the mouse is led away.
 */
export function ScrollButtons({ scrollBeforePick }: { scrollBeforePick: RefObject<number> }) {
  const upRef = useRef<HTMLButtonElement>(null);
  const downRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const buttons: Record<Side, HTMLButtonElement> = { up: upRef.current!, down: downRef.current! };
    const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const behavior = (): ScrollBehavior => (calm() ? 'auto' : 'smooth');
    let side: Side | null = null;
    let dwell: number | undefined;
    let arm: number | undefined;
    let away: number | undefined;
    let from = { x: 0, y: 0 };
    let reached = false;
    let pressed = false;

    const eligible = (s: Side) => {
      if (document.querySelector('.under.full, .backdrop')) return false;
      if (s === 'up') return upWorth(document.getElementById('lanes')?.getBoundingClientRect().bottom ?? null);
      return downWorth(document.querySelector('.d-head')?.getBoundingClientRect().top ?? null, window.innerHeight);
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
      side = null;
      for (const button of Object.values(buttons)) button.classList.remove('on', 'ready');
    };
    // Under the pointer, unless it would cover a control of the task header there: then in the middle of the window.
    const show = (s: Side, x: number, y: number) => {
      stopDwell();
      if (!eligible(s)) return;
      side = s;
      const button = buttons[s];
      const width = button.offsetWidth;
      const clamp = (left: number) => Math.max(8, Math.min(window.innerWidth - width - 8, left));
      const controls = [...document.querySelectorAll(`.d-head :is(${CONTROLS})`)].map((control) => control.getBoundingClientRect());
      const top = button.offsetTop;
      const bottom = top + button.offsetHeight;
      let left = clamp(x - width / 2);
      if (controls.some((r) => r.right > left && r.left < left + width && r.top < bottom && r.bottom > top)) {
        left = clamp((window.innerWidth - width) / 2);
      }
      button.style.left = `${left}px`;
      from = { x, y };
      reached = false;
      button.classList.add('on');
      arm = window.setTimeout(() => button.classList.add('ready'), calm() ? 0 : FADE);
    };
    const over = (event: MouseEvent) => {
      if (side === null) return false;
      const r = buttons[side].getBoundingClientRect();
      return event.clientX >= r.left && event.clientX <= r.right && event.clientY >= r.top && event.clientY <= r.bottom;
    };

    const move = (event: PointerEvent) => {
      window.clearTimeout(away);
      if (event.buttons) {
        if (!(pressed && over(event))) hide();
        return;
      }
      if (side !== null) {
        if (over(event)) {
          reached = true;
          return;
        }
        // Once the pointer has been on the button, leaving it puts it out; before that the way to it stays open.
        const r = buttons[side].getBoundingClientRect();
        const near = side === 'up' ? event.clientY < r.bottom + 24 : event.clientY > r.top - 24;
        const onTheWay = near && event.clientX > Math.min(r.left, from.x) - 40 && event.clientX < Math.max(r.right, from.x) + 40;
        if (reached || !onTheWay) hide();
        return;
      }
      const edge = edgeAt(event.clientY, window.innerHeight);
      const target = event.target as Element;
      // The sideways scrollbar of the task columns belongs to `#lanes` itself and may stand at the bottom edge.
      if (edge !== null && target.id !== 'lanes' && !target.closest(CONTROLS) && eligible(edge)) {
        dwell ??= window.setTimeout(show, DWELL, edge, event.clientX, event.clientY);
      } else {
        stopDwell();
      }
    };
    const down = (event: PointerEvent) => {
      if (side !== null && event.target === buttons[side]) pressed = true;
      else hide();
    };
    // The pointer left the page, above it to the tabs or below it to the taskbar: no moves arrive from there.
    const leave = (event: MouseEvent) => {
      const edge = edgeAt(event.clientY, window.innerHeight);
      if (edge === null || event.buttons) {
        hide();
        return;
      }
      window.clearTimeout(away);
      if (side !== null && side !== edge) hide();
      if (side === null) show(edge, event.clientX, edge === 'up' ? 0 : window.innerHeight);
      away = window.setTimeout(hide, AWAY);
    };
    const scroll = () => {
      if (side !== null && !eligible(side)) hide();
    };
    const toCards = () => {
      hide();
      window.scrollTo({ top: scrollBeforePick.current, behavior: behavior() });
    };
    const toTask = () => {
      hide();
      scrollBeforePick.current = window.scrollY;
      document.querySelector('.d-head')?.scrollIntoView({ behavior: behavior() });
    };

    window.addEventListener('pointermove', move);
    window.addEventListener('pointerdown', down, true);
    window.addEventListener('scroll', scroll);
    document.documentElement.addEventListener('mouseleave', leave);
    buttons.up.addEventListener('click', toCards);
    buttons.down.addEventListener('click', toTask);
    return () => {
      hide();
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerdown', down, true);
      window.removeEventListener('scroll', scroll);
      document.documentElement.removeEventListener('mouseleave', leave);
      buttons.up.removeEventListener('click', toCards);
      buttons.down.removeEventListener('click', toTask);
    };
  }, [scrollBeforePick]);

  // Three chevrons one above another; the bottom button turns them over in the stylesheet.
  const chevrons = (
    <svg width="58" height="62" viewBox="0 0 58 62" strokeWidth="7" aria-hidden="true">
      <path d="M7 20 29 6 51 20" />
      <path d="M7 38 29 24 51 38" />
      <path d="M7 56 29 42 51 56" />
    </svg>
  );

  return (
    <>
      <button ref={upRef} type="button" className="scroll-button up" aria-label="Back to cards">
        {chevrons}
      </button>
      <button ref={downRef} type="button" className="scroll-button down" aria-label="Go to the selected task">
        {chevrons}
      </button>
    </>
  );
}
