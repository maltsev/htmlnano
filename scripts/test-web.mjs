import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { lookup } from 'node:dns/promises';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { BlockList } from 'node:net';
import { get } from 'node:https';

const started = performance.now();
const run = promisify(execFile);
const worker = fileURLToPath(new URL('./check-page.mjs', import.meta.url));
const maxBytes = 5 * 1024 * 1024;

async function domains() {
    const dir = await mkdtemp(`${tmpdir()}/htmlnano-`);
    let sites;
    try {
        const archive = `${dir}/ranking.zip`;
        await run('curl', [
            '-q', '-fsSL', '--proto', '=https', '--max-time', '60', '--max-filesize', '20000000',
            '-o', archive, 'https://tranco-list.eu/top-1m.csv.zip'
        ]);
        const { stdout } = await run('unzip', ['-p', archive, 'top-1m.csv'], { maxBuffer: 40000000 });
        sites = stdout.split(/\r?\n/, 1000).map(line => line.split(',')[1]);
    } finally {
        await rm(dir, { recursive: true });
    }
    if (sites.length !== 1000 || sites.some(site => !/^[a-z0-9.-]+\.[a-z]+$/.test(site))) {
        throw new Error('Invalid Tranco list');
    }
    for (let i = sites.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [sites[i], sites[j]] = [sites[j], sites[i]];
    }
    return sites;
}

const blocked = new BlockList();
for (const subnet of [
    '0.0.0.0/8', '10.0.0.0/8', '100.64.0.0/10', '127.0.0.0/8', '169.254.0.0/16',
    '172.16.0.0/12', '192.0.0.0/24', '192.168.0.0/16', '198.18.0.0/15', '224.0.0.0/3'
]) {
    const [address, prefix] = subnet.split('/');
    blocked.addSubnet(address, Number(prefix));
}

async function download(site) {
    const signal = AbortSignal.timeout(10000);
    let url = new URL(`https://${site}/`);
    for (let redirects = 0; redirects <= 5; redirects++) {
        if (url.protocol !== 'https:' || url.port || url.username || url.password) throw new Error('Unsafe redirect');
        // Pin each hop to the checked address, including redirects from untrusted sites.
        const { address } = await lookup(url.hostname, { family: 4 });
        if (blocked.check(address)) throw new Error('Non-public address');
        const response = await new Promise((resolve, reject) => {
            get(url, {
                signal, agent: false, family: 4,
                lookup: (_host, _options, callback) => callback(null, address, 4),
                headers: { 'User-Agent': 'htmlnano smoke test (+https://github.com/maltsev/htmlnano)' }
            }, resolve).on('error', reject);
        });
        const { statusCode, headers } = response;
        if (statusCode >= 300 && statusCode < 400 && headers.location) {
            response.destroy();
            url = new URL(headers.location, url);
            continue;
        }
        if (statusCode !== 200 || !/^text\/html\b/i.test(headers['content-type'] ?? '')) {
            response.destroy();
            throw new Error(`HTTP ${statusCode} or non-HTML`);
        }
        const chunks = [];
        let size = 0;
        for await (const chunk of response) {
            size += chunk.length;
            if (size > maxBytes) throw new Error('Page too large');
            chunks.push(chunk);
        }
        const source = Buffer.concat(chunks).toString();
        if (!source.trim()) throw new Error('Empty response');
        return source;
    }
    throw new Error('Too many redirects');
}

let failures = 0;
async function check(label, source) {
    const result = run(process.execPath, ['--max-old-space-size=512', worker], {
        timeout: 30000, killSignal: 'SIGKILL'
    });
    result.child.stdin.on('error', () => {}); // A killed worker can close stdin early.
    result.child.stdin.end(source);
    try {
        const { stdout } = await result;
        if (!stdout.trim()) throw new Error('Missing worker result');
        console.log(`PASS ${label} ${stdout.trim().split(/\r|\n/).pop()}`);
    } catch (error) {
        failures++;
        const reason = error.stderr?.match(/^\w*Error: .+$/m)?.[0] ?? error.signal ?? error.code ?? error.message;
        console.error(`FAIL ${label} ${error.killed ? 'timeout' : reason}`);
    }
}

async function fetchPage(site) {
    try {
        return await download(site);
    } catch (error) {
        console.log(`SKIP ${site} ${error.message.split(/\r|\n/)[0].slice(0, 150)}`);
        return null;
    }
}

async function parallel(items, concurrency, callback) {
    const queue = items.values();
    async function consume() {
        for (const item of queue) await callback(item);
    }
    await Promise.all(Array.from({ length: concurrency }, consume));
}

function elapsed() {
    return `${((performance.now() - started) / 1000).toFixed(1)}s`;
}

await check('misnested tags', '<p><b>one<i>two</b>three</i>');
await check('truncated table', '<table><tr><td>one<td>two');

const sites = await domains();
const full = process.argv.includes('--full');
const target = full ? sites.length : 20;
let tested = 0;
await parallel(full ? sites : sites.slice(0, 60), 4, async (site) => {
    if (tested >= target) return;
    const source = await fetchPage(site);
    if (!source || tested >= target) return;
    tested++;
    await check(site, source);
});
console.log(`${tested} web pages tested, 2 malformed fixtures, ${failures} failures in ${elapsed()}`);
if (failures || !tested) process.exitCode = 1;
