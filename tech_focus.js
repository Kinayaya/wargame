window.GAME_TECH_FOCUS_DATA = {
  units: {
    infantry: {
      id: 'infantry', name: '步兵旅', short: '步兵', baseStrength: 1,
      costWeapons: 35, costMoney: 25, costManpower: 10000, trainDays: 7,
      upkeepMoney: 0.45, upkeepWeapons: 0.25, domain: 'land',
      desc: '基礎地面作戰主力，消耗少且適應所有地形，受步槍與火炮科技加成。'
    },
    tank: {
      id: 'tank', name: '裝甲裝騎旅', short: '坦克', baseStrength: 2,
      costWeapons: 80, costMoney: 65, costManpower: 5000, trainDays: 12,
      upkeepMoney: 1.1, upkeepWeapons: 0.65, domain: 'land',
      desc: '高突擊力機械化裝甲部隊，實力數值為 2，受坦克與火炮科技加成。'
    },
    aircraft: {
      id: 'aircraft', name: '空軍聯隊', short: '飛機', baseStrength: 5,
      costWeapons: 130, costMoney: 140, costManpower: 2500, trainDays: 16,
      upkeepMoney: 1.9, upkeepWeapons: 0.9, domain: 'air',
      desc: '於軍事介面直接生產。交戰時飛機總實力較高方獲得制空權，陸軍攻擊力 +50%。'
    },
    ship: {
      id: 'ship', name: '現代作戰艦隊', short: '船艦', baseStrength: 5,
      costWeapons: 150, costMoney: 180, costManpower: 4000, trainDays: 20,
      upkeepMoney: 2.3, upkeepWeapons: 1.0, domain: 'sea',
      desc: '僅擁有沿海省份的國家可生產，無法攻擊內陸省份。交戰時艦隊總實力較高方獲得制海權，陸軍攻擊力 +50%。'
    }
  },

  techs: [
    {
      id: 'rifle', name: '步槍科技', icon: '🔫', target: 'infantry', bonusPerLevel: 0.20,
      baseDays: 20, baseCost: 140,
      levels: ['制式模組步槍', '光電瞄具系統', '智能單兵作戰網', '複合外骨骼步兵', '次世代電磁步槍'],
      desc: '提升步兵基礎作戰實力（每級 +20%）。'
    },
    {
      id: 'artillery', name: '火炮科技', icon: '💥', target: 'all', bonusPerLevel: 0.08,
      baseDays: 24, baseCost: 170,
      levels: ['數位化自走榴彈砲', '精準制導長程火箭砲', '聯合作戰火力網', '極音速戰術支援火力', '全域智能精準打擊網'],
      desc: '提升全體兵種聯合作戰火力（步兵、坦克、飛機、船艦每級各 +8%）。'
    },
    {
      id: 'tank', name: '坦克科技', icon: '🛡️', target: 'tank', bonusPerLevel: 0.20,
      baseDays: 24, baseCost: 180,
      levels: ['現代主戰坦克', '主動防禦系統 (APS)', '無人砲塔複合裝甲', '無人戰車協同突擊', '電磁軌道主戰坦克'],
      desc: '大幅強化裝甲部隊突穿與抗打擊實力（每級 +20%）。'
    },
    {
      id: 'aircraft', name: '飛機科技', icon: '✈️', target: 'aircraft', bonusPerLevel: 0.20,
      baseDays: 26, baseCost: 210,
      levels: ['四代半多用途戰機', '五代匿蹤制空戰機', '忠誠僚機無人機群', '六代全域空優平台', '軌道高超音速空天戰機'],
      desc: '強化空中聯隊制空總戰力，爭奪 +50% 制空權加成（每級 +20%）。'
    },
    {
      id: 'naval', name: '艦船科技', icon: '⚓', target: 'ship', bonusPerLevel: 0.20,
      baseDays: 26, baseCost: 210,
      levels: ['神盾防空驅逐艦', '垂直發射反艦巡洋艦', '現代核動力打擊艦隊', '無人艇與電磁砲戰艦', '遠洋綜合制海戰鬥群'],
      desc: '強化沿海制海艦隊戰力，爭奪沿岸戰場 +50% 制海權加成（每級 +20%）。'
    }
  ],

  // National Focus Trees (col 0..2, row 0..3)
  focusTrees: {
    USA: [
      { id: 'usa_arsenal', title: '重整民主兵工廠', col: 0, row: 0, days: 18, req: [], desc: '擴大國防供應鏈與本土製造產能。', effects: { factories: 4, weapons: 400, factoryOutputBonus: 0.12 } },
      { id: 'usa_darpa', title: 'DARPA 次世代軍備', col: 0, row: 1, days: 22, req: ['usa_arsenal'], desc: '推動美軍裝甲與海空聯合作戰現代化。', effects: { tankBonus: 0.12, airBonus: 0.15, navalBonus: 0.15 } },
      { id: 'usa_pacom', title: '強化印太前沿部署', col: 1, row: 0, days: 18, req: [], desc: '增派亞太航母打擊群與空軍聯隊。', effects: { ships: 3, aircraft: 3, navalBonus: 0.10 } },
      { id: 'usa_nato_shield', title: '鞏固大西洋防線', col: 1, row: 1, days: 20, req: ['usa_pacom'], desc: '與北約夥伴擴大聯合戰備，提升全軍協同效率。', effects: { strengthBonus: 0.10, money: 500 } },
      { id: 'usa_global_reach', title: '全球快速打擊戰略', col: 1, row: 2, days: 25, req: ['usa_darpa', 'usa_nato_shield'], desc: '美軍獲得跨洲投射優勢與戰爭預備動員力。', effects: { infantry: 4, tanks: 3, airBonus: 0.12, manpowerPct: 0.015 } },
      { id: 'usa_intervention', title: '維護國際秩序行動', col: 2, row: 0, days: 20, req: [], excl: ['usa_isolation'], desc: '取得針對威權擴張國家的威懾與干預授權。', effects: { warGoalTargets: ['RUS', 'IRN', 'PRK'], strengthBonus: 0.08 } },
      { id: 'usa_isolation', title: '本土優先重商主義', col: 2, row: 1, days: 20, req: [], excl: ['usa_intervention'], desc: '將龐大海外預算轉投國內工業與財政儲備。', effects: { factories: 5, money: 900, factoryOutputBonus: 0.15 } },
      { id: 'usa_hegemon', title: '重塑單極戰略優勢', col: 2, row: 2, days: 28, req: ['usa_global_reach'], desc: '美國進入全面戰略領先，軍工與海空總實力全面躍升。', effects: { factoryOutputBonus: 0.15, airBonus: 0.15, navalBonus: 0.15, weapons: 600 } }
    ],

    CHN: [
      { id: 'chn_industry', title: '軍民融合智造升級', col: 0, row: 0, days: 18, req: [], desc: '將龐大製造業產能高效轉化為國防裝備產出。', effects: { factories: 5, factoryOutputBonus: 0.15, weapons: 450 } },
      { id: 'chn_pla_reform', title: '合成旅與機械化改革', col: 0, row: 1, days: 22, req: ['chn_industry'], desc: '全面強化重裝合成部隊與步兵現代化火力。', effects: { infantry: 6, tanks: 4, tankBonus: 0.14, infantryBonus: 0.12 } },
      { id: 'chn_bluewater', title: '深藍海軍與區域拒止', col: 1, row: 0, days: 20, req: [], desc: '加速航母與驅逐艦下水，強化近海制海權。', effects: { ships: 4, aircraft: 2, navalBonus: 0.18 } },
      { id: 'chn_air_shield', title: '奪取第一島鏈制空權', col: 1, row: 1, days: 22, req: ['chn_bluewater'], desc: '擴編先進戰機聯隊並強化防空壓制力量。', effects: { aircraft: 4, airBonus: 0.18 } },
      { id: 'chn_eastern_bloc', title: '深化歐亞戰略協作', col: 2, row: 0, days: 18, req: [], desc: '強化歐亞協作陣營內部的軍備與經濟連結。', effects: { money: 600, weapons: 350, strengthBonus: 0.08 } },
      { id: 'chn_reunify', title: '東亞戰略主動決斷', col: 2, row: 1, days: 24, req: ['chn_pla_reform', 'chn_air_shield'], excl: ['chn_peaceful_rise'], desc: '完成戰區戰備集結，取得對印太關鍵目標宣戰理由。', effects: { warGoalTargets: ['TWN', 'JPN'], infantry: 4, ships: 2 } },
      { id: 'chn_peaceful_rise', title: '全球供應鏈經濟主導', col: 2, row: 2, days: 24, req: ['chn_industry', 'chn_eastern_bloc'], excl: ['chn_reunify'], desc: '以龐大基建與財政資本穩步擴大全球影響力。', effects: { factories: 6, money: 1100, factoryOutputBonus: 0.18 } },
      { id: 'chn_superpower', title: '百年強軍戰略完成', col: 1, row: 2, days: 28, req: ['chn_pla_reform', 'chn_air_shield'], desc: '海陸空聯合作戰體系成熟，全軍實力顯著提升。', effects: { strengthBonus: 0.14, manpowerPct: 0.02 } }
    ],

    RUS: [
      { id: 'rus_wartime_econ', title: '軍工複合體動員', col: 0, row: 0, days: 16, req: [], desc: '優先擴建重工業工廠與彈藥武器產線。', effects: { factories: 4, weapons: 550, factoryOutputBonus: 0.15 } },
      { id: 'rus_armor_wave', title: '鋼鐵裝甲洪流復甦', col: 0, row: 1, days: 20, req: ['rus_wartime_econ'], desc: '啟封並現代化大批主戰坦克，投入前線作戰。', effects: { tanks: 5, tankBonus: 0.18, infantry: 4 } },
      { id: 'rus_artillery_god', title: '火砲之神戰術學說', col: 1, row: 0, days: 18, req: [], desc: '強化全軍縱深火力覆蓋與消耗戰承受力。', effects: { strengthBonus: 0.12, weapons: 300 } },
      { id: 'rus_mobilization', title: '擴大國家動員儲備', col: 1, row: 1, days: 18, req: ['rus_artillery_god'], desc: '補充龐大前線兵源並加速部隊組建。', effects: { infantry: 6, manpowerPct: 0.025 } },
      { id: 'rus_west_push', title: '重建歐亞勢力邊界', col: 2, row: 0, days: 20, req: ['rus_armor_wave'], excl: ['rus_csto_guard'], desc: '對周邊戰略緩衝地帶取得立即軍事行動理由。', effects: { warGoalTargets: ['UKR', 'POL', 'KAZ'], strengthBonus: 0.08 } },
      { id: 'rus_csto_guard', title: '穩固集安防務體系', col: 2, row: 1, days: 20, req: ['rus_mobilization'], excl: ['rus_west_push'], desc: '鞏固集體安全組織與南方能源通道財政。', effects: { money: 650, factories: 3, airBonus: 0.12 } },
      { id: 'rus_aerospace', title: '空天軍與極音速打擊', col: 1, row: 2, days: 24, req: ['rus_armor_wave', 'rus_mobilization'], desc: '提升前線空中壓制能力與北方艦隊作戰實力。', effects: { aircraft: 3, ships: 2, airBonus: 0.16, navalBonus: 0.12 } }
    ],

    TWN: [
      { id: 'twn_silicon_shield', title: '半導體矽盾經濟動員', col: 0, row: 0, days: 16, req: [], desc: '以先進科技製造與外匯儲備強化軍工財政基礎。', effects: { factories: 3, money: 650, factoryOutputBonus: 0.18 } },
      { id: 'twn_porcupine', title: '不對稱刺蝟防衛戰略', col: 0, row: 1, days: 18, req: ['twn_silicon_shield'], desc: '部署機動防空、反艦飛彈與沿岸防禦工事。', effects: { infantry: 4, infantryBonus: 0.18, strengthBonus: 0.12 } },
      { id: 'twn_air_navy', title: '國艦國造與空防升級', col: 1, row: 0, days: 18, req: [], desc: '強化海空防衛巡弋聯隊，死守海峽制空制海權。', effects: { aircraft: 3, ships: 3, airBonus: 0.20, navalBonus: 0.20 } },
      { id: 'twn_reserve', title: '全民國防後備精實案', col: 1, row: 1, days: 18, req: ['twn_porcupine'], desc: '擴充後備旅動員規模與基層武器儲備。', effects: { infantry: 5, weapons: 400, manpowerPct: 0.03 } },
      { id: 'twn_indo_pact', title: '深化第一島鏈聯防', col: 2, row: 0, days: 20, req: ['twn_air_navy'], desc: '與印太民主夥伴強化情報與軍援合作，取得財政武器支援。', effects: { money: 450, weapons: 450, tankBonus: 0.15 } },
      { id: 'twn_counterstrike', title: '重層嚇阻跨海反制', col: 2, row: 1, days: 24, req: ['twn_air_navy', 'twn_reserve'], desc: '建立具備遠距反擊與主動作戰能力的現代國防體系。', effects: { tanks: 3, aircraft: 2, ships: 2, strengthBonus: 0.12 } }
    ],

    JPN: [
      { id: 'jpn_rearm', title: '國家防衛戰略轉型', col: 0, row: 0, days: 18, req: [], desc: '突破防衛預算上限，全面擴編自衛隊裝備產能。', effects: { factories: 4, weapons: 400, factoryOutputBonus: 0.12 } },
      { id: 'jpn_fleet', title: '機動護衛艦隊擴編', col: 0, row: 1, days: 20, req: ['jpn_rearm'], desc: '改裝輕型航母並擴建現代神盾艦隊。', effects: { ships: 4, navalBonus: 0.20 } },
      { id: 'jpn_f35', title: '次世代制空聯隊計畫', col: 1, row: 0, days: 18, req: [], desc: '大量換裝五代戰機，確保西南諸島制空優勢。', effects: { aircraft: 4, airBonus: 0.20 } },
      { id: 'jpn_amphib', title: '水陸機動團與裝甲化', col: 1, row: 1, days: 20, req: ['jpn_rearm', 'jpn_f35'], desc: '強化島嶼奪還與高機動陸戰部隊。', effects: { infantry: 4, tanks: 3, infantryBonus: 0.14, tankBonus: 0.14 } },
      { id: 'jpn_pacific_shield', title: '印太自由航行主導權', col: 2, row: 0, days: 22, req: ['jpn_fleet', 'jpn_f35'], desc: '強化印太體系領導地位與遠洋作戰支援能力。', effects: { money: 600, strengthBonus: 0.12, manpowerPct: 0.02 } }
    ],

    DEU: [
      { id: 'deu_zeitenwende', title: '時代轉折特別國防預算', col: 0, row: 0, days: 16, req: [], desc: '啟動千億歐元級國防重建與軍工擴廠計畫。', effects: { factories: 4, money: 500, weapons: 450 } },
      { id: 'deu_panzer', title: '萊茵裝甲軍團現代化', col: 0, row: 1, days: 20, req: ['deu_zeitenwende'], desc: '大量生產新型豹式主戰坦克，重塑歐陸裝甲之矛。', effects: { tanks: 5, tankBonus: 0.22 } },
      { id: 'deu_eu_engine', title: '歐洲軍工一體化核心', col: 1, row: 0, days: 20, req: [], desc: '統合歐洲工業產線，大幅提高工廠效率。', effects: { factories: 3, factoryOutputBonus: 0.18 } },
      { id: 'deu_bundeswehr', title: '聯邦國防軍擴編法案', col: 1, row: 1, days: 20, req: ['deu_zeitenwende', 'deu_eu_engine'], desc: '改善兵源招募與聯合空軍戰備。', effects: { infantry: 5, aircraft: 3, manpowerPct: 0.02, infantryBonus: 0.12 } },
      { id: 'deu_east_guard', title: '東歐集體防禦主軸', col: 2, row: 0, days: 24, req: ['deu_panzer', 'deu_bundeswehr'], desc: '全面提升聯合作戰效能與歐洲陸軍戰力。', effects: { strengthBonus: 0.14, airBonus: 0.12 } }
    ],

    GBR: [
      { id: 'gbr_royal_navy', title: '皇家海軍遠洋復興', col: 0, row: 0, days: 18, req: [], desc: '擴編航母編隊與核潛艦護航艦隊，穩固制海霸權。', effects: { ships: 4, navalBonus: 0.22 } },
      { id: 'gbr_tempest', title: '暴風次世代空戰系統', col: 0, row: 1, days: 20, req: ['gbr_royal_navy'], desc: '強化皇家空軍戰略空優與遠程投射打擊力。', effects: { aircraft: 4, airBonus: 0.18 } },
      { id: 'gbr_city_finance', title: '倫敦國防金融動員', col: 1, row: 0, days: 18, req: [], desc: '運用金融與工業資源提供穩健戰時財源。', effects: { money: 850, factories: 3, factoryOutputBonus: 0.12 } },
      { id: 'gbr_expedition', title: '聯合遠征軍重整', col: 1, row: 1, days: 20, req: ['gbr_city_finance'], desc: '打造高機動精銳兩棲突擊部隊。', effects: { infantry: 4, tanks: 3, infantryBonus: 0.15, strengthBonus: 0.08 } },
      { id: 'gbr_global_britain', title: '全球英國戰略部署', col: 2, row: 0, days: 24, req: ['gbr_tempest', 'gbr_expedition'], desc: '海空聯合作戰優勢最大化，具備跨海干預實力。', effects: { strengthBonus: 0.12, weapons: 400, manpowerPct: 0.02 } }
    ],

    FRA: [
      { id: 'fra_autonomy', title: '歐洲戰略自主倡議', col: 0, row: 0, days: 18, req: [], desc: '強化法蘭西獨立國防工業與本土軍備產線。', effects: { factories: 4, weapons: 420, factoryOutputBonus: 0.14 } },
      { id: 'fra_rafale', title: '飆風與航母打擊群升級', col: 0, row: 1, days: 20, req: ['fra_autonomy'], desc: '擴編海空戰略投射力量，爭奪地中海與大西洋制空制海權。', effects: { aircraft: 4, ships: 3, airBonus: 0.16, navalBonus: 0.16 } },
      { id: 'fra_legion', title: '外籍兵團與機械化師擴編', col: 1, row: 0, days: 18, req: [], desc: '充實快速反應部隊與主戰裝甲旅。', effects: { infantry: 5, tanks: 3, infantryBonus: 0.14, tankBonus: 0.12 } },
      { id: 'fra_med_influence', title: '地中海與非洲穩定行動', col: 1, row: 1, days: 22, req: ['fra_legion', 'fra_autonomy'], desc: '提升海外作戰效率與財政補給收益。', effects: { money: 600, strengthBonus: 0.10, manpowerPct: 0.02 } }
    ],

    // Universal Modern Focus Tree for other 10 playable countries & minor AI
    GENERIC: [
      { id: 'gen_ind_1', title: '現代化工業基礎建設', col: 0, row: 0, days: 18, req: [], desc: '投資國內基礎工業園區，擴建統一綜合工廠。', effects: { factories: 3, money: 300 } },
      { id: 'gen_ind_2', title: '自動化軍工產線擴建', col: 0, row: 1, days: 22, req: ['gen_ind_1'], desc: '提升工廠產出效率與國家武器生產能力。', effects: { factories: 3, factoryOutputBonus: 0.16, weapons: 300 } },
      { id: 'gen_mil_1', title: '國防軍現代化重組', col: 1, row: 0, days: 18, req: [], desc: '採購新式單兵裝備並建立正規訓練基地。', effects: { infantry: 4, weapons: 250, infantryBonus: 0.12 } },
      { id: 'gen_mil_2', title: '合成裝甲與聯合作戰', col: 1, row: 1, days: 22, req: ['gen_mil_1'], desc: '組建機械化突擊力量並全面提升部隊實戰素養。', effects: { tanks: 3, tankBonus: 0.15, strengthBonus: 0.08 } },
      { id: 'gen_mil_3', title: '海空立體防禦體系', col: 1, row: 2, days: 24, req: ['gen_mil_2'], desc: '擴充空中制空聯隊與沿海防衛力量。', effects: { aircraft: 3, shipsIfCoastal: 2, airBonus: 0.15, navalBonus: 0.15 } },
      { id: 'gen_dip_dem', title: '民主聯盟與經貿整合', col: 2, row: 0, days: 20, req: [], excl: ['gen_dip_nat', 'gen_dip_soc'], desc: '強化民主價值與國際經貿收益，加速戰後建設。', effects: { ideology: 'democratic', money: 600, factoryOutputBonus: 0.10 } },
      { id: 'gen_dip_nat', title: '國家優先與軍備擴張', col: 2, row: 1, days: 20, req: [], excl: ['gen_dip_dem', 'gen_dip_soc'], desc: '轉向強硬民族主義路線，大幅提升動員與擴張意願。', effects: { ideology: 'nationalist', manpowerPct: 0.025, strengthBonus: 0.12 } },
      { id: 'gen_dip_soc', title: '國家計畫經濟總動員', col: 2, row: 2, days: 20, req: [], excl: ['gen_dip_dem', 'gen_dip_nat'], desc: '集中全國資源投入國防工業與大規模常備軍。', effects: { ideology: 'socialist', factories: 3, infantry: 4, manpowerPct: 0.02 } }
    ]
  }
};
