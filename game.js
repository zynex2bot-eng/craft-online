
// CRAFT-ONLINE — Multiplayer Parkour
const SERVER_URL = ['localhost', '127.0.0.1'].includes(location.hostname)
  ? location.origin
  : 'https://craft-online.onrender.com';

const socket = io(SERVER_URL);
const $ = id => document.getElementById(id);
const V = THREE.Vector3;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87c8f5);
scene.fog = new THREE.Fog(0x87c8f5, 30, 90);

const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, .1, 200);
const renderer = new THREE.WebGLRenderer({ antialias: false });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
document.body.prepend(renderer.domElement);

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

scene.add(new THREE.HemisphereLight(0xffffff, 0x665544, .9));
const sun = new THREE.DirectionalLight(0xffffff, .5);
sun.position.set(5, 10, 4);
scene.add(sun);

function block(color) {
  const c = document.createElement('canvas');
  const g = c.getContext('2d');
  c.width = c.height = 16;
  g.fillStyle = color;
  g.fillRect(0, 0, 16, 16);

  for (let x = 0; x < 16; x++) {
    for (let y = 0; y < 16; y++) {
      g.fillStyle = `rgba(0,0,0,${Math.random() * .25})`;
      g.fillRect(x, y, 1, 1);
    }
  }

  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter;
  return new THREE.MeshLambertMaterial({ map: t });
}

const grass = block('#6fbd45');
const dirt = block('#8b5e3c');
const stone = block('#999999');
const wood = block('#c08a48');
const gold = block('#ffd633');
const lava = block('#e0552b');

const capped = top => [dirt, dirt, top, dirt, dirt, dirt];

const boxes = [];
const checkpoints = [];

function add(x, top, z, w, h, d, mat, extra = {}) {
  const b = {
    x, bx: x, y: top - h / 2, z, w, h, d,
    amp: 0, sp: 0, dx: 0, ...extra
  };

  b.mesh = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    mat
  );

  b.mesh.position.set(x, b.y, z);
  scene.add(b.mesh);
  boxes.push(b);

  if (b.cp !== undefined) {
    checkpoints[b.cp] = new V(x, top + .1, z);
  }
}

(function build() {
  let y = 0;
  let edge = -4;

  add(0, 0, 0, 8, 1, 8, capped(grass), { cp: 0 });

  for (let L = 0; L < 10; L++) {
    const size = 3 - L * .16;
    const gap = 1.6 + L * .16;

    for (let j = 0; j < 4; j++) {
      const long = j === 1 && L >= 2;
      const moving = j === 2 && L >= 1;
      const d = long ? 7 : size;
      const w = long ? 3 : size;
      const z = edge - gap - d / 2;
      const x = long ? 0 : Math.sin(L * 2 + j * 1.7) * (1 + L * .08);

      if (j % 2 === 0 && L % 3 === 2) y += .5;

      add(
        x, y, z, w, .8, d,
        moving ? wood : capped(L > 6 ? stone : grass),
        moving ? { amp: 1 + L * .12, sp: .8 + L * .1 } : {}
      );

      if (long) {
        add(0, y + .8, z, 3, .8, .4, lava);
      }

      if (long && L >= 5) {
        add(0, y + .7, z - 2.2, .8, .7, .8, lava, {
          amp: 1.1,
          sp: 1 + L * .15
        });
      }

      edge = z - d / 2;
    }

    const z = edge - gap - 2.5;

    add(
      0, y, z, 5, 1, 5,
      L === 9 ? gold : capped(stone),
      { cp: L + 1 }
    );

    edge = z - 2.5;
  }
})();

function box(parent, w, h, d, color, x, y, z) {
  const m = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshLambertMaterial({ color })
  );

  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

