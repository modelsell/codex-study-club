// Node 24.22.3 · 只用标准库。先在空目录内 prepare，再 run。请先审阅代码。
// prepare 只取下面固定提交的源码；run 只向本机随机端口发请求。
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { stripTypeScriptTypes } from 'node:module';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { compileFunction } from 'node:vm';

const pins = {
  390: ['1980caaf618f22ef17889b11958a19c706743403', 'bb7df5703a8044794f6136e9febd31cd4e3dcd8f251ebc51074f18f6dc75a8bc', '1fdcc71d1137901efb6107f1b33765a8e54891724b16e1f9dcc29e1961965def'],
  391: ['ca21b1441a6acaa9dd812e0dbdd6c5ee0053528a', 'ca8578fb138ecb780b8f570d8828a544a297ac572aa5aef255cb500013def96c', '1fdcc71d1137901efb6107f1b33765a8e54891724b16e1f9dcc29e1961965def'],
  412: ['c8764adb7c59c17119831a43d8763ef3526394de', '7dbec3ed318b0c801672435e6a536c126dfc3633d0add8d5e323cca5ff7f9b53', '9ee3c0aacba1e9c935f82f01f1b0e3c420944d73b03ff694b62d5bd8eebb1a6f'],
};
const files = ['app/lib/gmail-sync-store.ts', 'lib/integration-http.ts'];
const sha = b => createHash('sha256').update(b).digest('hex');
const read = name => JSON.parse(readFileSync(name, 'utf8'));
const save = (name, value) => writeFileSync(name, JSON.stringify(value, null, 2) + '\n');
const start = Date.UTC(2026, 0, 1);
const time = i => new Date(start + 60000 * i).toISOString();
const draft = id => '跟进 ' + id + '\n已收到资料 ' + id + '，请人工核对。\n';

async function prepare() {
  for (const [rev, ...hashes] of Object.values(pins)) {
    const dir = join('source', rev);
    mkdirSync(dir, { recursive: true });
    for (const [i, file] of files.entries()) {
      const target = join(dir, basename(file));
      if (!existsSync(target)) {
        const url = 'https://raw.githubusercontent.com/moldovancsaba/salesleadgenerator/' + rev + '/' + file;
        const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(45000) });
        assert.equal(response.status, 200, file);
        const data = Buffer.from(await response.arrayBuffer());
        assert.equal(sha(data), hashes[i], '源码摘要不符，停止');
        writeFileSync(target, data, { flag: 'wx' });
      }
      assert.equal(sha(readFileSync(target)), hashes[i], target);
    }
  }
  console.log('六份源码已核对。审阅后可断开外网运行 run。');
}

// 只载入经逐字节核对的源码段，不装上游应用。compileFunction 不是安全沙箱。
// 保留原始轮询、列表、详情和重试逻辑。身份、联系人、数据库等依赖由本地替身提供。
function load(version, transport, guard) {
  const [rev, ...hashes] = pins[version];
  const [store, http] = files.map((file, i) => {
    const data = readFileSync(join('source', rev, basename(file)));
    assert.equal(sha(data), hashes[i], '源码摘要不符，停止');
    return data.toString('utf8');
  });
  function compile(source, bindings, result) {
    const js = stripTypeScriptTypes(source.replace(/^export /gm, ''));
    return compileFunction('"use strict";\n' + js + '\nreturn ' + result, Object.keys(bindings))(...Object.values(bindings));
  }
  const retry = compile(http, { fetch: transport }, 'fetchWithRetry');
  // 仅 guard 组在原重试结束后，拒绝继续消费未读完的列表。
  async function checked(url, init) {
    const res = await retry(url, init);
    if (!res.ok && new URL(url).pathname.endsWith('/messages')) throw new Error('STOP_LIST');
    return res;
  }
  const from = store.indexOf('export const GMAIL_SYNC_CURSORS_COLLECTION');
  const to = store.indexOf('async function collectKnownBrandEmails(');
  assert.ok(from >= 0 && to > from);
  return compile(store.slice(from, to), {
    fetchWithRetry: guard ? checked : retry,
    getValidCredential: async () => 'fixture',
    ensureActivityLogIndexes: async () => {},
    ACTIVITY_LOG_COLLECTION: 'rows',
    normalizeEmail: s => s.toLowerCase(),
    isInternalOrSystemEmail: s => s.endsWith('@team.invalid'),
    participantsIntersectKnownEmails: (addresses, known) => addresses.some(s => known.has(s)),
    resolveGmailDirection: () => 'inbound',
    resolveCounterpartyEmail: () => null,
    buildFallbackHash: x => sha(x.subject),
    truncateBody: x => x,
  }, 'pollSingleGmailConnection');
}

