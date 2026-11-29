window.GAME_NATIONS_DATA = {
  ideologies: {
    democratic: { id: 'democratic', name: '民主主義', color: '#3b82f6', badge: '民主', justifyDays: 30, allianceBias: 20, desc: '重視國際同盟與自由貿易，宣戰理由製造較慢但同盟意願高。' },
    nationalist: { id: 'nationalist', name: '威權民族主義', color: '#f59e0b', badge: '威權', justifyDays: 14, allianceBias: -5, desc: '強調國家實力與軍事擴張，製造宣戰理由迅速，徵兵效率較高。' },
    socialist: { id: 'socialist', name: '社會主義集體', color: '#ef4444', badge: '社會', justifyDays: 18, allianceBias: 10, desc: '強化國家計畫工業與動員體系，工廠產能與動員人力較穩定。' },
    nonaligned: { id: 'nonaligned', name: '不結盟務實', color: '#94a3b8', badge: '中立', justifyDays: 24, allianceBias: 0, desc: '靈活外交、不輕易捲入大國衝突，專注區域穩定與國防自主。' }
  },

  continents: [
    { id: 'americas', name: '美洲' },
    { id: 'europe', name: '歐洲' },
    { id: 'asia', name: '亞洲' },
    { id: 'oceania', name: '大洋洲' },
    { id: 'africa', name: '非洲' }
  ],

  factions: {
    NATO: { id: 'NATO', name: '北大西洋公約組織 (NATO)', color: '#2563eb', leader: 'USA' },
    CSTO: { id: 'CSTO', name: '集體安全條約組織 (CSTO)', color: '#dc2626', leader: 'RUS' },
    INDO_PACIFIC: { id: 'INDO_PACIFIC', name: '印太安全協防體系', color: '#0ea5e9', leader: 'JPN' },
    EAST_AXIS: { id: 'EAST_AXIS', name: '歐亞戰略協作陣營', color: '#b91c1c', leader: 'CHN' }
  },

  // 18 Playable Countries (grouped by continent)
  playable: {
    // Americas
    USA: {
      code: 'USA', continent: 'americas', name: '美國', en: 'United States',
      color: '#2b6cb0', ideology: 'democratic', faction: 'NATO',
      popM: 336, money: 2600, weapons: 1800, factories: 34,
      infantry: 24, tanks: 12, aircraft: 16, ships: 14,
      capitalHint: 'District of Columbia', desc: '全球軍事與經濟超級大國，擁有最強海空軍投射力與龐大工業產能。'
    },
    BRA: {
      code: 'BRA', continent: 'americas', name: '巴西', en: 'Brazil',
      color: '#16a34a', ideology: 'democratic', faction: null,
      popM: 216, money: 950, weapons: 620, factories: 14,
      infantry: 14, tanks: 4, aircraft: 5, ships: 4,
      capitalHint: 'Distrito Federal', desc: '南美洲最大經濟體與區域大國，具備豐富人力與廣闊戰略縱深。'
    },
    MEX: {
      code: 'MEX', continent: 'americas', name: '墨西哥', en: 'Mexico',
      color: '#15803d', ideology: 'democratic', faction: null,
      popM: 129, money: 780, weapons: 460, factories: 11,
      infantry: 11, tanks: 2, aircraft: 3, ships: 3,
      capitalHint: 'Ciudad de México', desc: '北美南方門戶，製造業基礎穩固，可選擇與北方結盟或獨立發展。'
    },
    CAN: {
      code: 'CAN', continent: 'americas', name: '加拿大', en: 'Canada',
      color: '#e11d48', ideology: 'democratic', faction: 'NATO',
      popM: 40, money: 1150, weapons: 640, factories: 14,
      infantry: 8, tanks: 3, aircraft: 6, ships: 5,
      capitalHint: 'Ontario', desc: '北約重要成員國，擁有廣大領土與穩健的先進工業體系。'
    },
    ARG: {
      code: 'ARG', continent: 'americas', name: '阿根廷', en: 'Argentina',
      color: '#38bdf8', ideology: 'nonaligned', faction: null,
      popM: 46, money: 520, weapons: 360, factories: 8,
      infantry: 8, tanks: 3, aircraft: 3, ships: 3,
      capitalHint: 'Buenos Aires', desc: '南美南部重要國家，具備轉型工業化並爭奪南大西洋主導權的潛力。'
    },

    // Europe
    DEU: {
      code: 'DEU', continent: 'europe', name: '德國', en: 'Germany',
      color: '#4b5563', ideology: 'democratic', faction: 'NATO',
      popM: 84, money: 1700, weapons: 980, factories: 24,
      infantry: 12, tanks: 8, aircraft: 8, ships: 4,
      capitalHint: 'Berlin', desc: '歐洲工業與科技引擎，具備極高裝甲部隊與工業擴張潛力。'
    },
    GBR: {
      code: 'GBR', continent: 'europe', name: '英國', en: 'United Kingdom',
      color: '#be123c', ideology: 'democratic', faction: 'NATO',
      popM: 68, money: 1450, weapons: 880, factories: 19,
      infantry: 10, tanks: 5, aircraft: 9, ships: 10,
      capitalHint: 'London', desc: '傳統海權與金融強國，依賴強大海軍與空軍維繫歐洲與全球影響力。'
    },
    FRA: {
      code: 'FRA', continent: 'europe', name: '法國', en: 'France',
      color: '#1d4ed8', ideology: 'democratic', faction: 'NATO',
      popM: 68, money: 1420, weapons: 900, factories: 19,
      infantry: 12, tanks: 6, aircraft: 9, ships: 9,
      capitalHint: 'Île-de-France', desc: '擁有獨立完整軍工體系與遠洋艦隊的歐陸戰略核武大國。'
    },
    ITA: {
      code: 'ITA', continent: 'europe', name: '義大利', en: 'Italy',
      color: '#059669', ideology: 'democratic', faction: 'NATO',
      popM: 59, money: 1080, weapons: 640, factories: 15,
      infantry: 10, tanks: 4, aircraft: 6, ships: 7,
      capitalHint: 'Lazio', desc: '地中海樞紐國家，艦隊實力不俗，可經略南歐與北非航道。'
    },
    ESP: {
      code: 'ESP', continent: 'europe', name: '西班牙', en: 'Spain',
      color: '#ca8a04', ideology: 'democratic', faction: 'NATO',
      popM: 48, money: 920, weapons: 520, factories: 12,
      infantry: 9, tanks: 3, aircraft: 5, ships: 5,
      capitalHint: 'Madrid', desc: '扼守直布羅陀海峽與大西洋航道，具備穩定的歐盟工業資源。'
    },
    RUS: {
      code: 'RUS', continent: 'europe', name: '俄羅斯', en: 'Russia',
      color: '#155e42', ideology: 'nationalist', faction: 'CSTO',
      popM: 144, money: 1350, weapons: 1650, factories: 22,
      infantry: 26, tanks: 14, aircraft: 12, ships: 8,
      capitalHint: 'Moskva', desc: '橫跨歐亞的傳統軍事強權，擁有龐大裝甲集群、重火力與軍工儲備。'
    },

    // Asia
    CHN: {
      code: 'CHN', continent: 'asia', name: '中華人民共和國', en: 'China',
      color: '#b91c1c', ideology: 'socialist', faction: 'EAST_AXIS',
      popM: 1410, money: 2350, weapons: 1850, factories: 32,
      infantry: 30, tanks: 14, aircraft: 14, ships: 12,
      capitalHint: 'Beijing', desc: '世界級製造業巨擘與東亞陸海強權，人力與工廠規模極為驚人。'
    },
    TWN: {
      code: 'TWN', continent: 'asia', name: '中華民國(台灣)', en: 'Taiwan',
      color: '#0284c7', ideology: 'democratic', faction: 'INDO_PACIFIC',
      popM: 23.5, money: 980, weapons: 720, factories: 13,
      infantry: 9, tanks: 4, aircraft: 7, ships: 6,
      capitalHint: 'Taipei', desc: '第一島鏈關鍵樞紐，科技研發與精密製造能力頂尖，講求海空不對稱防衛與盟友支援。'
    },
    JPN: {
      code: 'JPN', continent: 'asia', name: '日本', en: 'Japan',
      color: '#f43f5e', ideology: 'democratic', faction: 'INDO_PACIFIC',
      popM: 124, money: 1850, weapons: 1020, factories: 25,
      infantry: 12, tanks: 6, aircraft: 10, ships: 11,
      capitalHint: 'Tokyo', desc: '亞太先進工業與海上自衛強權，擁有高素質艦隊與先進空戰技術。'
    },
    TUR: {
      code: 'TUR', continent: 'asia', name: '土耳其', en: 'Turkey',
      color: '#dc2626', ideology: 'nationalist', faction: 'NATO',
      popM: 85, money: 880, weapons: 740, factories: 13,
      infantry: 15, tanks: 6, aircraft: 6, ships: 5,
      capitalHint: 'Ankara', desc: '控制黑海與中東門戶的區域強權，陸軍規模龐大且無人機/軍工崛起迅速。'
    },

    // Oceania
    AUS: {
      code: 'AUS', continent: 'oceania', name: '澳大利亞', en: 'Australia',
      color: '#0d9488', ideology: 'democratic', faction: 'INDO_PACIFIC',
      popM: 27, money: 1050, weapons: 580, factories: 12,
      infantry: 7, tanks: 3, aircraft: 6, ships: 6,
      capitalHint: 'Australian Capital Territory', desc: '南太平洋戰略後方基地，孤懸大洋且海空聯防體系完善。'
    },

    // Africa
    EGY: {
      code: 'EGY', continent: 'africa', name: '埃及', en: 'Egypt',
      color: '#d97706', ideology: 'nationalist', faction: null,
      popM: 112, money: 620, weapons: 580, factories: 10,
      infantry: 14, tanks: 6, aircraft: 5, ships: 4,
      capitalHint: 'Al Qahirah', desc: '扼守蘇伊士運河的北非與中東軍力重鎮，裝甲部隊規模居非洲前列。'
    },
    ZAF: {
      code: 'ZAF', continent: 'africa', name: '南非', en: 'South Africa',
      color: '#65a30d', ideology: 'nonaligned', faction: null,
      popM: 60, money: 560, weapons: 420, factories: 9,
      infantry: 8, tanks: 3, aircraft: 3, ships: 3,
      capitalHint: 'Gauteng', desc: '非洲南部工業與礦業核心，具備整合南部非洲地區的潛力。'
    }
  },

  // Notable AI nations (enhanced realism + Chinese names)
  notableAI: {
    IND: { name: '印度', color: '#ea580c', ideology: 'democratic', faction: null, popM: 1420, money: 1400, weapons: 1200, factories: 21, infantry: 24, tanks: 10, aircraft: 10, ships: 8 },
    KOR: { name: '南韓', color: '#2563eb', ideology: 'democratic', faction: 'INDO_PACIFIC', popM: 52, money: 1250, weapons: 880, factories: 18, infantry: 14, tanks: 7, aircraft: 8, ships: 7 },
    PRK: { name: '北韓', color: '#991b1b', ideology: 'socialist', faction: 'EAST_AXIS', popM: 26, money: 280, weapons: 640, factories: 6, infantry: 16, tanks: 5, aircraft: 3, ships: 2 },
    UKR: { name: '烏克蘭', color: '#eab308', ideology: 'democratic', faction: null, popM: 38, money: 540, weapons: 720, factories: 9, infantry: 16, tanks: 6, aircraft: 4, ships: 1 },
    POL: { name: '波蘭', color: '#dc2626', ideology: 'democratic', faction: 'NATO', popM: 37, money: 820, weapons: 680, factories: 12, infantry: 11, tanks: 6, aircraft: 5, ships: 2 },
    SAU: { name: '沙烏地阿拉伯', color: '#15803d', ideology: 'nationalist', faction: null, popM: 36, money: 1300, weapons: 760, factories: 11, infantry: 10, tanks: 5, aircraft: 7, ships: 4 },
    IRN: { name: '伊朗', color: '#7f1d1d', ideology: 'nationalist', faction: null, popM: 89, money: 580, weapons: 740, factories: 10, infantry: 15, tanks: 5, aircraft: 4, ships: 4 },
    ISR: { name: '以色列', color: '#1d4ed8', ideology: 'democratic', faction: null, popM: 10, money: 920, weapons: 780, factories: 11, infantry: 9, tanks: 6, aircraft: 8, ships: 3 },
    IDN: { name: '印尼', color: '#ef4444', ideology: 'nonaligned', faction: null, popM: 277, money: 820, weapons: 560, factories: 12, infantry: 14, tanks: 3, aircraft: 4, ships: 5 },
    VNM: { name: '越南', color: '#b91c1c', ideology: 'socialist', faction: null, popM: 99, money: 520, weapons: 540, factories: 9, infantry: 13, tanks: 4, aircraft: 3, ships: 3 },
    PAK: { name: '巴基斯坦', color: '#166534', ideology: 'nationalist', faction: null, popM: 240, money: 480, weapons: 620, factories: 9, infantry: 15, tanks: 5, aircraft: 5, ships: 3 },
    NGA: { name: '奈及利亞', color: '#16a34a', ideology: 'nonaligned', faction: null, popM: 223, money: 440, weapons: 380, factories: 7, infantry: 10, tanks: 2, aircraft: 2, ships: 2 },
    BLR: { name: '白俄羅斯', color: '#b91c1c', ideology: 'nationalist', faction: 'CSTO', popM: 9, money: 310, weapons: 420, factories: 6, infantry: 7, tanks: 3, aircraft: 2, ships: 0 },
    KAZ: { name: '哈薩克', color: '#0284c7', ideology: 'nonaligned', faction: 'CSTO', popM: 20, money: 480, weapons: 360, factories: 7, infantry: 6, tanks: 3, aircraft: 3, ships: 0 }
  },

  // Conscription Laws (controls Manpower pool!)
  conscriptionLaws: [
    { id: 'volunteer', name: '志願募兵制', pct: 0.015, trainSpeedMult: 1.0, strengthMult: 1.05, moneyCost: 0, desc: '動員全國 1.5% 人口，精銳志願軍戰力 +5%。' },
    { id: 'limited', name: '有限義務徵兵', pct: 0.03, trainSpeedMult: 1.05, strengthMult: 1.0, moneyCost: 80, desc: '動員全國 3.0% 人口，維持正常軍事訓練效率。' },
    { id: 'extensive', name: '擴大戰時徵兵', pct: 0.055, trainSpeedMult: 1.15, strengthMult: 0.98, moneyCost: 160, desc: '動員全國 5.5% 人口，訓練速度 +15%。' },
    { id: 'service_by_req', name: '全面兵役動員', pct: 0.09, trainSpeedMult: 1.25, strengthMult: 0.95, moneyCost: 260, desc: '動員全國 9.0% 人口，適合高強度持久戰。' },
    { id: 'all_adults', name: '全國總動員', pct: 0.14, trainSpeedMult: 1.35, strengthMult: 0.90, moneyCost: 400, desc: '動員全國 14% 人口投入戰場，戰線全力支撐。' }
  ],

  // Domestic Decisions (NO political power - uses money & cooldowns!)
  domesticDecisions: [
    { id: 'war_propaganda', name: '全國國防宣傳動員', costMoney: 120, cooldownDays: 45, durationDays: 30, effectDesc: '部隊戰力 +10%（持續30天）', buff: { strengthBonus: 0.10 } },
    { id: 'industrial_subsidy', name: '國防工業產線補助', costMoney: 200, cooldownDays: 60, durationDays: 45, effectDesc: '工廠產出 +25%（持續45天）', buff: { factoryOutputBonus: 0.25 } },
    { id: 'joint_exercises', name: '三軍聯合實彈演習', costMoney: 180, cooldownDays: 50, durationDays: 30, effectDesc: '空軍與海軍實力 +15%、陸軍 +8%（持續30天）', buff: { airBonus: 0.15, navalBonus: 0.15, strengthBonus: 0.08 } },
    { id: 'war_bonds', name: '發行國家國防公債', costMoney: 0, cooldownDays: 60, durationDays: 0, effectDesc: '立即籌措戰備資金（依工廠規模獲得金錢）', instant: 'war_bonds' },
    { id: 'emergency_arms', name: '緊急軍備採購令', costMoney: 260, cooldownDays: 40, durationDays: 0, effectDesc: '立即撥款緊急採購 +350 武器儲備', instant: 'buy_weapons' },
    { id: 'reserve_callout', name: '緊急徵召預備旅', costMoney: 160, cooldownDays: 55, durationDays: 0, effectDesc: '消耗 200 武器與人力，立即編入 3 支步兵部隊進駐首都', instant: 'spawn_infantry' }
  ]
};