function character(name, color) {
  const g = new THREE.Group();

  const limb = (x, y, w, c) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, y, 0);
    box(pivot, w, .65, .25, c, 0, -.32, 0);
    g.add(pivot);
    return pivot;
  };

  box(g, .55, .65, .3, color, 0, .98, 0);
  box(g, .5, .5, .5, 0xd9a066, 0, 1.56, 0);
  box(g, .52, .14, .52, 0x4a2f1b, 0, 1.79, 0);
  box(g, .1, .08, .02, 0x223388, -.12, 1.6, -.26);
  box(g, .1, .08, .02, 0x223388, .12, 1.6, -.26);

  g.legs = [
    limb(-.14, .65, .26, 0x34407a),
    limb(.14, .65, .26, 0x34407a)
  ];

  g.arms = [
    limb(-.4, 1.28, .22, color),
    limb(.4, 1.28, .22, color)
  ];

  const hand = g.arms[1];

  box(hand, .08, .08, .25, 0x6b4423, 0, -.62, -.15);
  box(hand, .3, .1, .08, 0x1a8c8c, 0, -.62, -.3);
  box(hand, .07, .14, .8, 0x4eeedd, 0, -.62, -.74);

  const c = document.createElement('canvas');
  const t = c.getContext('2d');

  c.width = 256;
  c.height = 48;

  t.fillStyle = '#0008';
  t.fillRect(0, 0, 256, 48);
  t.fillStyle = '#fff';
  t.font = 'bold 28px sans-serif';
  t.textAlign = 'center';
  t.fillText(name, 128, 34);

  const tag = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c) })
  );

  tag.scale.set(1.8, .34, 1);
  tag.position.y = 2.2;
  g.add(tag);

  g.swing = 0;
  scene.add(g);

  return g;
}

let myId, host, me;
let playing = false;
let startAt = 0;
let offset = 0;
let winner = null;

let cp = 0;
let yaw = 0;
let pitch = .35;
let grounded = null;
let lastHit = 0;

const others = {};
const keys = {};
const vel = new V();
const knock = new V();
const pos = new V();
const stickInput = { x: 0, y: 0 };

const now = () => Date.now() + offset;

function respawn() {
  pos.copy(checkpoints[cp]);
  pos.x += Math.random() * 2 - 1;
  vel.set(0, 0, 0);
  knock.set(0, 0, 0);
  grounded = null;
}

function show(id) {
  for (const s of ['menu', 'lobby', 'hud']) {
    $(s).classList.toggle('hidden', s !== id);
  }
}

function enter(kind) {
  const name = $('name').value.trim() || 'Player';

  if (!socket.connected) {
    $('error').textContent =
      'Serverga ulanmoqda. Biroz kutib qayta urinib ko‘ring.';
    return;
  }

  socket.emit(kind, {
    name,
    code: $('code').value.trim().toUpperCase()
  }, res => {
    if (res.error) {
      $('error').textContent = res.error;
      return;
    }

    myId = socket.id;
    $('roomCode').textContent = res.code;
    show('lobby');

    if (res.start) begin(res);
  });
}

$('create').onclick = () => enter('create');
$('join').onclick = () => enter('join');

$('start').onclick = $('again').onclick = e => {
  e.target.blur();
  socket.emit('start');
};

document.querySelectorAll('.leave').forEach(b => {
  b.onclick = () => location.reload();
});

socket.on('connect', () => {
  $('error').textContent = '';
});

socket.on('connect_error', () => {
  $('error').textContent = 'Serverga ulanishda muammo. Qayta urinib ko‘ring.';
});

socket.on('lobby', data => {
  host = data.host;

  $('list').replaceChildren(...data.players.map(p => {
    const li = document.createElement('li');
    li.textContent = p.name + (p.id === host ? ' (host)' : '');
    return li;
  }));

  $('start').disabled = host !== socket.id;

  const ids = data.players.map(p => p.id);

  for (const id in others) {
    if (!ids.includes(id)) {
      scene.remove(others[id]);
      delete others[id];
    }
  }

  for (const p of data.players) {
    if (p.id === socket.id) {
      me = me || character(p.name, p.color);
    } else if (!others[p.id]) {
      others[p.id] = character(p.name, p.color);
      others[p.id].target = checkpoints[0].clone();
      others[p.id].position.copy(checkpoints[0]);
    }
  }
});

function begin(d) {
  offset = d.now - Date.now();
  startAt = d.start;
  winner = d.winner || null;
  playing = true;
  cp = 0;
  yaw = 0;
  respawn();
  show('hud');
  $('again').classList.add('hidden');
}