function storage(dir, rows, cursor) {
  const tables = {
    gmailSyncCursors: {
      createIndex: async () => {},
      findOne: async () => ({ ...cursor }),
      async updateOne(filter, update) {
        assert.equal(filter.connectionId, 'fixture');
        Object.assign(cursor, update.$set);
        save(join(dir, 'cursor.json'), cursor);
      },
    },
    rows: {
      async findOne(q) {
        return rows.find(r => q.externalId ? r.externalId === q.externalId : r.fallbackHash === q.fallbackHash);
      },
      async insertOne(row) {
        assert.equal(row.bodyExcerpt, '资料 ' + row.gmailMessageId);
        rows.push(row);
        return { insertedId: rows.length };
      },
    },
  };
  return { collection: name => tables[name] };
}

// 固定输入，每条相隔一分钟。模拟 after 的严格大于和新到旧顺序，不模拟动态邮箱。
async function round(dir, index) {
  const { version, fault, messages } = read(join(dir, 'inventory.json'));
  const cursor = read(join(dir, 'cursor.json'));
  const rows = read(join(dir, 'rows.json'));
  const before = rows.length;
  const trace = { index, from: cursor.lastSyncedAt, pages: [], inspected: [], bodies: [] };
  const first = index === 1;
  const server = createServer((req, res) => {
    const { pathname, searchParams: q } = new URL(req.url, 'http://localhost');
    assert.ok(!req.headers.authorization && req.method === 'GET');
    function reply(body, status = 200) {
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(body));
    }
    if (pathname.endsWith('/messages')) {
      const since = Number(/^after:(\d+)/.exec(q.get('q'))[1]) * 1000;
      const size = Number(q.get('maxResults'));
      assert.equal(size, version === 390 ? 50 : 250);
      assert.equal(since, Date.parse(trace.from));
      const offset = Number(q.get('pageToken') || 0);
      const entry = { offset, size, status: 200, ids: [] };
      trace.pages.push(entry);
      if (first && ((offset === 250 && ['http', 'guard'].includes(fault)) || (!offset && fault === 'first-http'))) {
        entry.status = 503;
        return reply({}, 503);
      }
      const candidates = messages.filter(m => Date.parse(m.at) > since).reverse();
      entry.ids = candidates.slice(offset, offset + size).map(m => m.id);
      if (offset + size < candidates.length) entry.next = String(offset + size);
      return reply({ messages: entry.ids.map(id => ({ id })), nextPageToken: entry.next });
    }
    const id = basename(pathname);
    const msg = messages.find(m => m.id === id);
    assert.ok(msg);
    if (q.get('format') === 'metadata') {
      trace.inspected.push(id);
      if (first && fault === 'no-headers') return reply({ id, payload: {} });
      const from = msg.internal ? 'desk@team.invalid' : 'author@example.invalid';
      const headers = { From: from, To: 'review@team.invalid', Subject: id, Date: new Date(msg.at).toUTCString() };
      return reply({ id, payload: { headers: Object.entries(headers).map(([name, value]) => ({ name, value })) } });
    }
    assert.equal(q.get('format'), 'full');
    trace.bodies.push(id);
    reply({ id, payload: { mimeType: 'text/plain', body: { data: Buffer.from('资料 ' + id).toString('base64url') } } });
  });
  await new Promise((resolve, reject) => server.once('error', reject).listen(0, '127.0.0.1', resolve));
  const origin = 'http://127.0.0.1:' + server.address().port;
  async function transport(url, init) {
    const u = new URL(url);
    assert.equal(u.origin, 'https://gmail.googleapis.com');
    assert.ok(u.pathname.startsWith('/gmail/v1/users/me/messages'));
    if (first && fault === 'throw' && u.searchParams.get('pageToken') === '250') {
      trace.pages.push({ offset: 250, status: 'throw', ids: [] });
      throw new Error('INJECTED');
    }
    // 只转发路径与超时信号，绝不转发身份信息或跟随重定向。
    return fetch(origin + u.pathname + u.search, { signal: init.signal, redirect: 'error' });
  }
  try {
    const poll = load(version, transport, fault === 'guard');
    const account = { id: 'fixture', userEmail: 'review@team.invalid', brand: 'demo' };
    trace.result = await poll(storage(dir, rows, cursor), account, 'demo', 'demo', {}, new Set(['author@example.invalid']));
  } catch (err) {
    if (!['INJECTED', 'STOP_LIST'].includes(err.message)) throw err;
    trace.result = { failure: err.message };
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
  save(join(dir, 'rows.json'), rows);
  trace.cursor = read(join(dir, 'cursor.json'));
  trace.added = rows.length - before;
  assert.equal(trace.added, trace.result.ingested ?? 0);
  // 这是实验另加的下游。仅为新登记生成本地预览，绝不写邮箱或发信。
  for (const row of read(join(dir, 'rows.json')).slice(before)) {
    const id = row.gmailMessageId;
    if (fault === 'no-draft' && id === 'm1') continue;
    writeFileSync(join(dir, 'drafts', id + '.txt'), '跟进 ' + row.subject + '\n已收到' + row.bodyExcerpt + '，请人工核对。\n', { flag: 'wx' });
  }
  save(join(dir, 'round-' + index + '.json'), trace);
}

