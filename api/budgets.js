// Archivo central de presupuestos.
//   Datos y numeración  → Upstash Redis (variables KV_REST_API_URL / KV_REST_API_TOKEN o UPSTASH_REDIS_REST_*)
//   PDFs y fotos subidas → Vercel Blob   (variable BLOB_READ_WRITE_TOKEN, la crea Vercel al conectar el Blob)
//
//   GET  /api/budgets?action=next              → próximo número sugerido
//   GET  /api/budgets?action=list              → lista de presupuestos guardados (resumen)
//   GET  /api/budgets?action=get&id=…          → presupuesto completo
//   GET  /api/budgets?action=pdf&id=…          → descarga el PDF guardado
//   GET  /api/budgets?action=file&u=…&a=…      → sirve una foto subida
//   POST /api/budgets?action=save              → guarda/actualiza los datos (y asigna número)
//   POST /api/budgets?action=pdf               → guarda el PDF de un presupuesto
//   POST /api/budgets?action=setnext           → cambia el próximo número
//   POST /api/budgets?action=stats             → resumen del mes (pide RESUMEN_USER / RESUMEN_PASSWORD)
//   GET  /api/budgets?action=woods             → lista de maderas y precio por pie (calculadora)
//   POST /api/budgets?action=woods             → guarda la lista de maderas (pide RESUMEN_USER / RESUMEN_PASSWORD)
//   GET  /api/budgets?action=calcs             → cálculos guardados de la calculadora
//   POST /api/budgets?action=calcsave          → guarda/actualiza un cálculo
//   POST /api/budgets?action=calcdel           → borra un cálculo
//   POST /api/budgets?action=delete            → borra un presupuesto (datos, PDF y fotos subidas)
//   POST /api/budgets?action=crm               → seguimiento: estado, próximo contacto, contactos, WhatsApp, notas

const START = 1700;
const P = 'lf:pres:';
const KEY = { counter: P + 'counter', idx: P + 'idx', sum: P + 'sum', rec: id => P + 'b:' + id, woods: P + 'woods', calcs: P + 'calcs' };

// ---------- Configuración (busca las variables aunque tengan otro prefijo) ----------
function envFind(...patterns) {
  for (const p of patterns) {
    if (process.env[p]) return process.env[p];
    const k = Object.keys(process.env).find(k => k.endsWith('_' + p));
    if (k) return process.env[k];
  }
  return '';
}
const redisCfg = () => {
  const url = envFind('KV_REST_API_URL', 'UPSTASH_REDIS_REST_URL');
  const token = envFind('KV_REST_API_TOKEN', 'UPSTASH_REDIS_REST_TOKEN');
  return url && token ? { url: url.replace(/\/$/, ''), token } : null;
};
const blobToken = () => envFind('BLOB_READ_WRITE_TOKEN') || undefined;

