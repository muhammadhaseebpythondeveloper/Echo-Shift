'use strict';
const $ = s => document.querySelector(s);
const g = $('#c').getContext('2d'), ui = $('#ui');
const T = 40, MAX = 360; // tile size, max echo frames (6 s)

/* ---------- Levels (tile units) ----------
   w walls, m movers [x,y,width,travel], p plates, d door columns,
   l lasers [column,blinking], n drones, o energy, x exit, e echo slots */
const LEVELS = [
  {name:'First Steps', tip:'Jump again in mid-air. Ride the cyan platform.', e:1,
   w:[[0,12,7,1],[12,12,3,1],[15,10,3,3],[20,8,4,5]], m:[[7,11,2,3]], o:[[9,8],[16,8],[21,5]], x:[22,7]},
  {name:'Hold the Door', tip:'REC (E), walk onto the plate, REC again. Your Echo holds the door.', e:1,
   w:[[0,12,24,1]], p:[[6,11]], d:[16], o:[[4,8],[11,9],[20,11]], x:[22,11]},
  {name:'Laser Grid', tip:'An Echo on the high plate cuts one laser. Time your run past the other.', e:1,
   w:[[0,12,24,1],[3,9,3,1]], p:[[4,8]], l:[[12,0],[18,1]], o:[[5,6],[15,11],[20,9]], x:[22,11]},
  {name:'Frozen Moment', tip:'REC, jump, REC at the top. Your Echo freezes mid-air. Stand on it.', e:1,
   w:[[0,12,14,1],[14,6,10,7]], o:[[7,9],[11,6],[18,4]], x:[21,5]},
  {name:'Twin Echoes', tip:'Two plates, two Echoes. The drone is drawn to Echoes.', e:2,
   w:[[0,12,24,1],[2,9,3,1]], p:[[3,8],[15,11]], d:[19], n:[[10,11]], o:[[8,8],[12,8],[17,11]], x:[22,11]}
];

/* ---------- Save ---------- */
let save = {open:0, best:[], orbs:0, falls:0, ach:[], vol:.5, mute:false};
try { Object.assign(save, JSON.parse(localStorage.echoShift)); } catch {}
const store = () => { try { localStorage.echoShift = JSON.stringify(save); } catch {} };
const award = n => { if (!save.ach.includes(n)) { save.ach.push(n); store(); } };

/* ---------- Audio (synthesised) ---------- */
let ac, beat = 0;
function tone(f, d=.1, type='square', v=.2, to=f) {
  if (!ac || save.mute) return;
  const o = ac.createOscillator(), a = ac.createGain(), t = ac.currentTime;
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  o.frequency.exponentialRampToValueAtTime(to, t+d);
  a.gain.setValueAtTime(v*save.vol+.0001, t);
  a.gain.exponentialRampToValueAtTime(.0001, t+d);
  o.connect(a).connect(ac.destination);
  o.start(t); o.stop(t+d);
}
function wake() {
  const C = window.AudioContext || window.webkitAudioContext;
  if (!ac && C) {
    ac = new C();
    setInterval(() => {
      if (!document.hidden) tone([110,165,220,196,131,196,262,247][beat++%8], .5, 'triangle', .15);
    }, 320);
  }
  if (ac) ac.resume();
}

/* ---------- State ---------- */
let S, mode = 'menu', held = {}, parts = [], frame = 0;
const hit = (a,b) => a.x<b.x+b.w && a.x+a.w>b.x && a.y<b.y+b.h && a.y+a.h>b.y;
const rect = ([x,y,w=1,h=1]) => ({x:x*T, y:y*T, w:w*T, h:h*T});
const spawn = () => ({x:48, y:446, w:24, h:34, vx:0, vy:0, jumps:2, ground:true, on:null});
const plates = () => (S.d.p||[]).map(([x,y]) => ({x:x*T+4, y:y*T+32, w:32, h:8}));
const doors = () => (S.d.d||[]).map(x => ({x:x*T+8, y:0, w:24, h:480}));
const lasers = () => (S.d.l||[]).filter(([,blink]) => blink ? S.t%180<90 : !S.open)
  .map(([x]) => ({x:x*T+17, y:0, w:6, h:480}));

