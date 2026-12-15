// Holographic control-centre dashboard rendered to a CanvasTexture (≈10 fps live update):
// title, process-flow icon nodes, animated bar chart, scrolling line graph and a live data table.
import * as THREE from 'three';
import { reg } from '../core/registry';
import { DIM } from './dims';

const STAGES = ['FUSELAGE JOIN', 'WING MATING', 'ENGINE HANG', 'CABIN FIT-OUT', 'SYSTEMS TEST', 'PAINT & LIVERY', 'GROUND TEST', 'FIRST FLIGHT'];
const C = { bg: 'rgba(0,14,26,0.82)', line: '#1fb7ff', core: '#00e5ff', dim: '#0a5e80', warn: '#ff9a2a', ok: '#38ff9a' };

export class Dashboard {
  canvas = document.createElement('canvas');
  tex: THREE.CanvasTexture;
  meshes: THREE.Mesh[] = [];
  private g: CanvasRenderingContext2D;
  private last = 0;
  private series: number[] = Array.from({ length: 60 }, (_, i) => 50 + 20 * Math.sin(i / 6));
  private prog = STAGES.map((_, i) => Math.max(0, 100 - i * 14));

  constructor() {
    this.canvas.width = 2048; this.canvas.height = 1152;
    this.g = this.canvas.getContext('2d')!;
    this.tex = new THREE.CanvasTexture(this.canvas); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 8;
    this.draw(0);
  }