socket.on('start', begin);

socket.on('state', ({ id, s }) => {
  const o = others[id];
  if (!o) return;
  o.target.set(s[0], s[1], s[2]);
  o.rotation.y = s[3];
});

socket.on('swing', id => {
  const c = id === myId ? me : others[id];
  if (c) c.swing = 1;
});

socket.on('knock', k => {
  knock.set(k.x * 11, 0, k.z * 11);
  vel.y = 6;
  grounded = null;
});

socket.on('winner', name => {
  winner = name;
});

socket.on('disconnect', () => {
  if (myId) {
    alert('Server bilan aloqa uzildi.');
    location.reload();
  }
});

function attack() {
  if (!playing || !me || now() < startAt ||
      Date.now() - lastHit < 500) return;

  lastHit = Date.now();

  const fx = -Math.sin(me.rotation.y);
  const fz = -Math.cos(me.rotation.y);

  let best = null;
  let bestD = 2.8;

  for (const id in others) {
    const v = others[id].position.clone().sub(pos);
    const d = v.length();

    if (
      d < bestD &&
      (v.x * fx + v.z * fz) / (d || 1) > .2
    ) {
      best = id;
      bestD = d;
    }
  }

  socket.emit('hit', best);
}

const jump = () => {
  if (grounded && now() >= startAt) {
    vel.y = 9;
    grounded = null;
  }
};

addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT') return;

  keys[e.code] = true;

  if (e.code === 'Space') {
    e.preventDefault();
    jump();
  }

  if (e.code === 'KeyF') attack();
});

addEventListener('keyup', e => {
  keys[e.code] = false;
});

addEventListener('blur', () => {
  Object.keys(keys).forEach(k => keys[k] = false);
});

let look = null;
const cv = renderer.domElement;

cv.onpointerdown = e => {
  look = {
    id: e.pointerId,
    x: e.clientX,
    y: e.clientY,
    moved: 0
  };

  cv.setPointerCapture(e.pointerId);
};

cv.onpointermove = e => {
  if (!look || e.pointerId !== look.id) return;

  const dx = e.clientX - look.x;
  const dy = e.clientY - look.y;

  yaw -= dx * .006;
  pitch = Math.max(-.1, Math.min(1.2, pitch + dy * .005));

  look.x = e.clientX;
  look.y = e.clientY;
  look.moved += Math.abs(dx) + Math.abs(dy);
};

cv.onpointerup = e => {
  if (
    look &&
    e.pointerId === look.id &&
    look.moved < 6 &&
    e.pointerType === 'mouse'
  ) attack();

  look = null;
};

const stick = $('stick');
const knob = stick.firstElementChild;

function moveStick(e) {
  const r = stick.getBoundingClientRect();

  let x = (e.clientX - r.left - 60) / 45;
  let y = (e.clientY - r.top - 60) / 45;

  const len = Math.max(1, Math.hypot(x, y));

  stickInput.x = x / len;
  stickInput.y = y / len;

  knob.style.transform =
    `translate(${stickInput.x * 35}px,${stickInput.y * 35}px)`;
}

stick.onpointerdown = e => {
  stick.setPointerCapture(e.pointerId);
  moveStick(e);
};

stick.onpointermove = e => {
  if (stick.hasPointerCapture(e.pointerId)) moveStick(e);
};

stick.onpointerup = stick.onpointercancel = () => {
  stickInput.x = 0;
  stickInput.y = 0;
  knob.style.transform = '';
};

$('jump').onpointerdown = jump;
$('hit').onpointerdown = attack;

