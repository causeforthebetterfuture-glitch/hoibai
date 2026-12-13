const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

loadEnvFile(path.join(__dirname, '.env'));

const { buildSystemPrompt } = require('./docs/prompts');

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '0.0.0.0';
const FREE_API_URL = 'https://text.pollinations.ai/openai';
const AI_API_URL = process.env.AI_API_URL || FREE_API_URL;
const AI_API_KEY = process.env.AI_API_KEY || '';
const AI_MODEL = process.env.AI_MODEL || 'openai-fast';
const FREE_TIER = AI_API_URL === FREE_API_URL && !AI_API_KEY;
const VISION = process.env.AI_VISION ? /^(1|true|yes|on)$/i.test(process.env.AI_VISION) : !FREE_TIER;

const PUBLIC_DIR = path.join(__dirname, 'docs');
const MAX_BODY_BYTES = 12 * 1024 * 1024;
const MAX_HISTORY = 24;
const MAX_TEXT_CHARS = 20000;
const MAX_IMAGES = 2;
const MAX_IMAGE_CHARS = 5 * 1024 * 1024;
const CONNECT_TIMEOUT_MS = 90000;
const IMAGE_PATTERN = /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  for (const line of fs.readFileSync(filePath, 'utf8').split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (!match || process.env[match[1]] !== undefined) continue;
    process.env[match[1]] = match[2].replace(/^(['"])(.*)\1$/, '$2');
  }
}

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function sendError(res, status, code, message, extra = {}) {
  sendJson(res, status, { error: { code, message, ...extra } });
}

function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    let overflow = false;
    req.on('data', (chunk) => {
      if (overflow) return;
      size += chunk.length;
      if (size > limit) {
        overflow = true;
        chunks.length = 0;
        reject(Object.assign(new Error('too large'), { status: 413 }));
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (!overflow) resolve(Buffer.concat(chunks).toString('utf8'));
    });
    req.on('error', reject);
  });
}

function buildMessages(body) {
  if (!body || !Array.isArray(body.messages)) return null;

  const cleaned = [];
  for (const message of body.messages.slice(-MAX_HISTORY)) {
    if (!message || (message.role !== 'user' && message.role !== 'assistant')) continue;
    const text = typeof message.content === 'string' ? message.content.slice(0, MAX_TEXT_CHARS) : '';
    const image =
      VISION &&
      message.role === 'user' &&
      typeof message.image === 'string' &&
      message.image.length <= MAX_IMAGE_CHARS &&
      IMAGE_PATTERN.test(message.image)
        ? message.image
        : null;
    if (!text.trim() && !image) continue;
    cleaned.push({ role: message.role, text, image });
  }

  while (cleaned.length && cleaned[0].role !== 'user') cleaned.shift();
  if (!cleaned.length || cleaned[cleaned.length - 1].role !== 'user') return null;

  let imagesLeft = MAX_IMAGES;
  for (let index = cleaned.length - 1; index >= 0; index -= 1) {
    const message = cleaned[index];
    if (!message.image) continue;
    if (imagesLeft > 0) {
      imagesLeft -= 1;
    } else {
      message.image = null;
      message.text = `${message.text}\n[Học sinh đã gửi kèm một ảnh ở lượt này, ảnh không còn được đính kèm.]`.trim();
    }
  }

  const system = buildSystemPrompt({
    subject: String(body.subject || 'auto'),
    grade: String(body.grade || 'auto'),
    mode: String(body.mode || 'giai'),
  });

  return [
    { role: 'system', content: system },
    ...cleaned.map((message) => {
      if (!message.image) return { role: message.role, content: message.text };
      return {
        role: message.role,
        content: [
          { type: 'text', text: message.text.trim() || 'Đây là ảnh đề bài của mình.' },
          { type: 'image_url', image_url: { url: message.image } },
        ],
      };
    }),
  ];
}