function load(i) {
  const d = LEVELS[i];
  S = {i, d, p:spawn(), echoes:[], rec:null, lives:3, t:0, got:new Set(), fell:false, open:false,
    walls:d.w.map(rect),
    movers:(d.m||[]).map(([x,y,w,r]) => ({x:x*T, y:y*T, w:w*T, h:12, x0:x*T, r:r*T, dx:0, dy:0})),
    drones:(d.n||[]).map(([x,y]) => ({x:x*T, y:y*T+10, w:28, h:24, home:x*T, dir:1}))};
  parts = []; held = {}; mode = 'play'; show();
}
function burst(a, c) {
  for (let i=0;i<16;i++) parts.push({x:a.x+12, y:a.y+12, vx:Math.random()*6-3, vy:Math.random()*6-3, life:30, c});
}
function jump() {
  const p = S.p;
  if (p.jumps<1) return;
  p.vy = p.jumps===2 ? -11 : -10;
  p.jumps--; p.on = null; p.ground = false;
  tone(260,.12,'square',.15,520);
}
function record() {
  const p = S.p;
  if (!S.rec) {
    if (!p.ground) return; // start on solid ground only
    S.rec = {from:{x:p.x, y:p.y}, path:[]};
    tone(300,.25,'sine',.4,900);
    return;
  }
  const {from, path} = S.rec;
  S.rec = null;
  if (!path.length) return;
  S.echoes.push({x:path[0].x, y:path[0].y, w:24, h:34, path, f:0, dx:0, dy:0});
  if (S.echoes.length > S.d.e) S.echoes.shift(); // newest replaces oldest
  Object.assign(p, {x:from.x, y:from.y, vx:0, vy:0, on:null, jumps:2});
  burst(p,'#c6f'); tone(900,.35,'sawtooth',.2,200); award('First Echo');
}
function die() {
  burst(S.p,'#f36'); tone(200,.4,'sawtooth',.4,50);
  save.falls++; store();
  S.fell = true; S.rec = null; S.lives--;
  if (S.lives<=0) { mode = 'over'; show(); return; }
  S.p = spawn();
  S.drones.forEach(n => n.x = n.home);
}
function win() {
  mode = 'win';
  S.score = S.got.size*100 + S.lives*100 + Math.max(0, 1000-Math.floor(S.t/6));
  save.best[S.i] = Math.max(save.best[S.i]||0, S.score);
  save.open = Math.max(save.open, Math.min(S.i+1, LEVELS.length-1));
  if (S.got.size===S.d.o.length) award('Collector');
  if (!S.fell) award('Flawless');
  if (S.i===LEVELS.length-1) award('City Cleared');
  store();
  [523,659,784,1047].forEach((f,i) => setTimeout(() => tone(f,.2,'square',.25), i*110));
  show();
}

/* ---------- Simulation (fixed 60 Hz) ---------- */
function step() {
  const p = S.p; S.t++;
  for (const m of S.movers) {
    const x = m.x0 + m.r*(1-Math.cos(S.t/70))/2;
    m.dx = x-m.x; m.x = x;
  }
  for (const e of S.echoes) {
    const q = e.path[Math.min(e.f++, e.path.length-1)];
    e.dx = q.x-e.x; e.dy = q.y-e.y; e.x = q.x; e.y = q.y;
  }
  const pl = plates(), actors = [p, ...S.echoes];
  const open = pl.every(r => actors.some(a => hit(a,r)));
  if (open && !S.open && pl.length) tone(500,.2,'square',.3,1000);
  S.open = open;
  // a closing door never traps a player standing inside it
  const solids = S.walls.concat(open ? [] : doors().filter(r => !hit(p,r)));

  p.vx = ((held.right?1:0)-(held.left?1:0))*4;
  const move = p.vx + (p.on ? p.on.dx : 0);
  if (p.on) p.y = p.on.y-p.h;
  p.x += move;
  if (move) for (const s of solids) if (hit(p,s)) p.x = move>0 ? s.x-p.w : s.x+s.w;
  p.x = Math.max(0, Math.min(960-p.w, p.x));

  const bottom = p.y+p.h;
  p.vy = Math.min(p.vy+.6, 12); p.y += p.vy;
  p.ground = false; p.on = null;
  for (const s of solids) if (hit(p,s)) {
    if (p.vy>0) { p.y = s.y-p.h; p.ground = true; } else p.y = s.y+s.h;
    p.vy = 0;
  }
  // movers and echoes are one-way platforms
  for (const s of [...S.movers, ...S.echoes])
    if (p.vy>=0 && p.x+p.w>s.x && p.x<s.x+s.w && bottom<=s.y-Math.min(s.dy,0)+1 && p.y+p.h>=s.y) {
      p.y = s.y-p.h; p.vy = 0; p.ground = true; p.on = s;
    }
  p.jumps = p.ground ? 2 : Math.min(p.jumps, 1);

  for (const n of S.drones) {
    const t = S.echoes.find(e => Math.hypot(e.x-n.x, e.y-n.y)<200);
    if (t) n.x += Math.max(-1.6, Math.min(1.6, t.x-n.x));
    else {
      if (n.x>n.home+120) n.dir = -1;
      if (n.x<n.home-80) n.dir = 1;
      n.x += n.dir*1.6;
    }
  }
  S.d.o.forEach(([x,y],k) => {
    const o = {x:x*T+8, y:y*T+8, w:24, h:24};
    if (!S.got.has(k) && hit(p,o)) { S.got.add(k); save.orbs++; store(); burst(o,'#ff6'); tone(880,.15,'sine',.3,1760); }
  });
  parts = parts.filter(q => (q.x+=q.vx, q.y+=q.vy, --q.life>0));

  if (p.y>540 || lasers().some(r => hit(p,r)) || S.drones.some(n => hit(p,n))) return die();
  if (hit(p, rect(S.d.x))) return win();
  if (S.rec) { S.rec.path.push({x:p.x, y:p.y}); if (S.rec.path.length>=MAX) record(); }
}

