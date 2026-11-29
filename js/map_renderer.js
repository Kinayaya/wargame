(function () {
  const MAP = window.WORLD_MAP_DATA;
  const NDATA = window.GAME_NATIONS_DATA;

  class MapRenderer {
    constructor(canvas, engine, callbacks) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.engine = engine;
      this.callbacks = callbacks || {};

      this.cam = { x: 0, y: 0, scale: 1 };
      this.mapMode = 'political'; // political | faction | ideology | military | coastal
      this.selectedProvId = null;
      this.hoverProvId = null;
      this.moveSourceProvId = null; // When user activates Move/Attack mode

      this.provPaths = [];
      this.provBBoxes = [];
      this.arcPaths = [];
      this.isDragging = false;
      this.dragMoved = false;
      this.lastMouse = { x: 0, y: 0 };

      this.buildPaths();
      this.bindEvents();
      this.resize();
      this.resetCamera();
    }

    buildPaths() {
      for (const p of MAP.provinces) {
        const path = new Path2D();
        let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        for (const ring of p.r) {
          if (ring.length < 6) continue;
          path.moveTo(ring[0], ring[1]);
          for (let i = 0; i < ring.length; i += 2) {
            const rx = ring[i], ry = ring[i + 1];
            if (i > 0) path.lineTo(rx, ry);
            if (rx < minX) minX = rx;
            if (ry < minY) minY = ry;
            if (rx > maxX) maxX = rx;
            if (ry > maxY) maxY = ry;
          }
          path.closePath();
        }
        this.provPaths.push(path);
        this.provBBoxes.push({ minX, minY, maxX, maxY });
      }

      for (const a of MAP.arcs) {
        const pts = a[2];
        const path = new Path2D();
        if (pts.length >= 4) {
          path.moveTo(pts[0], pts[1]);
          for (let i = 2; i < pts.length; i += 2) {
            path.lineTo(pts[i], pts[i + 1]);
          }
        }
        this.arcPaths.push({ left: a[0], right: a[1], path });
      }
    }

    resize() {
      const rect = this.canvas.parentElement.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      this.canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      this.dpr = dpr;
      this.viewW = rect.width;
      this.viewH = rect.height;
    }

    resetCamera() {
      const sx = this.viewW / MAP.width;
      const sy = this.viewH / MAP.height;
      const scale = Math.max(0.45, Math.min(sx, sy) * 1.04);
      this.cam.scale = scale;
      this.cam.x = (this.viewW - MAP.width * scale) * 0.5;
      this.cam.y = (this.viewH - MAP.height * scale) * 0.5;
    }

    focusCountry(code) {
      if (!this.engine.state) return;
      const owned = this.engine.getOwnedProvinces(code);
      if (owned.length === 0) return;
      const cap = this.engine.state.provinces[this.engine.state.countries[code].capitalId] || owned[0];
      const targetScale = Math.max(1.8, Math.min(4.2, 16 / Math.sqrt(owned.reduce((s, p) => s + p.area, 0) + 1)));
      this.cam.scale = targetScale;
      this.cam.x = this.viewW * 0.5 - cap.cx * targetScale;
      this.cam.y = this.viewH * 0.5 - cap.cy * targetScale;
    }

    focusProvince(provId) {
      const p = this.engine.state?.provinces[provId];
      if (!p) return;
      this.cam.scale = Math.max(this.cam.scale, 2.5);
      this.cam.x = this.viewW * 0.5 - p.cx * this.cam.scale;
      this.cam.y = this.viewH * 0.5 - p.cy * this.cam.scale;
    }

    zoomAt(factor, sx, sy) {
      const oldS = this.cam.scale;
      const newS = Math.max(0.42, Math.min(18, oldS * factor));
      const wx = (sx - this.cam.x) / oldS;
      const wy = (sy - this.cam.y) / oldS;
      this.cam.scale = newS;
      this.cam.x = sx - wx * newS;
      this.cam.y = sy - wy * newS;
    }

    screenToWorld(sx, sy) {
      return {
        x: (sx - this.cam.x) / this.cam.scale,
        y: (sy - this.cam.y) / this.cam.scale
      };
    }

    hitTest(sx, sy) {
      const w = this.screenToWorld(sx, sy);
      const ctx = this.ctx;
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      for (let i = 0; i < this.provBBoxes.length; i++) {
        const bb = this.provBBoxes[i];
        if (w.x < bb.minX || w.x > bb.maxX || w.y < bb.minY || w.y > bb.maxY) continue;
        if (ctx.isPointInPath(this.provPaths[i], w.x, w.y)) {
          ctx.restore();
          return i;
        }
      }
      ctx.restore();
      return null;
    }

    bindEvents() {
      this.canvas.addEventListener('mousedown', (e) => {
        if (e.button === 0) {
          this.isDragging = true;
          this.dragMoved = false;
          this.lastMouse = { x: e.clientX, y: e.clientY };
        }
      });

      window.addEventListener('mousemove', (e) => {
        const rect = this.canvas.getBoundingClientRect();
        const sx = e.clientX - rect.left;
        const sy = e.clientY - rect.top;
        if (this.isDragging) {
          const dx = e.clientX - this.lastMouse.x;
          const dy = e.clientY - this.lastMouse.y;
          if (Math.abs(dx) > 3 || Math.abs(dy) > 3) this.dragMoved = true;
          this.cam.x += dx;
          this.cam.y += dy;
          this.lastMouse = { x: e.clientX, y: e.clientY };
        } else if (sx >= 0 && sy >= 0 && sx <= rect.width && sy <= rect.height) {
          const hit = this.hitTest(sx, sy);
          if (hit !== this.hoverProvId) {
            this.hoverProvId = hit;
            if (this.callbacks.onHover) this.callbacks.onHover(hit);
          }
        }
      });

      window.addEventListener('mouseup', (e) => {
        if (e.button === 0 && this.isDragging) {
          this.isDragging = false;
          if (!this.dragMoved) {
            const rect = this.canvas.getBoundingClientRect();
            const sx = e.clientX - rect.left;
            const sy = e.clientY - rect.top;
            if (sx >= 0 && sy >= 0 && sx <= rect.width && sy <= rect.height) {
              const hit = this.hitTest(sx, sy);
              if (this.callbacks.onSelect) this.callbacks.onSelect(hit);
            }
          }
        }
      });

      this.canvas.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        const rect = this.canvas.getBoundingClientRect();
        const hit = this.hitTest(e.clientX - rect.left, e.clientY - rect.top);
        if (this.callbacks.onRightClick) this.callbacks.onRightClick(hit);
      });

      this.canvas.addEventListener('wheel', (e) => {
        e.preventDefault();
        const rect = this.canvas.getBoundingClientRect();
        const sx = e.clientX - rect.left;
        const sy = e.clientY - rect.top;
        const factor = e.deltaY < 0 ? 1.16 : 0.86;
        this.zoomAt(factor, sx, sy);
      }, { passive: false });
    }

    getProvinceFill(prov) {
      const st = this.engine.state;
      const c = st.countries[prov.owner];
      if (!c) return '#27313d';

      if (this.mapMode === 'political') {
        return c.color;
      }
      if (this.mapMode === 'faction') {
        if (c.faction && st.factions[c.faction]) return st.factions[c.faction].color;
        return '#283240';
      }
      if (this.mapMode === 'ideology') {
        return NDATA.ideologies[c.ideology]?.color || '#64748b';
      }
      if (this.mapMode === 'military') {
        const pCode = st.playerCode;
        if (prov.owner === pCode) return '#1d4ed8';
        if (this.engine.isAtWar(pCode, prov.owner)) return '#dc2626';
        if (this.engine.areAllies(pCode, prov.owner)) return '#0ea5e9';
        return '#26303d';
      }
      if (this.mapMode === 'coastal') {
        if (prov.factories >= 3) return '#f59e0b';
        if (prov.factories >= 1) return '#0d9488';
        return prov.coastal ? '#1e3a5f' : '#232c38';
      }
      return c.color;
    }

    render() {
      const ctx = this.ctx;
      const st = this.engine.state;
      ctx.save();
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

      // War-room deep ocean background with subtle tactical grid
      ctx.fillStyle = '#070d16';
      ctx.fillRect(0, 0, this.viewW, this.viewH);

      if (!st) { ctx.restore(); return; }

      ctx.translate(this.cam.x, this.cam.y);
      ctx.scale(this.cam.scale, this.cam.scale);

      const s = this.cam.scale;
      // Subtle latitude/longitude grid in world space
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.05)';
      ctx.lineWidth = 1 / s;
      for (let gx = 0; gx <= MAP.width; gx += 120) {
        ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, MAP.height); ctx.stroke();
      }
      for (let gy = 0; gy <= MAP.height; gy += 110) {
        ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(MAP.width, gy); ctx.stroke();
      }

      // 1. Fill all provinces
      const provs = st.provinces;
      for (let i = 0; i < provs.length; i++) {
        const p = provs[i];
        const fill = this.getProvinceFill(p);
        ctx.fillStyle = fill;
        ctx.fill(this.provPaths[i]);
        // Thin matching fill stroke eliminates anti-alias sub-pixel seams inside multi-polygon provinces
        ctx.strokeStyle = fill;
        ctx.lineWidth = 0.65 / s;
        ctx.stroke(this.provPaths[i]);
      }

      // Highlight hovered / selected / moveSource
      if (this.hoverProvId !== null && provs[this.hoverProvId]) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
        ctx.fill(this.provPaths[this.hoverProvId]);
      }
      if (this.selectedProvId !== null && provs[this.selectedProvId]) {
        ctx.fillStyle = 'rgba(56, 189, 248, 0.24)';
        ctx.fill(this.provPaths[this.selectedProvId]);
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2.0 / s;
        ctx.stroke(this.provPaths[this.selectedProvId]);
      }
      if (this.moveSourceProvId !== null && provs[this.moveSourceProvId]) {
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 2.4 / s;
        ctx.stroke(this.provPaths[this.moveSourceProvId]);
      }

      // 2. Render Borders via Arcs
      const showInternal = s >= 1.15;
      if (showInternal) {
        ctx.strokeStyle = 'rgba(10, 15, 22, 0.35)';
        ctx.lineWidth = 0.7 / s;
        ctx.beginPath();
        for (const arc of this.arcPaths) {
          if (arc.right >= 0 && provs[arc.left].owner === provs[arc.right].owner) {
            ctx.stroke(arc.path);
          }
        }
      }

      // Coastlines
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.28)';
      ctx.lineWidth = 0.9 / s;
      for (const arc of this.arcPaths) {
        if (arc.right === -1) ctx.stroke(arc.path);
      }

      // International borders & War Frontlines
      const pulse = 0.65 + 0.35 * Math.sin(Date.now() * 0.006);
      for (const arc of this.arcPaths) {
        if (arc.right < 0) continue;
        const o1 = provs[arc.left].owner;
        const o2 = provs[arc.right].owner;
        if (o1 === o2) continue;
        if (this.engine.isAtWar(o1, o2)) {
          ctx.strokeStyle = `rgba(239, 68, 68, ${pulse.toFixed(2)})`;
          ctx.lineWidth = 2.4 / s;
        } else {
          ctx.strokeStyle = 'rgba(8, 12, 18, 0.85)';
          ctx.lineWidth = 1.25 / s;
        }
        ctx.stroke(arc.path);
      }

      // 3. Sea-strait connectors when zoomed in
      if (s >= 1.4) {
        ctx.save();
        ctx.setLineDash([3 / s, 3 / s]);
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.32)';
        ctx.lineWidth = 1 / s;
        for (const p of provs) {
          for (const sid of p.straits) {
            if (sid > p.id) {
              const sp = provs[sid];
              ctx.beginPath();
              ctx.moveTo(p.cx, p.cy);
              ctx.lineTo(sp.cx, sp.cy);
              ctx.stroke();
            }
          }
        }
        ctx.restore();
      }

      // 4. Capitals
      for (const c of Object.values(st.countries)) {
        const cap = provs[c.capitalId];
        if (!cap || cap.owner !== c.code) continue;
        const isPlayable = !!NDATA.playable[c.code];
        if (!isPlayable && s < 1.3) continue;
        const r = (isPlayable ? 3.2 : 2.1) / s;
        ctx.fillStyle = c.code === st.playerCode ? '#facc15' : '#e2e8f0';
        ctx.beginPath();
        ctx.arc(cap.cx, cap.cy, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 0.9 / s;
        ctx.stroke();
      }

      // 5. Stationed Unit Counters (NATO style boxes)
      const invS = 1 / s;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const p of provs) {
        const total = p.units.infantry + p.units.tanks;
        if (total <= 0) continue;
        // Filter clutter when zoomed all the way out: always show player, enemies, allies, and capitals
        const isRel = p.owner === st.playerCode || this.engine.isAtWar(st.playerCode, p.owner) || this.engine.areAllies(st.playerCode, p.owner);
        if (s < 1.25 && !isRel && !p.isCapital) continue;

        const w = 27 * invS;
        const h = 11.5 * invS;
        const x = p.cx - w * 0.5;
        const y = p.cy - h * 0.5 - (p.isCapital ? 6 * invS : 0);

        let bg = '#1e293b', border = '#94a3b8';
        if (p.owner === st.playerCode) { bg = '#0f3b2e'; border = '#34d399'; }
        else if (this.engine.isAtWar(st.playerCode, p.owner)) { bg = '#450a0a'; border = '#f87171'; }
        else if (this.engine.areAllies(st.playerCode, p.owner)) { bg = '#0c2d48'; border = '#38bdf8'; }

        ctx.fillStyle = bg;
        ctx.fillRect(x, y, w, h);
        ctx.strokeStyle = border;
        ctx.lineWidth = 1.1 * invS;
        ctx.strokeRect(x, y, w, h);

        ctx.fillStyle = '#f8fafc';
        ctx.font = `bold ${6.8 * invS}px monospace`;
        const txt = p.units.tanks > 0 ? `${p.units.infantry}·${p.units.tanks}T` : `${p.units.infantry}`;
        ctx.fillText(txt, p.cx, y + h * 0.52);
      }

      // 6. Animated Moving Troops
      for (const m of st.movements) {
        const p1 = provs[m.path[m.pathIdx]];
        const p2 = provs[m.path[m.pathIdx + 1]];
        if (!p1 || !p2) continue;
        const mx = p1.cx + (p2.cx - p1.cx) * m.progress;
        const my = p1.cy + (p2.cy - p1.cy) * m.progress;

        // Draw planned route line
        ctx.save();
        ctx.strokeStyle = m.owner === st.playerCode ? '#38bdf8' : '#f87171';
        ctx.lineWidth = 1.5 * invS;
        ctx.setLineDash([4 * invS, 3 * invS]);
        ctx.beginPath();
        ctx.moveTo(mx, my);
        for (let k = m.pathIdx + 1; k < m.path.length; k++) {
          ctx.lineTo(provs[m.path[k]].cx, provs[m.path[k]].cy);
        }
        ctx.stroke();
        ctx.restore();

        // Moving unit badge
        const r = 6.5 * invS;
        ctx.fillStyle = m.owner === st.playerCode ? '#0284c7' : (this.engine.isAtWar(st.playerCode, m.owner) ? '#dc2626' : '#475569');
        ctx.beginPath();
        ctx.arc(mx, my, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#f8fafc';
        ctx.lineWidth = 1.2 * invS;
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.font = `bold ${7 * invS}px monospace`;
        ctx.fillText(m.isSea ? '⛴' : `${m.units.infantry + m.units.tanks}`, mx, my + 0.5 * invS);
      }

      // 7. Active Battles
      for (const b of Object.values(st.battles)) {
        const p = provs[b.provId];
        if (!p) continue;
        const bx = p.cx;
        const by = p.cy - 14 * invS;
        const bw = 28 * invS;
        const bh = 12 * invS;

        ctx.fillStyle = '#7f1d1d';
        ctx.fillRect(bx - bw * 0.5, by - bh * 0.5, bw, bh);
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 1.3 * invS;
        ctx.strokeRect(bx - bw * 0.5, by - bh * 0.5, bw, bh);

        // Progress bar inside battle badge
        ctx.fillStyle = '#22c55e';
        ctx.fillRect(bx - bw * 0.5 + 1 * invS, by + bh * 0.5 - 3 * invS, (bw - 2 * invS) * (b.progress / 100), 2 * invS);

        ctx.fillStyle = '#fef08a';
        ctx.font = `bold ${7.5 * invS}px monospace`;
        ctx.fillText(`⚔${Math.round(b.progress)}%`, bx, by - 0.5 * invS);
      }

      ctx.restore();
    }
  }

  window.MapRenderer = MapRenderer;
})();
