(function () {
  const MAP = window.WORLD_MAP_DATA;
  const NDATA = window.GAME_NATIONS_DATA;
  const TFDATA = window.GAME_TECH_FOCUS_DATA;

  let regionNames = null;
  try {
    regionNames = new Intl.DisplayNames(['zh-Hant'], { type: 'region' });
  } catch (e) {
    regionNames = null;
  }

  function hashColor(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    const hue = Math.abs(h) % 360;
    const sat = 34 + (Math.abs(h >> 8) % 24);
    const lig = 32 + (Math.abs(h >> 16) % 16);
    return `hsl(${hue}, ${sat}%, ${lig}%)`;
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function distSq(a, b) {
    const dx = a.cx - b.cx;
    const dy = a.cy - b.cy;
    return dx * dx + dy * dy;
  }

  class GameEngine {
    constructor() {
      this.state = null;
      this.listeners = [];
      this.nextMoveId = 1;
    }

    on(typeOrFn, maybeFn) {
      if (typeof typeOrFn === 'function') {
        this.listeners.push({ type: null, fn: typeOrFn });
      } else if (typeof maybeFn === 'function') {
        this.listeners.push({ type: typeOrFn, fn: maybeFn });
      }
    }

    emit(type, payload) {
      for (const item of this.listeners) {
        if (!item.type || item.type === type) item.fn(payload, type);
      }
    }

    initNewGame(playerCode) {
      const provinces = MAP.provinces.map(p => ({
        id: p.id,
        origOwner: p.c,
        owner: p.c,
        name: p.nz || p.ne,
        en: p.ne,
        cx: p.cx,
        cy: p.cy,
        area: p.a,
        coastal: !!p.co,
        neighbors: p.nb.slice(),
        straits: p.sn.slice(),
        factories: 0,
        units: { infantry: 0, tanks: 0 },
        isCapital: false
      }));

      // Group provinces by initial country
      const provsByCountry = {};
      for (const p of provinces) {
        if (!provsByCountry[p.owner]) provsByCountry[p.owner] = [];
        provsByCountry[p.owner].push(p);
      }

      const countries = {};
      const factions = JSON.parse(JSON.stringify(NDATA.factions));

      for (const code of Object.keys(provsByCountry)) {
        const cProvs = provsByCountry[code];
        const preset = NDATA.playable[code] || NDATA.notableAI[code] || null;
        const meta = MAP.countries[code] || { en: code, a2: '' };

        let zhName = preset ? preset.name : '';
        if (!zhName && regionNames && meta.a2 && meta.a2.length === 2 && meta.a2 !== '-9') {
          try { zhName = regionNames.of(meta.a2); } catch (e) { zhName = ''; }
        }
        if (!zhName || zhName === meta.a2) zhName = meta.en || code;

        const totalArea = cProvs.reduce((s, p) => s + p.area, 0);
        const popM = preset ? preset.popM : clamp(Math.round(totalArea * 1.4 + cProvs.length * 2.5), 1, 180);
        const factories = preset ? preset.factories : clamp(Math.round(Math.sqrt(popM) * 0.9 + cProvs.length * 0.4), 1, 12);
        const infantry = preset ? preset.infantry : clamp(Math.round(Math.sqrt(popM) * 0.8 + 2), 2, 14);
        const tanks = preset ? preset.tanks : clamp(Math.floor(factories * 0.28), 0, 5);
        const aircraft = preset ? preset.aircraft : clamp(Math.floor(factories * 0.25), 0, 5);
        const hasCoast = cProvs.some(p => p.coastal);
        const ships = hasCoast ? (preset ? preset.ships : clamp(Math.floor(factories * 0.22), 0, 4)) : 0;

        // Ideology fallback by hash
        const ideoKeys = ['democratic', 'nationalist', 'socialist', 'nonaligned'];
        const ideology = preset ? preset.ideology : ideoKeys[Math.abs(code.charCodeAt(0) + code.charCodeAt(1)) % 4];

        // Pick capital province
        let cap = cProvs[0];
        if (preset && preset.capitalHint) {
          const hint = preset.capitalHint.toLowerCase();
          const match = cProvs.find(p => p.en.toLowerCase().includes(hint) || p.name.toLowerCase().includes(hint));
          if (match) cap = match;
        } else {
          cap = cProvs.slice().sort((a, b) => b.area - a.area)[0];
        }
        cap.isCapital = true;

        // Distribute factories across provinces
        const sortedProvs = cProvs.slice().sort((a, b) => (b.id === cap.id ? 9999 : b.area) - (a.id === cap.id ? 9999 : a.area));
        for (let i = 0; i < factories; i++) {
          sortedProvs[i % sortedProvs.length].factories++;
        }

        // Distribute ground units across border provinces + capital
        const borderProvs = cProvs.filter(p => p.neighbors.some(nid => provinces[nid].owner !== code));
        const deployTargets = borderProvs.length > 0 ? [cap, ...borderProvs] : sortedProvs;
        for (let i = 0; i < infantry; i++) {
          deployTargets[i % deployTargets.length].units.infantry++;
        }
        for (let i = 0; i < tanks; i++) {
          deployTargets[i % deployTargets.length].units.tanks++;
        }

        countries[code] = {
          code,
          name: zhName,
          en: preset ? preset.en || meta.en : meta.en,
          color: preset ? preset.color : hashColor(code),
          ideology,
          faction: preset ? preset.faction : null,
          overlord: null,
          puppets: [],
          popM,
          money: preset ? preset.money : 240 + factories * 45,
          weapons: preset ? preset.weapons : 180 + factories * 35,
          weaponShare: 0.5, // 0..1 factory split between Weapons and Money
          conscription: 'limited',
          capitalId: cap.id,
          coreCount: cProvs.length,
          tech: { rifle: 0, artillery: 0, tank: 0, aircraft: 0, naval: 0 },
          activeTech: null, // { id, progressDays, totalDays }
          focusTreeId: TFDATA.focusTrees[code] ? code : 'GENERIC',
          completedFocuses: [],
          activeFocus: null, // { id, progressDays, totalDays }
          focusBonuses: {
            infantryBonus: 0, tankBonus: 0, airBonus: 0, navalBonus: 0,
            strengthBonus: 0, factoryOutputBonus: 0, manpowerPct: 0
          },
          activeDecisions: [], // { id, remainingDays, buff }
          decisionCooldowns: {},
          trainingQueue: [], // { id, type, count, progressDays, totalDays, autoTargetProv }
          buildQueue: [], // { id, provId, progressDays, totalDays }
          reserve: { infantry: 0, tanks: 0 },
          aircraft,
          ships,
          wars: [], // enemy country codes
          allies: [], // bilateral allies
          naps: {}, // code -> remainingDays
          warGoals: {}, // targetCode -> expiryDays
          justifications: [], // { target, progressDays, totalDays }
          lendLeases: [], // { target, moneyPerDay, weaponsPerDay, remainingDays }
          relations: {}, // code -> -100..100
          aiTimer: Math.floor(Math.random() * 4),
          capitulated: false
        };
      }

      this.state = {
        version: 1,
        playerCode,
        hour: 0, // hours since 2026-01-01 00:00
        speed: 0, // 0 paused, 1..5
        worldTension: 18,
        provinces,
        countries,
        factions,
        movements: [], // { id, owner, fromId, toId, path, pathIdx, progress, units:{infantry,tanks}, isSea }
        battles: {}, // provId -> battle object
        pendingPeace: null, // { loserCode, victorCode }
        logs: [],
        nextQueueId: 1
      };

      // Seed realistic modern baseline relations
      this.seedInitialRelations();
      this.addLog(`指揮部正式上線：您已接管【${countries[playerCode].name}】最高戰略指揮權（2026年1月1日）。`, 'info');
      this.emit('init', this.state);
      return this.state;
    }

    seedInitialRelations() {
      const C = this.state.countries;
      const codes = Object.keys(C);
      for (const a of codes) {
        for (const b of codes) {
          if (a === b) continue;
          const ca = C[a], cb = C[b];
          if (ca.faction && ca.faction === cb.faction) {
            ca.relations[b] = 70;
          } else if (ca.ideology === cb.ideology) {
            ca.relations[b] = 20;
          }
        }
      }
      const rivalries = [
        ['USA', 'RUS', -65], ['USA', 'CHN', -50], ['CHN', 'TWN', -80],
        ['TWN', 'USA', 65], ['TWN', 'JPN', 60], ['RUS', 'UKR', -90],
        ['IND', 'PAK', -60], ['KOR', 'PRK', -85], ['ISR', 'IRN', -85]
      ];
      for (const [a, b, val] of rivalries) {
        if (C[a] && C[b]) {
          C[a].relations[b] = val;
          C[b].relations[a] = val;
        }
      }
    }

    loadState(saved) {
      if (!saved || !saved.provinces || !saved.countries) {
        throw new Error('無效的存檔格式');
      }
      this.state = saved;
      this.nextMoveId = (saved.movements.reduce((m, x) => Math.max(m, x.id || 0), 0)) + 1;
      this.addLog('已成功載入戰略存檔。', 'info');
      this.emit('init', this.state);
    }

    getDateInfo() {
      const h = this.state.hour;
      const totalDays = Math.floor(h / 24);
      const hr = h % 24;
      const base = new Date(Date.UTC(2026, 0, 1 + totalDays, hr));
      const y = base.getUTCFullYear();
      const m = String(base.getUTCMonth() + 1).padStart(2, '0');
      const d = String(base.getUTCDate()).padStart(2, '0');
      const hh = String(base.getUTCHours()).padStart(2, '0');
      return { year: y, month: m, day: d, hour: hh, totalDays, text: `${y}-${m}-${d} ${hh}:00` };
    }

    addLog(msg, kind = 'info') {
      if (!this.state) return;
      const d = this.getDateInfo();
      this.state.logs.unshift({ time: d.text, msg, kind });
      if (this.state.logs.length > 80) this.state.logs.length = 80;
    }

    getOwnedProvinces(code) {
      return this.state.provinces.filter(p => p.owner === code);
    }

    isCoastalCountry(code) {
      return this.state.provinces.some(p => p.owner === code && p.coastal);
    }

    getTotalFactories(code) {
      let sum = 0;
      for (const p of this.state.provinces) {
        if (p.owner === code) sum += p.factories;
      }
      return sum;
    }

    getDeployedUnits(code) {
      let inf = 0, tanks = 0;
      for (const p of this.state.provinces) {
        if (p.owner === code) {
          inf += p.units.infantry;
          tanks += p.units.tanks;
        }
      }
      for (const m of this.state.movements) {
        if (m.owner === code) {
          inf += m.units.infantry;
          tanks += m.units.tanks;
        }
      }
      return { infantry: inf, tanks };
    }

    getManpowerStats(code) {
      const c = this.state.countries[code];
      const law = NDATA.conscriptionLaws.find(l => l.id === c.conscription) || NDATA.conscriptionLaws[1];
      const pct = law.pct + (c.focusBonuses.manpowerPct || 0);
      const totalEligible = Math.round(c.popM * 1000000 * pct);
      const dep = this.getDeployedUnits(code);
      const used =
        (dep.infantry + c.reserve.infantry) * TFDATA.units.infantry.costManpower +
        (dep.tanks + c.reserve.tanks) * TFDATA.units.tank.costManpower +
        c.aircraft * TFDATA.units.aircraft.costManpower +
        c.ships * TFDATA.units.ship.costManpower;
      const queued = c.trainingQueue.reduce((s, q) => s + q.count * TFDATA.units[q.type].costManpower, 0);
      return {
        totalEligible,
        used: used + queued,
        available: Math.max(0, totalEligible - used - queued),
        pct
      };
    }

    getCountryMultipliers(code) {
      const c = this.state.countries[code];
      const law = NDATA.conscriptionLaws.find(l => l.id === c.conscription) || NDATA.conscriptionLaws[1];
      let decStr = 0, decAir = 0, decNaval = 0, decFac = 0;
      for (const ad of c.activeDecisions) {
        if (ad.buff.strengthBonus) decStr += ad.buff.strengthBonus;
        if (ad.buff.airBonus) decAir += ad.buff.airBonus;
        if (ad.buff.navalBonus) decNaval += ad.buff.navalBonus;
        if (ad.buff.factoryOutputBonus) decFac += ad.buff.factoryOutputBonus;
      }

      const artBonus = c.tech.artillery * 0.08; // Artillery boosts ALL unit types (+8%/lv, lower than specialized +20%/lv)
      const infMult = (1 + c.tech.rifle * 0.20 + artBonus + c.focusBonuses.infantryBonus + c.focusBonuses.strengthBonus + decStr) * law.strengthMult;
      const tankMult = (1 + c.tech.tank * 0.20 + artBonus + c.focusBonuses.tankBonus + c.focusBonuses.strengthBonus + decStr) * law.strengthMult;
      const airMult = 1 + c.tech.aircraft * 0.20 + artBonus + c.focusBonuses.airBonus + decAir;
      const navalMult = 1 + c.tech.naval * 0.20 + artBonus + c.focusBonuses.navalBonus + decNaval;
      const factoryMult = 1 + c.focusBonuses.factoryOutputBonus + decFac;

      // Supply deficit penalty if severely negative money or weapons
      let supplyMult = 1.0;
      if (c.weapons < 0) supplyMult -= 0.20;
      if (c.money < 0) supplyMult -= 0.15;
      supplyMult = Math.max(0.65, supplyMult);

      return { infMult, tankMult, airMult, navalMult, factoryMult, supplyMult, trainSpeedMult: law.trainSpeedMult };
    }

    getUnitStrengthTotals(code) {
      const c = this.state.countries[code];
      const m = this.getCountryMultipliers(code);
      const dep = this.getDeployedUnits(code);
      const infTotal = (dep.infantry + c.reserve.infantry) * TFDATA.units.infantry.baseStrength * m.infMult;
      const tankTotal = (dep.tanks + c.reserve.tanks) * TFDATA.units.tank.baseStrength * m.tankMult;
      const airTotal = c.aircraft * TFDATA.units.aircraft.baseStrength * m.airMult;
      const navalTotal = c.ships * TFDATA.units.ship.baseStrength * m.navalMult;
      return {
        infantry: infTotal,
        tanks: tankTotal,
        aircraft: airTotal,
        ships: navalTotal,
        landTotal: infTotal + tankTotal,
        mults: m
      };
    }

    getDailyEconomyStats(code) {
      const c = this.state.countries[code];
      const factories = this.getTotalFactories(code);
      const m = this.getCountryMultipliers(code);
      const dep = this.getDeployedUnits(code);
      const provCount = this.getOwnedProvinces(code).length;

      const grossWeapons = factories * 10 * m.factoryMult * c.weaponShare;
      const grossMoney = factories * 13 * m.factoryMult * (1 - c.weaponShare) + factories * 4.5 + provCount * 1.4;

      const upkeepMoney =
        (dep.infantry + c.reserve.infantry) * TFDATA.units.infantry.upkeepMoney +
        (dep.tanks + c.reserve.tanks) * TFDATA.units.tank.upkeepMoney +
        c.aircraft * TFDATA.units.aircraft.upkeepMoney +
        c.ships * TFDATA.units.ship.upkeepMoney;

      const upkeepWeapons =
        (dep.infantry + c.reserve.infantry) * TFDATA.units.infantry.upkeepWeapons +
        (dep.tanks + c.reserve.tanks) * TFDATA.units.tank.upkeepWeapons +
        c.aircraft * TFDATA.units.aircraft.upkeepWeapons +
        c.ships * TFDATA.units.ship.upkeepWeapons;

      let llOutM = 0, llOutW = 0;
      for (const ll of c.lendLeases) {
        llOutM += ll.moneyPerDay;
        llOutW += ll.weaponsPerDay;
      }

      const tributeRate = c.overlord ? 0.25 : 0;
      const netMoney = grossMoney * (1 - tributeRate) - upkeepMoney - llOutM;
      const netWeapons = grossWeapons * (1 - tributeRate) - upkeepWeapons - llOutW;

      return { factories, grossMoney, grossWeapons, upkeepMoney, upkeepWeapons, netMoney, netWeapons };
    }

    areAllies(a, b) {
      if (a === b) return true;
      const ca = this.state.countries[a], cb = this.state.countries[b];
      if (!ca || !cb) return false;
      if (ca.faction && ca.faction === cb.faction) return true;
      if (ca.allies.includes(b)) return true;
      if (ca.overlord === b || cb.overlord === a) return true;
      return false;
    }

    isAtWar(a, b) {
      if (!a || !b || a === b) return false;
      const ca = this.state.countries[a];
      return !!(ca && ca.wars.includes(b));
    }

    canEnterProvince(countryCode, prov) {
      if (prov.owner === countryCode) return true;
      if (this.areAllies(countryCode, prov.owner)) return true;
      if (this.isAtWar(countryCode, prov.owner)) return true;
      return false;
    }

    // Find shortest path via land/straits OR coastal sea-transport fallback
    findPath(fromId, toId, countryCode) {
      if (fromId === toId) return { path: [fromId], isSea: false };
      const provs = this.state.provinces;
      const target = provs[toId];
      if (!this.canEnterProvince(countryCode, target)) return null;

      // BFS land + strait
      const visited = new Uint8Array(provs.length);
      const parent = new Int32Array(provs.length).fill(-1);
      const q = [fromId];
      visited[fromId] = 1;
      let found = false;

      for (let head = 0; head < q.length; head++) {
        const cur = q[head];
        if (cur === toId) { found = true; break; }
        const cp = provs[cur];
        // Don't pass *through* unoccupied hostile provinces unless it's destination (or friendly)
        if (cur !== fromId && !this.areAllies(countryCode, cp.owner) && cp.owner !== countryCode) {
          continue;
        }
        const adj = cp.neighbors.concat(cp.straits);
        for (const nid of adj) {
          if (visited[nid]) continue;
          if (!this.canEnterProvince(countryCode, provs[nid])) continue;
          visited[nid] = 1;
          parent[nid] = cur;
          q.push(nid);
        }
      }

      if (found) {
        const path = [];
        let cur = toId;
        while (cur !== -1) {
          path.push(cur);
          cur = parent[cur];
        }
        path.reverse();
        return { path, isSea: false };
      }

      // Coastal amphibious / sea transport route if target is coastal (or reachable from an accessible coastal province)
      if (target.coastal && provs[fromId].coastal) {
        return { path: [fromId, toId], isSea: true };
      }
      if (target.coastal) {
        // Find a coastal province owned by countryCode reachable by land from fromId, or just sea-route from closest owned coastal province
        const myCoastal = provs.filter(p => p.owner === countryCode && p.coastal);
        if (myCoastal.length > 0) {
          myCoastal.sort((a, b) => distSq(a, target) - distSq(b, target));
          const embark = myCoastal[0];
          if (embark.id === fromId) return { path: [fromId, toId], isSea: true };
          const landSub = this.findLandOnlyPath(fromId, embark.id, countryCode);
          if (landSub) {
            return { path: landSub.concat([toId]), isSea: true };
          }
        }
      }
      return null;
    }

    findLandOnlyPath(fromId, toId, countryCode) {
      const provs = this.state.provinces;
      const visited = new Uint8Array(provs.length);
      const parent = new Int32Array(provs.length).fill(-1);
      const q = [fromId];
      visited[fromId] = 1;
      for (let head = 0; head < q.length; head++) {
        const cur = q[head];
        if (cur === toId) {
          const path = [];
          let p = toId;
          while (p !== -1) { path.push(p); p = parent[p]; }
          path.reverse();
          return path;
        }
        const cp = provs[cur];
        const adj = cp.neighbors.concat(cp.straits);
        for (const nid of adj) {
          if (visited[nid]) continue;
          if (!this.areAllies(countryCode, provs[nid].owner) && provs[nid].owner !== countryCode) continue;
          visited[nid] = 1;
          parent[nid] = cur;
          q.push(nid);
        }
      }
      return null;
    }

    // --- PLAYER / AI COMMANDS ---

    buildFactory(countryCode, provId) {
      const c = this.state.countries[countryCode];
      const p = this.state.provinces[provId];
      if (!c || !p || p.owner !== countryCode) return { ok: false, err: '只能在本國省份建造工廠' };
      const cost = 220;
      if (c.money < cost) return { ok: false, err: `金錢不足（需要 ${cost}）` };
      c.money -= cost;
      c.buildQueue.push({ id: this.state.nextQueueId++, provId, progressDays: 0, totalDays: 14 });
      this.emit('update');
      return { ok: true };
    }

    trainUnit(countryCode, type, count = 1) {
      const c = this.state.countries[countryCode];
      const u = TFDATA.units[type];
      if (!c || !u) return { ok: false, err: '無效的兵種' };
      if (type === 'ship' && !this.isCoastalCountry(countryCode)) {
        return { ok: false, err: '內陸國家（無沿海省份）無法生產船艦！' };
      }
      const needW = u.costWeapons * count;
      const needM = u.costMoney * count;
      const needMP = u.costManpower * count;
      const mp = this.getManpowerStats(countryCode);
      if (c.weapons < needW) return { ok: false, err: `武器不足（需要 ${needW}）` };
      if (c.money < needM) return { ok: false, err: `金錢不足（需要 ${needM}）` };
      if (mp.available < needMP) return { ok: false, err: `可用人力不足（請至內政介面提高徵兵法）` };

      c.weapons -= needW;
      c.money -= needM;
      c.trainingQueue.push({
        id: this.state.nextQueueId++,
        type,
        count,
        progressDays: 0,
        totalDays: u.trainDays * count
      });
      this.emit('update');
      return { ok: true };
    }

    // Deploy from Reserve or nearest stationed garrisons directly to target province!
    dispatchToProvince(countryCode, targetProvId, infantryReq, tanksReq, sourceMode = 'auto') {
      const c = this.state.countries[countryCode];
      const target = this.state.provinces[targetProvId];
      if (!c || !target) return { ok: false, err: '目標無效' };
      if (!this.canEnterProvince(countryCode, target)) {
        return { ok: false, err: '無法向中立或未宣戰國家派遣部隊（請先製造宣戰理由並宣戰）' };
      }
      if (infantryReq <= 0 && tanksReq <= 0) return { ok: false, err: '請選擇派遣部隊數量' };

      let infLeft = infantryReq;
      let tankLeft = tanksReq;
      let dispatched = 0;

      // 1. Pull from Reserve first if allowed
      if (sourceMode === 'auto' || sourceMode === 'reserve') {
        const takeInf = Math.min(infLeft, c.reserve.infantry);
        const takeTank = Math.min(tankLeft, c.reserve.tanks);
        if (takeInf > 0 || takeTank > 0) {
          // Spawn from capital (or nearest coastal province if target is overseas coastal)
          let spawnId = c.capitalId;
          if (this.state.provinces[spawnId].owner !== countryCode) {
            const owned = this.getOwnedProvinces(countryCode);
            if (owned.length === 0) return { ok: false, err: '無可用領土出發' };
            spawnId = owned[0].id;
          }
          const route = this.findPath(spawnId, targetProvId, countryCode);
          if (route) {
            c.reserve.infantry -= takeInf;
            c.reserve.tanks -= takeTank;
            infLeft -= takeInf;
            tankLeft -= takeTank;
            dispatched += takeInf + takeTank;
            if (route.path.length <= 1) {
              target.units.infantry += takeInf;
              target.units.tanks += takeTank;
            } else {
              this.spawnMovement(countryCode, route, { infantry: takeInf, tanks: takeTank });
            }
          }
        }
      }

      // 2. Pull remaining requested units from nearest owned stationed provinces (except target itself)
      if ((infLeft > 0 || tankLeft > 0) && (sourceMode === 'auto' || sourceMode === 'garrison')) {
        const candidates = this.state.provinces
          .filter(p => p.owner === countryCode && p.id !== targetProvId && (p.units.infantry > 0 || p.units.tanks > 0))
          .sort((a, b) => distSq(a, target) - distSq(b, target));

        for (const src of candidates) {
          if (infLeft <= 0 && tankLeft <= 0) break;
          const takeInf = Math.min(infLeft, src.units.infantry);
          const takeTank = Math.min(tankLeft, src.units.tanks);
          if (takeInf === 0 && takeTank === 0) continue;
          const route = this.findPath(src.id, targetProvId, countryCode);
          if (!route) continue;
          src.units.infantry -= takeInf;
          src.units.tanks -= takeTank;
          infLeft -= takeInf;
          tankLeft -= takeTank;
          dispatched += takeInf + takeTank;
          this.spawnMovement(countryCode, route, { infantry: takeInf, tanks: takeTank });
        }
      }

      if (dispatched === 0) {
        return { ok: false, err: '找不到可派遣的預備或駐防部隊，或無可通行路線（若目標為跨海內陸省份，請先搶佔其沿海省份）' };
      }
      this.emit('update');
      return { ok: true, dispatched };
    }

    moveUnitsFromProvince(countryCode, fromId, toId, infantryCount, tanksCount) {
      const src = this.state.provinces[fromId];
      const dst = this.state.provinces[toId];
      if (!src || !dst || src.owner !== countryCode) return { ok: false, err: '起點無己方部隊' };
      if (!this.canEnterProvince(countryCode, dst)) {
        return { ok: false, err: '目標屬於未宣戰或非盟友國家' };
      }
      const takeInf = Math.min(infantryCount, src.units.infantry);
      const takeTank = Math.min(tanksCount, src.units.tanks);
      if (takeInf <= 0 && takeTank <= 0) return { ok: false, err: '沒有足夠的駐軍可調動' };

      const route = this.findPath(fromId, toId, countryCode);
      if (!route) return { ok: false, err: '無可行軍或跨海登陸路線' };

      src.units.infantry -= takeInf;
      src.units.tanks -= takeTank;
      this.spawnMovement(countryCode, route, { infantry: takeInf, tanks: takeTank });
      this.emit('update');
      return { ok: true };
    }

    spawnMovement(owner, route, units) {
      this.state.movements.push({
        id: this.nextMoveId++,
        owner,
        fromId: route.path[0],
        toId: route.path[route.path.length - 1],
        path: route.path,
        pathIdx: 0,
        progress: 0,
        units,
        isSea: route.isSea
      });
    }

    startResearch(countryCode, techId) {
      const c = this.state.countries[countryCode];
      const tech = TFDATA.techs.find(t => t.id === techId);
      if (!c || !tech) return { ok: false, err: '無效的科技' };
      if (c.activeTech) return { ok: false, err: '目前已有正在進行的科技研發' };
      const curLv = c.tech[techId] || 0;
      if (curLv >= 5) return { ok: false, err: '此科技已達最高等級 Lv.5' };
      const cost = Math.round(tech.baseCost * (1 + curLv * 0.45));
      if (c.money < cost) return { ok: false, err: `研發經費不足（需要 ${cost} 金錢）` };
      c.money -= cost;
      c.activeTech = {
        id: techId,
        progressDays: 0,
        totalDays: Math.round(tech.baseDays * (1 + curLv * 0.25))
      };
      this.emit('update');
      return { ok: true };
    }

    startFocus(countryCode, focusId) {
      const c = this.state.countries[countryCode];
      const tree = TFDATA.focusTrees[c.focusTreeId] || TFDATA.focusTrees.GENERIC;
      const foc = tree.find(f => f.id === focusId);
      if (!c || !foc) return { ok: false, err: '找不到指定國策' };
      if (c.activeFocus) return { ok: false, err: '已有國策正在執行中' };
      if (c.completedFocuses.includes(focusId)) return { ok: false, err: '此國策已完成' };
      if (foc.req && !foc.req.every(r => c.completedFocuses.includes(r))) {
        return { ok: false, err: '尚未完成前置國策' };
      }
      if (foc.excl && foc.excl.some(e => c.completedFocuses.includes(e))) {
        return { ok: false, err: '與已選擇的互斥國策衝突' };
      }
      c.activeFocus = { id: focusId, progressDays: 0, totalDays: foc.days };
      this.emit('update');
      return { ok: true };
    }

    setConscriptionLaw(countryCode, lawId) {
      const c = this.state.countries[countryCode];
      const law = NDATA.conscriptionLaws.find(l => l.id === lawId);
      if (!c || !law) return { ok: false, err: '無效的兵役法案' };
      if (c.conscription === lawId) return { ok: false, err: '目前已經實施此法案' };
      if (c.money < law.moneyCost) return { ok: false, err: `經費不足（需要 ${law.moneyCost}）` };
      c.money -= law.moneyCost;
      c.conscription = lawId;
      if (countryCode === this.state.playerCode) {
        this.addLog(`內政法案變更：實施【${law.name}】。`, 'info');
      }
      this.emit('update');
      return { ok: true };
    }

    enactDecision(countryCode, decisionId) {
      const c = this.state.countries[countryCode];
      const dec = NDATA.domesticDecisions.find(d => d.id === decisionId);
      if (!c || !dec) return { ok: false, err: '無效的內政決策' };
      if ((c.decisionCooldowns[decisionId] || 0) > 0) {
        return { ok: false, err: `冷卻中（剩餘 ${c.decisionCooldowns[decisionId]} 天）` };
      }
      if (c.money < dec.costMoney) return { ok: false, err: `金錢不足（需要 ${dec.costMoney}）` };

      if (dec.instant === 'spawn_infantry') {
        if (c.weapons < 200) return { ok: false, err: '武器儲備不足（需要 200）' };
        const mp = this.getManpowerStats(countryCode);
        if (mp.available < 30000) return { ok: false, err: '可用人力不足（需要 30,000）' };
        c.weapons -= 200;
        const cap = this.state.provinces[c.capitalId];
        if (cap && cap.owner === countryCode) cap.units.infantry += 3;
        else c.reserve.infantry += 3;
      } else if (dec.instant === 'war_bonds') {
        const gain = 180 + this.getTotalFactories(countryCode) * 18;
        c.money += gain;
      } else if (dec.instant === 'buy_weapons') {
        c.weapons += 350;
      }

      c.money -= dec.costMoney;
      c.decisionCooldowns[decisionId] = dec.cooldownDays;
      if (dec.durationDays > 0 && dec.buff) {
        c.activeDecisions.push({ id: dec.id, name: dec.name, remainingDays: dec.durationDays, buff: dec.buff });
      }
      if (countryCode === this.state.playerCode) {
        this.addLog(`執行內政決策：【${dec.name}】。`, 'info');
      }
      this.emit('update');
      return { ok: true };
    }

    // --- DIPLOMACY ---

    justifyWarGoal(actorCode, targetCode) {
      const a = this.state.countries[actorCode];
      const t = this.state.countries[targetCode];
      if (!a || !t || actorCode === targetCode) return { ok: false, err: '目標無效' };
      if (this.isAtWar(actorCode, targetCode)) return { ok: false, err: '已處於交戰狀態' };
      if ((a.naps[targetCode] || 0) > 0) return { ok: false, err: '雙方簽有互不侵犯條約，期間內無法製造宣戰理由' };
      if (a.warGoals[targetCode]) return { ok: false, err: '已擁有對該國的宣戰理由' };
      if (a.justifications.some(j => j.target === targetCode)) return { ok: false, err: '已在製造宣戰理由中' };
      const ideo = NDATA.ideologies[a.ideology] || NDATA.ideologies.nonaligned;
      const days = ideo.justifyDays;
      a.justifications.push({ target: targetCode, progressDays: 0, totalDays: days });
      this.state.worldTension = clamp(this.state.worldTension + 4, 0, 100);
      if (actorCode === this.state.playerCode || targetCode === this.state.playerCode) {
        this.addLog(`【${a.name}】正針對【${t.name}】製造宣戰理由（預計 ${days} 天完成）。`, 'warn');
      }
      this.emit('update');
      return { ok: true };
    }

    declareWar(actorCode, targetCode) {
      const a = this.state.countries[actorCode];
      const t = this.state.countries[targetCode];
      if (!a || !t || actorCode === targetCode) return { ok: false, err: '目標無效' };
      if (this.isAtWar(actorCode, targetCode)) return { ok: false, err: '已在交戰中' };
      if (!a.warGoals[targetCode]) return { ok: false, err: '尚未取得宣戰理由！請先製造宣戰理由或完成相關國策' };
      if ((a.naps[targetCode] || 0) > 0) return { ok: false, err: '互不侵犯條約有效期間不可宣戰' };

      delete a.warGoals[targetCode];
      this.startWarPair(actorCode, targetCode);

      // Call allies / faction / puppets
      const attackers = [actorCode, ...this.getWarPartners(actorCode)];
      const defenders = [targetCode, ...this.getWarPartners(targetCode)];
      for (const att of attackers) {
        for (const def of defenders) {
          if (att !== def && !this.isAtWar(att, def)) {
            this.startWarPair(att, def);
          }
        }
      }

      this.state.worldTension = clamp(this.state.worldTension + 10, 0, 100);
      this.addLog(`⚔️ 戰爭爆發：【${a.name}】正式向【${t.name}】宣戰！`, 'alert');
      this.emit('update');
      return { ok: true };
    }

    getWarPartners(code) {
      const c = this.state.countries[code];
      const res = new Set();
      if (c.faction) {
        for (const oc of Object.values(this.state.countries)) {
          if (oc.code !== code && oc.faction === c.faction && !oc.capitulated) res.add(oc.code);
        }
      }
      for (const al of c.allies) res.add(al);
      for (const pup of c.puppets) res.add(pup);
      if (c.overlord) res.add(c.overlord);
      return [...res];
    }

    startWarPair(a, b) {
      const ca = this.state.countries[a], cb = this.state.countries[b];
      if (!ca || !cb || a === b) return;
      if (!ca.wars.includes(b)) ca.wars.push(b);
      if (!cb.wars.includes(a)) cb.wars.push(a);
      ca.allies = ca.allies.filter(x => x !== b);
      cb.allies = cb.allies.filter(x => x !== a);
      delete ca.naps[b];
      delete cb.naps[a];
      ca.relations[b] = -100;
      cb.relations[a] = -100;
    }

    formAlliance(actorCode, targetCode) {
      const a = this.state.countries[actorCode], t = this.state.countries[targetCode];
      if (!a || !t || this.isAtWar(actorCode, targetCode)) return { ok: false, err: '無法與敵對國家結盟' };
      if (a.allies.includes(targetCode)) return { ok: false, err: '雙方已是軍事同盟' };
      const rel = t.relations[actorCode] || 0;
      const sameIdeo = a.ideology === t.ideology ? 25 : 0;
      const score = rel + sameIdeo + (NDATA.ideologies[t.ideology]?.allianceBias || 0);
      if (score < 15 && actorCode === this.state.playerCode) {
        return { ok: false, err: `對方拒絕對等結盟（好感度/意識形態契合度不足，可先進行租借援助提升關係）` };
      }
      a.allies.push(targetCode);
      t.allies.push(actorCode);
      t.relations[actorCode] = clamp((t.relations[actorCode] || 0) + 25, -100, 100);
      this.addLog(`🤝 【${a.name}】與【${t.name}】締結雙邊軍事同盟。`, 'good');
      this.emit('update');
      return { ok: true };
    }

    signNAP(actorCode, targetCode) {
      const a = this.state.countries[actorCode], t = this.state.countries[targetCode];
      if (!a || !t || this.isAtWar(actorCode, targetCode)) return { ok: false, err: '交戰中無法簽署互不侵犯條約' };
      if ((a.naps[targetCode] || 0) > 0) return { ok: false, err: '條約仍有效中' };
      const rel = t.relations[actorCode] || 0;
      if (rel < -40) return { ok: false, err: '雙方敵意過深，對方拒絕簽署互不侵犯條約' };
      a.naps[targetCode] = 90;
      t.naps[actorCode] = 90;
      t.relations[actorCode] = clamp(rel + 15, -100, 100);
      this.addLog(`🕊️ 【${a.name}】與【${t.name}】簽署 90 天互不侵犯條約。`, 'info');
      this.emit('update');
      return { ok: true };
    }

    sendLendLease(actorCode, targetCode, moneyAmt, weaponsAmt) {
      const a = this.state.countries[actorCode], t = this.state.countries[targetCode];
      if (!a || !t || this.isAtWar(actorCode, targetCode)) return { ok: false, err: '不可向敵國租借物資' };
      if (moneyAmt <= 0 && weaponsAmt <= 0) return { ok: false, err: '請輸入援助數量' };
      if (a.money < moneyAmt) return { ok: false, err: '金錢不足' };
      if (a.weapons < weaponsAmt) return { ok: false, err: '武器不足' };
      a.money -= moneyAmt;
      a.weapons -= weaponsAmt;
      t.money += moneyAmt;
      t.weapons += weaponsAmt;
      const relGain = Math.min(40, Math.round((moneyAmt + weaponsAmt) / 25));
      t.relations[actorCode] = clamp((t.relations[actorCode] || 0) + relGain, -100, 100);
      a.relations[targetCode] = clamp((a.relations[targetCode] || 0) + Math.round(relGain / 2), -100, 100);
      this.addLog(`📦 【${a.name}】向【${t.name}】提供租借援助（金錢 ${moneyAmt} / 武器 ${weaponsAmt}），關係 +${relGain}。`, 'good');
      this.emit('update');
      return { ok: true };
    }

    createFaction(actorCode, factionName) {
      const a = this.state.countries[actorCode];
      if (!a) return { ok: false, err: '無效國家' };
      if (a.faction) return { ok: false, err: '請先退出目前陣營' };
      const id = 'FAC_' + actorCode + '_' + Math.floor(Math.random() * 999);
      this.state.factions[id] = {
        id,
        name: factionName.trim() || `${a.name}戰略陣營`,
        color: a.color,
        leader: actorCode
      };
      a.faction = id;
      this.addLog(`🚩 【${a.name}】創立新陣營【${this.state.factions[id].name}】。`, 'info');
      this.emit('update');
      return { ok: true };
    }

    inviteToFaction(actorCode, targetCode) {
      const a = this.state.countries[actorCode], t = this.state.countries[targetCode];
      if (!a || !t || !a.faction) return { ok: false, err: '本國必須先有所屬陣營' };
      if (t.faction) return { ok: false, err: '對方已有其他陣營' };
      if (this.isAtWar(actorCode, targetCode)) return { ok: false, err: '交戰國不可入盟' };
      const rel = t.relations[actorCode] || 0;
      const bonus = a.ideology === t.ideology ? 25 : 0;
      if (rel + bonus < 20) return { ok: false, err: '對方關係或意識形態契合度不足（建議先援助或結盟）' };
      t.faction = a.faction;
      this.addLog(`🚩 【${t.name}】正式加入【${this.state.factions[a.faction].name}】！`, 'good');
      this.emit('update');
      return { ok: true };
    }

    leaveFaction(actorCode) {
      const a = this.state.countries[actorCode];
      if (!a || !a.faction) return { ok: false, err: '未加入任何陣營' };
      const fName = this.state.factions[a.faction]?.name || a.faction;
      a.faction = null;
      this.addLog(`【${a.name}】退出了陣營【${fName}】。`, 'warn');
      this.emit('update');
      return { ok: true };
    }

    demandSubjugation(actorCode, targetCode) {
      const a = this.state.countries[actorCode], t = this.state.countries[targetCode];
      if (!a || !t || this.isAtWar(actorCode, targetCode)) return { ok: false, err: '交戰中無法外交納貢，請透過戰爭投降條約' };
      if (t.overlord) return { ok: false, err: '對方已是傀儡國' };
      const myPow = this.getUnitStrengthTotals(actorCode).landTotal + this.getTotalFactories(actorCode) * 3;
      const tarPow = this.getUnitStrengthTotals(targetCode).landTotal + this.getTotalFactories(targetCode) * 3;
      if (myPow < tarPow * 3.5) {
        return { ok: false, err: '實力壓制不足（需達對方綜合國力 3.5 倍以上，否則請以戰爭逼降）' };
      }
      this.makePuppet(actorCode, targetCode);
      this.addLog(`👑 在強大軍威下，【${t.name}】被迫成為【${a.name}】的傀儡國！`, 'warn');
      this.emit('update');
      return { ok: true };
    }

    makePuppet(overlordCode, puppetCode) {
      const ov = this.state.countries[overlordCode];
      const pu = this.state.countries[puppetCode];
      if (!ov || !pu || overlordCode === puppetCode) return;
      pu.overlord = overlordCode;
      pu.ideology = ov.ideology;
      pu.faction = ov.faction;
      pu.wars = [];
      if (!ov.puppets.includes(puppetCode)) ov.puppets.push(puppetCode);
      // Remove mutual war
      ov.wars = ov.wars.filter(w => w !== puppetCode);
    }

    resolvePeace(loserCode, victorCode, mode) {
      const loser = this.state.countries[loserCode];
      const victor = this.state.countries[victorCode];
      if (!loser || !victor) return;

      // Clear battles involving loser
      for (const pid of Object.keys(this.state.battles)) {
        const b = this.state.battles[pid];
        if (b.attacker === loserCode || b.defender === loserCode) {
          delete this.state.battles[pid];
        }
      }
      this.state.movements = this.state.movements.filter(m => m.owner !== loserCode);

      if (mode === 'annex') {
        for (const p of this.state.provinces) {
          if (p.owner === loserCode) {
            p.owner = victorCode;
            p.isCapital = false;
          }
        }
        loser.capitulated = true;
        loser.wars = [];
        for (const oc of Object.values(this.state.countries)) {
          oc.wars = oc.wars.filter(w => w !== loserCode);
        }
        this.addLog(`🏳️ 和約達成：【${victor.name}】全面吞併了【${loser.name}】全境！`, 'good');
      } else if (mode === 'puppet') {
        // Return non-victor-occupied or remaining provinces to puppet, victor keeps conquered border or hands back for loyal puppet
        for (const p of this.state.provinces) {
          if (p.origOwner === loserCode && p.owner !== victorCode) {
            p.owner = loserCode;
          }
        }
        // Ensure puppet has at least 1 province (its capital if still exists or orig)
        const puppetProvs = this.getOwnedProvinces(loserCode);
        if (puppetProvs.length === 0) {
          const orig = this.state.provinces.filter(p => p.origOwner === loserCode);
          if (orig.length > 0) orig[0].owner = loserCode;
        }
        loser.capitulated = false;
        for (const w of loser.wars.slice()) {
          const wc = this.state.countries[w];
          if (wc) wc.wars = wc.wars.filter(x => x !== loserCode);
        }
        loser.wars = [];
        this.makePuppet(victorCode, loserCode);
        this.addLog(`👑 和約達成：【${loser.name}】簽署城下之盟，成為【${victor.name}】的傀儡國！`, 'good');
      } else if (mode === 'reparations') {
        // Victor keeps already occupied provinces + receives war reparations
        const repMoney = Math.min(loser.money + 400, 700);
        const repWeapons = Math.min(loser.weapons + 250, 500);
        victor.money += repMoney;
        victor.weapons += repWeapons;
        loser.money = Math.max(50, loser.money - repMoney);
        loser.weapons = Math.max(50, loser.weapons - repWeapons);
        loser.capitulated = false;
        for (const w of loser.wars.slice()) {
          const wc = this.state.countries[w];
          if (wc) wc.wars = wc.wars.filter(x => x !== loserCode);
        }
        loser.wars = [];
        loser.naps[victorCode] = 60;
        victor.naps[loserCode] = 60;
        this.addLog(`📜 停戰和約：【${loser.name}】割讓佔領區並賠償 ${repMoney} 金錢與 ${repWeapons} 武器。`, 'info');
      }

      if (this.state.pendingPeace && this.state.pendingPeace.loserCode === loserCode) {
        this.state.pendingPeace = null;
      }
      this.emit('update');
    }

    // --- SIMULATION TICK ---

    stepHour() {
      if (!this.state || this.state.pendingPeace) return;
      this.state.hour++;

      this.updateMovements();
      this.updateBattles();

      if (this.state.hour % 24 === 0) {
        this.stepDay();
      }
      this.emit('tick');
    }

    updateMovements() {
      const remaining = [];
      for (const m of this.state.movements) {
        const curId = m.path[m.pathIdx];
        const nextId = m.path[m.pathIdx + 1];
        if (nextId === undefined) continue;

        const p1 = this.state.provinces[curId];
        const p2 = this.state.provinces[nextId];
        const dist = Math.max(8, Math.sqrt(distSq(p1, p2)));
        const hasTanks = m.units.tanks > 0 && m.units.infantry === 0;
        const speedPxPerHr = m.isSea ? 2.6 : (hasTanks ? 3.2 : 2.1);
        m.progress += speedPxPerHr / dist;

        if (m.progress >= 1.0) {
          m.progress = 0;
          m.pathIdx++;
          const arrivedProv = this.state.provinces[nextId];

          if (this.isAtWar(m.owner, arrivedProv.owner)) {
            // Combat or capture!
            const defUnits = arrivedProv.units;
            if (defUnits.infantry + defUnits.tanks <= 0 && !this.state.battles[arrivedProv.id]) {
              // Capture undefended enemy province
              this.captureProvince(arrivedProv, m.owner);
              if (m.pathIdx >= m.path.length - 1) {
                arrivedProv.units.infantry += m.units.infantry;
                arrivedProv.units.tanks += m.units.tanks;
              } else {
                remaining.push(m);
              }
            } else {
              // Enter battle at arrivedProv
              this.enterBattle(arrivedProv.id, m.owner, m.units);
              // Stop movement here; if won, units occupy province
            }
          } else if (this.areAllies(m.owner, arrivedProv.owner)) {
            if (m.pathIdx >= m.path.length - 1) {
              arrivedProv.units.infantry += m.units.infantry;
              arrivedProv.units.tanks += m.units.tanks;
            } else {
              remaining.push(m);
            }
          } else {
            // Territory became neutral mid-march -> bounce back to capital reserve
            const c = this.state.countries[m.owner];
            if (c) {
              c.reserve.infantry += m.units.infantry;
              c.reserve.tanks += m.units.tanks;
            }
          }
        } else {
          remaining.push(m);
        }
      }
      this.state.movements = remaining;
    }

    enterBattle(provId, attackerCode, units) {
      const prov = this.state.provinces[provId];
      let b = this.state.battles[provId];
      if (!b) {
        b = {
          provId,
          attacker: attackerCode,
          defender: prov.owner,
          attUnits: { infantry: 0, tanks: 0 },
          progress: 50,
          attDetail: null,
          defDetail: null
        };
        this.state.battles[provId] = b;
      }
      b.attUnits.infantry += units.infantry;
      b.attUnits.tanks += units.tanks;
    }

    computeCombatSide(code, units, provCoastal, enemyCode) {
      const c = this.state.countries[code];
      const ec = this.state.countries[enemyCode];
      if (!c) return { power: 0.1, airSup: false, navalSup: false, airPower: 0, navalPower: 0 };
      const m = this.getCountryMultipliers(code);
      const em = ec ? this.getCountryMultipliers(enemyCode) : null;

      let ground =
        (units.infantry * TFDATA.units.infantry.baseStrength * m.infMult +
         units.tanks * TFDATA.units.tank.baseStrength * m.tankMult) * m.supplyMult;

      // Air Superiority: sum coalition aircraft power
      const myAir = this.getCoalitionAirPower(code);
      const enAir = ec ? this.getCoalitionAirPower(enemyCode) : 0;
      const airSup = myAir > enAir;

      // Naval Superiority: ONLY on coastal provinces!
      let myNav = 0, enNav = 0, navalSup = false;
      if (provCoastal) {
        myNav = this.getCoalitionNavalPower(code);
        enNav = ec ? this.getCoalitionNavalPower(enemyCode) : 0;
        navalSup = myNav > enNav;
      }

      let totalMult = 1.0;
      if (airSup) totalMult += 0.50;    // +50% attack/combat bonus
      if (navalSup) totalMult += 0.50;  // +50% coastal naval superiority bonus

      return {
        power: Math.max(0.1, ground * totalMult),
        baseGround: ground,
        airSup,
        navalSup,
        airPower: myAir,
        navalPower: myNav
      };
    }

    getCoalitionAirPower(code) {
      let sum = 0;
      const partners = [code, ...this.getWarPartners(code)];
      const seen = new Set();
      for (const p of partners) {
        if (seen.has(p)) continue;
        seen.add(p);
        const c = this.state.countries[p];
        if (!c || c.capitulated) continue;
        const m = this.getCountryMultipliers(p);
        sum += c.aircraft * TFDATA.units.aircraft.baseStrength * m.airMult;
      }
      return sum;
    }

    getCoalitionNavalPower(code) {
      let sum = 0;
      const partners = [code, ...this.getWarPartners(code)];
      const seen = new Set();
      for (const p of partners) {
        if (seen.has(p)) continue;
        seen.add(p);
        const c = this.state.countries[p];
        if (!c || c.capitulated) continue;
        const m = this.getCountryMultipliers(p);
        sum += c.ships * TFDATA.units.ship.baseStrength * m.navalMult;
      }
      return sum;
    }

    updateBattles() {
      for (const pidStr of Object.keys(this.state.battles)) {
        const b = this.state.battles[pidStr];
        const prov = this.state.provinces[b.provId];
        if (!prov || !this.isAtWar(b.attacker, prov.owner)) {
          delete this.state.battles[pidStr];
          continue;
        }
        b.defender = prov.owner;
        const attInfo = this.computeCombatSide(b.attacker, b.attUnits, prov.coastal, b.defender);
        const defInfo = this.computeCombatSide(b.defender, prov.units, prov.coastal, b.attacker);
        b.attDetail = attInfo;
        b.defDetail = defInfo;

        const ratio = attInfo.power / (attInfo.power + defInfo.power);
        b.progress = clamp(b.progress + (ratio - 0.5) * 8.5, 0, 100);

        // Gradual casualties every 6 hours
        if (this.state.hour % 6 === 0) {
          if (Math.random() < (1 - ratio) * 0.45) this.applyCasualty(b.attUnits);
          if (Math.random() < ratio * 0.45) this.applyCasualty(prov.units);
        }

        const attAlive = b.attUnits.infantry + b.attUnits.tanks;
        const defAlive = prov.units.infantry + prov.units.tanks;

        if (defAlive <= 0 || b.progress >= 100) {
          // Attacker wins!
          prov.units.infantry = b.attUnits.infantry;
          prov.units.tanks = b.attUnits.tanks;
          this.captureProvince(prov, b.attacker);
          delete this.state.battles[pidStr];
        } else if (attAlive <= 0 || b.progress <= 0) {
          // Defender holds!
          delete this.state.battles[pidStr];
        }
      }
    }

    applyCasualty(u) {
      if (u.infantry > 0 && (u.tanks === 0 || Math.random() < 0.72)) {
        u.infantry--;
      } else if (u.tanks > 0) {
        u.tanks--;
      }
    }

    captureProvince(prov, newOwner) {
      const oldOwner = prov.owner;
      if (oldOwner === newOwner) return;
      prov.owner = newOwner;
      if (prov.isCapital) {
        prov.isCapital = false;
        const oldC = this.state.countries[oldOwner];
        const rem = this.getOwnedProvinces(oldOwner);
        if (rem.length > 0 && oldC) {
          rem.sort((a, b) => b.area - a.area);
          rem[0].isCapital = true;
          oldC.capitalId = rem[0].id;
        }
      }
      if (newOwner === this.state.playerCode || oldOwner === this.state.playerCode) {
        const nc = this.state.countries[newOwner];
        const oc = this.state.countries[oldOwner];
        this.addLog(`🚩 【${nc.name}】佔領了【${oc.name}】的省份「${prov.name}」！`, newOwner === this.state.playerCode ? 'good' : 'alert');
      }
      this.checkCapitulation(oldOwner, newOwner);
    }

    checkCapitulation(loserCode, victorCode) {
      const loser = this.state.countries[loserCode];
      if (!loser || loser.capitulated || loser.wars.length === 0) return;
      const ownedCount = this.getOwnedProvinces(loserCode).length;
      const lossRatio = 1 - ownedCount / Math.max(1, loser.coreCount);
      if (ownedCount === 0 || lossRatio >= 0.75) {
        loser.capitulated = true;
        if (victorCode === this.state.playerCode) {
          this.state.speed = 0; // Pause for Peace Conference!
          this.state.pendingPeace = { loserCode, victorCode };
          this.addLog(`🏳️ 【${loser.name}】已瀕臨崩潰並宣布投降！請召開和約會議決定其命運。`, 'good');
        } else if (loserCode === this.state.playerCode) {
          this.state.speed = 0;
          this.addLog(`💀 國家危急：【${loser.name}】已失去絕大多數國土並被迫投降！`, 'alert');
          this.emit('gameover', { loserCode, victorCode });
        } else {
          // AI vs AI auto peace
          this.resolvePeace(loserCode, victorCode, Math.random() < 0.6 ? 'annex' : 'puppet');
        }
      }
    }

    stepDay() {
      const C = this.state.countries;
      const codes = Object.keys(C);

      for (const code of codes) {
        const c = C[code];
        if (c.capitulated && this.getOwnedProvinces(code).length === 0) continue;

        // 1. Economy & Upkeep
        const eco = this.getDailyEconomyStats(code);
        c.money += eco.netMoney;
        c.weapons += eco.netWeapons;
        if (c.overlord && C[c.overlord]) {
          C[c.overlord].money += Math.max(0, eco.grossMoney * 0.25);
          C[c.overlord].weapons += Math.max(0, eco.grossWeapons * 0.25);
        }

        // 2. Factory construction queue
        const nextBuild = [];
        for (const bq of c.buildQueue) {
          bq.progressDays++;
          if (bq.progressDays >= bq.totalDays) {
            const p = this.state.provinces[bq.provId];
            if (p && p.owner === code) {
              p.factories++;
              if (code === this.state.playerCode) {
                this.addLog(`🏭 【${p.name}】新建工廠已竣工投產！`, 'good');
              }
            }
          } else {
            nextBuild.push(bq);
          }
        }
        c.buildQueue = nextBuild;

        // 3. Unit training queue
        const m = this.getCountryMultipliers(code);
        const nextTrain = [];
        for (const tq of c.trainingQueue) {
          tq.progressDays += m.trainSpeedMult;
          if (tq.progressDays >= tq.totalDays) {
            if (tq.type === 'infantry') c.reserve.infantry += tq.count;
            else if (tq.type === 'tank') c.reserve.tanks += tq.count;
            else if (tq.type === 'aircraft') c.aircraft += tq.count;
            else if (tq.type === 'ship') c.ships += tq.count;
            if (code === this.state.playerCode) {
              const u = TFDATA.units[tq.type];
              this.addLog(`🎖️ 部隊訓練完成：+${tq.count} ${u.name} 已編入戰備序列！`, 'good');
            }
          } else {
            nextTrain.push(tq);
          }
        }
        c.trainingQueue = nextTrain;

        // 4. Tech research
        if (c.activeTech) {
          c.activeTech.progressDays++;
          if (c.activeTech.progressDays >= c.activeTech.totalDays) {
            const tid = c.activeTech.id;
            c.tech[tid] = (c.tech[tid] || 0) + 1;
            const tInfo = TFDATA.techs.find(t => t.id === tid);
            if (code === this.state.playerCode) {
              this.addLog(`🔬 科技研發完成：【${tInfo.name} Lv.${c.tech[tid]}】已正式裝備部隊！`, 'good');
            }
            c.activeTech = null;
          }
        }

        // 5. National Focus
        if (c.activeFocus) {
          c.activeFocus.progressDays++;
          if (c.activeFocus.progressDays >= c.activeFocus.totalDays) {
            this.completeFocus(code, c.activeFocus.id);
            c.activeFocus = null;
          }
        }

        // 6. Domestic decisions & cooldowns
        for (const dk of Object.keys(c.decisionCooldowns)) {
          if (c.decisionCooldowns[dk] > 0) c.decisionCooldowns[dk]--;
        }
        c.activeDecisions = c.activeDecisions.filter(ad => {
          ad.remainingDays--;
          return ad.remainingDays > 0;
        });

        // 7. War justifications & NAPs & WarGoals expiry
        const nextJust = [];
        for (const j of c.justifications) {
          j.progressDays++;
          if (j.progressDays >= j.totalDays) {
            c.warGoals[j.target] = 90;
            const tc = C[j.target];
            if (code === this.state.playerCode || j.target === this.state.playerCode) {
              this.addLog(`⚠️ 宣戰理由就緒：【${c.name}】已完成對【${tc ? tc.name : j.target}】的宣戰理由！`, 'warn');
            }
          } else {
            nextJust.push(j);
          }
        }
        c.justifications = nextJust;

        for (const nk of Object.keys(c.naps)) {
          c.naps[nk]--;
          if (c.naps[nk] <= 0) delete c.naps[nk];
        }
        for (const wk of Object.keys(c.warGoals)) {
          c.warGoals[wk]--;
          if (c.warGoals[wk] <= 0) delete c.warGoals[wk];
        }

        // 8. AI thinking (every 4 days per country)
        if (code !== this.state.playerCode) {
          c.aiTimer++;
          if (c.aiTimer >= 4) {
            c.aiTimer = 0;
            this.runCountryAI(code);
          }
        }
      }
    }

    completeFocus(code, focusId) {
      const c = this.state.countries[code];
      const tree = TFDATA.focusTrees[c.focusTreeId] || TFDATA.focusTrees.GENERIC;
      const foc = tree.find(f => f.id === focusId);
      if (!foc) return;
      c.completedFocuses.push(focusId);
      const ef = foc.effects || {};

      if (ef.money) c.money += ef.money;
      if (ef.weapons) c.weapons += ef.weapons;
      if (ef.factories) {
        const owned = this.getOwnedProvinces(code);
        for (let i = 0; i < ef.factories && owned.length > 0; i++) {
          owned[i % owned.length].factories++;
        }
      }
      if (ef.infantry) c.reserve.infantry += ef.infantry;
      if (ef.tanks) c.reserve.tanks += ef.tanks;
      if (ef.aircraft) c.aircraft += ef.aircraft;
      if (ef.ships && this.isCoastalCountry(code)) c.ships += ef.ships;
      if (ef.shipsIfCoastal && this.isCoastalCountry(code)) c.ships += ef.shipsIfCoastal;
      if (ef.ideology) c.ideology = ef.ideology;

      for (const bk of ['infantryBonus', 'tankBonus', 'airBonus', 'navalBonus', 'strengthBonus', 'factoryOutputBonus', 'manpowerPct']) {
        if (ef[bk]) c.focusBonuses[bk] += ef[bk];
      }

      if (ef.warGoalTargets) {
        for (const tc of ef.warGoalTargets) {
          if (this.state.countries[tc] && tc !== code) c.warGoals[tc] = 120;
        }
      }

      if (code === this.state.playerCode) {
        this.addLog(`⭐ 國策完成：【${foc.title}】效果已生效！`, 'good');
      }
    }

    runCountryAI(code) {
      const c = this.state.countries[code];
      const owned = this.getOwnedProvinces(code);
      if (owned.length === 0 || c.capitulated) return;

      // Deploy any reserve units to border or capital
      if (c.reserve.infantry > 0 || c.reserve.tanks > 0) {
        const cap = this.state.provinces[c.capitalId] || owned[0];
        if (cap && cap.owner === code) {
          cap.units.infantry += c.reserve.infantry;
          cap.units.tanks += c.reserve.tanks;
          c.reserve.infantry = 0;
          c.reserve.tanks = 0;
        }
      }

      // 1. Focus
      if (!c.activeFocus) {
        const tree = TFDATA.focusTrees[c.focusTreeId] || TFDATA.focusTrees.GENERIC;
        const avail = tree.filter(f =>
          !c.completedFocuses.includes(f.id) &&
          (!f.req || f.req.every(r => c.completedFocuses.includes(r))) &&
          (!f.excl || !f.excl.some(e => c.completedFocuses.includes(e)))
        );
        if (avail.length > 0) {
          const pick = avail[Math.floor(Math.random() * avail.length)];
          this.startFocus(code, pick.id);
        }
      }

      // 2. Tech
      if (!c.activeTech && c.money > 240) {
        const canTrain = TFDATA.techs.filter(t => (c.tech[t.id] || 0) < 5 && (t.id !== 'naval' || this.isCoastalCountry(code)));
        if (canTrain.length > 0) {
          const t = canTrain[Math.floor(Math.random() * canTrain.length)];
          this.startResearch(code, t.id);
        }
      }

      // 3. Build factory if rich & peaceful
      if (c.buildQueue.length < 1 && c.money > 480 && (c.wars.length === 0 || c.money > 800)) {
        const p = owned[Math.floor(Math.random() * owned.length)];
        this.buildFactory(code, p.id);
      }

      // 4. Train units if affordable & in budget
      const eco = this.getDailyEconomyStats(code);
      if (c.trainingQueue.length < 2 && eco.netMoney > 4 && eco.netWeapons > 2) {
        const r = Math.random();
        if (r < 0.55) this.trainUnit(code, 'infantry', 1);
        else if (r < 0.78) this.trainUnit(code, 'tank', 1);
        else if (r < 0.90) this.trainUnit(code, 'aircraft', 1);
        else if (this.isCoastalCountry(code)) this.trainUnit(code, 'ship', 1);
      }

      // 5. War movement & defense
      if (c.wars.length > 0) {
        const activeMoves = this.state.movements.filter(m => m.owner === code).length;
        if (activeMoves < 4) {
          // Find frontline provinces with >1 unit and push into adjacent enemy province
          const frontline = owned.filter(p =>
            (p.units.infantry + p.units.tanks > 1) &&
            p.neighbors.concat(p.straits).some(nid => this.isAtWar(code, this.state.provinces[nid].owner))
          );
          if (frontline.length > 0) {
            const src = frontline[Math.floor(Math.random() * frontline.length)];
            const enemyNbs = src.neighbors.concat(src.straits)
              .map(nid => this.state.provinces[nid])
              .filter(np => this.isAtWar(code, np.owner));
            if (enemyNbs.length > 0) {
              enemyNbs.sort((a, b) => (a.units.infantry + a.units.tanks * 2) - (b.units.infantry + b.units.tanks * 2));
              const dst = enemyNbs[0];
              const sendInf = Math.max(1, Math.floor(src.units.infantry * 0.65));
              const sendTank = Math.floor(src.units.tanks * 0.75);
              if (sendInf + sendTank > 0) {
                this.moveUnitsFromProvince(code, src.id, dst.id, sendInf, sendTank);
              }
            }
          } else {
            // Move interior idle units toward an active enemy province
            const interior = owned.filter(p => p.units.infantry + p.units.tanks >= 2);
            const enemyProvs = this.state.provinces.filter(p => this.isAtWar(code, p.owner));
            if (interior.length > 0 && enemyProvs.length > 0) {
              const src = interior[0];
              enemyProvs.sort((a, b) => distSq(src, a) - distSq(src, b));
              this.moveUnitsFromProvince(code, src.id, enemyProvs[0].id, Math.ceil(src.units.infantry * 0.5), Math.floor(src.units.tanks * 0.5));
            }
          }
        }
      } else {
        // Peacetime AI: justify/declare war if holding war goal or aggressive nationalist
        const wgTargets = Object.keys(c.warGoals);
        if (wgTargets.length > 0 && Math.random() < 0.08) {
          const tc = wgTargets[0];
          const tProvs = this.getOwnedProvinces(tc);
          const sharesBorder = owned.some(p => p.neighbors.concat(p.straits).some(nid => this.state.provinces[nid].owner === tc));
          if (tProvs.length > 0 && sharesBorder) {
            this.declareWar(code, tc);
          }
        } else if (c.ideology === 'nationalist' && c.justifications.length === 0 && Math.random() < 0.012 && this.state.hour > 24 * 20) {
          // Pick a weaker adjacent non-allied neighbor
          const adjCountries = new Set();
          for (const p of owned) {
            for (const nid of p.neighbors) {
              const oc = this.state.provinces[nid].owner;
              if (oc !== code && !this.areAllies(code, oc) && (c.naps[oc] || 0) <= 0) adjCountries.add(oc);
            }
          }
          const myPow = this.getUnitStrengthTotals(code).landTotal;
          for (const tc of adjCountries) {
            if (this.getUnitStrengthTotals(tc).landTotal < myPow * 0.85) {
              this.justifyWarGoal(code, tc);
              break;
            }
          }
        }
      }
    }
  }

  window.GameEngine = GameEngine;
})();