function parseRetryAfter(upstream, detail) {
  const header = Number(upstream.headers.get('retry-after'));
  if (Number.isFinite(header) && header > 0) return Math.min(Math.ceil(header), 300);
  const match = detail.match(/(?:retry|try again)\s+(?:after|in)\s+(\d+(?:\.\d+)?)\s*(ms|s)?/i);
  if (!match) return null;
  const seconds = match[2] === 'ms' ? Number(match[1]) / 1000 : Number(match[1]);
  return Math.min(Math.max(Math.ceil(seconds), 1), 300);
}

async function sendUpstreamError(res, upstream, hasImage) {
  const raw = await upstream.text().catch(() => '');
  let detail = raw;
  try {
    const parsed = JSON.parse(raw);
    detail = parsed?.error?.message || parsed?.message || (typeof parsed?.error === 'string' ? parsed.error : raw);
  } catch {}
  detail = String(detail).slice(0, 500);
  console.error(`[AI] HTTP ${upstream.status}: ${detail}`);

  const retryAfter = parseRetryAfter(upstream, detail);
  if (upstream.status === 429 || (upstream.status === 402 && retryAfter)) {
    return sendError(res, 429, 'rate_limited', 'AI đang giới hạn tốc độ trả lời.', {
      retryAfter: retryAfter || 20,
      freeTier: FREE_TIER,
    });
  }
  if (upstream.status === 401 || upstream.status === 403) {
    return sendError(res, 502, 'auth', 'Server chưa kết nối được với dịch vụ AI: API key bị thiếu hoặc không hợp lệ. Kiểm tra AI_API_KEY trong file .env.');
  }
  if (upstream.status === 402) {
    return sendError(res, 502, 'quota', 'Tài khoản AI của trang này đã hết hạn mức. Kiểm tra lại gói dịch vụ của API key.');
  }
  if (upstream.status === 404) {
    return sendError(res, 502, 'config', 'Không tìm thấy model hoặc địa chỉ API. Kiểm tra AI_API_URL và AI_MODEL trong file .env.');
  }
  if (hasImage && upstream.status >= 400 && upstream.status < 500) {
    return sendError(res, 502, 'image', 'AI không đọc được ảnh này. Bạn thử gõ lại đề bằng chữ nhé.');
  }
  return sendError(res, 502, 'upstream', `Dịch vụ AI đang gặp sự cố (mã ${upstream.status}). Bạn thử gửi lại sau ít phút nhé.`);
}

async function handleChat(req, res) {
  let body;
  try {
    body = JSON.parse(await readBody(req, MAX_BODY_BYTES));
  } catch (error) {
    if (error.status === 413) return sendError(res, 413, 'too_large', 'Nội dung gửi lên quá lớn. Thử dùng ảnh nhỏ hơn.');
    return sendError(res, 400, 'bad_request', 'Yêu cầu không hợp lệ.');
  }

  const messages = buildMessages(body);
  if (!messages) return sendError(res, 400, 'bad_request', 'Chưa có câu hỏi nào để gửi.');
  const hasImage = messages.some((message) => Array.isArray(message.content));

  const controller = new AbortController();
  res.on('close', () => controller.abort());
  const connectTimer = setTimeout(() => controller.abort(), CONNECT_TIMEOUT_MS);

  let upstream;
  try {
    upstream = await fetch(AI_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'text/event-stream',
        ...(AI_API_KEY ? { Authorization: `Bearer ${AI_API_KEY}` } : {}),
      },
      body: JSON.stringify({ model: AI_MODEL, messages, stream: true }),
      signal: controller.signal,
    });
  } catch (error) {
    clearTimeout(connectTimer);
    if (res.destroyed) return;
    console.error(`[AI] Không kết nối được: ${error.message}`);
    return sendError(res, 502, 'network', 'Server không kết nối được tới dịch vụ AI. Bạn thử lại sau ít phút nhé.');
  }
  clearTimeout(connectTimer);

  if (!upstream.ok || !upstream.body) return sendUpstreamError(res, upstream, hasImage);

  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    'X-Accel-Buffering': 'no',
    Connection: 'keep-alive',
  });

  const send = (payload) => res.write(`data: ${JSON.stringify(payload)}\n\n`);
  const decoder = new TextDecoder();
  let buffer = '';
  let produced = false;
  let failure = null;

  const consumeLine = (line) => {
    if (!line.startsWith('data:')) return;
    const data = line.slice(5).trim();
    if (!data || data === '[DONE]') return;
    let parsed;
    try {
      parsed = JSON.parse(data);
    } catch {
      return;
    }
    if (parsed.error) {
      failure = parsed.error.message || 'upstream error';
      return;
    }
    const delta = parsed.choices?.[0]?.delta?.content;
    if (typeof delta === 'string' && delta) {
      produced = true;
      send({ delta });
    }
  };

  try {
    for await (const chunk of upstream.body) {
      buffer += decoder.decode(chunk, { stream: true });
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop();
      lines.forEach(consumeLine);
    }
    consumeLine(buffer);
  } catch (error) {
    if (res.destroyed) return;
    failure = error.message;
  }

  if (failure) {
    console.error(`[AI] Lỗi khi đang trả lời: ${failure}`);
    send({ error: 'Kết nối tới AI bị ngắt giữa chừng. Bấm "Trả lời lại" để thử lần nữa.' });
  } else if (!produced) {
    send({ error: 'AI không trả về nội dung nào. Bạn thử gửi lại câu hỏi nhé.' });
  }
  res.end('data: [DONE]\n\n');
}