// 版本尾号、总数、首轮条件、各轮预期新增、最终缺失的应有草稿。
const cases = [
  [390, 50, 'ok', [50, 0], []],
  [390, 51, 'ok', [50, 0], ['m1']],
  [390, 51, 'internal-page', [0, 0], []],
  [391, 150, 'ok', [150, 0], []],
  [391, 151, 'ok', [150, 1], []],
  [391, 250, 'ok', [150, 100], []],
  [391, 251, 'ok', [150, 101], []],
  [391, 251, 'http', [250, 0], ['m1']],
  [412, 251, 'ok', [150, 101], []],
  [412, 251, 'http', [250, 0], ['m1']],
  [412, 251, 'throw', [0, 150, 101], []],
  [412, 251, 'guard', [0, 150, 101], []],
  [412, 251, 'first-http', [0, 150, 101], []],
  [412, 2, 'no-headers', [0, 2], []],
  [412, 2, 'internal', [0, 0], []],
  [412, 2, 'no-draft', [2, 0], ['m1']],
  [412, 2501, 'ok', [150, 150], ['m1']], // 只跑两轮，另有 2200 封仍在游标后
];

function audit(dir, count) {
  const { messages } = read(join(dir, 'inventory.json'));
  const traces = Array.from({ length: count }, (_, i) => read(join(dir, 'round-' + (i + 1) + '.json')));
  const rows = read(join(dir, 'rows.json'));
  const recorded = new Set(rows.map(r => r.gmailMessageId));
  assert.equal(recorded.size, rows.length);
  const receipts = new Map();
  for (const file of readdirSync(join(dir, 'drafts'))) {
    const id = basename(file, '.txt');
    const data = readFileSync(join(dir, 'drafts', file));
    assert.ok(recorded.has(id));
    assert.equal(data.toString(), draft(id));
    receipts.set(id, sha(data));
  }
  const boundary = read(join(dir, 'cursor.json')).lastSyncedAt;
  const csv = ['id,expected,listed,inspected,recorded,draft_sha256,verdict'];
  const missed = [], pending = [];
  for (const { id, internal, at } of messages) {
    const listed = traces.some(t => t.pages.some(page => page.ids.includes(id)));
    const inspected = traces.some(t => t.inspected.includes(id));
    let verdict;
    // pending 只表示时间在游标之后，不保证下轮一定会取到。
    if (internal) {
      assert.ok(!recorded.has(id));
      verdict = 'excluded';
    } else if (receipts.has(id)) verdict = 'verified';
    else if (recorded.has(id)) verdict = 'draft_missing';
    else if (at > boundary) verdict = 'pending';
    else verdict = 'behind_cursor';
    if (verdict === 'pending') pending.push(id);
    if (['draft_missing', 'behind_cursor'].includes(verdict)) missed.push(id);
    csv.push([id, !internal, listed, inspected, recorded.has(id), receipts.get(id) ?? '', verdict].join(','));
  }
  writeFileSync(join(dir, 'coverage.csv'), csv.join('\n') + '\n');
  return { added: traces.map(t => t.added), missed, pending: pending.length, drafts: receipts.size };
}