/* ---------- Rendering ---------- */
function box(r, c, glow=0) {
  g.fillStyle = c; g.shadowColor = c; g.shadowBlur = glow;
  g.fillRect(r.x, r.y, r.w, r.h); g.shadowBlur = 0;
}
function orb(x, y, r, c) {
  g.fillStyle = g.shadowColor = c; g.shadowBlur = 12;
  g.beginPath(); g.arc(x,y,r,0,7); g.fill(); g.shadowBlur = 0;
}
function draw() {
  frame++;
  const sky = g.createLinearGradient(0,0,0,520);
  sky.addColorStop(0,'#070418'); sky.addColorStop(1,'#3a1058');
  g.fillStyle = sky; g.fillRect(0,0,960,520);
  const px = S ? S.p.x : 0;
  for (const [par,c,max] of [[.06,'#180e3a',300],[.15,'#241250',190]])
    for (let i=0;i<19;i++) {
      const x = i*64-px*par, h = 80+i*97%max;
      g.fillStyle = c; g.fillRect(x, 520-h, 50, h);
      g.fillStyle = i%2 ? '#0ff5' : '#f0f5';
      for (let y=532-h;y<500;y+=34) g.fillRect(x+8+(y+i*13)%28, y, 5, 8);
    }
  g.fillStyle = '#8cf4';
  for (let i=0;i<50;i++) g.fillRect((i*137)%960, (i*89+frame*(2+i%3))%520, 1, 9);
  if (!S) return;

  for (const w of S.walls) { box(w,'#120d30'); box({x:w.x, y:w.y, w:w.w, h:3},'#0ff',8); }
  for (const m of S.movers) box(m,'#0ff',12);
  for (const r of plates()) box(r, S.open?'#3f9':'#fc0', 10);
  if (!S.open) for (const r of doors()) box(r,'#a4fc',14);
  for (const r of lasers()) box(r,'#f24',16);
  for (const [x,blink] of S.d.l||[]) if (blink && S.t%180>150) box({x:x*T+19, y:0, w:2, h:480},'#f246'); // warning
  const [ex,ey] = S.d.x;
  g.strokeStyle = g.shadowColor = '#f4f'; g.lineWidth = 4; g.shadowBlur = 16;
  g.beginPath(); g.ellipse(ex*T+20, ey*T+20, 14+3*Math.sin(frame/10), 20, 0, 0, 7); g.stroke(); g.shadowBlur = 0;
  S.d.o.forEach(([x,y],k) => { if (!S.got.has(k)) orb(x*T+20, y*T+20+3*Math.sin(frame/15+k), 7, '#ff6'); });
  for (const n of S.drones) { box(n,'#701838',10); orb(n.x+14, n.y+12, 5, '#f36'); }
  g.globalAlpha = .55;
  for (const e of S.echoes) { box(e,'#c6f',14); box({x:e.x+5, y:e.y+8, w:14, h:4},'#fff'); }
  g.globalAlpha = 1;
  box(S.p, S.rec?'#f6c':'#5ff', 16); box({x:S.p.x+(S.p.vx<0?2:8), y:S.p.y+8, w:14, h:5},'#102');
  for (const q of parts) box({x:q.x, y:q.y, w:4, h:4}, q.c);

  g.fillStyle = '#fff'; g.font = 'bold 18px system-ui,sans-serif';
  g.fillText(`Level ${S.i+1}   ♥ ${S.lives}   Energy ${S.got.size}/${S.d.o.length}   Score ${S.got.size*100}   Echoes ${S.echoes.length}/${S.d.e}`, 12, 26);
  g.fillText(S.d.tip, 12, 52);
  if (S.rec) {
    box({x:12, y:64, w:240*(1-S.rec.path.length/MAX), h:8},'#f36',8);
    g.fillText(`REC ${((MAX-S.rec.path.length)/60).toFixed(1)}s`, 264, 74);
  }
}

