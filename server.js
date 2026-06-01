const http = require('http');
const fs = require('fs/promises');
const path = require('path');
const { URL } = require('url');

const ROOT = __dirname;
const DATA_FILE = path.join(ROOT, 'inventory.json');
const ADMIN_TOKEN = process.env.ADMIN_TOKEN || '';
const PORT = Number(process.env.PORT || 3000);

const CONTENT_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
};

function decorateProduct(product) {
  const stock = Number(product.stock) || 0;
  const reorderPoint = Number(product.reorderPoint) || 0;
  const targetStock = Number(product.targetStock) || reorderPoint;
  const status = stock <= 0 ? 'out' : stock <= reorderPoint ? 'low' : 'in';

  return {
    ...product,
    stock,
    reorderPoint,
    targetStock,
    status,
    suggestedReorder: Math.max(targetStock - stock, 0),
    lastUpdated: product.lastUpdated || null,
  };
}

async function ensureDataFile() {
  try {
    await fs.access(DATA_FILE);
  } catch {
    await fs.writeFile(DATA_FILE, '[]\n', 'utf8');
  }
}

async function readInventory() {
  await ensureDataFile();
  const raw = await fs.readFile(DATA_FILE, 'utf8');
  if (!raw.trim()) {
    return [];
  }

  return JSON.parse(raw);
}

async function writeInventory(items) {
  await fs.writeFile(DATA_FILE, `${JSON.stringify(items, null, 2)}\n`, 'utf8');
}

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
  });
  res.end(JSON.stringify(payload));
}

function sendText(res, statusCode, text, contentType = 'text/plain; charset=utf-8') {
  res.writeHead(statusCode, { 'Content-Type': contentType });
  res.end(text);
}

async function readBody(req) {
  const chunks = [];
  for await (const chunk of req) {
    chunks.push(chunk);
  }

  const raw = Buffer.concat(chunks).toString('utf8');
  return raw ? JSON.parse(raw) : {};
}

async function serveFile(res, fileName) {
  const filePath = path.join(ROOT, fileName);
  const ext = path.extname(filePath).toLowerCase();
  const contentType = CONTENT_TYPES[ext] || 'application/octet-stream';

  try {
    const data = await fs.readFile(filePath);
    res.writeHead(200, {
      'Content-Type': contentType,
      'Cache-Control': 'no-store',
    });
    res.end(data);
  } catch {
    sendText(res, 404, 'Not found');
  }
}

function requireAdminToken(req, res) {
  if (!ADMIN_TOKEN) {
    return true;
  }

  const token = req.headers['x-admin-token'];
  if (token !== ADMIN_TOKEN) {
    sendJson(res, 401, { error: 'Unauthorized' });
    return false;
  }

  return true;
}

async function handleInventoryList(res) {
  const inventory = await readInventory();
  sendJson(res, 200, inventory.map(decorateProduct));
}

async function handleInventoryUpdate(req, res, id) {
  if (!requireAdminToken(req, res)) {
    return;
  }

  let body;
  try {
    body = await readBody(req);
  } catch {
    sendJson(res, 400, { error: 'Invalid JSON body' });
    return;
  }

  const inventory = await readInventory();
  const index = inventory.findIndex((product) => String(product.id) === String(id));

  if (index === -1) {
    sendJson(res, 404, { error: 'Product not found' });
    return;
  }

  const nextStock = body.stock === undefined ? inventory[index].stock : Number(body.stock);
  const nextReorderPoint =
    body.reorderPoint === undefined ? inventory[index].reorderPoint : Number(body.reorderPoint);
  const nextTargetStock =
    body.targetStock === undefined ? inventory[index].targetStock : Number(body.targetStock);

  if ([nextStock, nextReorderPoint, nextTargetStock].some((value) => !Number.isInteger(value) || value < 0)) {
    sendJson(res, 400, { error: 'Stock, reorder point, and target stock must be non-negative integers' });
    return;
  }

  inventory[index] = {
    ...inventory[index],
    stock: nextStock,
    reorderPoint: nextReorderPoint,
    targetStock: nextTargetStock,
    lastUpdated: new Date().toISOString(),
  };

  await writeInventory(inventory);
  sendJson(res, 200, decorateProduct(inventory[index]));
}

const server = http.createServer(async (req, res) => {
  const requestUrl = new URL(req.url, `http://${req.headers.host}`);
  const { pathname } = requestUrl;

  if (req.method === 'GET' && pathname === '/api/health') {
    sendJson(res, 200, { ok: true });
    return;
  }

  if (req.method === 'GET' && pathname === '/api/inventory') {
    await handleInventoryList(res);
    return;
  }

  if ((req.method === 'PUT' || req.method === 'PATCH') && pathname.startsWith('/api/inventory/')) {
    const id = pathname.split('/').pop();
    await handleInventoryUpdate(req, res, id);
    return;
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }

  const fileMap = {
    '/': 'index.html',
    '/index.html': 'index.html',
    '/admin.html': 'admin.html',
    '/admin.js': 'admin.js',
    '/inventory.js': 'inventory.js',
    '/script.js': 'script.js',
    '/styles.css': 'styles.css',
  };

  const fileName = fileMap[pathname];
  if (!fileName) {
    sendText(res, 404, 'Not found');
    return;
  }

  await serveFile(res, fileName);
});

server.listen(PORT, () => {
  console.log(`Inventory server running at http://localhost:${PORT}`);
});
