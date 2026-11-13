// Serviços: cada aba toca uma demonstração roteirizada, como se alguém estivesse usando o aplicativo.
// O HTML de cada palco é escrito no estado final. Para tocar, o roteiro "rebobina" o palco (setup)
// e vai revelando, digitando e movendo as peças. Ao sair da aba, o HTML final é restaurado.
const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const EASE = 'cubic-bezier(.2,.8,.2,1)';

class Stop extends Error {}

function createRun(stage) {
  let dead = false;
  const timers = new Set();
  const cur = () => stage.querySelector('.cur');
  const visible = (el) => !el.classList.contains('off');
  // FLIP: mede antes, aplica a mudança, anima cada peça da posição antiga até a nova
  const flip = (els, change, ms = 360) => {
    const a = els.map((e) => e.getBoundingClientRect());
    change();
    els.forEach((e, i) => {
      const b = e.getBoundingClientRect(), dx = a[i].left - b.left, dy = a[i].top - b.top;
      if (dx || dy) e.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }],
        { duration: typeof ms === 'function' ? ms(e) : ms, easing: EASE });
    });
  };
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
    // entra numa lista sem dar tranco: os vizinhos deslizam até o novo lugar
    showIn(box, el, cls = 'in') {
      flip([...box.children].filter((k) => k !== el && visible(k)), () => r.show(el, cls));
    },
    async hide(el) { el.classList.add('bye'); await r.wait(360); el.classList.add('off'); el.classList.remove('bye', 'in'); },
    // digita letra a letra, com ritmo levemente irregular
    async type(el, text, cps = 30) {
      el.textContent = ''; el.classList.add('caret');
      for (const ch of text) { el.textContent += ch; await r.wait((1000 / cps) * (0.55 + Math.random() * 0.9)); }
      el.classList.remove('caret');
    },
    // digita um trecho de código já com as cores, pedaço por pedaço
    async typeRich(el, html, cps = 60) {
      const tpl = document.createElement('template'); tpl.innerHTML = html;
      el.textContent = ''; el.classList.add('caret');
      for (const node of [...tpl.content.childNodes]) {
        const target = node.nodeType === 1 ? node.cloneNode(false) : document.createTextNode('');
        el.appendChild(target);
        for (const ch of node.textContent) { target.textContent += ch; await r.wait((1000 / cps) * (0.5 + Math.random())); }
      }
      el.classList.remove('caret');
    },
    // prepara a resposta inteira invisível (o balão já nasce do tamanho certo) e revela palavra por palavra
    words(el, text) {
      el.textContent = '';
      return text.split(' ').map((w, i) => {
        const s = document.createElement('span'); s.className = 'w'; s.textContent = (i ? ' ' : '') + w;
        el.appendChild(s); return s;
      });
    },
    async reveal(spans) { for (const s of spans) { s.classList.add('v'); await r.wait(46); } },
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
    place(x, y) { const c = cur(); c.classList.add('on'); c.style.translate = `${x}px ${y}px`; },
    pointOf(rect, ox = 0.5, oy = 0.5) {
      const s = stage.getBoundingClientRect();
      return [rect.left - s.left + rect.width * ox, rect.top - s.top + rect.height * oy];
    },
    async cursorTo(el, ox, oy) { r.place(...r.pointOf(el.getBoundingClientRect(), ox, oy)); await r.wait(740); },
    async click() { const c = cur(); c.classList.add('press'); await r.wait(150); c.classList.remove('press'); await r.wait(140); },
    cursorOff() { cur().classList.remove('on'); },
    // o cursor pega o cartão e leva até a outra coluna; os outros cartões abrem e fecham espaço
    async drag(card, parent, before = null) {
      await r.cursorTo(card, 0.5, 0.45);
      cur().classList.add('press'); card.classList.add('held');
      await r.wait(260);
      flip(r.all('.kc').filter(visible), () => parent.insertBefore(card, before), (e) => (e === card ? 700 : 440));
      r.place(...r.pointOf(card.getBoundingClientRect(), 0.5, 0.45));   // destino real, já medido depois da troca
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
      for (const b of r.all('.bub .tx')) b.dataset.full = b.textContent;
      for (const w of r.all('.wk')) { w.dataset.done = w.querySelector('span').textContent; w.dataset.t = w.querySelector('em').textContent; }
    },
    async play(r) {
      const input = r.$('input'), feed = r.$('feed'), status = r.$('status'), snd = r.$('snd');
      const idle = status.textContent;
      const send = async (bubble) => {
        input.classList.remove('ph');
        await r.type(input, bubble.querySelector('.tx').dataset.full);
        await r.wait(240);
        snd.classList.add('press'); await r.wait(140); snd.classList.remove('press');
        input.textContent = 'Mensagem'; input.classList.add('ph');
        r.showIn(feed, bubble);
      };
      const busy = async (chip, label, secs) => {
        const sp = chip.querySelector('span'), em = chip.querySelector('em');
        sp.textContent = label; em.textContent = '0 s'; chip.classList.add('busy'); r.showIn(feed, chip);
        for (let s = 1; s <= secs; s++) { await r.wait(900); em.textContent = `${s} s`; }
      };
      const finish = (chip) => { chip.classList.remove('busy'); chip.querySelector('span').textContent = chip.dataset.done; chip.querySelector('em').textContent = chip.dataset.t; };
      const doing = (li) => { const b = li.querySelector('b'); li.dataset.done = b.textContent; b.textContent = li.dataset.doing; r.show(li); li.classList.add('doing'); };
      const done = (li) => { if (li.dataset.done) li.querySelector('b').textContent = li.dataset.done; r.show(li); li.classList.remove('doing'); li.classList.add('done'); };
      const reply = async (bubble) => {
        const tx = bubble.querySelector('.tx'), spans = r.words(tx, tx.dataset.full);
        status.textContent = 'digitando…';
        r.showIn(feed, bubble);
        await r.reveal(spans);
        status.textContent = idle;
      };

      await send(r.$('m1'));
      await r.wait(350); doing(r.$('l1'));
      await r.wait(650); done(r.$('l1'));
      doing(r.$('l2'));
      await busy(r.$('w1'), 'Consultando a tabela de preços…', 2);
      finish(r.$('w1')); done(r.$('l2'));
      await r.wait(300);
      await reply(r.$('m2'));
      await r.wait(1000);
      await send(r.$('m3'));
      await r.wait(400); doing(r.$('l3'));
      await busy(r.$('w2'), 'Consultando a agenda…', 2);
      done(r.$('l3')); doing(r.$('l4'));
      r.$('w2').querySelector('span').textContent = 'Reservando o horário…';
      await r.wait(900);
      finish(r.$('w2')); done(r.$('l4'));
      await r.wait(250); r.showIn(feed, r.$('book'));
      await r.wait(600); doing(r.$('l5'));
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
      r.showIn(col('novo'), r.$('cnew'), 'ping'); r.count(r.$('k1'), 41, 42); r.count(r.$('k3'), 7400, 8640, 'R$ ');
      await r.wait(1400);
      await r.drag(r.$('ca'), col('rota'), col('rota').querySelector('.kc'));
      await r.wait(150); r.show(r.$('toast'));
      await r.wait(1200);
      await r.drag(r.$('cb'), col('ok'), col('ok').querySelector('.kc'));
      r.count(r.$('k2'), 26, 27);
      await r.wait(500); r.cursorOff();
      await r.wait(900); await r.hide(r.$('toast'));
    },
  },

  // 3 · site: cada linha de código digitada faz a peça correspondente aparecer na página
  site: {
    setup(r) {
      r.hideAll();
      for (const ln of r.all('.ln')) { ln.dataset.hl = ln.innerHTML; ln.textContent = ''; }
      r.$('cmd').dataset.full = r.$('cmd').textContent; r.$('cmd').textContent = '';
      r.ring(r.$('ring'), 0); r.$('lhn').textContent = '0';
    },
    async play(r) {
      const mini = r.$('mini'), vpd = r.$('vpd'), vpm = r.$('vpm');
      const swap = async (phone) => {
        mini.classList.add('fade'); await r.wait(190);
        mini.classList.toggle('phone', phone); vpd.classList.toggle('on', !phone); vpm.classList.toggle('on', phone);
        await r.wait(140); mini.classList.remove('fade');
      };
      const lines = r.all('.ln');
      for (let i = 0; i < lines.length; i++) {
        lines[i].classList.remove('off');
        await r.typeRich(lines[i], lines[i].dataset.hl);
        for (const part of r.all(`[data-p="${i}"]`)) r.showIn(mini, part);
        await r.wait(320);
      }
      r.show(r.$('saved'));
      await r.wait(700);
      await r.cursorTo(vpm); await r.click(); await swap(true);
      await r.wait(1900);
      await r.cursorTo(vpd); await r.click(); await swap(false);
      await r.wait(500); r.cursorOff();
      r.show(r.$('lh')); await r.wait(250);
      r.ring(r.$('ring'), 0.98); r.count(r.$('lhn'), 0, 98, '', 900);
      await r.wait(1100);
      r.show(r.$('term'));
      await r.type(r.$('cmd'), r.$('cmd').dataset.full, 24);
      await r.wait(600); r.show(r.$('pub'));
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
        await r.wait(500);
        await work();
        li.classList.remove('doing'); li.classList.add('done');
        r.ring(r.$('gring'), to / 100); r.count(r.$('pct'), pct, to, '', 600); pct = to;
        await r.wait(800);
      };
      await r.type(r.$('q'), r.$('q').dataset.full, 20);
      await r.wait(350); r.show(r.$('result'));
      await r.wait(1100);
      await step(r.$('t1'), 55, async () => { r.show(r.$('cat')); await r.wait(400); });
      await step(r.$('t2'), 70, async () => { for (const p of r.all('.slot svg')) { r.show(p); await r.wait(240); } });
      await step(r.$('t3'), 85, async () => {
        for (const k of ['i1', 'i2']) { r.show(r.$(k)); await r.wait(240); }
        for (const k of ['a1', 'a2', 'a3']) { r.show(r.$(k)); await r.wait(150); }
      });
      await step(r.$('t4'), 100, async () => { r.show(r.$('rev')); await r.wait(300); await r.type(r.$('reply'), r.$('reply').dataset.full, 32); });
      r.show(r.$('map'));
      await r.wait(900);
    },
  },
};

export function initServices() {
  const root = document.getElementById('svc');
  if (!root) return;
  const win = root.querySelector('.win');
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
      await r.wait(4500);                       // tempo pra ler o resultado antes de passar pra próxima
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
    if (!reduce) stages[i].animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: 'ease-out' });
    if (visible) play(i);
  }

  // escolha manual: para o rodízio e garante que a janela inteira esteja na tela
  function choose(i) {
    auto = false; select(i);
    win.scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' });
  }
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => choose(i));
    t.addEventListener('keydown', (e) => {
      const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (!d) return;
      e.preventDefault();
      const n = (i + d + tabs.length) % tabs.length; choose(n); tabs[n].focus();
    });
  });
  again.addEventListener('click', () => play(cur));

  // a demonstração só toca enquanto a janela está na tela; nesse tempo a coruja sai da frente em telas estreitas
  if ('IntersectionObserver' in window) {
    new IntersectionObserver((en) => {
      visible = en[0].isIntersecting;
      document.documentElement.classList.toggle('owl-away', visible);
      if (visible) play(cur); else settle(cur);
    }, { threshold: 0.35 }).observe(win);
  }
}
