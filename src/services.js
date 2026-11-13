// Serviços: cada aba toca uma demonstração roteirizada, como se alguém estivesse usando o aplicativo.
// O HTML de cada palco é escrito no estado final. Para tocar, o roteiro "rebobina" o palco (setup),
// e vai revelando, digitando e movendo as peças. Ao sair da aba, o HTML final é restaurado.
const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

class Stop extends Error {}

function createRun(stage) {
  let dead = false;
  const timers = new Set();
  const cur = () => stage.querySelector('.cur');
  const r = {
    stage,
    $: (name) => stage.querySelector(`[data-el="${name}"]`),
    all: (sel) => [...stage.querySelectorAll(sel)],
    kill() { dead = true; timers.forEach(clearTimeout); timers.clear(); },
    wait(ms) {
      return new Promise((res, rej) => {
        if (dead) return rej(new Stop());
        const t = setTimeout(() => { timers.delete(t); if (dead) rej(new Stop()); else res(); }, ms);
        timers.add(t);
      });
    },
    hideAll() { for (const el of r.all('.rv')) el.classList.add('off'); },
    show(el, cls = 'in') { el.classList.remove('off'); el.classList.add(cls); },
    // digita letra a letra, com ritmo levemente irregular
    async type(el, text, cps = 30) {
      el.textContent = ''; el.classList.add('caret');
      for (const ch of text) { el.textContent += ch; await r.wait((1000 / cps) * (0.55 + Math.random() * 0.9)); }
      el.classList.remove('caret');
    },
    // resposta que "vai saindo" palavra por palavra
    async stream(el, text) {
      el.textContent = '';
      const words = text.split(' ');
      for (let i = 0; i < words.length; i++) { el.textContent += (i ? ' ' : '') + words[i]; await r.wait(48); }
    },
    count(el, from, to, pre = '', dur = 800) {
      const t0 = performance.now();
      const tick = (now) => {
        if (dead) return;
        const u = Math.min(1, (now - t0) / dur);
        el.textContent = pre + Math.round(from + (to - from) * (1 - Math.pow(1 - u, 3))).toLocaleString('pt-BR');
        if (u < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    },
    ring(el, p) { el.style.setProperty('--p', p); },
    place(x, y) { const c = cur(); c.classList.add('on'); c.style.transform = `translate(${x}px, ${y}px)`; },
    centerOf(el, ox = 0.5, oy = 0.5) {
      const s = stage.getBoundingClientRect(), b = el.getBoundingClientRect();
      return [b.left - s.left + b.width * ox, b.top - s.top + b.height * oy];
    },
    async cursorTo(el, ox, oy) { r.place(...r.centerOf(el, ox, oy)); await r.wait(740); },
    async click() { const c = cur(); c.classList.add('press'); await r.wait(150); c.classList.remove('press'); await r.wait(140); },
    cursorOff() { cur().classList.remove('on'); },
    // o cursor pega o cartão e arrasta até a outra coluna (FLIP: mede antes e depois, anima a diferença)
    async drag(card, parent, before = null) {
      await r.cursorTo(card, 0.5, 0.45);
      cur().classList.add('press'); card.classList.add('held');
      await r.wait(260);
      const a = card.getBoundingClientRect();
      parent.insertBefore(card, before);
      const b = card.getBoundingClientRect();
      card.animate([{ transform: `translate(${a.left - b.left}px, ${a.top - b.top}px)` }, { transform: 'none' }],
        { duration: 700, easing: 'cubic-bezier(.2,.8,.2,1)' });
      r.place(...r.centerOf(card, 0.5, 0.45));
      await r.wait(740);
      card.classList.remove('held'); cur().classList.remove('press');
      await r.wait(200);
    },
  };
  return r;
}

const DEMOS = {
  // 1 · agente de IA atendendo no WhatsApp
  ia: {
    setup(r) {
      r.hideAll();
      for (const li of r.all('.log li')) li.classList.remove('done');
      for (const b of r.all('.bub')) b.dataset.full = b.textContent;
      for (const w of r.all('.wk')) { w.dataset.done = w.querySelector('span').textContent; w.dataset.t = w.querySelector('em').textContent; }
    },
    async play(r) {
      const input = r.$('input');
      const send = async (bubble) => {
        input.classList.remove('ph');
        await r.type(input, bubble.dataset.full);
        await r.wait(280);
        input.textContent = 'Mensagem'; input.classList.add('ph');
        r.show(bubble);
      };
      const busy = async (chip, label, secs) => {
        const sp = chip.querySelector('span'), em = chip.querySelector('em');
        sp.textContent = label; em.textContent = '0 s'; chip.classList.add('busy'); r.show(chip);
        for (let s = 1; s <= secs; s++) { await r.wait(620); em.textContent = `${s} s`; }
      };
      const finish = (chip) => { chip.classList.remove('busy'); chip.querySelector('span').textContent = chip.dataset.done; chip.querySelector('em').textContent = chip.dataset.t; };
      const doing = (li) => { r.show(li); li.classList.add('doing'); };
      const done = (li) => { r.show(li); li.classList.remove('doing'); li.classList.add('done'); };
      const reply = async (bubble) => { r.show(bubble); await r.stream(bubble, bubble.dataset.full); };

      await send(r.$('m1'));
      await r.wait(450); done(r.$('l1'));
      await r.wait(350); doing(r.$('l2'));
      await busy(r.$('w1'), 'Consultando a tabela de preços…', 2);
      finish(r.$('w1')); done(r.$('l2'));
      await r.wait(300);
      await reply(r.$('m2'));
      await r.wait(900);
      await send(r.$('m3'));
      await r.wait(450); doing(r.$('l3'));
      await busy(r.$('w2'), 'Consultando a agenda…', 2);
      done(r.$('l3')); doing(r.$('l4'));
      r.$('w2').querySelector('span').textContent = 'Reservando o horário…';
      await r.wait(700);
      finish(r.$('w2')); done(r.$('l4'));
      await r.wait(250); r.show(r.$('book'));
      await r.wait(650);
      await reply(r.$('m4'));
      done(r.$('l5'));
      await r.wait(500); r.show(r.$('lf'));
    },
  },

  // 2 · painel de pedidos: chega pedido novo e os cartões andam pelo quadro
  soft: {
    setup(r) {
      r.hideAll();
      const col = (k) => r.stage.querySelector(`[data-col="${k}"]`);
      for (const c of r.all('.kc[data-from]')) col(c.dataset.from).insertBefore(c, col(c.dataset.from).querySelector('.kc'));
      r.$('k1').textContent = '41'; r.$('k2').textContent = '26'; r.$('k3').textContent = 'R$ 7.400';
    },
    async play(r) {
      const col = (k) => r.stage.querySelector(`[data-col="${k}"]`);
      await r.wait(700);
      r.show(r.$('c1043'), 'ping'); r.count(r.$('k1'), 41, 42); r.count(r.$('k3'), 7400, 8640, 'R$ ');
      await r.wait(1300);
      await r.drag(r.$('c1042'), col('rota'));
      await r.wait(150); r.show(r.$('toast'));
      await r.wait(1300);
      await r.drag(r.$('c1041'), col('ok'), col('ok').querySelector('.kc'));
      r.count(r.$('k2'), 26, 27);
      await r.wait(500); r.cursorOff();
    },
  },

  // 3 · site: cada linha de código digitada faz a peça correspondente aparecer na página
  site: {
    setup(r) {
      r.hideAll();
      for (const ln of r.all('.ln')) { ln.dataset.hl = ln.innerHTML; ln.dataset.txt = ln.textContent; ln.textContent = ''; }
      r.$('cmd').dataset.full = r.$('cmd').textContent; r.$('cmd').textContent = '';
      r.ring(r.$('ring'), 0); r.$('lhn').textContent = '0';
    },
    async play(r) {
      const mini = r.$('mini'), vpd = r.$('vpd'), vpm = r.$('vpm');
      const lines = r.all('.ln');
      for (let i = 0; i < lines.length; i++) {
        const ln = lines[i];
        ln.classList.remove('off');
        await r.type(ln, ln.dataset.txt, 62);
        ln.innerHTML = ln.dataset.hl;
        for (const part of r.all(`[data-p="${i}"]`)) r.show(part);
        await r.wait(300);
      }
      r.show(r.$('saved'));
      await r.wait(700);
      await r.cursorTo(vpm); await r.click();
      vpd.classList.remove('on'); vpm.classList.add('on'); mini.classList.add('phone');
      await r.wait(1700);
      await r.cursorTo(vpd); await r.click();
      vpm.classList.remove('on'); vpd.classList.add('on'); mini.classList.remove('phone');
      await r.wait(500); r.cursorOff();
      r.show(r.$('lh')); await r.wait(200);
      r.ring(r.$('ring'), 0.98); r.count(r.$('lhn'), 0, 98, '', 900);
      await r.wait(1100);
      r.show(r.$('term'));
      await r.type(r.$('cmd'), r.$('cmd').dataset.full, 26);
      await r.wait(500); r.show(r.$('pub'));
    },
  },

  // 4 · perfil no Google: cada item da lista é resolvido e o cadastro vai ficando completo
  google: {
    setup(r) {
      r.hideAll();
      const q = r.$('q'); q.dataset.full = q.textContent; q.textContent = '';
      const rep = r.$('reply'); rep.dataset.full = rep.textContent;
      for (const li of r.all('.todo li')) li.classList.remove('done');
      r.ring(r.$('gring'), 0.4); r.$('pct').textContent = '40';
    },
    async play(r) {
      let pct = 40;
      const step = async (li, to, work) => {
        li.classList.add('doing');
        await r.wait(450);
        await work();
        li.classList.remove('doing'); li.classList.add('done');
        r.ring(r.$('gring'), to / 100); r.count(r.$('pct'), pct, to, '', 600); pct = to;
        await r.wait(750);
      };
      await r.type(r.$('q'), r.$('q').dataset.full, 20);
      await r.wait(600);
      await step(r.$('t1'), 55, async () => { r.show(r.$('cat')); await r.wait(350); });
      await step(r.$('t2'), 70, async () => { for (const p of r.all('.slot svg')) { r.show(p); await r.wait(220); } });
      await step(r.$('t3'), 85, async () => {
        for (const k of ['i1', 'i2']) { r.show(r.$(k)); await r.wait(220); }
        for (const k of ['a1', 'a2', 'a3']) { r.show(r.$(k)); await r.wait(140); }
      });
      await step(r.$('t4'), 100, async () => { r.show(r.$('rev')); await r.type(r.$('reply'), r.$('reply').dataset.full, 34); });
      r.show(r.$('map'));
      await r.wait(900);
    },
  },
};

export function initServices() {
  const root = document.getElementById('svc');
  if (!root) return;
  const tabs = [...root.querySelectorAll('.tab')];
  const stages = tabs.map((t) => document.getElementById(t.getAttribute('aria-controls')));
  const finals = stages.map((s) => s.innerHTML);
  const title = document.getElementById('wtitle'), desc = document.getElementById('svc-desc'), again = document.getElementById('again');
  let cur = 0, auto = true, visible = false, run = null, token = 0;

  // volta o palco ao estado final (que é o HTML original) e interrompe o que estiver tocando
  function settle(i) {
    token++;
    if (run) { run.kill(); run = null; }
    stages[i].innerHTML = finals[i];
    root.classList.remove('playing');
  }

  async function play(i) {
    settle(i);
    if (reduce) return;
    const mine = token, demo = DEMOS[tabs[i].dataset.key], r = createRun(stages[i]);
    run = r;
    demo.setup(r);
    root.classList.add('playing');
    try {
      await r.wait(450);
      await demo.play(r);
      await r.wait(2800);
    } catch (e) {
      if (e instanceof Stop) return;
      throw e;
    }
    if (mine !== token) return;
    run = null; root.classList.remove('playing');
    if (auto && visible) select((i + 1) % tabs.length);
  }

  function select(i) {
    settle(cur);
    cur = i;
    tabs.forEach((t, j) => { t.setAttribute('aria-selected', String(j === i)); t.tabIndex = j === i ? 0 : -1; });
    stages.forEach((s, j) => { s.hidden = j !== i; });
    root.dataset.on = tabs[i].dataset.key;
    title.textContent = tabs[i].dataset.title;
    desc.innerHTML = tabs[i].dataset.desc;
    if (visible) play(i);
  }

  tabs.forEach((t, i) => {
    t.addEventListener('click', () => { auto = false; select(i); });
    t.addEventListener('keydown', (e) => {
      const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (!d) return;
      e.preventDefault(); auto = false;
      const n = (i + d + tabs.length) % tabs.length; select(n); tabs[n].focus();
    });
  });
  again.addEventListener('click', () => play(cur));

  // a demonstração só toca enquanto a janela está na tela
  if ('IntersectionObserver' in window) {
    new IntersectionObserver((en) => {
      visible = en[0].isIntersecting;
      if (visible) play(cur); else settle(cur);
    }, { threshold: 0.35 }).observe(root.querySelector('.win'));
  }
}
