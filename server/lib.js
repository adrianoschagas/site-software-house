// Peças comuns do backend de pedidos (Cloudflare Pages Functions + banco D1).

export const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
});

// A tabela é criada sozinha na primeira chamada, então não há passo de migração pra rodar.
let ready = null;
export function ensureTable(env) {
  if (!env.DB) throw new Error('sem-banco');
  ready ??= env.DB.prepare(`CREATE TABLE IF NOT EXISTS pedidos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    criado_em TEXT NOT NULL,
    nome TEXT NOT NULL,
    empresa TEXT,
    whatsapp TEXT NOT NULL,
    email TEXT,
    servicos TEXT,
    mensagem TEXT NOT NULL,
    canal TEXT,
    status TEXT NOT NULL DEFAULT 'novo',
    ip_hash TEXT
  )`).run().catch((e) => { ready = null; throw e; });
  return ready;
}

export async function sha(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

// Confere a senha do painel. Compara os hashes em tempo constante, pra não vazar nada pelo tempo de resposta.
// Devolve null se a senha ainda não foi configurada no servidor.
export async function autorizado(request, env) {
  if (!env.PAINEL_SENHA) return null;
  const got = (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  const [a, b] = await Promise.all([sha(got), sha(env.PAINEL_SENHA)]);
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

// Resposta padrão pra quem não passou na senha (com um pequeno atraso contra tentativa em massa).
export async function exigirSenha(request, env) {
  const ok = await autorizado(request, env);
  if (ok === null) return json({ ok: false, erro: 'painel-sem-senha' }, 503);
  if (!ok) { await new Promise((r) => setTimeout(r, 400)); return json({ ok: false, erro: 'senha' }, 401); }
  return null;
}

export const falha = (e) => (e && e.message === 'sem-banco'
  ? json({ ok: false, erro: 'sem-banco' }, 503)
  : json({ ok: false, erro: 'interno' }, 500));
