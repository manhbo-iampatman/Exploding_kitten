import express from 'express';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer, type WebSocket } from 'ws';
import type { ClientMessage, ServerMessage } from '../src/shared/types';
import { GameRoom } from './gameRoom';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const isProd = process.env.NODE_ENV === 'production';
const PORT = Number(process.env.PORT) || (isProd ? 3000 : 3001);

const ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const rooms = new Map<string, GameRoom>();
const socketToRoom = new WeakMap<WebSocket, GameRoom>();

function generateUniqueRoomCode(): string {
  for (let attempt = 0; attempt < 200; attempt++) {
    let code = '';
    for (let i = 0; i < 4; i++) {
      code += ROOM_ALPHABET[Math.floor(Math.random() * ROOM_ALPHABET.length)];
    }
    if (!rooms.has(code)) return code;
  }
  return 'EK' + Math.floor(10 + Math.random() * 89);
}

function getLocalIPv4Addresses(): string[] {
  const interfaces = os.networkInterfaces();
  const preferred: string[] = [];
  const secondary: string[] = [];

  for (const [name, list] of Object.entries(interfaces)) {
    if (!list) continue;
    const lowerName = name.toLowerCase();
    const isVirtual =
      lowerName.includes('vethernet') ||
      lowerName.includes('wsl') ||
      lowerName.includes('docker') ||
      lowerName.includes('vmware') ||
      lowerName.includes('vbox') ||
      lowerName.includes('loopback');

    for (const info of list) {
      if (info.family === 'IPv4' && !info.internal) {
        if (!isVirtual) preferred.push(info.address);
        else secondary.push(info.address);
      }
    }
  }

  return [...preferred, ...secondary];
}

function sendJsonMessage(ws: WebSocket, msg: ServerMessage): void {
  if (ws.readyState === ws.OPEN) {
    try {
      ws.send(JSON.stringify(msg));
    } catch {
      // ignore socket send error
    }
  }
}

const app = express();
app.use(express.json());

// Basic CORS headers for local Vite / mobile testing
app.use((_req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  next();
});

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    rooms: rooms.size,
    timestamp: Date.now(),
  });
});

app.get('/api/lan-info', (req, res) => {
  const ips = getLocalIPv4Addresses();

  // Detect frontend port (e.g., 5173 when proxied from Vite dev server, or PORT in production)
  let clientPort = isProd ? PORT : 5173;
  const referer = req.headers.referer || req.headers.origin;
  if (typeof referer === 'string') {
    try {
      const parsed = new URL(referer);
      if (parsed.port) {
        clientPort = Number(parsed.port);
      }
    } catch {
      // keep default port
    }
  }

  const lanUrls = ips.map((ip) => `http://${ip}:${clientPort}`);
  res.json({
    lanUrls,
    port: clientPort,
  });
});

// Serve built Vite SPA in production (or whenever dist/index.html is built)
const distDir = path.resolve(__dirname, '../dist');
const distIndex = path.join(distDir, 'index.html');

if (isProd || fs.existsSync(distIndex)) {
  app.use(express.static(distDir, { maxAge: isProd ? '1h' : 0 }));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/ws')) {
      next();
      return;
    }
    if (fs.existsSync(distIndex)) {
      res.sendFile(distIndex);
    } else {
      next();
    }
  });
}

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

interface AliveSocket extends WebSocket {
  isAlive?: boolean;
}

wss.on('connection', (rawWs: WebSocket) => {
  const ws = rawWs as AliveSocket;
  ws.isAlive = true;

  ws.on('pong', () => {
    ws.isAlive = true;
  });

  ws.on('message', (rawData) => {
    let msg: ClientMessage;
    try {
      const text = typeof rawData === 'string' ? rawData : rawData.toString('utf8');
      msg = JSON.parse(text) as ClientMessage;
    } catch {
      sendJsonMessage(ws, {
        type: 'error_toast',
        message: 'Dữ liệu gửi lên không hợp lệ!',
      });
      return;
    }

    if (!msg || typeof msg.type !== 'string') return;

    if (msg.type === 'create_room') {
      const prevRoom = socketToRoom.get(ws);
      if (prevRoom) {
        prevRoom.handleSocketClose(ws);
        socketToRoom.delete(ws);
      }

      const code = generateUniqueRoomCode();
      const room = new GameRoom(code);
      rooms.set(code, room);
      socketToRoom.set(ws, room);
      room.attachCreator(ws, msg);
      return;
    }

    if (msg.type === 'join_room') {
      const cleanCode = (msg.roomCode || '').trim().toUpperCase();
      const room = rooms.get(cleanCode);
      if (!room) {
        sendJsonMessage(ws, {
          type: 'error_toast',
          message: `Không tìm thấy mã phòng "${cleanCode || '????'}"! Hãy kiểm tra lại mã 4 ký tự nhé.`,
        });
        return;
      }

      const prevRoom = socketToRoom.get(ws);
      if (prevRoom && prevRoom !== room) {
        prevRoom.handleSocketClose(ws);
        socketToRoom.delete(ws);
      }

      const joined = room.attachJoiner(ws, { ...msg, roomCode: cleanCode });
      if (joined) {
        socketToRoom.set(ws, room);
      }
      return;
    }

    const currentRoom = socketToRoom.get(ws);
    if (!currentRoom) {
      sendJsonMessage(ws, {
        type: 'error_toast',
        message: 'Bạn chưa vào phòng nào — hãy tạo phòng mới hoặc nhập mã phòng trước nhé!',
      });
      return;
    }

    currentRoom.handleClientMessage(ws, msg);
  });

  ws.on('close', () => {
    const room = socketToRoom.get(ws);
    if (room) {
      room.handleSocketClose(ws);
      socketToRoom.delete(ws);
    }
  });

  ws.on('error', () => {
    // Socket close handler will clean up room state
  });
});

// Keepalive ping/pong every 25s (prevents mobile Safari / cloud proxy idle disconnects)
const pingInterval = setInterval(() => {
  wss.clients.forEach((rawClient) => {
    const client = rawClient as AliveSocket;
    if (client.isAlive === false) {
      client.terminate();
      return;
    }
    client.isAlive = false;
    try {
      client.ping();
    } catch {
      // ignore ping error
    }
  });
}, 25000);

// Garbage-collect abandoned rooms with 0 connected sockets after 10 minutes
const gcInterval = setInterval(() => {
  const now = Date.now();
  for (const [code, room] of rooms.entries()) {
    if (!room.hasAnyConnectedSocket() && now - room.lastActivityMs > 10 * 60 * 1000) {
      room.dispose();
      rooms.delete(code);
    }
  }
}, 60000);

wss.on('close', () => {
  clearInterval(pingInterval);
  clearInterval(gcInterval);
});

server.listen(PORT, '0.0.0.0', () => {
  const lanIps = getLocalIPv4Addresses();
  console.log(`[Mèo Nổ 2 Server] Đang chạy tại http://0.0.0.0:${PORT} (chế độ: ${isProd ? 'production' : 'dev'})`);
  if (lanIps.length > 0) {
    console.log(`[Mèo Nổ 2 Server] Địa chỉ Wi-Fi LAN: ${lanIps.join(', ')}`);
  }
});
