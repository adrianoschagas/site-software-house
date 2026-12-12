// POST /api/pedidos  → o formulário do site grava um pedido novo (aberto ao público)
// GET  /api/pedidos  → o painel lista os pedidos (exige a senha do painel)
import { json, ensureTable, sha, exigirSenha, falha } from '../../server/lib.js';

const clean = (v, max) => String(v ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, max);

export async function onRequestPost({ request, env }) {
  try {
    // só aceita envio vindo do próprio site
    const origin = request.headers.get('origin');
    if (origin && new URL(origin).host !== new URL(request.url).host) return json({ ok: false, erro: 'origem' }, 403);

    const raw = await request.text();
    if (raw.length > 8000) return json({ ok: false, erro: 'grande' }, 413);
    let body;
    try { body = JSON.parse(raw); } catch { return json({ ok: false, erro: 'formato' }, 400); }
    if (!body || typeof body !== 'object') return json({ ok: false, erro: 'formato' }, 400);
    if (body.site) return json({ ok: true }, 201);            // campo-isca preenchido: é robô; finge que deu certo

    const p = {
      nome: clean(body.nome, 60),
      empresa: clean(body.empresa, 60),
      whatsapp: clean(body.whatsapp, 24),
      email: clean(body.email, 80),
      servicos: (Array.isArray(body.servicos) ? body.servicos : []).map((s) => clean(s, 40)).filter(Boolean).slice(0, 6).join(', '),
      mensagem: clean(body.mensagem, 600),
      canal: ['WhatsApp', 'Ligação', 'E-mail'].includes(body.canal) ? body.canal : 'WhatsApp',
    };
    if (!p.nome || p.whatsapp.replace(/\D/g, '').length < 10 || p.mensagem.length < 5) return json({ ok: false, erro: 'campos' }, 422);
    if (p.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p.email)) return json({ ok: false, erro: 'email' }, 422);

    await ensureTable(env);
    // limite simples contra abuso: no máximo 5 pedidos por origem a cada 10 minutos (o IP é guardado só como hash)
    const ipHash = (await sha(`${request.headers.get('cf-connecting-ip') || 'local'}|saira`)).slice(0, 32);
    const desde = new Date(Date.now() - 10 * 60 * 1000).toISOString();
    const recentes = await env.DB.prepare('SELECT COUNT(*) AS n FROM pedidos WHERE ip_hash = ?1 AND criado_em > ?2').bind(ipHash, desde).first('n');
    if (recentes >= 5) return json({ ok: false, erro: 'muitos' }, 429);

    await env.DB.prepare(
      'INSERT INTO pedidos (criado_em, nome, empresa, whatsapp, email, servicos, mensagem, canal, ip_hash) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)',
    ).bind(new Date().toISOString(), p.nome, p.empresa, p.whatsapp, p.email, p.servicos, p.mensagem, p.canal, ipHash).run();
    return json({ ok: true }, 201);
  } catch (e) {
    return falha(e);
  }
}

export async function onRequestGet({ request, env }) {
  try {
    const negado = await exigirSenha(request, env);
    if (negado) return negado;
    await ensureTable(env);
    const { results } = await env.DB.prepare(
      'SELECT id, criado_em, nome, empresa, whatsapp, email, servicos, mensagem, canal, status FROM pedidos ORDER BY id DESC LIMIT 300',
    ).all();
    return json({ ok: true, pedidos: results });
  } catch (e) {
    return falha(e);
  }
}
