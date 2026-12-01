(() => {
  const STORAGE_JL_CATALOG = 'shiguang_jielong_catalog_v2';
  const STORAGE_JL_CURRENT = 'shiguang_jielong_current_v2';
  const STORAGE_JL_HISTORY = 'shiguang_jielong_history_v1';

  const DEFAULT_CATALOG = [
    { id: 'sku-niurou', name: '牛肉大葱包', price: 4.5, unit: '个', kind: 'baozi', aliases: ['牛肉', '牛肉包', '牛肉大葱', '大葱牛肉包'] },
    { id: 'sku-xianrou', name: '鲜肉包', price: 3, unit: '个', kind: 'baozi', aliases: ['鲜肉', '肉包', '大肉包', '鲜肉大包'] },
    { id: 'sku-suancai', name: '酸菜辣包', price: 3, unit: '个', kind: 'baozi', aliases: ['酸菜', '酸菜包', '辣包', '酸菜辣'] },
    { id: 'sku-susanxian', name: '素三鲜', price: 3, unit: '个', kind: 'baozi', aliases: ['素三鲜包', '三鲜', '三鲜包'] },
    { id: 'sku-dousha', name: '豆沙包', price: 2, unit: '个', kind: 'baozi', aliases: ['豆沙', '红豆包'] },
    { id: 'sku-mantou', name: '白馒头', price: 1, unit: '个', kind: 'mantou', aliases: ['馒头', '白面馒头', '大馒头'] },
  ];

  const SAMPLE_JIELONG_TEXT = `#接龙
@所有人
接龙
明天周二做好吃的大肉包了，想吃的亲们可以准备接龙了。
牛肉大葱包4.5
鲜肉包3元，
酸菜辣包3元
素三鲜(西葫芦鸡蛋木耳胡萝卜)3元
豆沙包2元
白馒头一元

1. 笑看人生 牛肉包6个。鲜肉包5个，素三鲜5个，馒头6个
2. 佳年华羽毛球 馒头6个 鲜肉包 4个
3. 橘子奶茶(수정) 牛肉大葱包2  鲜肉包4素三鲜4
4. 小左妈 鲜肉10，酸菜辣包5
5. 唐阿姨  鲜肉包10个
6. 英 牛肉2  素三鲜4 白馒头4
7. 牛肉四个酸菜辣包两个
8. 菜园小乐农 鲜肉包4个
9. 荣荣 素三鲜6个，酸菜6个
10. 周协平 鲜肉包4个
11. ✨晚安 酸菜辣包2    素三鲜 3`;

  const jlState = {
    activeTab: 'parse', // 'parse' | 'summary' | 'packing' | 'ledger'
    catalog: [],
    rawText: '',
    orders: [], // [{ id, seq, customer, rawLine, items: [{ skuId, name, qty, price, unit }], packed, paid, needsReview, note }]
    history: [], // [{ id, date, orderCount, itemCount, revenue, paidRevenue, totals }]
    packingFilter: 'all', // 'all' | 'unpacked' | 'unpaid' | 'review'
    bunsPerJin: 10,
    mantouPerBatch: 5,
    openTitle: '明天做好吃的鲜肉大包和手工馒头啦，想吃的亲们直接接龙～',
    openNote: '接龙格式参考：昵称 鲜肉包4个 白馒头6个（明早出锅通知自提）',
  };

  const els = {
    openBtn: document.getElementById('openJielongModalBtn'),
    badge: document.getElementById('jielongOrderCount'),
    modal: document.getElementById('jielongModal'),
    closeBtn: document.getElementById('closeJielongBtn'),
    tabs: document.getElementById('jielongTabs'),
    content: document.getElementById('jielongContent'),
    toast: document.getElementById('toast'),
  };

  if (!els.openBtn || !els.modal) return;

  let toastTimer = null;
  function showToast(msg) {
    if (!els.toast) return;
    els.toast.textContent = msg;
    els.toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      els.toast.hidden = true;
    }, 2600);
  }

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function fmtMoney(n) {
    const r = Math.round((Number(n) || 0) * 100) / 100;
    return Number.isInteger(r) ? String(r) : r.toFixed(1);
  }

  function loadData() {
    try {
      const c = localStorage.getItem(STORAGE_JL_CATALOG);
      jlState.catalog = c ? JSON.parse(c) : structuredClone(DEFAULT_CATALOG);
      if (!Array.isArray(jlState.catalog) || jlState.catalog.length === 0) {
        jlState.catalog = structuredClone(DEFAULT_CATALOG);
      }
    } catch {
      jlState.catalog = structuredClone(DEFAULT_CATALOG);
    }

    try {
      const cur = localStorage.getItem(STORAGE_JL_CURRENT);
      if (cur) {
        const parsed = JSON.parse(cur);
        jlState.rawText = parsed.rawText || '';
        jlState.orders = Array.isArray(parsed.orders) ? parsed.orders : [];
        if (parsed.bunsPerJin) jlState.bunsPerJin = Number(parsed.bunsPerJin) || 10;
      }
    } catch {}

    try {
      const hist = localStorage.getItem(STORAGE_JL_HISTORY);
      jlState.history = hist ? JSON.parse(hist) : [];
      if (!Array.isArray(jlState.history)) jlState.history = [];
    } catch {
      jlState.history = [];
    }
    updateHeaderBadge();
  }

  function saveCatalog() {
    try {
      localStorage.setItem(STORAGE_JL_CATALOG, JSON.stringify(jlState.catalog));
    } catch {}
  }

  function saveCurrent() {
    try {
      localStorage.setItem(
        STORAGE_JL_CURRENT,
        JSON.stringify({
          rawText: jlState.rawText,
          orders: jlState.orders,
          bunsPerJin: jlState.bunsPerJin,
        })
      );
    } catch {}
    updateHeaderBadge();
  }

  function saveHistory() {
    try {
      localStorage.setItem(STORAGE_JL_HISTORY, JSON.stringify(jlState.history));
    } catch {}
  }

  function updateHeaderBadge() {
    const cnt = jlState.orders.length;
    if (els.badge) {
      els.badge.textContent = String(cnt);
      els.badge.hidden = cnt === 0;
    }
  }

  // ==================== 中文数字转阿拉伯数字 ====================
  function chineseToNumber(str) {
    if (!str) return NaN;
    if (/^\d+(?:\.\d+)?$/.test(str)) return parseFloat(str);
    if (str === '半打') return 6;
    if (str === '一打') return 12;
    const map = { 零: 0, 一: 1, 二: 2, 两: 2, 俩: 2, 兩: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
    if (str === '十') return 10;
    if (str.includes('十')) {
      const [left, right] = str.split('十');
      const tens = left ? (map[left] ?? 1) : 1;
      const ones = right ? (map[right] ?? 0) : 0;
      return tens * 10 + ones;
    }
    if (str.length === 1 && map[str] !== undefined) return map[str];
    return NaN;
  }

  function escapeRegex(s) {
    return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  // ==================== 常见错别字/异体词自动兼容 & 智能简写生成 ====================
  const HOMOPHONE_PAIRS = [
    ['混沌', '馄饨'],
    ['馄钝', '馄饨'],
    ['麻署', '麻薯'],
    ['耗油', '蚝油'],
    ['提拉米酥', '提拉米苏'],
    ['奶酪', '芝士'],
    ['酸辣肉包', '酸菜辣包'],
    ['酸辣包', '酸菜辣包'],
    ['白馒头', '馒头'],
  ];

  // 常见饮食备注词（自动提取为醒目备注，而不是当成错乱商品）
  const DIETARY_REMARK_RE = /(?:低糖|少糖|无糖|微辣|不辣|不要辣|多辣|不要葱|不放葱|免葱|少葱|不要香菜|不放香菜|切块|切片|分装|单装|分开装|早上拿|下午拿|明天拿|自提)/g;

  function expandHomophones(term) {
    const set = new Set([term]);
    HOMOPHONE_PAIRS.forEach(([a, b]) => {
      [...set].forEach((s) => {
        if (s.includes(a)) set.add(s.replaceAll(a, b));
        if (s.includes(b)) set.add(s.replaceAll(b, a));
      });
    });
    return [...set];
  }

  function generateCandidateAliases(name) {
    const out = new Set();
    const baseVariants = expandHomophones(name);
    baseVariants.forEach((v) => {
      out.add(v);
      // 1) 去掉中间的“肉”（玉米肉大馄饨 -> 玉米大馄饨）
      if (/.+肉.+/.test(v)) {
        out.add(v.replace('肉', ''));
      }
      // 2) 去掉开头的“鲜肉”（手工水饺：鲜肉荠菜 -> 荠菜，鲜肉白菜 -> 白菜，鲜肉香菇 -> 香菇，鲜肉酸菜 -> 酸菜）
      const xianrouM = v.match(/^鲜肉([\u4e00-\u9fa5]{2,5})$/);
      if (xianrouM) {
        out.add(xianrouM[1]);
      }
      // 3) 牛肉胡萝卜 / 猪肉大葱 -> 牛肉 / 猪肉
      const meatPrefixM = v.match(/^(牛肉|猪肉|羊肉|鸡肉)[\u4e00-\u9fa5]{2,5}$/);
      if (meatPrefixM) {
        out.add(meatPrefixM[1]);
      }
      // 4) 瑞士卷原味 / 瑞士卷巧克力味 / 瑞士卷伯爵红茶 -> 原味瑞士卷, 原味, 巧克力瑞士卷, 巧克力, 伯爵红茶瑞士卷, 伯爵红茶
      const rollM = v.match(/^(瑞士卷|蛋糕卷|冰皮月饼|戚风蛋糕)([\u4e00-\u9fa5]{2,5}?)(?:味)?$/);
      if (rollM) {
        out.add(rollM[2]);
        out.add(`${rollM[2]}${rollM[1]}`);
      }
      // 5) 茄子青椒包 -> 茄子包、茄子；圆白菜粉丝鸡蛋包 -> 粉丝鸡蛋包、粉丝鸡蛋
      if (v.endsWith('包') && v.length >= 5) {
        out.add(`${v.slice(0, 2)}包`);
        out.add(v.slice(0, 2));
        out.add(v.slice(-5));
        out.add(v.slice(-5, -1));
      }
      // 6) 去掉尾部大类名词，提取口味前缀（非贪婪匹配）
      const flavorMatch = v.match(
        /^([\u4e00-\u9fa5]{2,4}?)(?:肉大馄饨|肉小馄饨|大馄饨|小馄饨|肉大混沌|肉小混沌|大混沌|小混沌|大葱包|肉包|辣包|奶酪冰皮月饼|冰皮月饼|软欧包|欧包|纸杯马芬蛋糕|戚风蛋糕|慕斯蛋糕|吐司|面包|蛋糕|月饼|馒头|包)$/
      );
      if (flavorMatch && flavorMatch[1].length >= 2) {
        out.add(flavorMatch[1]);
      }
      // 7) 尾部核心品名（焦糖海盐太妃糖 -> 太妃糖，鲜肉小馄饨 -> 小馄饨，拇指生煎 -> 生煎）
      if (v.length >= 4) {
        out.add(v.slice(-3));
      }
      if (v.length >= 4 && /(?:生煎|月饼|蛋糕|吐司|曲奇|泡芙|蛋挞|凉皮|青团|粽子|花卷|馒头)$/.test(v)) {
        out.add(v.slice(-2));
      }
    });
    out.delete(name);
    return [...out].filter((a) => a.length >= 2);
  }

  // ==================== 通用模糊匹配：把群友各种简称/漏字精准对齐到今日商品 ====================
  function normalizeForFuzzy(str) {
    let s = String(str || '').trim();
    HOMOPHONE_PAIRS.forEach(([a, b]) => {
      s = s.replaceAll(a, b);
    });
    return s;
  }

  function fuzzyMatchTodaySku(rawTerm, candidateSkus) {
    const cleanTerm = normalizeForFuzzy(rawTerm).replace(/[的儿小大]/g, '');
    if (cleanTerm.length < 2 || !candidateSkus || candidateSkus.length === 0) return null;

    let bestSku = null;
    let bestScore = 0;
    let tie = false;

    for (const sku of candidateSkus) {
      const target = normalizeForFuzzy(sku.name);
      // 计算字符重合度与子序列顺序分
      let matchedChars = 0;
      let seqPos = 0;
      let inOrder = 0;
      for (const ch of cleanTerm) {
        if (target.includes(ch)) matchedChars += 1;
        const foundAt = target.indexOf(ch, seqPos);
        if (foundAt !== -1) {
          inOrder += 1;
          seqPos = foundAt + 1;
        }
      }
      const coverage = matchedChars / cleanTerm.length;
      const orderRatio = inOrder / cleanTerm.length;
      // 要求至少 75% 字符在目标商品名中出现且至少匹配 2 个字
      if (matchedChars >= 2 && coverage >= 0.75) {
        const score = coverage * 10 + orderRatio * 5 + matchedChars * 0.5 - Math.abs(target.length - cleanTerm.length) * 0.05;
        if (Math.abs(score - bestScore) < 0.01) {
          tie = true;
        } else if (score > bestScore) {
          bestScore = score;
          bestSku = sku;
          tie = false;
        }
      }
    }
    return tie ? null : bestSku;
  }

  // ==================== 从接龙头部公告自动同步今日品名与单价 ====================
  function syncCatalogPricesFromHeader(headerLines) {
    let syncedCount = 0;
    const todaySkus = [];
    const priceNumPat = '(?:\\d+(?:\\.\\d+)?|[一二两三四五六七八九十]+)';
    // 支持：
    // 焦糖海盐太妃糖25一盒 / 拇指生煎12一份 / 鲜肉小混沌12一份 / 牛肉大葱包4.5 / 鲜肉包3元 / 白馒头一元 / 麻薯包10元4个 / 提拉米苏60/个
    const headerPriceRe = new RegExp(
      `^(?:\\d+[\\.、\\s]*)?([\\u4e00-\\u9fa5A-Za-z0-9]{1,15}[\\u4e00-\\u9fa5A-Za-z])(?:[（(][^）)]+[）)])?\\s*[:：]?\\s*(${priceNumPat})\\s*(?:(元|块)?\\s*(?:(?:/|每|一|\\d+)(个|份|盒|袋|斤|条|块|粒))|(元|块))?(?:[（(][^）)]+[）)])?[，,。；;\\s]*$`
    );

    // 兼容单行写多个价格（例如：“蛋黄6元一个，豆沙3元”）
    const expandedHeaderLines = [];
    for (const rawLine of headerLines) {
      const trimmed = rawLine.trim();
      if (!trimmed) continue;
      const parts = trimmed.split(/[，,；;]+/).map((p) => p.trim()).filter(Boolean);
      if (parts.length >= 2 && parts.every((p) => headerPriceRe.test(p))) {
        expandedHeaderLines.push(...parts);
      } else {
        expandedHeaderLines.push(trimmed);
      }
    }

    const parsedHeaderEntries = [];
    const headerSkipRe = /^#?接龙|^@所有人|^由\s+.+发起接龙|准备接龙|直接接龙|参与接龙|可以接龙|美食如下|手工合面|食材新鲜|喜欢吃的亲/;

    // 1) 优先解析带价格的菜单行
    for (const rawLine of expandedHeaderLines) {
      const line = rawLine.trim();
      if (!line || headerSkipRe.test(line)) continue;
      const m = line.match(headerPriceRe);
      if (!m) continue;

      const rawName = m[1].trim();
      const priceStr = m[2].trim();
      const unitFromPer = m[4] || '';
      const hasCurrency = Boolean(m[3] || m[5] || unitFromPer || priceStr.includes('.'));
      const priceVal = chineseToNumber(priceStr);
      if (Number.isNaN(priceVal) || priceVal <= 0 || priceVal > 999) continue;

      const existing = jlState.catalog.find(
        (s) =>
          s.name === rawName ||
          expandHomophones(s.name).includes(rawName) ||
          (s.aliases || []).includes(rawName)
      );
      if (!existing && !hasCurrency) continue;

      parsedHeaderEntries.push({
        rawName,
        priceVal,
        unit: unitFromPer || (existing ? existing.unit : '个') || '个',
        existing,
      });
    }

    // 2) 如果头部没有竖排带价菜单，检查是否为「无价格竖排品名清单」（如手工水饺：鲜肉荠菜 / 鲜肉白菜 / 西葫芦鸡蛋）
    if (parsedHeaderEntries.length === 0) {
      const bareItemLines = [];
      for (const rawLine of headerLines) {
        const line = rawLine.trim().replace(/[，,。；;]+$/g, '');
        if (!line || headerSkipRe.test(line)) continue;
        // 2~8 个纯汉字短行，且不含“明天/亲们/欢迎/吃”等公告语
        if (
          /^[\u4e00-\u9fa5]{2,8}$/.test(line) &&
          !/(?:明天|今天|周[一二三四五六日天]|亲们|喜欢|好吃|接龙|预定|手工|食材|冰箱|冷冻)/.test(line)
        ) {
          bareItemLines.push(line);
        }
      }
      if (bareItemLines.length >= 2) {
        const headerJoined = headerLines.join(' ');
        const defaultUnit = /水饺|饺子|曲奇|蛋黄酥|瑞士卷|太妃糖/.test(headerJoined) ? '盒' : '份';
        bareItemLines.forEach((rawName) => {
          const existing = jlState.catalog.find((s) => s.name === rawName);
          parsedHeaderEntries.push({
            rawName,
            priceVal: existing ? existing.price : 0,
            unit: existing ? existing.unit : defaultUnit,
            existing,
          });
        });
      }
    }

    // 3) 如果仍然为空，检查是否为「单品文案接龙」（如：明天周二做好吃的牛肉酱，...，30元一瓶）
    let singleFeaturedSku = null;
    if (parsedHeaderEntries.length === 0 && headerLines.length > 0) {
      const prose = headerLines.join(' ');
      const prodM = prose.match(/(?:做好吃的|做纯手工|做手工|做好吃|做)([\u4e00-\u9fa5]{2,8}?)(?:[，,。！!了\s]|$)/);
      const priceM = prose.match(/(\d+(?:\.\d+)?)\s*(?:元|块)\s*(?:一|每|\/)?(瓶|罐|盒|份|个|袋|斤|条)/);
      if (prodM) {
        const rawName = prodM[1].trim();
        const priceVal = priceM ? parseFloat(priceM[1]) : 0;
        const unit = priceM ? priceM[2] : '份';
        const existing = jlState.catalog.find((s) => s.name === rawName);
        parsedHeaderEntries.push({
          rawName,
          priceVal: priceVal || (existing ? existing.price : 0),
          unit,
          existing,
        });
      }
    }

    // 统计今日菜单中候选简写的出现次数：只在今日菜单中“无歧义唯一指向某商品”的简写才自动加入！
    const aliasOwnerCounts = new Map();
    const candidateMap = new Map();
    parsedHeaderEntries.forEach((entry) => {
      const cands = generateCandidateAliases(entry.rawName);
      candidateMap.set(entry.rawName, cands);
      cands.forEach((c) => {
        aliasOwnerCounts.set(c, (aliasOwnerCounts.get(c) || 0) + 1);
      });
    });

    parsedHeaderEntries.forEach((entry, idx) => {
      const uniqueAutoAliases = (candidateMap.get(entry.rawName) || []).filter(
        (c) => aliasOwnerCounts.get(c) === 1
      );
      // 同时确保同音字变体（如 鲜肉小混沌 -> 鲜肉小馄饨）始终加入
      const homoAliases = expandHomophones(entry.rawName).filter((h) => h !== entry.rawName);
      const mergedAuto = [...new Set([...homoAliases, ...uniqueAutoAliases])];

      if (entry.existing) {
        let changed = false;
        if (entry.existing.price !== entry.priceVal) {
          entry.existing.price = entry.priceVal;
          changed = true;
        }
        if (entry.unit && entry.existing.unit !== entry.unit) {
          entry.existing.unit = entry.unit;
          changed = true;
        }
        const curAliases = new Set(entry.existing.aliases || []);
        mergedAuto.forEach((a) => {
          if (a !== entry.existing.name && !curAliases.has(a)) {
            curAliases.add(a);
            changed = true;
          }
        });
        entry.existing.aliases = [...curAliases];
        if (changed) syncedCount += 1;
        todaySkus.push(entry.existing);
      } else {
        const kind = /馒头/.test(entry.rawName)
          ? 'mantou'
          : /包|素三鲜|酸菜/.test(entry.rawName)
            ? 'baozi'
            : 'other';
        const newSku = {
          id: `sku-${Date.now()}-${idx}`,
          name: entry.rawName,
          price: entry.priceVal,
          unit: entry.unit,
          kind,
          aliases: mergedAuto,
        };
        jlState.catalog.push(newSku);
        todaySkus.push(newSku);
        syncedCount += 1;
      }
    });

    if (syncedCount > 0) {
      saveCatalog();
    }
    return { syncedCount, todaySkus };
  }

  // ==================== 核心：智能微信 #接龙 解析引擎 ====================
  function parseJielongText(raw) {
    const lines = raw
      .replace(/\r\n/g, '\n')
      .replace(/[\xa0\u2005\u2006\u3000]/g, ' ')
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

    // 关键：找到第一条带编号的接龙行（如 "1. xxx"），它之前全部是「开团公告 / 价目表」，绝不误算成订单！
    const numberedLineRe = /^(\d{1,3})\s*[\.、\)）]\s*(.+)$/;
    const firstOrderIdx = lines.findIndex((l) => numberedLineRe.test(l));

    let headerLines = [];
    let rawOrderLines = lines;
    if (firstOrderIdx !== -1) {
      headerLines = lines.slice(0, firstOrderIdx);
      rawOrderLines = lines.slice(firstOrderIdx);
    }

    // 合并「单条接龙跨多行」的情况（例：1. 笑看人生 肉松卷4个，\n 原味瑞士卷一盒，巧克力一盒，）
    const orderLines = [];
    if (firstOrderIdx !== -1) {
      for (const l of rawOrderLines) {
        if (numberedLineRe.test(l)) {
          orderLines.push(l);
        } else if (
          orderLines.length > 0 &&
          !/^#?接龙|^@所有人|^由\s+.+发起接龙/.test(l)
        ) {
          orderLines[orderLines.length - 1] += ' ' + l;
        }
      }
    } else {
      orderLines.push(...rawOrderLines);
    }

    // 自动从头部价目表同步今日最新品名、单价、单位与无歧义简写
    const { syncedCount: syncedPrices, todaySkus } = syncCatalogPricesFromHeader(headerLines);

    // 关键隔离：如果接龙头部明确列出了今日菜单，仅在今日菜单内匹配，彻底杜绝跨天商品串台（如水饺日不误匹配昨天的鲜肉包/牛肉大葱包）！
    const activeCatalog = todaySkus.length > 0 ? todaySkus : jlState.catalog;

    const aliasEntries = [];
    const seenTerms = new Set();
    activeCatalog.forEach((sku) => {
      const terms = [sku.name, ...(sku.aliases || [])]
        .flatMap((t) => expandHomophones(t.trim()))
        .filter(Boolean);
      terms.forEach((term) => {
        if (!seenTerms.has(term)) {
          seenTerms.add(term);
          aliasEntries.push({ term, sku });
        }
      });
    });
    // 最长优先匹配（避免“鲜肉小馄饨”被拆成“鲜肉”）
    aliasEntries.sort((a, b) => b.term.length - a.term.length);

    const aliasAlt = aliasEntries.map((e) => escapeRegex(e.term)).join('|');
    const numPat = '(?:\\d+(?:\\.\\d+)?|半打|一打|[一二两俩兩三四五六七八九]?十[一二三四五六七八九]?|[一二两俩兩三四五六七八九])';
    const unitPat = '(?:个|份|盒|袋|斤|块|粒|条|只|根|笼|抽|组|瓶|罐)?';

    // 预处理 “A和B各一份” / “A、B、C各2个” 句式，自动展开为 “A一份 B一份”
    const sharedEachRegex = aliasAlt
      ? new RegExp(
          `((?:${aliasAlt})(?:\\s*(?:和|与|跟|、|，|,|\\+|＋)\\s*(?:${aliasAlt}))+)\\s*各(?:来|要)?\\s*(${numPat})\\s*(${unitPat})`,
          'g'
        )
      : null;

    const itemRegex = aliasAlt
      ? new RegExp(
          `(${aliasAlt})\\s*[:：×xX*]?\\s*(${numPat})\\s*${unitPat}|(${numPat})\\s*(?:个|份|盒|袋|斤|块|粒|条|只|根|瓶|罐)\\s*(${aliasAlt})`,
          'g'
        )
      : null;

    const orders = [];
    let autoSeq = 0;

    // 兜底：识别 “未知商品名 + 数量 + 明确单位” 或 “数量 + 明确单位 + 未知商品名”
    const genericItemRegex = new RegExp(
      `([\\u4e00-\\u9fa5]{2,8})\\s*[:：×xX*]?\\s*(${numPat})\\s*(个|份|盒|袋|斤|块|粒|条|只|根|笼|瓶|罐)|(${numPat})\\s*(个|份|盒|袋|斤|块|粒|条|只|根|笼|瓶|罐)\\s*([\\u4e00-\\u9fa5]{2,8})`,
      'g'
    );
    // 单品接龙兜底（如：1. 笑看人生 3瓶 / 2. Grace 2瓶）
    const bareQtyUnitRegex = new RegExp(
      `(?:^|\\s)(${numPat})\\s*(瓶|罐|盒|份|个|袋|斤|条|块)(?:\\s|$|[，,。！!])`
    );
    const allEachRegex = new RegExp(
      `(?:每样|全都要|全部|每种|每款|所有|都|各)(?:都|来|要)?(?:各)?(?:来|要)?\\s*(${numPat})\\s*(${unitPat})`
    );
    const sameAsPrevRegex = /(?:同上|跟楼上一样|和楼上一样|楼上一样|跟上面一样|\+1|加1|加一)/;

    for (const line of orderLines) {
      if (
        /^#?接龙/.test(line) ||
        /^@所有人/.test(line) ||
        /^由\s+.+发起接龙/.test(line) ||
        /准备接龙了|直接接龙|接龙格式|参与接龙/.test(line)
      ) {
        continue;
      }

      let seq = '';
      let body = line;
      const seqMatch = line.match(numberedLineRe);
      if (seqMatch) {
        seq = seqMatch[1];
        body = seqMatch[2].trim();
      } else if (firstOrderIdx !== -1) {
        continue;
      } else {
        if (/(?:元|块|一[个份盒袋斤])\s*[，,。]?$/.test(line)) continue;
        if (!itemRegex) continue;
        itemRegex.lastIndex = 0;
        if (!itemRegex.test(body)) continue;
      }

      // 展开 “荠菜和香菇各一份” -> “荠菜一份 香菇一份”
      const expandedBody = sharedEachRegex
        ? body.replace(sharedEachRegex, (_, namesGroup, qtyStr, unitStr) => {
            const parts = namesGroup
              .split(/\s*(?:和|与|跟|、|，|,|\+|＋)\s*/)
              .map((p) => p.trim())
              .filter(Boolean);
            return parts.map((p) => `${p}${qtyStr}${unitStr || ''}`).join(' ');
          })
        : body;

      autoSeq += 1;
      const effectiveSeq = seq || String(autoSeq);

      const matchedItemsMap = new Map();
      const matchedSpans = [];
      let firstMatchIndex = expandedBody.length;
      let autoNote = '';

      function addSkuItem(sku, qty) {
        if (!matchedItemsMap.has(sku.id)) {
          matchedItemsMap.set(sku.id, {
            skuId: sku.id,
            name: sku.name,
            qty,
            price: Number(sku.price) || 0,
            unit: sku.unit || '个',
          });
        } else {
          matchedItemsMap.get(sku.id).qty += qty;
        }
      }

      // 1) 精确 + 同音 + 自动简写匹配
      if (itemRegex) {
        itemRegex.lastIndex = 0;
        let m;
        while ((m = itemRegex.exec(expandedBody)) !== null) {
          const term = m[1] || m[4];
          const qtyStr = m[2] || m[3];
          const qty = chineseToNumber(qtyStr);
          if (!term || Number.isNaN(qty) || qty <= 0) continue;

          if (m.index < firstMatchIndex) firstMatchIndex = m.index;
          matchedSpans.push([m.index, m.index + m[0].length]);

          const entry = aliasEntries.find((e) => e.term === term);
          if (entry) addSkuItem(entry.sku, qty);
        }
      }

      // 2) 单品接龙优先兜底（如：牛肉酱接龙里顾客只写 “1. 笑看人生 3瓶” / “2. Grace 2瓶”，防止把中文昵称误当成新品名！）
      if (matchedItemsMap.size === 0 && todaySkus.length === 1) {
        const bareM = expandedBody.match(bareQtyUnitRegex);
        if (bareM) {
          const qty = chineseToNumber(bareM[1]);
          if (!Number.isNaN(qty) && qty > 0) {
            const absStart = bareM.index + (bareM[0].startsWith(' ') ? 1 : 0);
            if (absStart < firstMatchIndex) firstMatchIndex = absStart;
            matchedSpans.push([bareM.index, bareM.index + bareM[0].length]);
            addSkuItem(todaySkus[0], qty);
          }
        }
      }

      // 计算尚未匹配到的残余区间，做两级智能兜底（模糊匹配今日商品 / 自动捕获未知新品）
      function getResidualSegments() {
        const segs = [];
        const sortedSpans = [...matchedSpans].sort((a, b) => a[0] - b[0]);
        let cursor = 0;
        sortedSpans.forEach(([s, e]) => {
          if (s > cursor) segs.push({ start: cursor, text: expandedBody.slice(cursor, s) });
          cursor = Math.max(cursor, e);
        });
        if (cursor < expandedBody.length) {
          segs.push({ start: cursor, text: expandedBody.slice(cursor) });
        }
        return segs;
      }

      // 3) 模糊匹配今日菜单 + 兜底捕获带明确单位的未知新品（例如“奥利奥冰皮2个”“蛋糕卷两盒”）
      const fuzzyTargets = todaySkus.length > 0 ? todaySkus : jlState.catalog;
      const residualSegs = getResidualSegments();
      residualSegs.forEach((seg) => {
        genericItemRegex.lastIndex = 0;
        let gm;
        while ((gm = genericItemRegex.exec(seg.text)) !== null) {
          const candName = (gm[1] || gm[6] || '').trim();
          const qtyStr = gm[2] || gm[4];
          const unitStr = gm[3] || gm[5] || '个';
          const qty = chineseToNumber(qtyStr);
          if (!candName || Number.isNaN(qty) || qty <= 0) continue;
          if (/^(?:每样|全部|每种|每款|所有|今天|明天|一共|总共|不要|少放|多放)/.test(candName)) continue;

          const absStart = seg.start + gm.index;
          const absEnd = absStart + gm[0].length;
          if (absStart < firstMatchIndex) firstMatchIndex = absStart;
          matchedSpans.push([absStart, absEnd]);

          const fuzzySku = fuzzyMatchTodaySku(candName, fuzzyTargets);
          if (fuzzySku) {
            addSkuItem(fuzzySku, qty);
          } else {
            // 未知新品也自动统计，不丢数量！
            let unknownSku = jlState.catalog.find((s) => s.name === candName);
            if (!unknownSku) {
              unknownSku = {
                id: `sku-unk-${candName}`,
                name: candName,
                price: 0,
                unit: unitStr,
                kind: 'other',
                aliases: [],
              };
            }
            addSkuItem(unknownSku, qty);
            autoNote = autoNote ? `${autoNote}；新商品「${candName}」暂按0元计` : `新商品「${candName}」暂按0元计，可补单价`;
          }
        }
      });

      // 4) 特殊口语句式兜底：“每样各一份 / 全都要2个”
      if (matchedItemsMap.size === 0 && todaySkus.length > 0) {
        const allM = expandedBody.match(allEachRegex);
        if (allM) {
          const qty = chineseToNumber(allM[1]);
          if (!Number.isNaN(qty) && qty > 0) {
            if (allM.index < firstMatchIndex) firstMatchIndex = allM.index;
            matchedSpans.push([allM.index, allM.index + allM[0].length]);
            todaySkus.forEach((sku) => addSkuItem(sku, qty));
          }
        }
      }

      // 5) 特殊口语句式兜底：“同上 / 跟楼上一样 / +1”
      if (matchedItemsMap.size === 0 && orders.length > 0) {
        const sameM = expandedBody.match(sameAsPrevRegex);
        if (sameM) {
          const prevOrder = orders[orders.length - 1];
          if (prevOrder && prevOrder.items.length > 0) {
            if (sameM.index < firstMatchIndex) firstMatchIndex = sameM.index;
            matchedSpans.push([sameM.index, sameM.index + sameM[0].length]);
            prevOrder.items.forEach((it) => {
              matchedItemsMap.set(it.skuId, { ...it });
            });
            autoNote = `按「同上」已复制第 ${prevOrder.seq} 位订单，请核对`;
          }
        }
      }

      // 顾客姓名 = 第一个匹配到的商品之前的文本
      let customer = expandedBody
        .slice(0, firstMatchIndex)
        .replace(/[\s,，:：\-—]+$/g, '')
        .trim();
      if (!customer) {
        customer = `接龙第 ${effectiveSeq} 位`;
      }

      // 检查第一个商品之后是否还有未识别的残余内容（同时自动识别“低糖/不要葱/微辣”等口味备注！）
      let tailText = expandedBody.slice(firstMatchIndex);
      let dietaryRemarks = [];
      if (matchedSpans.length > 0) {
        const sortedSpans = [...matchedSpans].sort((a, b) => a[0] - b[0]);
        let residual = '';
        let cursor = firstMatchIndex;
        sortedSpans.forEach(([s, e]) => {
          if (s > cursor) residual += expandedBody.slice(cursor, s) + ' ';
          cursor = Math.max(cursor, e);
        });
        if (cursor < expandedBody.length) residual += expandedBody.slice(cursor);
        const remarkHits = residual.match(DIETARY_REMARK_RE);
        if (remarkHits) {
          dietaryRemarks = [...new Set(remarkHits)];
          residual = residual.replace(DIETARY_REMARK_RE, ' ');
        }
        tailText = residual.replace(/[\s,，、。.;；!！+＋和与各要来再个份盒袋瓶罐]+/g, '').trim();
      }

      const items = [...matchedItemsMap.values()];
      const remarkStr = dietaryRemarks.length > 0 ? `口味备注：${dietaryRemarks.join('、')}` : '';
      const finalNote = [remarkStr, autoNote, tailText].filter(Boolean).join(' · ');
      // 纯口味备注（如“低糖”）不算错误，但仍会在打包卡上醒目显示！
      const needsReview = items.length === 0 || tailText.length > 0 || Boolean(autoNote);

      orders.push({
        id: `ord-${Date.now()}-${autoSeq}`,
        seq: effectiveSeq,
        customer,
        rawLine: line,
        items,
        packed: false,
        paid: false,
        needsReview,
        note: finalNote,
        dietaryRemark: remarkStr,
      });
    }

    return { orders, syncedPrices };
  }

  function calcOrderTotal(order) {
    return order.items.reduce((sum, item) => sum + (Number(item.qty) || 0) * (Number(item.price) || 0), 0);
  }

  function calcSummaryStats() {
    const totalsMap = new Map();
    let totalQty = 0;
    let totalRevenue = 0;
    let paidRevenue = 0;
    let packedCount = 0;
    let paidCount = 0;
    let reviewCount = 0;
    let baoziTotal = 0;
    let mantouTotal = 0;

    jlState.orders.forEach((ord) => {
      const ordRev = calcOrderTotal(ord);
      totalRevenue += ordRev;
      if (ord.packed) packedCount += 1;
      if (ord.paid) {
        paidCount += 1;
        paidRevenue += ordRev;
      }
      if (ord.needsReview) reviewCount += 1;

      ord.items.forEach((it) => {
        totalQty += it.qty;
        const sku = jlState.catalog.find((s) => s.id === it.skuId);
        const kind = sku ? sku.kind : 'other';
        if (kind === 'baozi') baoziTotal += it.qty;
        else if (kind === 'mantou') mantouTotal += it.qty;

        if (!totalsMap.has(it.skuId)) {
          totalsMap.set(it.skuId, {
            skuId: it.skuId,
            name: it.name,
            qty: it.qty,
            unit: it.unit || '个',
            price: it.price,
            revenue: it.qty * it.price,
          });
        } else {
          const t = totalsMap.get(it.skuId);
          t.qty += it.qty;
          t.revenue += it.qty * it.price;
        }
      });
    });

    return {
      totals: [...totalsMap.values()].sort((a, b) => b.qty - a.qty),
      orderCount: jlState.orders.length,
      totalQty,
      totalRevenue,
      paidRevenue,
      unpaidRevenue: Math.max(0, totalRevenue - paidRevenue),
      packedCount,
      paidCount,
      reviewCount,
      baoziTotal,
      mantouTotal,
    };
  }

  // ==================== 渲染 4 个标签页 ====================
  function setTab(tabName) {
    jlState.activeTab = tabName;
    els.tabs.querySelectorAll('.jl-tab').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.jlTab === tabName);
    });
    renderTabContent();
  }

  function renderParseTab() {
    const skuCards = jlState.catalog
      .map(
        (sku) => `
        <div class="jl-sku-card">
          <div class="jl-sku-top">
            <span class="jl-sku-name">${esc(sku.name)}</span>
            <div>
              <span class="jl-sku-price">¥${fmtMoney(sku.price)}/${esc(sku.unit || '个')}</span>
              <button type="button" class="text-action-btn" data-del-sku="${esc(sku.id)}" title="删除此商品">删</button>
            </div>
          </div>
          <div class="jl-sku-aliases">可自动识别简写：${esc((sku.aliases || []).join('、') || '无（仅匹配全称）')}</div>
        </div>
      `
      )
      .join('');

    // 从用户已有的 66 道带定价菜谱中提供一键加入下拉
    const pricedRecipes = (window.INITIAL_RECIPES || []).filter((r) => r.priceTag);
    const recipeOptions = pricedRecipes
      .map((r) => `<option value="${esc(r.id)}">${esc(r.title)} (${esc(r.priceTag)})</option>`)
      .join('');

    els.content.innerHTML = `
      <div class="jl-section">
        <div class="jl-section-head">
          <h3 class="jl-section-title">1. 今日售卖商品 &amp; 简写别名（已自动记住）</h3>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
            <select id="jlImportRecipeSelect" style="height:34px;border:1px solid var(--border-strong);border-radius:8px;padding:0 8px;font-size:12.5px;max-width:210px;">
              <option value="">+ 从66道菜谱快速引入...</option>
              ${recipeOptions}
            </select>
            <button type="button" class="text-action-btn" id="jlResetCatalogBtn">恢复默认包子商品</button>
          </div>
        </div>
        <div class="jl-catalog-grid">${skuCards}</div>
        <form id="jlAddSkuForm" class="jl-sku-form">
          <input type="text" id="jlNewSkuName" placeholder="商品全称（如：蛋黄酥）" required />
          <input type="number" id="jlNewSkuPrice" placeholder="单价(元)" step="0.5" min="0" required />
          <input type="text" id="jlNewSkuAliases" placeholder="群友常写简写（空格隔开，如：肉松 豆沙）" />
          <button type="submit" class="btn btn-outline" style="height:36px;">+ 添加商品</button>
        </form>
      </div>

      <div class="jl-section">
        <div class="jl-section-head">
          <h3 class="jl-section-title">2. 粘贴微信群 #接龙 原文</h3>
          <button type="button" class="text-action-btn" id="jlFillSampleBtn">一键填入截图示例体验</button>
        </div>
        <textarea id="jlPasteArea" class="jl-paste-area" placeholder="在微信群里长按整条 #接龙 点击「复制」，直接粘贴到这里即可...&#10;&#10;支持识别：鲜肉10、牛肉四个酸菜辣包两个、鲜肉包4素三鲜4 等各种口语写法！">${esc(jlState.rawText)}</textarea>
        <div class="jl-action-bar">
          <button type="button" class="btn btn-outline" id="jlClearPasteBtn">清空内容</button>
          <button type="button" class="btn btn-primary" id="jlRunParseBtn">⚡ 一键智能解析并统计</button>
        </div>
      </div>
    `;
  }

  function renderSummaryTab() {
    if (jlState.orders.length === 0) {
      els.content.innerHTML = `
        <div class="empty-state">
          <div class="empty-illustration">📋</div>
          <h3>还没有解析接龙数据</h3>
          <p>请先在「① 粘贴接龙」粘贴微信群接龙内容，或点一键体验示例。</p>
          <button type="button" class="btn btn-primary" data-go-tab="parse">去粘贴微信接龙</button>
        </div>
      `;
      return;
    }

    const s = calcSummaryStats();
    const prodCards = s.totals
      .map(
        (t) => `
        <div class="jl-prod-card">
          <span class="jl-prod-name">${esc(t.name)}</span>
          <span class="jl-prod-qty">${t.qty} <small style="font-size:14px;font-weight:500;">${esc(t.unit)}</small></span>
          <span class="jl-prod-sub">单价 ¥${fmtMoney(t.price)} · 小计 ¥${fmtMoney(t.revenue)}</span>
        </div>
      `
      )
      .join('');

    // 根据用户原笔记《包子面》一斤面(500g)：6g酵母、13g白糖、3g泡打粉、275g水
    // 根据用户原笔记《白面馒头》5个：300g面粉、140g水、3g酵母、15g糖
    const baoziJin = s.baoziTotal > 0 ? s.baoziTotal / Math.max(1, jlState.bunsPerJin) : 0;
    const mantouBatches = s.mantouTotal > 0 ? s.mantouTotal / 5 : 0;

    let doughHtml = '';
    if (s.baoziTotal > 0 || s.mantouTotal > 0) {
      doughHtml = `
        <div class="jl-section">
          <div class="jl-section-head">
            <h3 class="jl-section-title">🥟 智能反推明天和面备料（按您原笔记《包子面 / 馒头》比例）</h3>
          </div>
          <div class="jl-dough-box">
            ${
              s.baoziTotal > 0
                ? `
              <div class="jl-dough-controls">
                <span>今日包子总数 <strong>${s.baoziTotal} 个</strong>，按每斤面粉包</span>
                <input type="number" id="jlBunsPerJinInput" value="${jlState.bunsPerJin}" min="4" max="30" />
                <span>个计算：</span>
              </div>
              <div class="jl-dough-pills">
                <span class="jl-dough-pill">面粉：${(baoziJin).toFixed(1)} 斤（${Math.round(baoziJin * 500)} 克）</span>
                <span class="jl-dough-pill">温水：${Math.round(baoziJin * 275)} 克</span>
                <span class="jl-dough-pill">酵母：${Math.round(baoziJin * 6)} 克</span>
                <span class="jl-dough-pill">白糖：${Math.round(baoziJin * 13)} 克</span>
                <span class="jl-dough-pill">泡打粉：${Math.round(baoziJin * 3)} 克</span>
              </div>
            `
                : ''
            }
            ${
              s.mantouTotal > 0
                ? `
              <div class="jl-dough-controls" style="margin-top:6px;">
                <span>今日白馒头总数 <strong>${s.mantouTotal} 个</strong>（按 300g 面粉做 5 个算）：</span>
              </div>
              <div class="jl-dough-pills">
                <span class="jl-dough-pill">面粉：${Math.round(mantouBatches * 300)} 克</span>
                <span class="jl-dough-pill">水：${Math.round(mantouBatches * 140)} 克</span>
                <span class="jl-dough-pill">酵母：${(mantouBatches * 3).toFixed(1)} 克</span>
                <span class="jl-dough-pill">白糖：${Math.round(mantouBatches * 15)} 克</span>
              </div>
            `
                : ''
            }
          </div>
        </div>
      `;
    }

    els.content.innerHTML = `
      <div class="jl-kpi-row">
        <div class="jl-kpi-card">
          <span class="jl-kpi-label">接龙总人数</span>
          <span class="jl-kpi-val">${s.orderCount} 单</span>
        </div>
        <div class="jl-kpi-card">
          <span class="jl-kpi-label">制作总件数</span>
          <span class="jl-kpi-val accent">${s.totalQty} 个/份</span>
        </div>
        <div class="jl-kpi-card">
          <span class="jl-kpi-label">预估总营业额</span>
          <span class="jl-kpi-val accent">¥${fmtMoney(s.totalRevenue)}</span>
        </div>
        <div class="jl-kpi-card">
          <span class="jl-kpi-label">待人工核对行</span>
          <span class="jl-kpi-val ${s.reviewCount > 0 ? 'accent' : 'herb'}">${s.reviewCount} 条</span>
        </div>
      </div>

      <div class="jl-section">
        <div class="jl-section-head">
          <h3 class="jl-section-title">🔥 明日生产总数汇总</h3>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" class="btn btn-outline" id="jlCopyCheckBroadcastBtn">复制群内核对播报</button>
            <button type="button" class="btn btn-primary" data-go-tab="packing">去逐人打包收款 →</button>
          </div>
        </div>
        <div class="jl-prod-grid">${prodCards}</div>
      </div>

      ${doughHtml}
    `;
  }

  function renderPackingTab() {
    if (jlState.orders.length === 0) {
      els.content.innerHTML = `
        <div class="empty-state">
          <div class="empty-illustration">📦</div>
          <h3>还没有待打包的订单</h3>
          <p>先去「① 粘贴接龙」解析微信群接龙，这里就会自动生成每人一张大字打包收款卡。</p>
          <button type="button" class="btn btn-primary" data-go-tab="parse">去粘贴微信接龙</button>
        </div>
      `;
      return;
    }

    const s = calcSummaryStats();
    const list = jlState.orders.filter((o) => {
      if (jlState.packingFilter === 'unpacked') return !o.packed;
      if (jlState.packingFilter === 'unpaid') return !o.paid;
      if (jlState.packingFilter === 'review') return o.needsReview;
      return true;
    });

    const cardsHtml = list
      .map((ord) => {
        const amt = calcOrderTotal(ord);
        const allDone = ord.packed && ord.paid;
        const itemsHtml =
          ord.items.length > 0
            ? ord.items
                .map(
                  (it, idx) => `
                <span class="jl-item-chip">
                  <span>${esc(it.name)}</span>
                  <button type="button" class="jl-mini-step" data-ord-qty="${esc(ord.id)}" data-idx="${idx}" data-delta="-1" aria-label="减1">−</button>
                  <strong style="color:var(--accent);">×${it.qty}</strong>
                  <button type="button" class="jl-mini-step" data-ord-qty="${esc(ord.id)}" data-idx="${idx}" data-delta="1" aria-label="加1">+</button>
                </span>
              `
                )
                .join('')
            : '<span class="jl-review-warn">未自动匹配到预设商品，请核对原文或补加商品</span>';

        const skuSelectOptions = jlState.catalog
          .map((s) => `<option value="${esc(s.id)}">+ 补加 ${esc(s.name)} (¥${fmtMoney(s.price)})</option>`)
          .join('');

        return `
          <article class="jl-order-card ${allDone ? 'all-done' : ''} ${ord.needsReview ? 'needs-review' : ''}" data-order-card="${esc(ord.id)}">
            <div class="jl-order-head">
              <div class="jl-order-who">
                <span class="jl-seq-badge">#${esc(ord.seq)}</span>
                <span>${esc(ord.customer)}</span>
              </div>
              <span class="jl-order-amount">应收 ¥${fmtMoney(amt)}</span>
            </div>
            <div class="jl-order-items">
              ${itemsHtml}
              <select class="jl-quick-add-select" data-ord-add-sku="${esc(ord.id)}" aria-label="给该顾客补加商品" style="height:32px;border:1px dashed var(--border-strong);border-radius:8px;padding:0 8px;font-size:12.5px;background:#fff;color:var(--ink-secondary);">
                <option value="">+ 补加商品</option>
                ${skuSelectOptions}
              </select>
            </div>
            ${
              ord.dietaryRemark
                ? `<div style="font-size:13px;font-weight:700;color:#2f573c;background:var(--herb-soft);padding:5px 10px;border-radius:6px;">📝 ${esc(ord.dietaryRemark)}</div>`
                : ''
            }
            ${
              ord.needsReview
                ? `<div class="jl-review-warn">⚠ 提醒：${esc(ord.note || ord.rawLine)} <button type="button" class="text-action-btn" data-dismiss-review="${esc(ord.id)}">我已核对无误</button></div>`
                : ''
            }
            <div class="jl-order-raw">原接龙：${esc(ord.rawLine)}</div>
            <div class="jl-order-checks">
              <button type="button" class="jl-check-btn ${ord.packed ? 'packed' : ''}" data-toggle-packed="${esc(ord.id)}">
                ${ord.packed ? '✓ 已装袋打包' : '📦 标记已装袋'}
              </button>
              <button type="button" class="jl-check-btn ${ord.paid ? 'paid' : ''}" data-toggle-paid="${esc(ord.id)}">
                ${ord.paid ? '✓ 已收款 ¥' + fmtMoney(amt) : '💰 标记已收款'}
              </button>
            </div>
          </article>
        `;
      })
      .join('');

    els.content.innerHTML = `
      <div class="jl-kpi-row">
        <div class="jl-kpi-card">
          <span class="jl-kpi-label">已装袋进度</span>
          <span class="jl-kpi-val herb">${s.packedCount} / ${s.orderCount}</span>
        </div>
        <div class="jl-kpi-card">
          <span class="jl-kpi-label">已收款人数</span>
          <span class="jl-kpi-val herb">${s.paidCount} / ${s.orderCount}</span>
        </div>
        <div class="jl-kpi-card">
          <span class="jl-kpi-label">实收金额</span>
          <span class="jl-kpi-val herb">¥${fmtMoney(s.paidRevenue)}</span>
        </div>
        <div class="jl-kpi-card">
          <span class="jl-kpi-label">待收尾款</span>
          <span class="jl-kpi-val accent">¥${fmtMoney(s.unpaidRevenue)}</span>
        </div>
      </div>

      <div class="jl-filter-row">
        <button type="button" class="chip-btn" data-pack-filter="all" aria-pressed="${jlState.packingFilter === 'all'}">全部 (${s.orderCount})</button>
        <button type="button" class="chip-btn" data-pack-filter="unpacked" aria-pressed="${jlState.packingFilter === 'unpacked'}">未装袋 (${s.orderCount - s.packedCount})</button>
        <button type="button" class="chip-btn" data-pack-filter="unpaid" aria-pressed="${jlState.packingFilter === 'unpaid'}">未收款 (${s.orderCount - s.paidCount})</button>
        ${s.reviewCount > 0 ? `<button type="button" class="chip-btn" data-pack-filter="review" aria-pressed="${jlState.packingFilter === 'review'}">⚠ 待核对 (${s.reviewCount})</button>` : ''}
      </div>

      <div class="jl-orders-list">
        ${cardsHtml || '<p class="metric-label" style="text-align:center;padding:24px;">该筛选下没有订单啦！</p>'}
      </div>

      <div class="jl-action-bar" style="margin-top:18px;">
        <button type="button" class="btn btn-outline" id="jlCopyUnpaidBtn">复制未收款名单</button>
        <button type="button" class="btn btn-primary" id="jlArchiveTodayBtn">💾 归档今日账单到账本</button>
      </div>
    `;
  }

  function buildOpenGroupText() {
    const priceLines = jlState.catalog.map(
      (s) => `· ${s.name}：${fmtMoney(s.price)}元/${s.unit || '个'}`
    );
    return `#接龙\n${jlState.openTitle}\n\n【今日菜单与价格】\n${priceLines.join('\n')}\n\n${jlState.openNote}\n1. `;
  }

  function renderLedgerTab() {
    const nowMonth = new Date().toISOString().slice(0, 7);
    const monthRecords = jlState.history.filter((h) => (h.date || '').startsWith(nowMonth));
    const monthRev = monthRecords.reduce((s, h) => s + (Number(h.revenue) || 0), 0);
    const totalRev = jlState.history.reduce((s, h) => s + (Number(h.revenue) || 0), 0);

    const historyHtml =
      jlState.history.length === 0
        ? '<p class="metric-label">还没有归档账单。每次收完摊在「③ 打包收款」点一下「归档今日账单到账本」，这里就会自动帮你记账。</p>'
        : jlState.history
            .map(
              (h) => `
            <div class="jl-ledger-card">
              <div class="jl-ledger-head">
                <span>📅 ${esc(h.date)} · ${h.orderCount}单 / ${h.itemCount}件</span>
                <span style="color:var(--accent);">应收 ¥${fmtMoney(h.revenue)}（实收 ¥${fmtMoney(h.paidRevenue)}）</span>
              </div>
              <div class="jl-sku-aliases">${esc((h.totals || []).map((t) => `${t.name}×${t.qty}`).join('、'))}</div>
              <div style="text-align:right;">
                <button type="button" class="text-action-btn" data-del-history="${esc(h.id)}">删除记录</button>
              </div>
            </div>
          `
            )
            .join('');

    els.content.innerHTML = `
      <div class="jl-section">
        <div class="jl-section-head">
          <h3 class="jl-section-title">📣 一键生成「微信群开团接龙文案」</h3>
          <button type="button" class="btn btn-primary" id="jlCopyOpenTextBtn">复制发微信群</button>
        </div>
        <div class="form-grid" style="gap:10px;">
          <div class="form-field span-2">
            <input type="text" id="jlOpenTitleInput" value="${esc(jlState.openTitle)}" placeholder="开团招呼语" />
          </div>
          <div class="form-field span-2">
            <input type="text" id="jlOpenNoteInput" value="${esc(jlState.openNote)}" placeholder="接龙格式提醒或自提说明" />
          </div>
        </div>
        <div class="jl-open-preview" id="jlOpenPreview">${esc(buildOpenGroupText())}</div>
      </div>

      <div class="jl-section">
        <div class="jl-section-head">
          <h3 class="jl-section-title">📒 每日卖货账本（本月累计 ¥${fmtMoney(monthRev)} · 历史总计 ¥${fmtMoney(totalRev)}）</h3>
          <button type="button" class="btn btn-outline" id="jlExportCsvBtn">导出 Excel (CSV)</button>
        </div>
        ${historyHtml}
      </div>
    `;
  }

  function renderTabContent() {
    if (jlState.activeTab === 'parse') renderParseTab();
    else if (jlState.activeTab === 'summary') renderSummaryTab();
    else if (jlState.activeTab === 'packing') renderPackingTab();
    else renderLedgerTab();
  }

  function openModal() {
    renderTabContent();
    els.modal.hidden = false;
    document.body.style.overflow = 'hidden';
  }

  function closeModal() {
    els.modal.hidden = true;
    document.body.style.overflow = '';
  }

  function copyText(text, successMsg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard
        .writeText(text)
        .then(() => showToast(successMsg))
        .catch(() => showToast('复制失败，请检查浏览器权限'));
    } else {
      showToast('当前环境不支持一键复制');
    }
  }

  function exportLedgerCsv() {
    if (jlState.history.length === 0) {
      showToast('账本还没有归档记录');
      return;
    }
    const header = ['日期', '接龙人数', '总件数', '应收金额(元)', '实收金额(元)', '销售明细'];
    const rows = jlState.history.map((h) => [
      h.date,
      h.orderCount,
      h.itemCount,
      fmtMoney(h.revenue),
      fmtMoney(h.paidRevenue),
      `"${(h.totals || []).map((t) => `${t.name}×${t.qty}`).join('、')}"`,
    ]);
    const csv = '\uFEFF' + [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `食光卖货账本-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast('已导出 Excel 可直接打开的 CSV 账本');
  }

  // ==================== 事件监听 ====================
  els.openBtn.addEventListener('click', openModal);
  els.closeBtn.addEventListener('click', closeModal);
  els.modal.addEventListener('click', (e) => {
    if (e.target === els.modal) closeModal();
  });

  els.tabs.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-jl-tab]');
    if (btn) setTab(btn.dataset.jlTab);
  });

  els.content.addEventListener('click', (e) => {
    const goTab = e.target.closest('[data-go-tab]');
    if (goTab) {
      setTab(goTab.dataset.goTab);
      return;
    }

    // 删除商品 SKU
    const delSku = e.target.closest('[data-del-sku]');
    if (delSku) {
      jlState.catalog = jlState.catalog.filter((s) => s.id !== delSku.dataset.delSku);
      saveCatalog();
      renderParseTab();
      showToast('已移除商品');
      return;
    }

    if (e.target.id === 'jlResetCatalogBtn') {
      jlState.catalog = structuredClone(DEFAULT_CATALOG);
      saveCatalog();
      renderParseTab();
      showToast('已恢复默认包子/馒头商品与别名');
      return;
    }

    if (e.target.id === 'jlFillSampleBtn') {
      jlState.rawText = SAMPLE_JIELONG_TEXT;
      const area = document.getElementById('jlPasteArea');
      if (area) area.value = SAMPLE_JIELONG_TEXT;
      showToast('已填入微信群真实接龙示例，点下方「一键智能解析」试试看！');
      return;
    }

    if (e.target.id === 'jlClearPasteBtn') {
      jlState.rawText = '';
      const area = document.getElementById('jlPasteArea');
      if (area) area.value = '';
      return;
    }

    if (e.target.id === 'jlRunParseBtn') {
      const area = document.getElementById('jlPasteArea');
      const text = area ? area.value.trim() : '';
      if (!text) {
        showToast('请先粘贴微信群接龙文字');
        return;
      }
      jlState.rawText = text;
      const parsedResult = parseJielongText(text);
      jlState.orders = parsedResult.orders;
      saveCurrent();
      if (jlState.orders.length === 0) {
        showToast('未识别到接龙订单，请确认上方已配置对应商品名称');
        return;
      }
      setTab('summary');
      const syncHint = parsedResult.syncedPrices > 0 ? `（已自动同步头部 ${parsedResult.syncedPrices} 项最新单价）` : '';
      showToast(`✓ 成功解析 ${jlState.orders.length} 位顾客的接龙订单${syncHint}`);
      return;
    }

    if (e.target.id === 'jlCopyCheckBroadcastBtn') {
      const s = calcSummaryStats();
      const totalLines = s.totals.map((t) => `· ${t.name}：${t.qty}${t.unit}`);
      const personLines = jlState.orders.map(
        (o) => `${o.seq}. ${o.customer}：${o.items.map((i) => `${i.name}×${i.qty}`).join('、')}（共${fmtMoney(calcOrderTotal(o))}元）`
      );
      const msg = [
        '📋 明日接龙截单核对清单',
        '———— 制作总计 ————',
        ...totalLines,
        `总计：${s.orderCount}位亲，共${s.totalQty}个`,
        '',
        '———— 个人明细 ————',
        ...personLines,
        '',
        '请各位亲核对一下数量，有漏单或改动请私信告诉我哦～',
      ].join('\n');
      copyText(msg, '群内核对播报已复制，可直接发微信群');
      return;
    }

    // 打包收款页筛选
    const filterBtn = e.target.closest('[data-pack-filter]');
    if (filterBtn) {
      jlState.packingFilter = filterBtn.dataset.packFilter;
      renderPackingTab();
      return;
    }

    // 调整某单某商品数量
    const qtyBtn = e.target.closest('[data-ord-qty]');
    if (qtyBtn) {
      const ord = jlState.orders.find((o) => o.id === qtyBtn.dataset.ordQty);
      const idx = Number(qtyBtn.dataset.idx);
      const delta = Number(qtyBtn.dataset.delta);
      if (ord && ord.items[idx]) {
        ord.items[idx].qty = Math.max(0, ord.items[idx].qty + delta);
        if (ord.items[idx].qty === 0) ord.items.splice(idx, 1);
        saveCurrent();
        const prevScroll = els.content.scrollTop;
        renderPackingTab();
        els.content.scrollTop = prevScroll;
      }
      return;
    }

    // 标记已核对
    const dismissBtn = e.target.closest('[data-dismiss-review]');
    if (dismissBtn) {
      const ord = jlState.orders.find((o) => o.id === dismissBtn.dataset.dismissReview);
      if (ord) {
        ord.needsReview = false;
        saveCurrent();
        const prevScroll = els.content.scrollTop;
        renderPackingTab();
        els.content.scrollTop = prevScroll;
      }
      return;
    }

    // 切换已装袋 / 已收款
    const packBtn = e.target.closest('[data-toggle-packed]');
    if (packBtn) {
      const ord = jlState.orders.find((o) => o.id === packBtn.dataset.togglePacked);
      if (ord) {
        ord.packed = !ord.packed;
        saveCurrent();
        const prevScroll = els.content.scrollTop;
        renderPackingTab();
        els.content.scrollTop = prevScroll;
      }
      return;
    }

    const paidBtn = e.target.closest('[data-toggle-paid]');
    if (paidBtn) {
      const ord = jlState.orders.find((o) => o.id === paidBtn.dataset.togglePaid);
      if (ord) {
        ord.paid = !ord.paid;
        saveCurrent();
        const prevScroll = els.content.scrollTop;
        renderPackingTab();
        els.content.scrollTop = prevScroll;
      }
      return;
    }

    if (e.target.id === 'jlCopyUnpaidBtn') {
      const unpaid = jlState.orders.filter((o) => !o.paid);
      if (unpaid.length === 0) {
        showToast('太棒了！全部顾客都已收款 🎉');
        return;
      }
      const lines = [
        `💰 待收款名单（共 ${unpaid.length} 位）`,
        ...unpaid.map((o) => `${o.seq}. ${o.customer}：应收 ¥${fmtMoney(calcOrderTotal(o))}（${o.items.map((i) => `${i.name}×${i.qty}`).join('、')}）`),
      ];
      copyText(lines.join('\n'), '待收款名单已复制');
      return;
    }

    if (e.target.id === 'jlArchiveTodayBtn') {
      const s = calcSummaryStats();
      const today = new Date().toISOString().slice(0, 10);
      jlState.history.unshift({
        id: `hist-${Date.now()}`,
        date: today,
        orderCount: s.orderCount,
        itemCount: s.totalQty,
        revenue: s.totalRevenue,
        paidRevenue: s.paidRevenue,
        totals: s.totals.map((t) => ({ name: t.name, qty: t.qty })),
      });
      saveHistory();
      showToast(`✓ 已归档 ${today} 账单（¥${fmtMoney(s.totalRevenue)}）到账本`);
      setTab('ledger');
      return;
    }

    if (e.target.id === 'jlCopyOpenTextBtn') {
      copyText(buildOpenGroupText(), '开团接龙文案已复制，快去微信群粘贴吧');
      return;
    }

    if (e.target.id === 'jlExportCsvBtn') {
      exportLedgerCsv();
      return;
    }

    const delHist = e.target.closest('[data-del-history]');
    if (delHist) {
      jlState.history = jlState.history.filter((h) => h.id !== delHist.dataset.delHistory);
      saveHistory();
      renderLedgerTab();
      showToast('已删除该条账本记录');
    }
  });

  els.content.addEventListener('submit', (e) => {
    if (e.target.id === 'jlAddSkuForm') {
      e.preventDefault();
      const name = document.getElementById('jlNewSkuName').value.trim();
      const price = parseFloat(document.getElementById('jlNewSkuPrice').value);
      const aliasRaw = document.getElementById('jlNewSkuAliases').value.trim();
      if (!name || Number.isNaN(price)) return;
      const aliases = aliasRaw
        ? aliasRaw.split(/[\s,，、]+/).map((s) => s.trim()).filter(Boolean)
        : [];
      const kind = /馒头/.test(name) ? 'mantou' : /包|素三鲜|酸菜/.test(name) ? 'baozi' : 'other';
      jlState.catalog.push({
        id: `sku-${Date.now()}`,
        name,
        price,
        unit: '个',
        kind,
        aliases,
      });
      saveCatalog();
      renderParseTab();
      showToast(`已添加商品「${name}」（¥${fmtMoney(price)}）`);
    }
  });

  els.content.addEventListener('change', (e) => {
    const addSkuSel = e.target.closest('[data-ord-add-sku]');
    if (addSkuSel && addSkuSel.value) {
      const ord = jlState.orders.find((o) => o.id === addSkuSel.dataset.ordAddSku);
      const sku = jlState.catalog.find((s) => s.id === addSkuSel.value);
      if (ord && sku) {
        const existingItem = ord.items.find((i) => i.skuId === sku.id);
        if (existingItem) existingItem.qty += 1;
        else {
          ord.items.push({
            skuId: sku.id,
            name: sku.name,
            qty: 1,
            price: Number(sku.price) || 0,
            unit: sku.unit || '个',
          });
        }
        saveCurrent();
        const prevScroll = els.content.scrollTop;
        renderPackingTab();
        els.content.scrollTop = prevScroll;
        showToast(`已给「${ord.customer}」补加 ${sku.name} ×1`);
      }
      return;
    }

    if (e.target.id === 'jlImportRecipeSelect' && e.target.value) {
      const rec = (window.INITIAL_RECIPES || []).find((r) => r.id === e.target.value);
      if (rec) {
        const cleanName = rec.title.replace(/（[^）]*）|\([^)]*\)/g, '').trim() || rec.title;
        const mPrice = (rec.priceTag || '').match(/(\d+(?:\.\d+)?)/);
        const price = mPrice ? parseFloat(mPrice[1]) : 10;
        const unit = /一盒|盒/.test(rec.priceTag || '') ? '盒' : /一份|份/.test(rec.priceTag || '') ? '份' : /一袋|袋/.test(rec.priceTag || '') ? '袋' : '个';
        if (!jlState.catalog.some((s) => s.name === cleanName)) {
          jlState.catalog.push({
            id: `sku-${Date.now()}`,
            name: cleanName,
            price,
            unit,
            kind: /馒头/.test(cleanName) ? 'mantou' : /包/.test(cleanName) ? 'baozi' : 'other',
            aliases: [],
          });
          saveCatalog();
          renderParseTab();
          showToast(`已从菜谱引入「${cleanName}」（¥${fmtMoney(price)}/${unit}）`);
        } else {
          showToast(`「${cleanName}」已在今日商品列表里`);
        }
      }
      e.target.value = '';
    }
  });

  els.content.addEventListener('input', (e) => {
    if (e.target.id === 'jlBunsPerJinInput') {
      const v = Number(e.target.value);
      if (v >= 4 && v <= 30) {
        jlState.bunsPerJin = v;
        saveCurrent();
        renderSummaryTab();
      }
    } else if (e.target.id === 'jlOpenTitleInput') {
      jlState.openTitle = e.target.value;
      const p = document.getElementById('jlOpenPreview');
      if (p) p.textContent = buildOpenGroupText();
    } else if (e.target.id === 'jlOpenNoteInput') {
      jlState.openNote = e.target.value;
      const p = document.getElementById('jlOpenPreview');
      if (p) p.textContent = buildOpenGroupText();
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !els.modal.hidden) {
      closeModal();
    }
  });

  loadData();
})();
