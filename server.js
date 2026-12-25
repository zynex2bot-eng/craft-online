const http = require('http');
const fs = require('fs');
const path = require('path');
const { Server } = require('socket.io');

// Also serves the game files, for local testing
const files = { '/': 'index.html', '/index.html': 'index.html', '/style.css': 'style.css', '/game.js': 'game.js' };
const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript' };
const server = http.createServer((req, res) => {
  const file = files[req.url.split('?')[0]];
  if (!file) { res.writeHead(404); return res.end('Not found'); }
  fs.readFile(path.join(__dirname, file), (err, data) => {
    if (err) { res.writeHead(200); return res.end('CRAFT-ONLINE server is running'); }
    res.writeHead(200, { 'Content-Type': types[path.extname(file)] });
    res.end(data);
  });
});
const io = new Server(server, { cors: { origin: process.env.ORIGIN || '*' } });
const rooms = new Map();
const colors = [0x2aa8a8, 0xc0392b, 0x8e44ad, 0xe67e22, 0x27ae60, 0x2c6fdb, 0xe84393, 0xf1c40f];

io.on('connection', socket => {
  let room = null, me = null;
  const lobby = () => io.to(room.code).emit('lobby', {
    host: room.host,
    players: [...room.players.values()].map(({ id, name, color }) => ({ id, name, color }))
  });
  function enter(target, name, reply) {
    room = target;
    const used = [...room.players.values()].map(p => p.color);
    me = {
      id: socket.id, name: String(name || 'Player').slice(0, 14),
      color: colors.find(c => !used.includes(c)), pos: null, cp: 0, hitAt: 0
    };
    room.players.set(socket.id, me);
    socket.join(room.code);
    lobby();
    reply({ code: room.code, start: room.start, winner: room.winner, now: Date.now() });
  }
  socket.on('create', (data, reply) => {
    if (room || typeof reply !== 'function') return;
    let code;
    do code = Math.random().toString(36).slice(2, 7).toUpperCase().padEnd(5, 'X');
    while (rooms.has(code));
    const created = { code, host: socket.id, players: new Map(), start: 0, winner: null };
    rooms.set(code, created);
    enter(created, data?.name, reply);
  });
  socket.on('join', (data, reply) => {
    if (room || typeof reply !== 'function') return;
    const target = rooms.get(data?.code);
    if (!target) return reply({ error: 'Room not found. Check the code.' });
    if (target.players.size >= 8) return reply({ error: 'That lobby is full (8 players).' });
    enter(target, data.name, reply);
  });
  socket.on('start', () => {
    if (!room || room.host !== socket.id || (room.start && !room.winner)) return;
    room.start = Date.now() + 3000;
    room.winner = null;
    room.players.forEach(p => { p.cp = 0; p.pos = null; });
    io.to(room.code).emit('start', { start: room.start, now: Date.now() });
  });
  socket.on('state', s => {
    if (!me || !Array.isArray(s) || s.length !== 5 || !s.every(Number.isFinite)) return;
    me.pos = s;
    me.cp = s[4];
    socket.to(room.code).volatile.emit('state', { id: socket.id, s });
  });
  socket.on('hit', id => {
    if (!me?.pos || !room.start || Date.now() < room.start || Date.now() - me.hitAt < 450) return;
    me.hitAt = Date.now();
    io.to(room.code).emit('swing', socket.id);
    const t = room.players.get(id);
    if (!t?.pos || t === me) return;
    const x = t.pos[0] - me.pos[0], y = t.pos[1] - me.pos[1], z = t.pos[2] - me.pos[2];
    if (Math.hypot(x, y, z) > 3.5) return;
    const len = Math.hypot(x, z) || 1;
    io.to(id).emit('knock', { x: x / len, z: z / len });
  });
  socket.on('finish', () => {
    if (!room || room.winner || !room.start || Date.now() < room.start || me.cp < 9) return;
    room.winner = me.name;
    io.to(room.code).emit('winner', me.name);
  });
  socket.on('disconnect', () => {
    if (!room) return;
    room.players.delete(socket.id);
    if (!room.players.size) return rooms.delete(room.code);
    if (room.host === socket.id) room.host = room.players.keys().next().value;
    lobby();
  });
});
server.listen(process.env.PORT || 3000, () => console.log('CRAFT-ONLINE running'));
