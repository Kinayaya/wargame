(function () {
  const NDATA = window.GAME_NATIONS_DATA;
  const TFDATA = window.GAME_TECH_FOCUS_DATA;

  function fmtNum(n) {
    if (Math.abs(n) >= 1000000) return (n / 1000000).toFixed(2) + 'M';
    if (Math.abs(n) >= 10000) return (n / 1000).toFixed(1) + 'K';
    return Math.round(n).toLocaleString('en-US');
  }

  function fmtDelta(n) {
    const r = Math.round(n * 10) / 10;
    return (r >= 0 ? '+' : '') + r.toFixed(1) + '/d';
  }

  class WarRoomUI {
    constructor(engine, renderer) {
      this.engine = engine;
      this.renderer = renderer;
      this.activeTab = null;
      this.selectedContinent = 'all';
      this.previewNation = 'TWN';
      this.diploFilter = 'major'; // major | neighbors | wars | all
      this.diploSearch = '';
      this.diploTarget = null;
      this.deployTargetProvId = null;

      this.bindStaticUI();
      this.renderStartModal();
    }

    bindStaticUI() {
      // Speed controls
      document.getElementById('speed-bar').addEventListener('click', (e) => {
        const btn = e.target.closest('.speed-btn');
        if (!btn || !this.engine.state) return;
        this.engine.state.speed = Number(btn.dataset.speed);
        this.updateSpeedButtons();
      });

      window.addEventListener('keydown', (e) => {
        if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
        if (!this.engine.state) return;
        if (e.code === 'Space') {
          e.preventDefault();
          this.engine.state.speed = this.engine.state.speed === 0 ? 3 : 0;
          this.updateSpeedButtons();
        } else if (e.key >= '1' && e.key <= '5') {
          this.engine.state.speed = Number(e.key);
          this.updateSpeedButtons();
        } else if (e.key === 'Escape') {
          this.cancelMoveMode();
        }
      });

      // Nav rail
      document.getElementById('nav-rail').addEventListener('click', (e) => {
        const btn = e.target.closest('.nav-btn');
        if (!btn || !this.engine.state) return;
        const tab = btn.dataset.tab;
        if (this.activeTab === tab) {
          this.closeDrawer();
        } else {
          this.openTab(tab);
        }
      });

      document.getElementById('btn-close-drawer').addEventListener('click', () => this.closeDrawer());
      document.getElementById('btn-close-insp').addEventListener('click', () => {
        this.renderer.selectedProvId = null;
        document.getElementById('right-inspector').classList.add('hidden');
      });

      document.getElementById('btn-cancel-move').addEventListener('click', () => this.cancelMoveMode());
      document.getElementById('btn-close-deploy').addEventListener('click', () => {
        document.getElementById('modal-deploy').classList.add('hidden');
      });

      document.getElementById('btn-change-nation').addEventListener('click', () => {
        if (this.engine.state) this.engine.state.speed = 0;
        this.updateSpeedButtons();
        this.renderStartModal();
        document.getElementById('modal-start').classList.remove('hidden');
      });

      document.getElementById('btn-quick-load-saved').addEventListener('click', () => {
        this.tryQuickLoad();
      });

      // Map modes & zoom
      document.getElementById('map-modes').addEventListener('click', (e) => {
        const btn = e.target.closest('.mode-btn');
        if (!btn) return;
        this.renderer.mapMode = btn.dataset.mode;
        document.querySelectorAll('#map-modes .mode-btn').forEach(b => b.classList.toggle('active', b === btn));
      });

      document.getElementById('btn-zoom-in').addEventListener('click', () => {
        this.renderer.zoomAt(1.3, this.renderer.viewW * 0.5, this.renderer.viewH * 0.5);
      });
      document.getElementById('btn-zoom-out').addEventListener('click', () => {
        this.renderer.zoomAt(0.77, this.renderer.viewW * 0.5, this.renderer.viewH * 0.5);
      });
      document.getElementById('btn-zoom-home').addEventListener('click', () => {
        if (this.engine.state) this.renderer.focusCountry(this.engine.state.playerCode);
      });
      document.getElementById('btn-zoom-world').addEventListener('click', () => {
        this.renderer.resetCamera();
      });
    }

    updateSpeedButtons() {
      const sp = this.engine.state ? this.engine.state.speed : 0;
      document.querySelectorAll('#speed-bar .speed-btn').forEach(b => {
        b.classList.toggle('active', Number(b.dataset.speed) === sp);
      });
    }

    toast(msg, kind = 'info') {
      const box = document.getElementById('toast-container');
      const el = document.createElement('div');
      el.className = 'toast ' + kind;
      el.textContent = msg;
      box.appendChild(el);
      setTimeout(() => el.remove(), 3500);
    }

    // --- START / COUNTRY SELECT MODAL ---

    renderStartModal() {
      const tabsEl = document.getElementById('continent-tabs');
      const gridEl = document.getElementById('country-select-grid');
      const prevEl = document.getElementById('country-preview');

      const conts = [{ id: 'all', name: '全部國家 (18)' }, ...NDATA.continents];
      tabsEl.innerHTML = conts.map(c =>
        `<button class="btn sm ${this.selectedContinent === c.id ? 'primary' : ''}" data-cont="${c.id}">${c.name}</button>`
      ).join('');
      tabsEl.onclick = (e) => {
        const b = e.target.closest('button[data-cont]');
        if (!b) return;
        this.selectedContinent = b.dataset.cont;
        this.renderStartModal();
      };

      const list = Object.values(NDATA.playable).filter(c =>
        this.selectedContinent === 'all' || c.continent === this.selectedContinent
      );

      gridEl.innerHTML = list.map(c => {
        const ideo = NDATA.ideologies[c.ideology];
        const hasCustom = !!TFDATA.focusTrees[c.code];
        return `
          <div class="country-card ${this.previewNation === c.code ? 'selected' : ''}" data-code="${c.code}">
            <div class="row">
              <div class="row" style="gap:6px;">
                <span class="nation-swatch" style="background:${c.color};"></span>
                <strong>${c.name}</strong>
              </div>
              ${hasCustom ? '<span class="badge amber">專屬國策</span>' : '<span class="badge">通用國策</span>'}
            </div>
            <div class="row small muted">
              <span>${ideo.badge} · ${c.faction ? NDATA.factions[c.faction].id : '獨立'}</span>
              <span class="mono">🏭${c.factories}</span>
            </div>
            <div class="row small muted mono">
              <span>歩:${c.infantry} 坦:${c.tanks}</span>
              <span>空:${c.aircraft} 海:${c.ships}</span>
            </div>
          </div>
        `;
      }).join('');

      gridEl.onclick = (e) => {
        const card = e.target.closest('.country-card[data-code]');
        if (!card) return;
        this.previewNation = card.dataset.code;
        this.renderStartModal();
      };

      const p = NDATA.playable[this.previewNation] || NDATA.playable.TWN;
      const ideo = NDATA.ideologies[p.ideology];
      const fac = p.faction ? NDATA.factions[p.faction].name : '無（不結盟）';
      prevEl.innerHTML = `
        <div class="row" style="align-items:flex-start; flex-wrap:wrap; gap:12px;">
          <div style="flex:1; min-width:260px;">
            <div class="row" style="justify-content:flex-start; gap:8px; margin-bottom:6px;">
              <span class="nation-swatch" style="background:${p.color}; width:18px; height:18px;"></span>
              <strong style="font-size:16px;">${p.name} (${p.en})</strong>
              <span class="badge cyan">${ideo.name}</span>
              <span class="badge">${fac}</span>
            </div>
            <div class="muted" style="margin-bottom:8px;">${p.desc}</div>
            <div class="row small mono" style="justify-content:flex-start; gap:14px; flex-wrap:wrap;">
              <span>人口: ${p.popM}M</span>
              <span>金錢: ${p.money}</span>
              <span>武器: ${p.weapons}</span>
              <span>工廠: ${p.factories}</span>
              <span>步兵: ${p.infantry} | 坦克: ${p.tanks} | 飛機: ${p.aircraft} | 船艦: ${p.ships}</span>
            </div>
          </div>
          <button class="btn primary" id="btn-launch-game" style="padding:10px 22px; font-size:14px;">🚀 進入戰情室指揮</button>
        </div>
      `;

      document.getElementById('btn-launch-game').onclick = () => {
        this.engine.initNewGame(p.code);
        document.getElementById('modal-start').classList.add('hidden');
        this.renderer.selectedProvId = null;
        document.getElementById('right-inspector').classList.add('hidden');
        this.renderer.focusCountry(p.code);
        this.updateSpeedButtons();
        this.refreshAll(true);
      };
    }

    // --- TOP BAR & SYNC ---

    refreshAll(forceDrawer = false) {
      if (!this.engine.state) return;
      this.updateTopBar();
      this.updateSpeedButtons();

      // Peace conference popup check
      const peaceModal = document.getElementById('modal-peace');
      if (this.engine.state.pendingPeace) {
        this.renderPeaceModal();
        peaceModal.classList.remove('hidden');
      } else {
        peaceModal.classList.add('hidden');
      }

      if (this.renderer.selectedProvId !== null) {
        this.renderProvinceInspector(this.renderer.selectedProvId);
      }

      if (this.activeTab) {
        const activeEl = document.activeElement;
        const insideDrawer = activeEl && document.getElementById('left-drawer').contains(activeEl) &&
          (activeEl.tagName === 'INPUT' || activeEl.tagName === 'SELECT');
        if (forceDrawer || !insideDrawer) {
          this.renderDrawer();
        }
      }
    }

    updateTopBar() {
      const st = this.engine.state;
      const c = st.countries[st.playerCode];
      if (!c) return;
      const eco = this.engine.getDailyEconomyStats(c.code);
      const mp = this.engine.getManpowerStats(c.code);
      const dep = this.engine.getDeployedUnits(c.code);
      const ideo = NDATA.ideologies[c.ideology];

      document.getElementById('tb-swatch').style.background = c.color;
      document.getElementById('tb-name').textContent = c.name;
      document.getElementById('tb-ideology').textContent = ideo ? ideo.badge : c.ideology;
      document.getElementById('tb-faction').textContent = c.faction && st.factions[c.faction] ? st.factions[c.faction].id : '獨立';

      const warBadge = document.getElementById('tb-war-badge');
      if (c.wars.length > 0) {
        warBadge.classList.remove('hidden');
        warBadge.textContent = `交戰中 (${c.wars.length})`;
      } else {
        warBadge.classList.add('hidden');
      }

      document.getElementById('st-money').textContent = fmtNum(c.money);
      const md = document.getElementById('st-money-d');
      md.textContent = fmtDelta(eco.netMoney);
      md.className = 'delta ' + (eco.netMoney >= 0 ? 'pos' : 'neg');

      document.getElementById('st-weapons').textContent = fmtNum(c.weapons);
      const wd = document.getElementById('st-weapons-d');
      wd.textContent = fmtDelta(eco.netWeapons);
      wd.className = 'delta ' + (eco.netWeapons >= 0 ? 'pos' : 'neg');

      document.getElementById('st-mp').textContent = fmtNum(mp.available);
      document.getElementById('st-mp-pct').textContent = `${(mp.pct * 100).toFixed(1)}%`;
      document.getElementById('st-factories').textContent = eco.factories;
      document.getElementById('st-land').textContent = `${dep.infantry + c.reserve.infantry} / ${dep.tanks + c.reserve.tanks}`;
      document.getElementById('st-air').textContent = c.aircraft;
      document.getElementById('st-navy').textContent = c.ships;
      document.getElementById('st-tension').textContent = `${Math.round(st.worldTension)}%`;
      document.getElementById('tb-clock').textContent = this.engine.getDateInfo().text;
    }

    // --- MAP SELECTION & INSPECTOR ---

    onMapHover(provId) {
      const chip = document.getElementById('hover-chip');
      if (provId === null || !this.engine.state) {
        chip.classList.add('hidden');
        return;
      }
      const p = this.engine.state.provinces[provId];
      const owner = this.engine.state.countries[p.owner];
      const battle = this.engine.state.battles[provId];
      chip.classList.remove('hidden');
      chip.innerHTML = `
        <strong>${p.name}</strong> <span class="muted">(${p.en})</span> ·
        <span style="color:${owner.color}; font-weight:700;">■</span> ${owner.name} ·
        ${p.coastal ? '<span class="badge cyan">沿海</span>' : '<span class="badge">內陸</span>'} ·
        <span class="mono">步:${p.units.infantry} 坦:${p.units.tanks} 🏭:${p.factories}</span>
        ${battle ? `<span class="badge red">⚔️ 激戰中 ${Math.round(battle.progress)}%</span>` : ''}
      `;
    }

    onMapSelect(provId) {
      if (provId === null || !this.engine.state) return;

      // If in Move Mode, execute unit transfer/attack
      if (this.renderer.moveSourceProvId !== null) {
        const srcId = this.renderer.moveSourceProvId;
        if (srcId === provId) {
          this.cancelMoveMode();
          return;
        }
        const src = this.engine.state.provinces[srcId];
        const inf = src.units.infantry;
        const tanks = src.units.tanks;
        const res = this.engine.moveUnitsFromProvince(this.engine.state.playerCode, srcId, provId, inf, tanks);
        if (!res.ok) {
          this.toast(res.err, 'alert');
        } else {
          const dst = this.engine.state.provinces[provId];
          this.toast(`已調動部隊（步兵 ${inf} / 坦克 ${tanks}）前往「${dst.name}」`, 'good');
          this.cancelMoveMode();
        }
        return;
      }

      this.renderer.selectedProvId = provId;
      this.renderProvinceInspector(provId);
    }

    onMapRightClick(provId) {
      if (this.renderer.moveSourceProvId !== null) {
        this.cancelMoveMode();
        return;
      }
      if (provId === null || this.renderer.selectedProvId === null || !this.engine.state) return;
      const src = this.engine.state.provinces[this.renderer.selectedProvId];
      if (src && src.owner === this.engine.state.playerCode && (src.units.infantry + src.units.tanks > 0)) {
        const res = this.engine.moveUnitsFromProvince(
          this.engine.state.playerCode, src.id, provId, src.units.infantry, src.units.tanks
        );
        if (!res.ok) this.toast(res.err, 'alert');
        else this.toast(`部隊已出發前往「${this.engine.state.provinces[provId].name}」`, 'good');
      }
    }

    cancelMoveMode() {
      this.renderer.moveSourceProvId = null;
      document.getElementById('move-banner').classList.add('hidden');
    }

    renderProvinceInspector(provId) {
      const panel = document.getElementById('right-inspector');
      const st = this.engine.state;
      const p = st.provinces[provId];
      if (!p) { panel.classList.add('hidden'); return; }
      panel.classList.remove('hidden');

      const owner = st.countries[p.owner];
      const pCode = st.playerCode;
      const isMine = p.owner === pCode;
      const atWar = this.engine.isAtWar(pCode, p.owner);
      const isAlly = this.engine.areAllies(pCode, p.owner);
      const battle = st.battles[provId];

      document.getElementById('insp-title').textContent = p.name;

      let battleHtml = '';
      if (battle) {
        const attC = st.countries[battle.attacker];
        const defC = st.countries[battle.defender];
        const attD = battle.attDetail || this.engine.computeCombatSide(battle.attacker, battle.attUnits, p.coastal, battle.defender);
        const defD = battle.defDetail || this.engine.computeCombatSide(battle.defender, p.units, p.coastal, battle.attacker);
        battleHtml = `
          <div class="card" style="border-color:#ef4444; background:rgba(127,29,29,0.22);">
            <div class="card-title"><span>⚔️ 省區激戰中</span><span class="mono">${Math.round(battle.progress)}%</span></div>
            <div class="prog-wrap" style="margin-bottom:8px;"><div class="prog-fill amber" style="width:${battle.progress}%"></div></div>
            <div class="row small" style="margin-bottom:4px;">
              <span>攻方: <strong>${attC.name}</strong></span>
              <span class="mono">步:${battle.attUnits.infantry} 坦:${battle.attUnits.tanks} (戰力 ${attD.power.toFixed(1)})</span>
            </div>
            <div class="row small" style="margin-bottom:6px;">
              <span>守方: <strong>${defC.name}</strong></span>
              <span class="mono">步:${p.units.infantry} 坦:${p.units.tanks} (戰力 ${defD.power.toFixed(1)})</span>
            </div>
            <div class="col small">
              <div class="row">
                <span>✈️ 制空權:</span>
                <span>${attD.airSup ? `攻方優勢 +50% (${attD.airPower.toFixed(0)} vs ${defD.airPower.toFixed(0)})` : (defD.airSup ? `守方優勢 +50% (${defD.airPower.toFixed(0)} vs ${attD.airPower.toFixed(0)})` : '雙方均勢')}</span>
              </div>
              <div class="row">
                <span>⚓ 制海權:</span>
                <span>${!p.coastal ? '內陸省份（海軍無法支援/攻擊）' : (attD.navalSup ? `攻方優勢 +50% (${attD.navalPower.toFixed(0)} vs ${defD.navalPower.toFixed(0)})` : (defD.navalSup ? `守方優勢 +50% (${defD.navalPower.toFixed(0)} vs ${attD.navalPower.toFixed(0)})` : '雙方均勢'))}</span>
              </div>
            </div>
          </div>
        `;
      }

      const body = document.getElementById('insp-body');
      body.innerHTML = `
        <div class="card">
          <div class="row" style="margin-bottom:6px;">
            <span class="muted">${p.en}</span>
            ${p.coastal ? '<span class="badge cyan">🌊 沿海省份</span>' : '<span class="badge">⛰️ 內陸省份</span>'}
          </div>
          <div class="row" style="margin-bottom:6px;">
            <span>所屬國家</span>
            <span class="row" style="gap:6px;">
              <span class="nation-swatch" style="background:${owner.color};"></span>
              <strong>${owner.name}</strong>
              ${p.isCapital ? '<span class="badge amber">首都</span>' : ''}
            </span>
          </div>
          <div class="row small">
            <span>統一工廠數量</span>
            <strong class="mono">🏭 ${p.factories}</strong>
          </div>
          <div class="row small" style="margin-top:4px;">
            <span>地區駐軍（步兵 / 坦克）</span>
            <strong class="mono">步 ${p.units.infantry} / 坦 ${p.units.tanks}</strong>
          </div>
        </div>

        ${battleHtml}

        <div class="card col">
          <div class="card-title">戰區指揮指令</div>
          ${(isMine || atWar || isAlly) ? `
            <button class="btn primary" id="btn-insp-deploy">⚔️ 派遣部隊前往此地區</button>
          ` : `
            <div class="muted small">此區屬於非交戰中立國，請先於外交介面取得宣戰理由並宣戰，方可出兵。</div>
          `}
          ${isMine && (p.units.infantry + p.units.tanks > 0) ? `
            <button class="btn amber" id="btn-insp-move">🚩 調動駐軍 / 發起進攻 (或右鍵點擊目標)</button>
          ` : ''}
          ${isMine ? `
            <button class="btn" id="btn-insp-build">🏭 在此省建造工廠（花費 220 金錢）</button>
          ` : ''}
          ${!isMine ? `
            <button class="btn" id="btn-insp-diplo">🌐 開啟與【${owner.name}】的外交面板</button>
          ` : ''}
        </div>
      `;

      const deployBtn = document.getElementById('btn-insp-deploy');
      if (deployBtn) deployBtn.onclick = () => this.openDeployModal(provId);

      const moveBtn = document.getElementById('btn-insp-move');
      if (moveBtn) moveBtn.onclick = () => {
        this.renderer.moveSourceProvId = provId;
        document.getElementById('move-banner-text').textContent = `調動模式：已選取「${p.name}」駐軍，請左鍵點擊目標省份`;
        document.getElementById('move-banner').classList.remove('hidden');
      };

      const buildBtn = document.getElementById('btn-insp-build');
      if (buildBtn) buildBtn.onclick = () => {
        const res = this.engine.buildFactory(pCode, provId);
        if (!res.ok) this.toast(res.err, 'alert');
        else this.toast(`已於「${p.name}」下達工廠建設指令（14天完工）`, 'good');
      };

      const diploBtn = document.getElementById('btn-insp-diplo');
      if (diploBtn) diploBtn.onclick = () => {
        this.diploTarget = owner.code;
        this.openTab('diplomacy');
      };
    }

    openDeployModal(provId) {
      this.deployTargetProvId = provId;
      const st = this.engine.state;
      const p = st.provinces[provId];
      const c = st.countries[st.playerCode];
      const dep = this.engine.getDeployedUnits(c.code);
      const maxInf = c.reserve.infantry + dep.infantry;
      const maxTank = c.reserve.tanks + dep.tanks;

      const body = document.getElementById('deploy-modal-body');
      body.innerHTML = `
        <div class="col" style="gap:10px;">
          <div class="muted">目標地區：<strong>${p.name}</strong>（${st.countries[p.owner].name}）</div>
          <div class="card small">
            <div class="row"><span>待命預備兵力：</span><strong class="mono">步兵 ${c.reserve.infantry} / 坦克 ${c.reserve.tanks}</strong></div>
            <div class="row"><span>各省可用駐軍：</span><strong class="mono">步兵 ${dep.infantry} / 坦克 ${dep.tanks}</strong></div>
            <div class="muted small" style="margin-top:4px;">系統會優先調派預備兵力，不足時自動由最近駐軍抽調並於地圖上行軍前往。</div>
          </div>
          <div class="row">
            <label style="flex:1;">派遣步兵數量 (可用 ${maxInf})
              <input type="number" class="input mono" id="dep-inf" min="0" max="${maxInf}" value="${Math.min(3, maxInf)}" />
            </label>
            <label style="flex:1;">派遣坦克數量 (可用 ${maxTank})
              <input type="number" class="input mono" id="dep-tank" min="0" max="${maxTank}" value="${Math.min(1, maxTank)}" />
            </label>
          </div>
          <div class="row" style="justify-content:flex-end; margin-top:6px;">
            <button class="btn" id="btn-dep-cancel">取消</button>
            <button class="btn primary" id="btn-dep-confirm">確認派遣部隊</button>
          </div>
        </div>
      `;

      document.getElementById('modal-deploy').classList.remove('hidden');
      document.getElementById('btn-dep-cancel').onclick = () => document.getElementById('modal-deploy').classList.add('hidden');
      document.getElementById('btn-dep-confirm').onclick = () => {
        const inf = Math.max(0, parseInt(document.getElementById('dep-inf').value || '0', 10));
        const tank = Math.max(0, parseInt(document.getElementById('dep-tank').value || '0', 10));
        const res = this.engine.dispatchToProvince(c.code, provId, inf, tank, 'auto');
        if (!res.ok) {
          this.toast(res.err, 'alert');
        } else {
          document.getElementById('modal-deploy').classList.add('hidden');
          this.toast(`已派遣 ${res.dispatched} 支作戰部隊朝「${p.name}」前進！`, 'good');
        }
      };
    }

    // --- LEFT DRAWER TABS ---

    openTab(tab) {
      this.activeTab = tab;
      document.querySelectorAll('#nav-rail .nav-btn').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
      document.getElementById('left-drawer').classList.remove('hidden');
      this.renderDrawer();
    }

    closeDrawer() {
      this.activeTab = null;
      document.querySelectorAll('#nav-rail .nav-btn').forEach(b => b.classList.remove('active'));
      document.getElementById('left-drawer').classList.add('hidden');
    }

    renderDrawer() {
      if (!this.activeTab || !this.engine.state) return;
      const titles = {
        economy: '🏭 統一工廠與經濟生產',
        military: '🎖️ 軍事部隊訓練與戰力總覽',
        focus: '⭐ 國家國策樹',
        tech: '🔬 軍事科技研發',
        politics: '🏛️ 內政動員與決策',
        diplomacy: '🌐 國際外交與陣營',
        system: '💾 戰報日誌與存檔系統'
      };
      document.getElementById('drawer-title').textContent = titles[this.activeTab] || '戰情面板';
      const body = document.getElementById('drawer-body');

      if (this.activeTab === 'economy') this.renderEconomyTab(body);
      else if (this.activeTab === 'military') this.renderMilitaryTab(body);
      else if (this.activeTab === 'focus') this.renderFocusTab(body);
      else if (this.activeTab === 'tech') this.renderTechTab(body);
      else if (this.activeTab === 'politics') this.renderPoliticsTab(body);
      else if (this.activeTab === 'diplomacy') this.renderDiplomacyTab(body);
      else if (this.activeTab === 'system') this.renderSystemTab(body);
    }

    renderEconomyTab(body) {
      const st = this.engine.state;
      const c = st.countries[st.playerCode];
      const eco = this.engine.getDailyEconomyStats(c.code);
      const buildTargetId = (this.renderer.selectedProvId !== null && st.provinces[this.renderer.selectedProvId]?.owner === c.code)
        ? this.renderer.selectedProvId : c.capitalId;
      const targetProv = st.provinces[buildTargetId];

      body.innerHTML = `
        <div class="card">
          <div class="card-title"><span>統一工廠產能分配</span><span class="mono">共 ${eco.factories} 座工廠</span></div>
          <div class="muted small" style="margin-bottom:8px;">不區分民用與軍用工廠，所有工廠依比例同步生產武器與金錢。</div>
          <div class="row small" style="margin-bottom:4px;">
            <span>🔫 武器產線: <strong class="mono">${Math.round(c.weaponShare * 100)}%</strong></span>
            <span>💰 財稅金錢: <strong class="mono">${Math.round((1 - c.weaponShare) * 100)}%</strong></span>
          </div>
          <input type="range" min="0" max="100" value="${Math.round(c.weaponShare * 100)}" id="eco-share-slider" style="width:100%;" />
          <div class="row" style="margin-top:10px;">
            <button class="btn primary" id="btn-eco-build" style="width:100%;">
              🏭 在「${targetProv ? targetProv.name : '首都'}」建造工廠（花費 220 金錢）
            </button>
          </div>
        </div>

        <div class="card col">
          <div class="card-title">每日收支與部隊維護</div>
          <div class="row small"><span>每日工廠 + 稅收總收入：</span><span class="mono pos">+${eco.grossMoney.toFixed(1)} 金錢 / +${eco.grossWeapons.toFixed(1)} 武器</span></div>
          <div class="row small"><span>現役部隊每日維持費：</span><span class="mono" style="color:#fca5a5;">-${eco.upkeepMoney.toFixed(1)} 金錢 / -${eco.upkeepWeapons.toFixed(1)} 武器</span></div>
          ${c.overlord ? `<div class="row small"><span>傀儡宗主國進貢 (25%)：</span><span class="mono" style="color:#fcd34d;">已扣除</span></div>` : ''}
          <div class="row" style="border-top:1px solid var(--border); padding-top:6px;">
            <strong>每日淨結餘：</strong>
            <strong class="mono">${fmtDelta(eco.netMoney)} 金 / ${fmtDelta(eco.netWeapons)} 武器</strong>
          </div>
        </div>

        <div class="card col">
          <div class="card-title"><span>工廠建設排程</span><span class="mono">${c.buildQueue.length} 項</span></div>
          ${c.buildQueue.length === 0 ? '<div class="muted small">目前無進行中的工廠建設。</div>' : c.buildQueue.map(b => {
            const p = st.provinces[b.provId];
            const pct = Math.min(100, Math.round(b.progressDays / b.totalDays * 100));
            return `
              <div class="col small">
                <div class="row"><span>${p ? p.name : '省份'}</span><span class="mono">${b.progressDays}/${b.totalDays}天</span></div>
                <div class="prog-wrap"><div class="prog-fill green" style="width:${pct}%"></div></div>
              </div>
            `;
          }).join('')}
        </div>
      `;

      document.getElementById('eco-share-slider').oninput = (e) => {
        c.weaponShare = Number(e.target.value) / 100;
        this.updateTopBar();
      };
      document.getElementById('eco-share-slider').onchange = () => this.renderDrawer();
      document.getElementById('btn-eco-build').onclick = () => {
        const res = this.engine.buildFactory(c.code, buildTargetId);
        if (!res.ok) this.toast(res.err, 'alert');
        else this.toast('工廠已加入建設排程！', 'good');
      };
    }

    renderMilitaryTab(body) {
      const st = this.engine.state;
      const c = st.countries[st.playerCode];
      const hasCoast = this.engine.isCoastalCountry(c.code);
      const totals = this.engine.getUnitStrengthTotals(c.code);
      const m = totals.mults;

      const unitCards = ['infantry', 'tank', 'aircraft', 'ship'].map(type => {
        const u = TFDATA.units[type];
        let effPerUnit = u.baseStrength;
        if (type === 'infantry') effPerUnit *= m.infMult;
        if (type === 'tank') effPerUnit *= m.tankMult;
        if (type === 'aircraft') effPerUnit *= m.airMult;
        if (type === 'ship') effPerUnit *= m.navalMult;
        const disabled = type === 'ship' && !hasCoast;

        return `
          <div class="card col">
            <div class="card-title">
              <span>${u.name} <span class="badge cyan">基礎實力 ${u.baseStrength}</span></span>
              <span class="mono small" style="color:#86efac;">實戰單體 ${effPerUnit.toFixed(2)}</span>
            </div>
            <div class="muted small">${u.desc}</div>
            <div class="row small mono" style="color:#cbd5e1;">
              <span>造價: 🔫${u.costWeapons} 💰${u.costMoney} 👥${fmtNum(u.costManpower)}</span>
              <span>⏱${u.trainDays}天</span>
            </div>
            <div class="row small mono muted">
              <span>每日維護: 💰${u.upkeepMoney} / 🔫${u.upkeepWeapons}</span>
              ${disabled ? '<span class="badge red">內陸國無法生產</span>' : `
                <div class="row" style="gap:4px;">
                  <button class="btn sm primary" data-train="${type}" data-cnt="1">+1 生產</button>
                  <button class="btn sm" data-train="${type}" data-cnt="5">+5</button>
                </div>
              `}
            </div>
          </div>
        `;
      }).join('');

      body.innerHTML = `
        <div class="card col">
          <div class="card-title">海陸空總戰力摘要</div>
          <div class="row small mono">
            <span>地面有效總實力: <strong>${totals.landTotal.toFixed(1)}</strong></span>
            <span>待命預備: 步 ${c.reserve.infantry} / 坦 ${c.reserve.tanks}</span>
          </div>
          <div class="row small mono">
            <span>✈️ 制空總實力: <strong>${totals.aircraft.toFixed(1)}</strong> (${c.aircraft}架)</span>
            <span>⚓ 制海總實力: <strong>${totals.ships.toFixed(1)}</strong> (${c.ships}艘)</span>
          </div>
          <div class="muted small">💡 點選地圖上任意省份並按「派遣部隊」即可派遣預備或就近駐軍前往該地區。</div>
        </div>

        ${unitCards}

        <div class="card col">
          <div class="card-title"><span>部隊訓練排程</span><span class="mono">${c.trainingQueue.length} 項</span></div>
          ${c.trainingQueue.length === 0 ? '<div class="muted small">目前無訓練中的部隊。</div>' : c.trainingQueue.map(q => {
            const u = TFDATA.units[q.type];
            const pct = Math.min(100, Math.round(q.progressDays / q.totalDays * 100));
            return `
              <div class="col small">
                <div class="row"><span>${u.name} × ${q.count}</span><span class="mono">${Math.floor(q.progressDays)}/${q.totalDays}天</span></div>
                <div class="prog-wrap"><div class="prog-fill" style="width:${pct}%"></div></div>
              </div>
            `;
          }).join('')}
        </div>
      `;

      body.onclick = (e) => {
        const btn = e.target.closest('button[data-train]');
        if (!btn) return;
        const type = btn.dataset.train;
        const cnt = Number(btn.dataset.cnt);
        const res = this.engine.trainUnit(c.code, type, cnt);
        if (!res.ok) this.toast(res.err, 'alert');
        else this.toast(`已開始訓練 ${cnt} 支 ${TFDATA.units[type].name}`, 'good');
      };
    }

    renderFocusTab(body) {
      const c = this.engine.state.countries[this.engine.state.playerCode];
      const tree = TFDATA.focusTrees[c.focusTreeId] || TFDATA.focusTrees.GENERIC;
      const activeFoc = c.activeFocus ? tree.find(f => f.id === c.activeFocus.id) : null;

      let activeHtml = '<div class="muted small">目前未執行任何國策，請點擊下方國策節點啟動。</div>';
      if (activeFoc) {
        const pct = Math.min(100, Math.round(c.activeFocus.progressDays / c.activeFocus.totalDays * 100));
        activeHtml = `
          <div class="row"><strong>正在推進：${activeFoc.title}</strong><span class="mono">${c.activeFocus.progressDays}/${c.activeFocus.totalDays}天</span></div>
          <div class="prog-wrap" style="margin-top:6px;"><div class="prog-fill amber" style="width:${pct}%"></div></div>
        `;
      }

      const maxRow = tree.reduce((m, f) => Math.max(m, f.row), 0);
      let nodesHtml = '';
      for (let r = 0; r <= maxRow; r++) {
        for (let col = 0; col < 3; col++) {
          const foc = tree.find(f => f.row === r && f.col === col);
          if (!foc) {
            nodesHtml += '<div></div>';
            continue;
          }
          const done = c.completedFocuses.includes(foc.id);
          const isAct = c.activeFocus && c.activeFocus.id === foc.id;
          const reqMet = !foc.req || foc.req.every(x => c.completedFocuses.includes(x));
          const exclBlocked = foc.excl && foc.excl.some(x => c.completedFocuses.includes(x));
          const cls = done ? 'done' : (isAct ? 'active' : ((!reqMet || exclBlocked) ? 'locked' : ''));

          nodesHtml += `
            <div class="focus-node ${cls}" data-focus="${foc.id}" title="${foc.desc}">
              <div class="ftitle">${done ? '✔ ' : ''}${foc.title}</div>
              <div class="muted small">${foc.desc}</div>
              <div class="row small mono" style="margin-top:auto;">
                <span>⏱${foc.days}天</span>
                <span>${done ? '已完成' : (isAct ? '執行中' : (exclBlocked ? '已互斥' : (reqMet ? '可啟動' : '需前置')))}</span>
              </div>
            </div>
          `;
        }
      }

      body.innerHTML = `
        <div class="card col">${activeHtml}</div>
        <div class="focus-grid">${nodesHtml}</div>
      `;

      body.onclick = (e) => {
        const node = e.target.closest('.focus-node[data-focus]');
        if (!node) return;
        const res = this.engine.startFocus(c.code, node.dataset.focus);
        if (!res.ok) this.toast(res.err, 'alert');
        else this.toast('已啟動國家國策！', 'good');
      };
    }

    renderTechTab(body) {
      const c = this.engine.state.countries[this.engine.state.playerCode];
      const activeT = c.activeTech ? TFDATA.techs.find(t => t.id === c.activeTech.id) : null;

      let actHtml = '<div class="muted small">目前無進行中的科研項目。</div>';
      if (activeT) {
        const pct = Math.min(100, Math.round(c.activeTech.progressDays / c.activeTech.totalDays * 100));
        actHtml = `
          <div class="row"><strong>研發中：${activeT.icon} ${activeT.name} (Lv.${(c.tech[activeT.id] || 0) + 1})</strong><span class="mono">${c.activeTech.progressDays}/${c.activeTech.totalDays}天</span></div>
          <div class="prog-wrap" style="margin-top:6px;"><div class="prog-fill" style="width:${pct}%"></div></div>
        `;
      }

      const cards = TFDATA.techs.map(t => {
        const lv = c.tech[t.id] || 0;
        const isMax = lv >= 5;
        const cost = Math.round(t.baseCost * (1 + lv * 0.45));
        const days = Math.round(t.baseDays * (1 + lv * 0.25));
        const nextName = !isMax ? t.levels[lv] : '已達頂級';
        const curBonus = Math.round(lv * t.bonusPerLevel * 100);
        return `
          <div class="card col">
            <div class="card-title">
              <span>${t.icon} ${t.name}</span>
              <span class="badge cyan mono">Lv.${lv}/5 (+${curBonus}%)</span>
            </div>
            <div class="muted small">${t.desc}</div>
            <div class="row small">
              <span>下一階：<strong style="color:#e2e8f0;">${nextName}</strong></span>
              ${isMax ? '<span class="badge green">MAX</span>' : `<button class="btn sm primary" data-tech="${t.id}" ${c.activeTech ? 'disabled' : ''}>研發 💰${cost} · ${days}天</button>`}
            </div>
          </div>
        `;
      }).join('');

      body.innerHTML = `<div class="card col">${actHtml}</div>${cards}`;
      body.onclick = (e) => {
        const b = e.target.closest('button[data-tech]');
        if (!b) return;
        const res = this.engine.startResearch(c.code, b.dataset.tech);
        if (!res.ok) this.toast(res.err, 'alert');
        else this.toast('已開始研發新軍事科技！', 'good');
      };
    }

    renderPoliticsTab(body) {
      const c = this.engine.state.countries[this.engine.state.playerCode];
      const mp = this.engine.getManpowerStats(c.code);

      const lawsHtml = NDATA.conscriptionLaws.map(law => {
        const active = c.conscription === law.id;
        return `
          <div class="card col" style="${active ? 'border-color:#38bdf8;' : ''}">
            <div class="row">
              <strong>${law.name}</strong>
              ${active ? '<span class="badge green">實施中</span>' : `<button class="btn sm primary" data-law="${law.id}">切換 💰${law.moneyCost}</button>`}
            </div>
            <div class="muted small">${law.desc}</div>
          </div>
        `;
      }).join('');

      const decsHtml = NDATA.domesticDecisions.map(d => {
        const cd = c.decisionCooldowns[d.id] || 0;
        return `
          <div class="card col">
            <div class="row">
              <strong>${d.name}</strong>
              ${cd > 0 ? `<span class="badge amber">冷卻 ${cd}天</span>` : `<button class="btn sm amber" data-dec="${d.id}">執行 ${d.costMoney > 0 ? '💰' + d.costMoney : '免費'}</button>`}
            </div>
            <div class="muted small">${d.effectDesc}</div>
          </div>
        `;
      }).join('');

      body.innerHTML = `
        <div class="card col">
          <div class="card-title">人力動員現況（無需政治點數）</div>
          <div class="row small mono">
            <span>總適役人力：${fmtNum(mp.totalEligible)}</span>
            <span>剩餘可用：<strong>${fmtNum(mp.available)}</strong></span>
          </div>
          ${c.activeDecisions.length > 0 ? `
            <div class="row" style="flex-wrap:wrap; gap:4px; justify-content:flex-start; margin-top:4px;">
              ${c.activeDecisions.map(ad => `<span class="badge green">${ad.name} (${ad.remainingDays}天)</span>`).join('')}
            </div>
          ` : ''}
        </div>
        <div class="muted small" style="font-weight:700;">兵役與人力法案</div>
        ${lawsHtml}
        <div class="muted small" style="font-weight:700; margin-top:4px;">內政戰時決策</div>
        ${decsHtml}
      `;

      body.onclick = (e) => {
        const lb = e.target.closest('button[data-law]');
        if (lb) {
          const res = this.engine.setConscriptionLaw(c.code, lb.dataset.law);
          if (!res.ok) this.toast(res.err, 'alert');
          return;
        }
        const db = e.target.closest('button[data-dec]');
        if (db) {
          const res = this.engine.enactDecision(c.code, db.dataset.dec);
          if (!res.ok) this.toast(res.err, 'alert');
        }
      };
    }

    renderDiplomacyTab(body) {
      const st = this.engine.state;
      const me = st.countries[st.playerCode];
      const allCountries = Object.values(st.countries).filter(x => x.code !== me.code && (!x.capitulated || this.engine.getOwnedProvinces(x.code).length > 0));

      // My Faction card
      const myFac = me.faction ? st.factions[me.faction] : null;
      const facHtml = myFac ? `
        <div class="card col">
          <div class="row">
            <span>陣營：<strong style="color:#7dd3fc;">${myFac.name}</strong></span>
            <button class="btn sm danger" id="btn-leave-fac">退出陣營</button>
          </div>
          <div class="muted small">成員：${Object.values(st.countries).filter(x => x.faction === myFac.id).map(x => x.name).join('、')}</div>
        </div>
      ` : `
        <div class="card col">
          <div class="card-title">尚未加入任何國際陣營</div>
          <div class="row">
            <input class="input" id="inp-fac-name" placeholder="輸入新陣營名稱..." value="${me.name}安全公約" />
            <button class="btn primary sm" id="btn-create-fac" style="white-space:nowrap;">建立陣營</button>
          </div>
        </div>
      `;

      // Filter countries
      const myProvs = this.engine.getOwnedProvinces(me.code);
      const neighborSet = new Set();
      for (const p of myProvs) {
        for (const nid of p.neighbors.concat(p.straits)) {
          const oc = st.provinces[nid].owner;
          if (oc !== me.code) neighborSet.add(oc);
        }
      }

      const filtered = allCountries.filter(c => {
        if (this.diploSearch.trim()) {
          const q = this.diploSearch.trim().toLowerCase();
          return c.name.toLowerCase().includes(q) || c.en.toLowerCase().includes(q) || c.code.toLowerCase().includes(q);
        }
        if (this.diploFilter === 'major') return !!NDATA.playable[c.code] || me.wars.includes(c.code);
        if (this.diploFilter === 'neighbors') return neighborSet.has(c.code) || me.wars.includes(c.code);
        if (this.diploFilter === 'wars') return me.wars.includes(c.code);
        return true;
      }).sort((a, b) => {
        const wa = me.wars.includes(a.code) ? 1 : 0;
        const wb = me.wars.includes(b.code) ? 1 : 0;
        if (wa !== wb) return wb - wa;
        return this.engine.getTotalFactories(b.code) - this.engine.getTotalFactories(a.code);
      });

      // Selected Target Detail Card
      let targetHtml = '';
      const tc = this.diploTarget ? st.countries[this.diploTarget] : null;
      if (tc) {
        const rel = tc.relations[me.code] || 0;
        const atWar = this.engine.isAtWar(me.code, tc.code);
        const isAlly = this.engine.areAllies(me.code, tc.code);
        const hasWG = !!me.warGoals[tc.code];
        const justif = me.justifications.find(j => j.target === tc.code);
        const napDays = me.naps[tc.code] || 0;
        const ideo = NDATA.ideologies[tc.ideology];
        const tPow = this.engine.getUnitStrengthTotals(tc.code);

        targetHtml = `
          <div class="card col" style="border-color:#38bdf8;">
            <div class="row">
              <div class="row" style="gap:6px;">
                <span class="nation-swatch" style="background:${tc.color};"></span>
                <strong style="font-size:14px;">${tc.name}</strong>
              </div>
              <span class="badge ${atWar ? 'red' : (isAlly ? 'green' : 'cyan')}">${atWar ? '交戰中' : (isAlly ? '同盟' : `關係 ${rel}`)}</span>
            </div>
            <div class="row small muted">
              <span>${ideo.name} · ${tc.faction && st.factions[tc.faction] ? st.factions[tc.faction].id : '無陣營'}</span>
              <span>${tc.overlord ? `傀儡於 ${st.countries[tc.overlord].name}` : (tc.puppets.length ? `宗主國` : '')}</span>
            </div>
            <div class="row small mono">
              <span>陸軍戰力: ${tPow.landTotal.toFixed(0)}</span>
              <span>✈️${tc.aircraft} · ⚓${tc.ships} · 🏭${this.engine.getTotalFactories(tc.code)}</span>
            </div>
            ${napDays > 0 ? `<div class="badge green small">🕊️ 互不侵犯條約剩餘 ${napDays} 天</div>` : ''}
            ${justif ? `<div class="badge amber small">⏳ 宣戰理由製造中 ${justif.progressDays}/${justif.totalDays} 天</div>` : ''}
            ${hasWG ? `<div class="badge red small">⚠️ 擁有宣戰理由（剩 ${me.warGoals[tc.code]} 天）</div>` : ''}

            <div class="row" style="flex-wrap:wrap; gap:6px; margin-top:4px;">
              ${!atWar && !hasWG && !justif ? `<button class="btn sm amber" id="dip-justify">製造宣戰理由</button>` : ''}
              ${!atWar && hasWG ? `<button class="btn sm danger" id="dip-war">⚔️ 正式宣戰</button>` : ''}
              ${!atWar && !me.allies.includes(tc.code) ? `<button class="btn sm green" id="dip-ally">🤝 締結同盟</button>` : ''}
              ${!atWar && myFac && !tc.faction ? `<button class="btn sm primary" id="dip-invite">🚩 邀請入陣營</button>` : ''}
              ${!atWar && napDays <= 0 ? `<button class="btn sm" id="dip-nap">🕊️ 互不侵犯條約</button>` : ''}
              ${!atWar && !tc.overlord ? `<button class="btn sm" id="dip-puppet">👑 納為傀儡</button>` : ''}
              <button class="btn sm" id="dip-locate">📍 定位地圖</button>
            </div>

            ${!atWar ? `
              <div class="col small" style="border-top:1px solid var(--border); padding-top:6px; margin-top:4px;">
                <span class="muted">📦 租借武器與金錢援助</span>
                <div class="row" style="gap:4px;">
                  <input type="number" class="input mono" id="ll-money" value="150" min="0" placeholder="金錢" />
                  <input type="number" class="input mono" id="ll-weapons" value="150" min="0" placeholder="武器" />
                  <button class="btn sm primary" id="dip-lend" style="white-space:nowrap;">送出援助</button>
                </div>
              </div>
            ` : ''}
          </div>
        `;
      }

      body.innerHTML = `
        ${facHtml}
        ${targetHtml}
        <div class="col" style="gap:6px;">
          <input class="input" id="dip-search" placeholder="搜尋國家名稱或代碼..." value="${this.diploSearch}" />
          <div class="row" style="justify-content:flex-start; gap:4px;">
            <button class="btn sm ${this.diploFilter === 'major' ? 'primary' : ''}" data-df="major">18大國</button>
            <button class="btn sm ${this.diploFilter === 'neighbors' ? 'primary' : ''}" data-df="neighbors">鄰國</button>
            <button class="btn sm ${this.diploFilter === 'wars' ? 'primary' : ''}" data-df="wars">交戰 (${me.wars.length})</button>
            <button class="btn sm ${this.diploFilter === 'all' ? 'primary' : ''}" data-df="all">全球</button>
          </div>
        </div>
        <div class="col" style="gap:5px;">
          ${filtered.slice(0, 60).map(c => `
            <div class="card row" style="padding:7px 10px; cursor:pointer; ${this.diploTarget === c.code ? 'border-color:#38bdf8;' : ''}" data-pick-country="${c.code}">
              <div class="row" style="gap:6px;">
                <span class="nation-swatch" style="background:${c.color};"></span>
                <span>${c.name}</span>
              </div>
              <div class="row small" style="gap:6px;">
                ${me.wars.includes(c.code) ? '<span class="badge red">交戰</span>' : (this.engine.areAllies(me.code, c.code) ? '<span class="badge green">友邦</span>' : '')}
                <span class="mono muted">${c.relations[me.code] || 0}</span>
              </div>
            </div>
          `).join('')}
        </div>
      `;

      const createFac = document.getElementById('btn-create-fac');
      if (createFac) createFac.onclick = () => {
        const nm = document.getElementById('inp-fac-name').value;
        const res = this.engine.createFaction(me.code, nm);
        if (!res.ok) this.toast(res.err, 'alert');
      };
      const leaveFac = document.getElementById('btn-leave-fac');
      if (leaveFac) leaveFac.onclick = () => this.engine.leaveFaction(me.code);

      const searchInp = document.getElementById('dip-search');
      searchInp.oninput = (e) => {
        this.diploSearch = e.target.value;
        this.renderDiplomacyTab(body);
        const inp = document.getElementById('dip-search');
        if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
      };

      body.onclick = (e) => {
        const df = e.target.closest('button[data-df]');
        if (df) { this.diploFilter = df.dataset.df; this.renderDrawer(); return; }
        const pick = e.target.closest('[data-pick-country]');
        if (pick) { this.diploTarget = pick.dataset.pickCountry; this.renderDrawer(); return; }
      };

      if (tc) {
        const bindAction = (id, fn) => {
          const el = document.getElementById(id);
          if (el) el.onclick = () => {
            const res = fn();
            if (res && !res.ok) this.toast(res.err, 'alert');
          };
        };
        bindAction('dip-justify', () => this.engine.justifyWarGoal(me.code, tc.code));
        bindAction('dip-war', () => this.engine.declareWar(me.code, tc.code));
        bindAction('dip-ally', () => this.engine.formAlliance(me.code, tc.code));
        bindAction('dip-invite', () => this.engine.inviteToFaction(me.code, tc.code));
        bindAction('dip-nap', () => this.engine.signNAP(me.code, tc.code));
        bindAction('dip-puppet', () => this.engine.demandSubjugation(me.code, tc.code));
        const loc = document.getElementById('dip-locate');
        if (loc) loc.onclick = () => this.renderer.focusCountry(tc.code);
        bindAction('dip-lend', () => {
          const m = Math.max(0, parseInt(document.getElementById('ll-money').value || '0', 10));
          const w = Math.max(0, parseInt(document.getElementById('ll-weapons').value || '0', 10));
          return this.engine.sendLendLease(me.code, tc.code, m, w);
        });
      }
    }

    renderSystemTab(body) {
      const st = this.engine.state;
      const slots = [1, 2, 3].map(s => {
        const meta = this.getSaveMeta(`ih2026_slot_${s}`);
        return `
          <div class="card row">
            <div class="col small" style="gap:2px;">
              <strong>存檔槽位 #${s}</strong>
              <span class="muted">${meta ? `${meta.countryName} · ${meta.date}` : '（空槽位）'}</span>
            </div>
            <div class="row" style="gap:4px;">
              <button class="btn sm primary" data-save="${s}">儲存</button>
              <button class="btn sm" data-load="${s}" ${meta ? '' : 'disabled'}>讀取</button>
            </div>
          </div>
        `;
      }).join('');

      body.innerHTML = `
        <div class="card col">
          <div class="card-title">本地瀏覽器存檔 (localStorage)</div>
          ${slots}
          <div class="row" style="margin-top:6px;">
            <button class="btn green" id="btn-export-json" style="flex:1;">⬇️ 匯出 JSON 存檔</button>
            <label class="btn" style="flex:1; text-align:center;">
              ⬆️ 匯入 JSON 存檔
              <input type="file" id="inp-import-json" accept=".json" style="display:none;" />
            </label>
          </div>
        </div>

        <div class="card col">
          <div class="card-title">最新戰報日誌</div>
          <div class="col small" style="max-height:300px; overflow-y:auto;">
            ${st.logs.map(l => `
              <div style="border-bottom:1px solid #1b2535; padding-bottom:4px;">
                <span class="mono muted">${l.time}</span> —
                <span style="color:${l.kind === 'alert' ? '#fca5a5' : (l.kind === 'good' ? '#86efac' : (l.kind === 'warn' ? '#fcd34d' : '#e2e8f0'))}">${l.msg}</span>
              </div>
            `).join('')}
          </div>
        </div>
      `;

      body.onclick = (e) => {
        const sb = e.target.closest('button[data-save]');
        if (sb) { this.saveToSlot(`ih2026_slot_${sb.dataset.save}`); return; }
        const lb = e.target.closest('button[data-load]');
        if (lb) { this.loadFromSlot(`ih2026_slot_${lb.dataset.load}`); return; }
      };

      document.getElementById('btn-export-json').onclick = () => {
        const payload = JSON.stringify(this.engine.state);
        const blob = new Blob([payload], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `iron-horizon-2026-${st.playerCode}-${this.engine.getDateInfo().text.slice(0, 10)}.json`;
        a.click();
        URL.revokeObjectURL(url);
      };

      document.getElementById('inp-import-json').onchange = (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          try {
            const data = JSON.parse(reader.result);
            this.engine.loadState(data);
            this.renderer.focusCountry(this.engine.state.playerCode);
            this.refreshAll(true);
            this.toast('成功匯入 JSON 戰略存檔！', 'good');
          } catch (err) {
            this.toast('存檔讀取失敗：' + err.message, 'alert');
          }
        };
        reader.readAsText(file);
      };
    }

    renderPeaceModal() {
      const st = this.engine.state;
      const pp = st.pendingPeace;
      if (!pp) return;
      const loser = st.countries[pp.loserCode];
      const victor = st.countries[pp.victorCode];
      const body = document.getElementById('peace-modal-body');
      body.innerHTML = `
        <div class="col" style="gap:10px;">
          <div>戰敗國 <strong>${loser.name}</strong> 已無力抵抗並向 <strong>${victor.name}</strong> 正式投降！請選擇戰後處置方案：</div>
          <button class="btn danger" id="peace-annex">🏴 全面吞併全境（接管所有領土與工廠）</button>
          <button class="btn primary" id="peace-puppet">👑 建立傀儡國（轉為我方意識形態並定期進貢 25% 產出）</button>
          <button class="btn amber" id="peace-rep">📜 保留已佔領區並索取戰爭賠款（停戰 60 天）</button>
        </div>
      `;
      document.getElementById('peace-annex').onclick = () => this.engine.resolvePeace(pp.loserCode, pp.victorCode, 'annex');
      document.getElementById('peace-puppet').onclick = () => this.engine.resolvePeace(pp.loserCode, pp.victorCode, 'puppet');
      document.getElementById('peace-rep').onclick = () => this.engine.resolvePeace(pp.loserCode, pp.victorCode, 'reparations');
    }

    getSaveMeta(key) {
      try {
        const raw = localStorage.getItem(key);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        return parsed.meta || null;
      } catch (e) {
        return null;
      }
    }

    saveToSlot(key) {
      try {
        const st = this.engine.state;
        const wrap = {
          meta: {
            countryName: st.countries[st.playerCode].name,
            date: this.engine.getDateInfo().text
          },
          state: st
        };
        localStorage.setItem(key, JSON.stringify(wrap));
        this.toast('存檔成功！', 'good');
        this.renderDrawer();
      } catch (e) {
        this.toast('存檔失敗（瀏覽器空間不足）：' + e.message, 'alert');
      }
    }

    loadFromSlot(key) {
      try {
        const raw = localStorage.getItem(key);
        if (!raw) { this.toast('找不到存檔資料', 'alert'); return; }
        const wrap = JSON.parse(raw);
        this.engine.loadState(wrap.state || wrap);
        document.getElementById('modal-start').classList.add('hidden');
        this.renderer.focusCountry(this.engine.state.playerCode);
        this.refreshAll(true);
        this.toast('成功讀取存檔！', 'good');
      } catch (e) {
        this.toast('讀取存檔失敗：' + e.message, 'alert');
      }
    }

    tryQuickLoad() {
      for (const k of ['ih2026_autosave', 'ih2026_slot_1', 'ih2026_slot_2', 'ih2026_slot_3']) {
        if (localStorage.getItem(k)) {
          this.loadFromSlot(k);
          return;
        }
      }
      this.toast('目前尚無本地存檔。', 'alert');
    }
  }

  window.WarRoomUI = WarRoomUI;
})();