  /** Create wall-mounted screens; returns a group to add to the hangar. */
  build(): THREE.Group {
    const grp = new THREE.Group(); grp.name = 'dashboards';
    const mat = new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, toneMapped: false, side: THREE.DoubleSide, color: new THREE.Color(1.15, 1.15, 1.15) });
    const y = DIM.groundY - 0.35 + 8;
    const defs: [number, number, number, number, number][] = [[0, y + 1.5, -47.5, 0, 26], [-47.5, y, 12, Math.PI / 2, 15], [47.5, y, -4, -Math.PI / 2, 15]];
    for (const [x, yy, z, ry, w] of defs) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 9 / 16), mat); m.position.set(x, yy, z); m.rotation.y = ry; reg('env', m, true); grp.add(m); this.meshes.push(m);
      const f = new THREE.Mesh(new THREE.PlaneGeometry(w + 0.5, w * 9 / 16 + 0.5), new THREE.MeshBasicMaterial({ color: 0x03121c })); f.position.copy(m.position); f.rotation.copy(m.rotation);
      f.translateZ(-0.05); grp.add(f);
    }
    return grp;
  }

  update(t: number) { if (t - this.last < 0.1) return; this.last = t; this.draw(t); this.tex.needsUpdate = true; }

  private icon(g: CanvasRenderingContext2D, kind: number, x: number, y: number, r: number) {
    g.save(); g.translate(x, y); g.strokeStyle = C.core; g.lineWidth = 4; g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.stroke();
    g.beginPath();
    switch (kind % 4) {
      case 0: g.moveTo(-r * .6, 0); g.lineTo(r * .6, 0); g.moveTo(0, -r * .6); g.lineTo(0, r * .6); g.moveTo(-r * .3, r * .5); g.lineTo(r * .3, r * .5); break;       // plane-ish
      case 1: g.arc(0, 0, r * .45, 0, Math.PI * 2); g.moveTo(r * .45, 0); g.arc(0, 0, r * .2, 0, Math.PI * 2); break;                                                     // engine
      case 2: for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; g.moveTo(Math.cos(a) * r * .3, Math.sin(a) * r * .3); g.lineTo(Math.cos(a) * r * .6, Math.sin(a) * r * .6); } break; // gear
      default: g.rect(-r * .45, -r * .35, r * .9, r * .7); g.moveTo(-r * .45, 0); g.lineTo(r * .45, 0); break;                                                           // panel
    }
    g.stroke(); g.restore();
  }

  private draw(t: number) {
    const g = this.g, W = 2048, H = 1152;
    g.clearRect(0, 0, W, H); g.fillStyle = C.bg; g.fillRect(0, 0, W, H);
    g.strokeStyle = C.line; g.lineWidth = 3; g.strokeRect(14, 14, W - 28, H - 28);
    for (const [x, y] of [[14, 14], [W - 14, 14], [14, H - 14], [W - 14, H - 14]]) { g.fillStyle = C.core; g.fillRect(x - 12, y - 12, 24, 24); }
    // title
    g.fillStyle = C.core; g.font = '700 70px Inter, Arial'; g.textAlign = 'center'; g.fillText('A320 PRODUCTION FLOW & STAGES', W / 2, 110);
    g.fillStyle = C.dim; g.fillRect(100, 130, W - 200, 3);
    // process flow nodes
    const n = STAGES.length;
    for (let i = 0; i < n; i++) {
      const x = 170 + i * ((W - 340) / (n - 1)), y = 260; const done = this.prog[i] >= 100;
      if (i < n - 1) { g.strokeStyle = done ? C.ok : C.dim; g.lineWidth = 4; g.beginPath(); g.moveTo(x + 62, y); g.lineTo(x + (W - 340) / (n - 1) - 62, y); g.stroke(); }
      this.icon(g, i, x, y, 52);
      g.fillStyle = done ? C.ok : this.prog[i] > 0 ? C.warn : C.dim; g.beginPath(); g.arc(x + 44, y - 44, 11, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#bfefff'; g.font = '500 24px Inter, Arial'; g.fillText(STAGES[i], x, y + 100);
    }
    // bar chart (left)
    const bx = 120, by = 470, bw = 620, bh = 520;
    this.panel(g, bx, by, bw, bh, 'WEEKLY THROUGHPUT (UNITS)');
    for (let i = 0; i < 10; i++) {
      const v = 0.35 + 0.55 * Math.abs(Math.sin(i * 1.7 + t * 0.7)); const h = v * (bh - 130);
      g.fillStyle = i % 3 === 0 ? C.warn : C.core; g.globalAlpha = 0.85; g.fillRect(bx + 40 + i * 56, by + bh - 40 - h, 38, h); g.globalAlpha = 1;
    }
    // line graph (centre)
    const lx = 790, lw = 620;
    this.panel(g, lx, by, lw, bh, 'ASSEMBLY LINE RATE (LIVE)');
    if (Math.floor(t * 10) % 3 === 0) { this.series.push(Math.max(10, Math.min(95, this.series[this.series.length - 1] + (Math.random() - 0.5) * 14))); this.series.shift(); }
    g.strokeStyle = C.core; g.lineWidth = 4; g.beginPath();
    this.series.forEach((v, i) => { const x = lx + 30 + i * ((lw - 60) / 59), y = by + bh - 50 - (v / 100) * (bh - 140); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke();
    g.strokeStyle = 'rgba(31,183,255,0.2)'; g.lineWidth = 1; for (let i = 0; i < 6; i++) { const y = by + 90 + i * ((bh - 140) / 5); g.beginPath(); g.moveTo(lx + 20, y); g.lineTo(lx + lw - 20, y); g.stroke(); }
    // table (right)
    const tx = 1440, tw = 490;
    this.panel(g, tx, by, tw, bh, 'STAGE STATUS');
    g.font = '500 26px Inter, Arial'; g.textAlign = 'left';
    for (let i = 0; i < n; i++) {
      this.prog[i] = Math.min(100, Math.max(0, this.prog[i] + (i === Math.floor(t / 4) % n ? 0.05 : 0) + (Math.sin(t + i) * 0.02)));
      const y = by + 110 + i * 48; const p = this.prog[i];
      g.fillStyle = '#9fdcf0'; g.fillText(STAGES[i].slice(0, 12), tx + 20, y);
      g.fillStyle = C.dim; g.fillRect(tx + 250, y - 20, 140, 18); g.fillStyle = p >= 100 ? C.ok : C.core; g.fillRect(tx + 250, y - 20, 1.4 * p, 18);
      g.fillStyle = p >= 100 ? C.ok : p > 0 ? C.warn : C.dim; g.fillText(`${p.toFixed(0)}%`, tx + 405, y);
    }
    // footer KPIs
    g.textAlign = 'left'; g.font = '600 34px Inter, Arial'; g.fillStyle = C.core;
    const k = [`CYCLE ${(36 + Math.sin(t) * 0.4).toFixed(1)} h`, `OEE ${(91 + Math.sin(t * 0.5) * 2).toFixed(1)} %`, `DEFECTS ${Math.floor(3 + 2 * Math.abs(Math.sin(t * 0.3)))}`, `MSN ${(10240 + Math.floor(t / 8)).toString()}`];
    k.forEach((s, i) => g.fillText(s, 140 + i * 470, 1075));
  }

  private panel(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, title: string) {
    g.fillStyle = 'rgba(0,40,60,0.45)'; g.fillRect(x, y, w, h); g.strokeStyle = C.line; g.lineWidth = 2; g.strokeRect(x, y, w, h);
    g.fillStyle = C.core; g.font = '600 28px Inter, Arial'; g.textAlign = 'left'; g.fillText(title, x + 20, y + 44);
  }
}