/* ---------- Menus ---------- */
function show() {
  ui.innerHTML = '';
  const add = (tag, s) => { const e = document.createElement(tag); e.textContent = s; ui.append(e); return e; };
  const btn = (s, fn, off) => {
    const b = add('button', s); b.disabled = !!off;
    b.onclick = () => { wake(); tone(600,.06); fn(); };
  };
  const go = m => { mode = m; show(); };
  const muteBtn = () => btn(save.mute?'Unmute':'Mute', () => { save.mute = !save.mute; store(); show(); });
  $('#pad').style.visibility = $('#pause').style.visibility = mode==='play' ? 'visible' : 'hidden';

  if (mode==='menu') {
    add('h1','ECHO SHIFT'); add('p','Beyond Reality');
    btn('Play', () => load(save.open));
    btn('Levels', () => go('levels'));
    btn('Stats and achievements', () => go('stats'));
    btn('Settings', () => go('settings'));
  } else if (mode==='levels') {
    add('h2','Neon City');
    LEVELS.forEach((l,i) => btn(`${i+1}. ${l.name}${save.best[i] ? ` (best ${save.best[i]})` : ''}`, () => load(i), i>save.open));
    btn('Back', () => go('menu'));
  } else if (mode==='stats') {
    add('h2','Stats');
    add('p', `Energy collected: ${save.orbs}. Falls: ${save.falls}.`);
    ['First Echo','Collector','Flawless','City Cleared'].forEach(a => add('p', (save.ach.includes(a)?'★ ':'☆ ')+a));
    btn('Back', () => go('menu'));
  } else if (mode==='settings') {
    add('h2','Settings'); add('p','Volume');
    const r = add('input','');
    Object.assign(r, {type:'range', min:0, max:1, step:.05, value:save.vol, ariaLabel:'Volume',
      oninput() { save.vol = +r.value; store(); }});
    muteBtn();
    btn('Fullscreen', () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.());
    add('p','Keys: A/D or arrows, Space jump, E record, R replay, Esc pause');
    btn('Back', () => go('menu'));
  } else if (mode==='pause') {
    add('h2','Paused');
    btn('Resume', () => go('play'));
    btn('Restart level', () => load(S.i));
    muteBtn();
    btn('Main menu', () => go('menu'));
  } else if (mode==='win') {
    add('h2', S.i===LEVELS.length-1 ? 'Neon City cleared' : 'Level complete');
    add('p', `Score ${S.score}. Energy ${S.got.size}/${S.d.o.length}.`);
    if (S.i<LEVELS.length-1) btn('Next level', () => load(S.i+1));
    btn('Play again', () => load(S.i));
    btn('Main menu', () => go('menu'));
  } else if (mode==='over') {
    add('h2','Game over'); add('p','All three lives are gone.');
    btn('Retry level', () => load(S.i));
    btn('Main menu', () => go('menu'));
  }
}

/* ---------- Input ---------- */
function press(k) {
  wake();
  if (k==='pause') {
    if (mode==='play' || mode==='pause') { mode = mode==='play'?'pause':'play'; held = {}; show(); }
    return;
  }
  if (mode!=='play') return;
  held[k] = true;
  if (k==='jump') jump();
  if (k==='rec') record();
  if (k==='replay') { S.echoes.forEach(e => e.f = 0); tone(700,.3,'sine',.3,250); }
}
const KEYS = {KeyA:'left', ArrowLeft:'left', KeyD:'right', ArrowRight:'right', Space:'jump', KeyW:'jump', ArrowUp:'jump', KeyE:'rec', KeyR:'replay', Escape:'pause'};
onkeydown = e => {
  const k = KEYS[e.code];
  if (k && (mode==='play' || k==='pause')) { e.preventDefault(); if (!e.repeat) press(k); }
};
onkeyup = e => held[KEYS[e.code]] = false;
onblur = () => held = {};
oncontextmenu = e => e.preventDefault();
document.onvisibilitychange = () => { if (document.hidden && mode==='play') press('pause'); };
document.querySelectorAll('#pad button').forEach(b => {
  b.onpointerdown = e => { e.preventDefault(); press(b.dataset.k); };
  b.onpointerup = b.onpointercancel = b.onpointerleave = () => held[b.dataset.k] = false;
});
$('#pause').onclick = e => { e.currentTarget.blur(); press('pause'); };

let last = 0, acc = 0;
function loop(t) {
  acc += Math.min(t-last, 100); last = t;
  while (acc >= 1000/60) { if (mode==='play') step(); acc -= 1000/60; }
  draw();
  requestAnimationFrame(loop);
}
show();
requestAnimationFrame(loop);