function run() {
  const root = mkdtempSync('mail-run-');
  const results = {};
  console.log(root);
  for (const [version, n, fault, added, missing] of cases) {
    const name = [version, n, fault].join('-');
    const dir = join(root, name);
    mkdirSync(join(dir, 'drafts'), { recursive: true });
    const messages = Array.from({ length: n }, (_, i) => ({
      id: 'm' + (i + 1), at: time(i + 1),
      internal: fault === 'internal' || (fault === 'internal-page' && i > 0),
    }));
    save(join(dir, 'inventory.json'), { version, fault, messages });
    save(join(dir, 'cursor.json'), { lastSyncedAt: time(0) });
    save(join(dir, 'rows.json'), []);
    for (let i = 1; i <= added.length; i++) {
      const child = spawnSync(process.execPath, [fileURLToPath(import.meta.url), 'round', dir, String(i)], {
        encoding: 'utf8', timeout: 90000, env: { NODE_USE_ENV_PROXY: '0' },
      });
      assert.equal(child.status, 0, child.error?.message || child.stderr);
      const t = read(join(dir, 'round-' + i + '.json'));
      assert.equal(t.added, added[i - 1], name);
      if (i > 1) assert.equal(t.from, read(join(dir, 'round-' + (i - 1) + '.json')).cursor.lastSyncedAt);
    }
    const first = read(join(dir, 'round-1.json'));
    if (['http', 'guard', 'throw'].includes(fault)) {
      const status = fault === 'throw' ? 'throw' : 503;
      assert.deepEqual(first.pages.map(p => p.status), [200, status, status, status]);
      assert.ok(first.pages.slice(1).every(p => p.offset === 250));
      if (fault === 'http') {
        assert.ok(first.cursor.lastSuccessAt && !first.cursor.lastError);
        assert.equal(first.inspected[0], 'm251');
        assert.equal(first.cursor.lastSyncedAt, time(251));
      } else {
        assert.equal(first.result.failure, fault === 'throw' ? 'INJECTED' : 'STOP_LIST');
        assert.equal(first.cursor.lastSyncedAt, time(0));
        assert.ok(!first.cursor.lastSuccessAt);
      }
    }
    if (fault === 'first-http') {
      assert.deepEqual(first.pages.map(p => p.status), [503, 503, 503]);
      assert.equal(first.result.failure, 'gmail_list_failed');
      assert.ok(!first.cursor.lastSuccessAt);
    }
    if (fault === 'internal' || fault === 'no-headers') {
      assert.equal(first.result.skipped, 2);
      assert.equal(first.cursor.lastSyncedAt, time(fault === 'internal' ? 2 : 0));
    }
    if (fault === 'internal-page') {
      assert.equal(first.result.skipped, 50);
      assert.equal(first.cursor.lastSyncedAt, time(0));
    }
    if (n === 2501) {
      assert.deepEqual(first.pages.map(p => p.status), Array(10).fill(200));
      assert.equal(first.pages.at(-1).next, '2500');
      const second = read(join(dir, 'round-2.json'));
      assert.equal(second.inspected[0], 'm152');
      assert.equal(second.cursor.lastSyncedAt, time(301));
    }
    if (fault === 'ok' && version !== 390) {
      assert.equal(first.pages.length, Math.min(10, Math.ceil(n / 250)));
      assert.equal(first.inspected[0], n === 2501 ? 'm2' : 'm1');
      assert.equal(first.cursor.lastSyncedAt, time(n === 2501 ? 151 : 150));
    }
    if (fault === 'http') {
      const second = read(join(dir, 'round-2.json'));
      assert.deepEqual(second.pages.map(p => p.ids), [[]]);
    }
    const result = audit(dir, added.length);
    assert.deepEqual(result.missed, missing, name);
    assert.equal(result.pending, n === 2501 ? 2200 : fault === 'internal-page' ? 1 : 0);
    assert.equal(result.drafts + result.pending + missing.length, messages.filter(m => !m.internal).length);
    results[name] = result;
    console.log(name, JSON.stringify(result));
  }
  save(join(root, 'summary.json'), results);
  console.log('通过 ' + cases.length + ' 组对照。缺件是预期反例，请查各组 coverage.csv。');
}
const [, , action, dir, index] = process.argv;
if (action === 'prepare') await prepare();
else if (action === 'run') {
  const missing = Object.values(pins).flatMap(([rev]) =>
    files.map(file => join('source', rev, basename(file))).filter(file => !existsSync(file)));
  if (missing.length) {
    console.error('缺少固定源码，请在同一目录先运行 node mail-page-replay.mjs prepare');
    process.exitCode = 2;
  } else run();
}
else if (action === 'round' && /^mail-run-[a-zA-Z0-9]{6}[/\\]\d+-\d+-[a-z-]+$/.test(dir) && /^[123]$/.test(index)) {
  await round(dir, Number(index));
} else {
  console.error('请用 node mail-page-replay.mjs prepare 或 node mail-page-replay.mjs run');
  process.exitCode = 2;
}
