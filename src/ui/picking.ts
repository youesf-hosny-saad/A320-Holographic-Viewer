// Hover / click picking: highlights the part, shows a label with a leader line, and an info panel on click.
import * as THREE from 'three';
import { pickables } from '../core/registry';
import { setPartHighlight } from '../materials/holo';
import { PARTS } from '../data/parts';

export class Picking {
  private ray = new THREE.Raycaster(); private ndc = new THREE.Vector2(); private hover: string | null = null; private moved = false; private down = new THREE.Vector2();
  private label = document.getElementById('label')!; private info = document.getElementById('info')!; private line = document.getElementById('leaderLine')!;
  private anchor = new THREE.Vector3(); enabled = true;

  constructor(private canvas: HTMLCanvasElement, private camera: THREE.PerspectiveCamera) {
    canvas.addEventListener('pointermove', (e) => { this.ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); this.moved = true; this.mx = e.clientX; this.my = e.clientY; });
    canvas.addEventListener('pointerdown', (e) => this.down.set(e.clientX, e.clientY));
    canvas.addEventListener('pointerup', (e) => { if (this.down.distanceTo(new THREE.Vector2(e.clientX, e.clientY)) < 4 && this.hover) this.showInfo(this.hover); else if (this.down.distanceTo(new THREE.Vector2(e.clientX, e.clientY)) < 4) this.info.style.display = 'none'; });
  }
  private mx = 0; private my = 0;

  update() {
    if (!this.enabled) { this.clear(); return; }
    if (this.moved) {
      this.moved = false;
      this.ray.setFromCamera(this.ndc, this.camera);
      const hit = this.ray.intersectObjects(pickables.filter((o) => o.parent && isVisibleChain(o)), false)[0];
      const part = hit ? (hit.object.userData.part as string) : null;
      if (part !== this.hover) { this.hover = part; setPartHighlight(part); }
      if (hit) this.anchor.copy(hit.point);
    }
    if (this.hover) {
      const p = this.anchor.clone().project(this.camera); const x = (p.x * 0.5 + 0.5) * innerWidth, y = (-p.y * 0.5 + 0.5) * innerHeight;
      const lx = Math.min(innerWidth - 220, x + 70), ly = Math.max(20, y - 60);
      this.label.style.display = 'block'; this.label.style.left = `${lx}px`; this.label.style.top = `${ly - 10}px`; this.label.textContent = PARTS[this.hover]?.title ?? this.hover;
      this.line.setAttribute('points', `${x},${y} ${lx - 6},${ly} ${lx},${ly}`);
    } else this.clear();
  }
  private clear() { this.label.style.display = 'none'; this.line.setAttribute('points', ''); if (this.hover) { this.hover = null; setPartHighlight(null); } }
  private showInfo(part: string) {
    const p = PARTS[part]; if (!p) return;
    this.info.innerHTML = `<h3>${p.title}</h3><table>${p.rows.map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join('')}</table>${p.note ? `<p style="opacity:.7">${p.note}</p>` : ''}`;
    this.info.style.display = 'block';
  }
}
/** An object is pickable only if it and every ancestor are visible (category toggles set .visible on the leaf). */
function isVisibleChain(o: THREE.Object3D) { for (let p: THREE.Object3D | null = o; p; p = p.parent) if (!p.visible) return false; return true; }
