import { revealBottom, revealWhenSettled } from './reveal';

/** A scrolling area with something below what is seen, and a spy on what it is told to do. */
function area() {
  const box = document.createElement('div');
  box.style.overflowY = 'auto';
  const child = document.createElement('p');
  box.append(child);
  document.body.append(box);
  Object.defineProperty(box, 'scrollHeight', { value: 1000, configurable: true });
  Object.defineProperty(box, 'clientHeight', { value: 400, configurable: true });
  const calls: unknown[] = [];
  box.scrollTo = ((options: unknown) => void calls.push(options)) as typeof box.scrollTo;
  return { box, child, calls };
}

describe('revealBottom', () => {
  afterEach(() => (document.body.innerHTML = ''));

  it('takes the page down to its end when there is more below', () => {
    const { child, calls } = area();
    revealBottom(child);
    expect(calls.length).toBe(1);
    expect((calls[0] as { top: number }).top).toBe(600);
  });

  it('does not move while the person is writing in a text field, a box or a combo', () => {
    for (const make of [() => document.createElement('input'), () => document.createElement('textarea'), () => document.createElement('select')]) {
      const { box, child, calls } = area();
      const field = make();
      box.append(field);
      field.focus();
      revealBottom(child);
      expect(calls.length).toBe(0);
      field.blur();
      revealBottom(child);
      expect(calls.length).toBe(1);
      document.body.innerHTML = '';
    }
  });

  it('moves when the focus is on a button or a checkbox: they are pressed, not written in', () => {
    const { box, child, calls } = area();
    const button = document.createElement('button');
    box.append(button);
    button.focus();
    revealBottom(child);
    expect(calls.length).toBe(1);
  });

  it('after a job, goes down only while what it waits for still holds (the project complete)', async () => {
    vi.useFakeTimers();
    try {
      const { child, calls } = area();
      let complete = false;
      revealWhenSettled(() => child, () => complete);
      vi.advanceTimersByTime(400);
      expect(calls.length).toBe(0);
      complete = true;
      vi.advanceTimersByTime(600);
      expect(calls.length).toBe(1);
    } finally {
      vi.useRealTimers();
    }
  });
});