// ---------- Redis (API REST de Upstash) ----------
async function redis(cmd) {
  const c = redisCfg();
  const r = await fetch(c.url, { method: 'POST', headers: { Authorization: `Bearer ${c.token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(cmd) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error) throw new Error('Base de datos: ' + (j.error || r.status));
  return j.result;
}
async function pipeline(cmds) {
  const c = redisCfg();
  const r = await fetch(c.url + '/pipeline', { method: 'POST', headers: { Authorization: `Bearer ${c.token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(cmds) });
  const j = await r.json().catch(() => null);
  if (!r.ok || !Array.isArray(j)) throw new Error('Base de datos: ' + r.status);
  const bad = j.find(x => x && x.error); if (bad) throw new Error('Base de datos: ' + bad.error);
  return j.map(x => x.result);
}

// ---------- Blob ----------
let blobLib = null;
const blob = () => (blobLib = blobLib || require('@vercel/blob'));
let storeAccess = null;   // 'private' si el almacenamiento lo permite; si no, 'public'
async function putFile(pathname, buffer, contentType) {
  const opts = a => ({ access: a, contentType, addRandomSuffix: true, token: blobToken() });
  const order = storeAccess ? [storeAccess] : ['private', 'public'];
  let last;
  for (const a of order) {
    try { const r = await blob().put(pathname, buffer, opts(a)); storeAccess = a; return { url: r.url, access: a }; }
    catch (e) { last = e; }
  }
  throw new Error('Archivos: ' + (last && last.message || 'no se pudo guardar'));
}
async function readFile(url, access) {
  const r = await blob().get(url, { access: access || 'private', token: blobToken() });
  if (!r || r.statusCode !== 200) return null;
  return { buffer: Buffer.from(await new Response(r.stream).arrayBuffer()), type: r.blob.contentType };
}
const isBlobUrl = u => { try { const h = new URL(u).hostname; return h.endsWith('.blob.vercel-storage.com'); } catch (_) { return false; } };

// ---------- Utilidades ----------
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const cleanId = s => String(s || '').replace(/[^a-z0-9]/gi, '').slice(0, 40);
const slug = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'presupuesto';
async function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') return JSON.parse(req.body || '{}');
  const chunks = []; for await (const c of req) chunks.push(c);
  return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
}
const summaryOf = r => {
  const b = r.budget || {}, c = b.crm || {}, contacts = c.contacts || [], last = contacts[contacts.length - 1], first = (b.items || [])[0];
  return {
    id: r.id, num: r.num, client: r.client, date: r.date, total: r.total, branch: r.branch, items: r.itemsCount,
    savedAt: r.savedAt, createdAt: r.createdAt, hasPdf: !!r.pdfUrl,
    phone: b.phone || '', status: c.status || 'enviado', nextContact: c.nextContact || '', owner: c.owner || '',
    lostReason: c.lostReason || '', stage: c.stage || '', delivery: c.delivery || '', soldAt: c.soldAt || '', lostAt: c.lostAt || '', contacts: contacts.length, followups: contacts.filter(x => x.kind === 'whatsapp').length, lastContact: last ? last.at : 0,
    firstItem: first ? String(first.desc || '').slice(0, 90) : '', notes: String(b.clientNotes || '').slice(0, 240),
  };
};

// ---------- Resumen mensual (privado) ----------
function safeEqual(a, b) {
  a = String(a || ''); b = String(b || '');
  let r = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) r |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return r === 0;
}
async function monthStats(month) {
  const flat = await redis(['HGETALL', KEY.sum]) || [];
  const all = [];
  for (let i = 0; i < flat.length; i += 2) { try { all.push(JSON.parse(flat[i + 1])); } catch (_) {} }
  const ym = ts => { if (!ts) return ''; const d = new Date(+ts - 3 * 3600e3); return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`; }; // hora de Argentina
  const sent = all.filter(x => ym(x.createdAt) === month);
  const sold = all.filter(x => x.status === 'vendido' && (x.soldAt ? String(x.soldAt).startsWith(month) : ym(x.savedAt) === month));
  const open = sent.filter(x => !x.status || x.status === 'enviado' || x.status === 'seguimiento');
  const lost = sent.filter(x => x.status === 'perdido');
  const reasons = {}; lost.forEach(x => { const k = x.lostReason || 'Sin motivo'; reasons[k] = (reasons[k] || 0) + 1; });
  const sellers = {};
  const row = n => (sellers[n] = sellers[n] || { name: n, sent: 0, sentSold: 0, sold: 0, amount: 0 });
  sent.forEach(x => { const r = row(x.owner || 'Sin asignar'); r.sent++; if (x.status === 'vendido') r.sentSold++; });
  sold.forEach(x => { const r = row(x.owner || 'Sin asignar'); r.sold++; r.amount += +x.total || 0; });
  return {
    month, sent: sent.length, sold: sold.length, soldAmount: sold.reduce((a, x) => a + (+x.total || 0), 0),
    cohortSold: sent.filter(x => x.status === 'vendido').length, open: open.length, lost: lost.length,
    reasons, sellers: Object.values(sellers),
  };
}

async function nextNumber() {
  const n = parseInt(await redis(['GET', KEY.counter]), 10);
  return isNaN(n) ? START : Math.max(START, n + 1);
}

// ---------- Handler ----------
module.exports = async (req, res) => {
  const q = req.query || {};
  const action = q.action || '';
  res.setHeader('Cache-Control', 'no-store');
  if (!redisCfg()) return res.status(503).json({ error: 'not_configured', message: 'Falta conectar la base de datos (Upstash Redis) al proyecto en Vercel.' });

  try {
    // ----- Lecturas -----
    if (req.method === 'GET') {
      if (action === 'next') return res.status(200).json({ next: await nextNumber() });

      if (action === 'list') {
        const ids = await redis(['ZREVRANGE', KEY.idx, '0', '1999']) || [];
        if (!ids.length) return res.status(200).json({ items: [] });
        const sums = await redis(['HMGET', KEY.sum, ...ids]) || [];
        return res.status(200).json({ items: sums.filter(Boolean).map(s => JSON.parse(s)) });
      }

      if (action === 'get') {
        const raw = await redis(['GET', KEY.rec(cleanId(q.id))]);
        if (!raw) return res.status(404).json({ error: 'No se encontró ese presupuesto.' });
        const r = JSON.parse(raw);
        return res.status(200).json({ id: r.id, num: r.num, budget: r.budget, hasPdf: !!r.pdfUrl });
      }

      if (action === 'pdf') {
        const raw = await redis(['GET', KEY.rec(cleanId(q.id))]);
        const r = raw && JSON.parse(raw);
        if (!r || !r.pdfUrl) return res.status(404).send('Este presupuesto no tiene PDF guardado.');
        const f = await readFile(r.pdfUrl, r.pdfAccess);
        if (!f) return res.status(404).send('No se encontró el PDF.');
        const name = `Presupuesto ${r.num || ''}${r.client ? ' - ' + r.client : ''}.pdf`.replace(/[\\/:*?"<>|]+/g, '');
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename="${slug(name)}.pdf"; filename*=UTF-8''${encodeURIComponent(name)}`);
        return res.status(200).send(f.buffer);
      }

      if (action === 'calcs') {
        const all = await redis(['HGETALL', KEY.calcs]) || [];
        const items = [];
        for (let i = 1; i < all.length; i += 2) { try { items.push(JSON.parse(all[i])); } catch (_) {} }
        items.sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0));
        return res.status(200).json({ items });
      }

      if (action === 'woods') {
        const raw = await redis(['GET', KEY.woods]);
        return res.status(200).json(raw ? JSON.parse(raw) : { woods: null });
      }

      if (action === 'file') {
        const u = String(q.u || '');
        if (!isBlobUrl(u)) return res.status(403).send('No permitido');
        const f = await readFile(u, q.a === 'public' ? 'public' : 'private');
        if (!f) return res.status(404).send('No encontrado');
        res.setHeader('Content-Type', f.type || 'image/jpeg');
        res.setHeader('Cache-Control', 'private, max-age=86400');
        return res.status(200).send(f.buffer);
      }
      return res.status(400).json({ error: 'Acción inválida.' });
    }

    // ----- Escrituras -----
    if (req.method === 'POST') {
      const body = await readBody(req);

      if (action === 'save') {
        const budget = body.budget || {};
        let id = cleanId(body.id);
        const prevRaw = id ? await redis(['GET', KEY.rec(id)]) : null;
        const prev = prevRaw ? JSON.parse(prevRaw) : null;
        if (!prev) id = id || newId();

        // Número: el servidor lo asigna para presupuestos nuevos con número sugerido
        let num = String(budget.num || '').trim();
        if (!prev && (body.autoNum || !num)) {
          await redis(['SET', KEY.counter, String(START - 1), 'NX']);
          num = String(await redis(['INCR', KEY.counter]));
        } else {
          const n = parseInt(num.replace(/\D/g, ''), 10), cur = parseInt(await redis(['GET', KEY.counter]), 10);
          if (!isNaN(n) && (isNaN(cur) || n > cur)) await redis(['SET', KEY.counter, String(n)]);
        }
        budget.num = num;

        // Fotos subidas desde la computadora → Vercel Blob
        for (const it of budget.items || []) {
          const up = it.photo && it.photo.upload;
          if (up && up.startsWith('data:image/')) {
            const m = up.match(/^data:(image\/[a-z]+);base64,(.+)$/);
            if (m) {
              const f = await putFile(`presupuestos/fotos/${id}-${cleanId(it.id)}.${m[1].split('/')[1]}`, Buffer.from(m[2], 'base64'), m[1]);
              it.photo.upload = `/api/budgets?action=file&a=${f.access}&u=${encodeURIComponent(f.url)}`;
            }
          }
        }
        delete budget.serverId; delete budget.autoNum;
        const pc = prev && prev.budget && prev.budget.crm;
        if (pc && (!budget.crm || (+pc.updatedAt || 0) > (+budget.crm.updatedAt || 0))) budget.crm = pc;

        const now = Date.now();
        const rec = {
          id, num, budget,
          client: String(budget.client || '').slice(0, 120), date: budget.date || '', branch: budget.branch || 0,
          total: +body.total || 0, itemsCount: (budget.items || []).length,
          createdAt: prev ? prev.createdAt : now, savedAt: now,
          pdfUrl: prev ? prev.pdfUrl : '', pdfAccess: prev ? prev.pdfAccess : '',
        };
        await pipeline([
          ['SET', KEY.rec(id), JSON.stringify(rec)],
          ['HSET', KEY.sum, id, JSON.stringify(summaryOf(rec))],
          ['ZADD', KEY.idx, String(now), id],
        ]);
        return res.status(200).json({ id, num, budget });
      }

      if (action === 'pdf') {
        const id = cleanId(body.id);
        const raw = await redis(['GET', KEY.rec(id)]);
        if (!raw) return res.status(404).json({ error: 'Primero hay que guardar el presupuesto.' });
        const pdf = String(body.pdf || '');
        if (!pdf) return res.status(400).json({ error: 'Falta el PDF.' });
        const rec = JSON.parse(raw);
        const old = rec.pdfUrl, oldAccess = rec.pdfAccess;
        const f = await putFile(`presupuestos/pdf/${slug(rec.num + '-' + rec.client)}.pdf`, Buffer.from(pdf, 'base64'), 'application/pdf');
        rec.pdfUrl = f.url; rec.pdfAccess = f.access;
        await pipeline([
          ['SET', KEY.rec(id), JSON.stringify(rec)],
          ['HSET', KEY.sum, id, JSON.stringify(summaryOf(rec))],
        ]);
        if (old && old !== f.url) { try { await blob().del(old, { token: blobToken() }); } catch (_) { /* queda la versión vieja */ } }
        return res.status(200).json({ ok: true, access: oldAccess || f.access });
      }

      if (action === 'crm') {
        const id = cleanId(body.id);
        const raw = await redis(['GET', KEY.rec(id)]);
        if (!raw) return res.status(404).json({ error: 'No se encontró ese presupuesto.' });
        const rec = JSON.parse(raw), b = rec.budget = rec.budget || {};
        const c = b.crm = b.crm || { status: 'enviado', contacts: [] };
        const patch = body.patch || {};
        for (const k of ['status', 'nextContact', 'owner', 'lostReason', 'stage', 'delivery', 'soldAt', 'lostAt']) if (k in patch) c[k] = String(patch[k] ?? '').slice(0, 80);
        if (body.contact) {
          c.contacts = c.contacts || [];
          c.contacts.push({ at: Date.now(), by: String(body.contact.by || '').slice(0, 40), kind: String(body.contact.kind || 'nota').slice(0, 20), note: String(body.contact.note || '').slice(0, 600) });
          if (c.contacts.length > 100) c.contacts = c.contacts.slice(-100);
        }
        if ('phone' in body) b.phone = String(body.phone || '').slice(0, 40);
        if ('clientNotes' in body) b.clientNotes = String(body.clientNotes || '').slice(0, 2000);
        c.updatedAt = Date.now();
        await pipeline([
          ['SET', KEY.rec(id), JSON.stringify(rec)],
          ['HSET', KEY.sum, id, JSON.stringify(summaryOf(rec))],
        ]);
        return res.status(200).json({ summary: summaryOf(rec), crm: c, phone: b.phone || '', clientNotes: b.clientNotes || '' });
      }

      if (action === 'stats') {
        const user = process.env.RESUMEN_USER || 'admin', pass = process.env.RESUMEN_PASSWORD;
        if (!pass) return res.status(503).json({ error: 'Falta configurar RESUMEN_PASSWORD en Vercel (Environment Variables).' });
        if (!safeEqual(body.user, user) || !safeEqual(body.password, pass)) {
          await new Promise(r => setTimeout(r, 900));   // frena intentos al azar
          return res.status(401).json({ error: 'Usuario o contraseña incorrectos.' });
        }
        const month = /^\d{4}-\d{2}$/.test(body.month || '') ? body.month : new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 7);
        return res.status(200).json(await monthStats(month));
      }

      if (action === 'woods') {
        const user = process.env.RESUMEN_USER || 'admin', pass = process.env.RESUMEN_PASSWORD;
        if (!pass) return res.status(503).json({ error: 'Falta configurar RESUMEN_PASSWORD en Vercel (Environment Variables).' });
        if (!safeEqual(body.user, user) || !safeEqual(body.password, pass)) {
          await new Promise(r => setTimeout(r, 900));
          return res.status(401).json({ error: 'Usuario o contraseña incorrectos.' });
        }
        const num = v => { const n = Number(v); return isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : null; };
        const woods = (Array.isArray(body.woods) ? body.woods : []).slice(0, 80).map(w => ({
          name: String(w.name || '').trim().slice(0, 60),
          price: num(w.price) || 0,
          usd: w.usd === true,
          priceUsd: num(w.priceUsd),
          priceM: num(w.priceM),
          date: /^\d{4}-\d{2}-\d{2}$/.test(w.date || '') ? w.date : '',
        })).filter(w => w.name);
        if (!woods.length) return res.status(400).json({ error: 'La lista de maderas está vacía.' });
        const d = body.dolar || {};
        const data = { woods, dolar: { rate: num(d.rate), date: /^\d{4}-\d{2}-\d{2}$/.test(d.date || '') ? d.date : '' }, updatedAt: Date.now() };
        await redis(['SET', KEY.woods, JSON.stringify(data)]);
        return res.status(200).json(data);
      }

      if (action === 'delete') {
        const id = cleanId(body.id);
        if (!id) return res.status(400).json({ error: 'Falta el presupuesto.' });
        const raw = await redis(['GET', KEY.rec(id)]);
        if (raw) {
          const r = JSON.parse(raw);
          const files = [r.pdfUrl, ...((r.budget && r.budget.items) || []).map(it => it.photo && it.photo.upload)]
            .filter(u => u && /blob\.vercel-storage\.com|\/api\/budgets\?action=file/.test(u))
            .map(u => { const m = String(u).match(/[?&]u=([^&]+)/); return m ? decodeURIComponent(m[1]) : u; });
          for (const u of files) { try { await blob().del(u, { token: blobToken() }); } catch (_) { /* si no se puede borrar el archivo, sigue */ } }
        }
        await pipeline([['DEL', KEY.rec(id)], ['HDEL', KEY.sum, id], ['ZREM', KEY.idx, id]]);
        return res.status(200).json({ ok: true });
      }

      if (action === 'calcsave') {
        const c = body.calc || {};
        const id = cleanId(c.id) || ('c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6));
        const str = JSON.stringify({ ...c, id, savedAt: Date.now() });
        if (str.length > 200000) return res.status(413).json({ error: 'El cálculo es demasiado grande.' });
        await redis(['HSET', KEY.calcs, id, str]);
        return res.status(200).json({ calc: JSON.parse(str) });
      }

      if (action === 'calcdel') {
        const id = cleanId(body.id);
        if (!id) return res.status(400).json({ error: 'Falta el cálculo.' });
        await redis(['HDEL', KEY.calcs, id]);
        return res.status(200).json({ ok: true });
      }

      if (action === 'setnext') {
        const n = parseInt(body.next, 10);
        if (isNaN(n) || n < 1) return res.status(400).json({ error: 'Número inválido.' });
        await redis(['SET', KEY.counter, String(n - 1)]);
        return res.status(200).json({ next: n });
      }
      return res.status(400).json({ error: 'Acción inválida.' });
    }

    return res.status(405).json({ error: 'Método no permitido.' });
  } catch (e) {
    return res.status(500).json({ error: e.message || 'Error del servidor.' });
  }
};