function collide() {
  grounded = null;

  for (const b of boxes) {
    const dx = pos.x - b.x;
    const dy = pos.y + .9 - b.y;
    const dz = pos.z - b.z;

    const ox = b.w / 2 + .3 - Math.abs(dx);
    const oy = b.h / 2 + .9 - Math.abs(dy);
    const oz = b.d / 2 + .3 - Math.abs(dz);

    if (ox <= 0 || oy < 0 || oz <= 0) continue;

    if (oy <= ox && oy <= oz) {
      if (dy > 0 && vel.y <= 0) {
        pos.y += oy;
        vel.y = 0;
        grounded = b;

        if (b.cp > cp) cp = b.cp;

        if (b.cp === 10 && !winner) {
          socket.emit('finish');
        }
      } else if (dy < 0) {
        pos.y -= oy;
        vel.y = Math.min(vel.y, 0);
      }
    } else if (ox < oz) {
      pos.x += Math.sign(dx) * ox;
    } else {
      pos.z += Math.sign(dz) * oz;
    }
  }
}

function step(dt) {
  const t = (now() - startAt) / 1000;

  for (const b of boxes) {
    if (!b.amp) continue;

    const x = b.bx + Math.sin(t * b.sp) * b.amp;
    b.dx = x - b.x;
    b.x = b.mesh.position.x = x;
  }

  if (!playing || !me) return;

  if (grounded) pos.x += grounded.dx;

  let ix =
    stickInput.x +
    !!(keys.KeyD || keys.ArrowRight) -
    !!(keys.KeyA || keys.ArrowLeft);

  let iz =
    stickInput.y +
    !!(keys.KeyS || keys.ArrowDown) -
    !!(keys.KeyW || keys.ArrowUp);

  if (t < 0) ix = iz = 0;

  const len = Math.max(1, Math.hypot(ix, iz));

  const mx = (ix * Math.cos(yaw) + iz * Math.sin(yaw)) / len;
  const mz = (-ix * Math.sin(yaw) + iz * Math.cos(yaw)) / len;

  vel.y -= 25 * dt;

  pos.x += (mx * 6 + knock.x) * dt;
  pos.z += (mz * 6 + knock.z) * dt;
  pos.y += vel.y * dt;

  knock.multiplyScalar(Math.pow(.02, dt));

  collide();

  if (pos.y < checkpoints[cp].y - 8) respawn();

  if (mx || mz) {
    me.rotation.y = Math.atan2(-mx, -mz);
  }
}

function animate(c, moved, dt) {
  const a = moved > .01
    ? Math.sin(performance.now() / 90) * .7
    : 0;

  c.legs[0].rotation.x = a;
  c.legs[1].rotation.x = -a;
  c.arms[0].rotation.x = -a;

  c.swing = Math.max(0, c.swing - dt * 4);
  c.arms[1].rotation.x =
    a * .5 + Math.sin(c.swing * Math.PI) * 2;
}

let last = performance.now();
let sent = 0;

function loop(time) {
  requestAnimationFrame(loop);

  const dt = Math.min((time - last) / 1000, .05);
  last = time;

  for (let i = 0; i < 3; i++) {
    step(dt / 3);
  }

  for (const id in others) {
    const o = others[id];
    const d = o.position.distanceTo(o.target);

    o.position.lerp(o.target, Math.min(1, dt * 12));
    animate(o, d, dt);
  }

  if (playing && me) {
    animate(me, me.position.distanceTo(pos), dt);
    me.position.copy(pos);

    camera.position.set(
      pos.x + Math.sin(yaw) * Math.cos(pitch) * 6,
      pos.y + 1.5 + Math.sin(pitch) * 6,
      pos.z + Math.cos(yaw) * Math.cos(pitch) * 6
    );

    camera.lookAt(pos.x, pos.y + 1.2, pos.z);

    if (time - sent > 50) {
      sent = time;
      socket.emit('state', [
        pos.x, pos.y, pos.z, me.rotation.y, cp
      ]);
    }

    const wait = Math.ceil((startAt - now()) / 1000);

    $('info').textContent =
      `Level ${Math.min(cp + 1, 10)}/10. Checkpoint ${cp}`;

    $('banner').textContent = winner
      ? `${winner} wins!`
      : wait > 0 ? wait : '';

    $('again').classList.toggle(
      'hidden',
      !winner || host !== myId
    );
  } else {
    camera.position.set(
      Math.sin(time / 6000) * 8,
      8,
      12
    );

    camera.lookAt(0, 0, -15);
  }

  renderer.render(scene, camera);
}

requestAnimationFrame(loop);