function serveStatic(req, res, pathname) {
  let relative;
  try {
    relative = decodeURIComponent(pathname);
  } catch {
    return sendError(res, 400, 'bad_request', 'Đường dẫn không hợp lệ.');
  }
  if (relative.endsWith('/')) relative += 'index.html';
  const filePath = path.join(PUBLIC_DIR, path.normalize(relative));
  if (filePath !== PUBLIC_DIR && !filePath.startsWith(PUBLIC_DIR + path.sep)) {
    return sendError(res, 403, 'forbidden', 'Không được phép truy cập.');
  }

  fs.stat(filePath, (error, stats) => {
    if (error || !stats.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Không tìm thấy trang.');
    }
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[path.extname(filePath).toLowerCase()] || 'application/octet-stream',
      'Content-Length': stats.size,
      'Cache-Control': relative.startsWith('/vendor/') ? 'public, max-age=86400' : 'no-cache',
      'X-Content-Type-Options': 'nosniff',
    });
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(filePath).pipe(res);
  });
}

const server = http.createServer((req, res) => {
  const { pathname } = new URL(req.url, 'http://localhost');

  if (pathname === '/api/chat') {
    if (req.method !== 'POST') return sendError(res, 405, 'method', 'Chỉ hỗ trợ POST.');
    return handleChat(req, res).catch((error) => {
      console.error(error);
      if (!res.headersSent) sendError(res, 500, 'server', 'Server gặp lỗi. Bạn thử lại nhé.');
      else res.end();
    });
  }
  if (pathname === '/api/config') return sendJson(res, 200, { vision: VISION, freeTier: FREE_TIER });
  if (pathname.startsWith('/api/')) return sendError(res, 404, 'not_found', 'Không có API này.');
  if (req.method !== 'GET' && req.method !== 'HEAD') return sendError(res, 405, 'method', 'Phương thức không được hỗ trợ.');
  return serveStatic(req, res, pathname);
});

server.listen(PORT, HOST, () => {
  console.log(`Hỏi Bài đang chạy tại http://localhost:${PORT}`);
  console.log(
    FREE_TIER
      ? 'AI: endpoint miễn phí, chỉ đọc chữ, khoảng 1 câu trả lời / 45 giây. Xem .env.example để gắn API key riêng.'
      : `AI: ${AI_API_URL} · model ${AI_MODEL} · đọc ảnh: ${VISION ? 'bật' : 'tắt'}`
  );
  if (process.env.AI_API_URL && !process.env.AI_MODEL) console.warn('Chưa đặt AI_MODEL: tên mặc định "openai-fast" có thể không hợp với nhà cung cấp của bạn.');
});
