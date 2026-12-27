// Six short scenes. Do not change them. In which order does each one speak?
// Every scene is started from a timer, so nothing else is going on.
type Say = (word: string) => void;

export const scenes = {
  a(say: Say) {
    say('1');
    setTimeout(() => say('2'), 0);
    Promise.resolve().then(() => say('3'));
    say('4');
  },

  b(say: Say) {
    async function walk() {
      say('1');
      await null;
      say('2');
    }
    walk();
    say('3');
  },

  c(say: Say) {
    async function clerk(first: string, second: string, third: string) {
      say(first);
      await null;
      say(second);
      await null;
      say(third);
    }
    clerk('1', '2', '3');
    clerk('4', '5', '6');
    say('7');
  },

  d(say: Say) {
    setTimeout(() => {
      say('1');
      Promise.resolve().then(() => say('2'));
    }, 0);
    setTimeout(() => say('3'), 0);
    const end = Date.now() + 20;
    while (Date.now() < end); // busy for 20 ms, much longer than the timers want to wait
    say('4');
  },

  e(say: Say) {
    process.nextTick(() => say('1'));
    Promise.resolve().then(() => {
      say('2');
      process.nextTick(() => say('3'));
      Promise.resolve().then(() => say('4'));
    });
    queueMicrotask(() => say('5'));
    say('6');
  },

  // Not every number is spoken here.
  async f(say: Say) {
    const storm = async () => { throw new Error('storm'); };
    async function careless() {
      try { return storm(); } catch { say('1'); }
    }
    async function careful() {
      try { return await storm(); } catch { say('2'); }
    }
    await careful();
    await careless().catch(() => say('3'));
  },
};
