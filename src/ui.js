// Filtro do portfólio e formulário de pedido.
import { CONTACT } from './config.js';

export function initPortfolio() {
  const btns = [...document.querySelectorAll('.filters button')];
  const works = [...document.querySelectorAll('#works .work')];
  for (const b of btns) {
    b.addEventListener('click', () => {
      const f = b.dataset.f;
      btns.forEach((o) => o.setAttribute('aria-pressed', String(o === b)));
      works.forEach((w) => { w.hidden = !(f === 'todos' || w.dataset.c === f); });
    });
  }
}

export function initContact() {
  const form = document.getElementById('pedido');
  if (!form) return;
  const body = form.querySelector('.cf-body'), done = document.getElementById('pedido-ok');
  const err = document.getElementById('pedido-erro'), send = document.getElementById('pedido-enviar');
  const zap = form.elements.whatsapp;

  // máscara simples de telefone brasileiro: (11) 90000-0000
  zap.addEventListener('input', () => {
    const d = zap.value.replace(/\D/g, '').slice(0, 11);
    if (d.length <= 2) zap.value = d;
    else if (d.length <= 6) zap.value = `(${d.slice(0, 2)}) ${d.slice(2)}`;
    else zap.value = `(${d.slice(0, 2)}) ${d.slice(2, d.length - 4)}-${d.slice(-4)}`;
  });

  const fail = (msg, field) => {
    err.textContent = msg; err.hidden = false;
    if (field) { field.setAttribute('aria-invalid', 'true'); field.focus(); }
  };
  form.addEventListener('input', (e) => { e.target.removeAttribute?.('aria-invalid'); err.hidden = true; });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const v = (name) => form.elements[name].value.trim();
    const servicos = [...form.querySelectorAll('input[name=servico]:checked')].map((i) => i.value);
    const canal = form.querySelector('input[name=canal]:checked').value;

    if (!v('nome')) return fail('Faltou o seu nome.', form.elements.nome);
    if (v('whatsapp').replace(/\D/g, '').length < 10) return fail('Confira o WhatsApp: precisa do DDD e do número.', zap);
    if (canal === 'E-mail' && !v('email')) return fail('Você pediu retorno por e-mail, então faltou informar o e-mail.', form.elements.email);
    if (v('mensagem').length < 5) return fail('Conte em uma frase o que você quer resolver.', form.elements.mensagem);

    send.disabled = true; send.textContent = 'Enviando…';
    try {
      const res = await fetch(CONTACT.endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          nome: v('nome'), empresa: v('empresa'), whatsapp: v('whatsapp'), email: v('email'),
          servicos, mensagem: v('mensagem'), canal,
          site: form.elements.site.value,          // campo-isca: gente de verdade deixa vazio
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) throw new Error(json.erro || `http-${res.status}`);
      document.getElementById('pedido-canal').textContent = canal === 'Ligação' ? 'telefone' : canal;
      body.hidden = true; done.hidden = false; done.focus();
      form.reset();
    } catch (error) {
      const porque = {
        muitos: 'Recebemos vários pedidos seguidos daqui. Espere alguns minutos e tente de novo.',
        campos: 'Algum campo não passou na conferência. Revise nome, WhatsApp e a descrição.',
        email: 'O e-mail informado parece incompleto.',
      }[error.message];
      // 404/405: o site está num endereço sem o backend (ex.: GitHub Pages), então o pedido não tem pra onde ir
      const semBackend = /^http-(404|405)$/.test(error.message);
      fail(porque || (semBackend
        ? 'O envio de pedidos ainda não está ligado nesta versão do site. Seu pedido não foi enviado.'
        : 'Não deu pra enviar agora. Tente de novo em instantes.'));
    } finally {
      send.disabled = false; send.textContent = 'Enviar pedido';
    }
  });

  document.getElementById('pedido-novo').addEventListener('click', () => { done.hidden = true; body.hidden = false; form.elements.nome.focus(); });
}
