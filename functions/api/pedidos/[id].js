// PATCH  /api/pedidos/:id → marca como "atendido" ou volta pra "novo"
// DELETE /api/pedidos/:id → apaga o pedido (e os dados da pessoa) de vez
// As duas exigem a senha do painel.
import { json, ensureTable, exigirSenha, falha } from '../../../server/lib.js';

const idOf = (params) => { const n = Number(params.id); return Number.isInteger(n) && n > 0 ? n : null; };

export async function onRequestPatch({ request, env, params }) {
  try {
    const negado = await exigirSenha(request, env);
    if (negado) return negado;
    const id = idOf(params);
    const body = await request.json().catch(() => ({}));
    if (!id || !['novo', 'atendido'].includes(body.status)) return json({ ok: false, erro: 'campos' }, 422);
    await ensureTable(env);
    const r = await env.DB.prepare('UPDATE pedidos SET status = ?1 WHERE id = ?2').bind(body.status, id).run();
    return r.meta.changes ? json({ ok: true }) : json({ ok: false, erro: 'nao-achei' }, 404);
  } catch (e) {
    return falha(e);
  }
}

export async function onRequestDelete({ request, env, params }) {
  try {
    const negado = await exigirSenha(request, env);
    if (negado) return negado;
    const id = idOf(params);
    if (!id) return json({ ok: false, erro: 'campos' }, 422);
    await ensureTable(env);
    const r = await env.DB.prepare('DELETE FROM pedidos WHERE id = ?1').bind(id).run();
    return r.meta.changes ? json({ ok: true }) : json({ ok: false, erro: 'nao-achei' }, 404);
  } catch (e) {
    return falha(e);
  }
}
