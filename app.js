(() => {
  const STORAGE_RECIPES_KEY = 'shiguang_recipes_v4';
  const STORAGE_CATEGORIES_KEY = 'shiguang_categories_v4';
  const STORAGE_FAVS_KEY = 'shiguang_favorites_v4';
  const STORAGE_BASKET_KEY = 'shiguang_basket_v4';
  const STORAGE_LOGS_KEY = 'shiguang_logs_v4';
  const STORAGE_MENU_KEY = 'shiguang_menu_v4';

  const FALLBACK_DEFAULT_IMAGE = 'assets/images/basque-cake.svg';

  // 高频烘焙与中点食材反查词典（支持同义词智能聚合）
  const FINDER_INGREDIENTS = [
    { id: 'cream', label: '淡奶油', patterns: ['淡奶油', '奶油'] },
    { id: 'butter', label: '黄油', patterns: ['黄油'] },
    { id: 'cheese', label: '奶油奶酪', patterns: ['奶油奶酪', '奶酪', '马斯卡彭'] },
    { id: 'high_flour', label: '高筋面粉', patterns: ['高筋面粉', '高筋粉', '高粉'] },
    { id: 'low_flour', label: '低筋面粉', patterns: ['低筋面粉', '低筋粉', '低粉'] },
    { id: 'egg', label: '鸡蛋/蛋黄', patterns: ['鸡蛋', '蛋黄', '蛋清', '蛋白'] },
    { id: 'milk', label: '牛奶', patterns: ['牛奶'] },
    { id: 'cocoa', label: '可可/巧克力', patterns: ['可可粉', '巧克力'] },
    { id: 'oreo', label: '奥利奥', patterns: ['奥利奥'] },
    { id: 'cranberry', label: '蔓越莓', patterns: ['蔓越莓'] },
    { id: 'glutinous', label: '糯米粉/糯米', patterns: ['糯米粉', '糯米'] },
    { id: 'pork_floss', label: '肉松', patterns: ['肉松'] },
    { id: 'ham_sausage', label: '火腿/香肠', patterns: ['火腿', '香肠'] },
    { id: 'walnut_nut', label: '核桃/坚果', patterns: ['核桃', '坚果', '巴旦木', '腰果', '杏仁', '夏威夷果'] },
    { id: 'peanut', label: '花生', patterns: ['花生'] },
    { id: 'bean', label: '豆沙/红豆/绿豆', patterns: ['豆沙', '红豆', '绿豆'] },
    { id: 'purple', label: '紫薯/紫米/黑米', patterns: ['紫薯', '紫米', '黑米'] },
    { id: 'fruit', label: '芒果/榴莲/草莓', patterns: ['芒果', '榴莲', '草莓', '火龙果'] },
    { id: 'gelatin', label: '吉利丁片', patterns: ['吉利丁'] },
    { id: 'marshmallow', label: '棉花糖', patterns: ['棉花糖'] },
    { id: 'brown_sugar', label: '红糖/蜂蜜', patterns: ['红糖', '蜂蜜'] },
    { id: 'lard', label: '猪油', patterns: ['猪油'] },
    { id: 'yeast', label: '酵母', patterns: ['酵母'] },
  ];

  // 原料别名归并（用于备料篮自动合并克数）
  const INGREDIENT_ALIASES = {
    低粉: '低筋面粉',
    低筋粉: '低筋面粉',
    高粉: '高筋面粉',
    高筋粉: '高筋面粉',
    白糖: '白砂糖',
    糖: '白砂糖',
    细砂糖: '白砂糖',
    奶油: '淡奶油',
    盐: '食盐',
    耗油: '蚝油',
    全蛋液: '鸡蛋液',
    蛋液: '鸡蛋液',
    马斯卡彭奶酪: '马斯卡彭奶酪',
    奶酪: '奶油奶酪',
  };

  const state = {
    categories: [],
    recipes: [],
    favorites: new Set(),
    basket: {}, // { [recipeId]: multiplier }
    basketChecked: new Set(),
    logs: {}, // { [recipeId]: [{ id, date, rating, note, photo }] }
    menuSettings: {
      shopTitle: '食光私房烘焙 · 手作价目表',
      tagline: '每日新鲜手作 · 精选动物奶油与优质原料 · 欢迎提前预约',
      footerNote: '私房现做无添加 · 支持定制尺寸与口味，下单请微信联系',
      onlyPriced: true,
    },
    category: 'all',
    viewMode: 'grouped', // 'grouped' | 'grid'
    search: '',
    onlyFavorites: false,
    quickFilters: new Set(),
    selectedIngredients: new Set(),
    finderOpen: false,
    sortBy: 'default',
    activeRecipeId: null,
    currentMultiplier: 1,
    kitchenMode: false,
    kitchenDoneLines: new Set(),
    currentServings: 1,
    checkedIngredients: new Set(),
    pendingImageDataUrl: '',
    pendingLogPhotoDataUrl: '',
    pendingLogRating: 5,
    selectedEmoji: '🥟',
  };

  let wakeLockSentinel = null;

  const timerState = {
    intervalId: null,
    remainingSeconds: 0,
    paused: false,
    label: '',
  };

  // DOM 缓存
  const els = {
    brandReset: document.getElementById('brandReset'),
    searchInput: document.getElementById('searchInput'),
    clearSearchBtn: document.getElementById('clearSearchBtn'),
    randomDishBtn: document.getElementById('randomDishBtn'),
    openMenuModalBtn: document.getElementById('openMenuModalBtn'),
    openBasketModalBtn: document.getElementById('openBasketModalBtn'),
    basketCount: document.getElementById('basketCount'),
    favoritesToggleBtn: document.getElementById('favoritesToggleBtn'),
    favoritesCount: document.getElementById('favoritesCount'),
    openAddModalBtn: document.getElementById('openAddModalBtn'),
    importJsonBtn: document.getElementById('importJsonBtn'),
    exportJsonBtn: document.getElementById('exportJsonBtn'),
    footerImportBtn: document.getElementById('footerImportBtn'),
    footerExportBtn: document.getElementById('footerExportBtn'),
    importJsonInput: document.getElementById('importJsonInput'),
    resetSampleBtn: document.getElementById('resetSampleBtn'),
    heroCard: document.getElementById('heroCard'),
    categoryTabs: document.getElementById('categoryTabs'),
    openCategoryModalBtn: document.getElementById('openCategoryModalBtn'),
    toggleIngredientFinderBtn: document.getElementById('toggleIngredientFinderBtn'),
    selectedIngBadge: document.getElementById('selectedIngBadge'),
    ingredientFinderPanel: document.getElementById('ingredientFinderPanel'),
    ingredientFinderChips: document.getElementById('ingredientFinderChips'),
    clearIngredientsBtn: document.getElementById('clearIngredientsBtn'),
    sortSelect: document.getElementById('sortSelect'),
    resultCount: document.getElementById('resultCount'),
    recipeCatalog: document.getElementById('recipeCatalog'),
    emptyState: document.getElementById('emptyState'),
    emptyIllustration: document.getElementById('emptyIllustration'),
    emptyTitle: document.getElementById('emptyTitle'),
    emptyDesc: document.getElementById('emptyDesc'),
    resetFiltersBtn: document.getElementById('resetFiltersBtn'),
    emptyAddBtn: document.getElementById('emptyAddBtn'),
    detailModal: document.getElementById('detailModal'),
    detailPanel: document.getElementById('detailPanel'),
    detailContent: document.getElementById('detailContent'),
    closeDetailBtn: document.getElementById('closeDetailBtn'),
    basketModal: document.getElementById('basketModal'),
    basketContent: document.getElementById('basketContent'),
    closeBasketBtn: document.getElementById('closeBasketBtn'),
    menuModal: document.getElementById('menuModal'),
    menuContent: document.getElementById('menuContent'),
    closeMenuBtn: document.getElementById('closeMenuBtn'),
    editorModal: document.getElementById('editorModal'),
    editorModalTitle: document.getElementById('editorModalTitle'),
    closeEditorBtn: document.getElementById('closeEditorBtn'),
    cancelEditorBtn: document.getElementById('cancelEditorBtn'),
    recipeForm: document.getElementById('recipeForm'),
    editRecipeId: document.getElementById('editRecipeId'),
    recipeTitle: document.getElementById('recipeTitle'),
    recipeSubtitle: document.getElementById('recipeSubtitle'),
    recipeCategory: document.getElementById('recipeCategory'),
    recipePriceTag: document.getElementById('recipePriceTag'),
    recipeDifficulty: document.getElementById('recipeDifficulty'),
    recipePrep: document.getElementById('recipePrep'),
    recipeCook: document.getElementById('recipeCook'),
    recipeServings: document.getElementById('recipeServings'),
    recipeTags: document.getElementById('recipeTags'),
    recipeImageInput: document.getElementById('recipeImageInput'),
    uploadHint: document.getElementById('uploadHint'),
    recipeRawContent: document.getElementById('recipeRawContent'),
    recipeIngredients: document.getElementById('recipeIngredients'),
    recipeSteps: document.getElementById('recipeSteps'),
    recipeTips: document.getElementById('recipeTips'),
    categoryModal: document.getElementById('categoryModal'),
    closeCategoryModalBtn: document.getElementById('closeCategoryModalBtn'),
    cancelCategoryBtn: document.getElementById('cancelCategoryBtn'),
    categoryForm: document.getElementById('categoryForm'),
    categoryNameInput: document.getElementById('categoryNameInput'),
    categoryDescInput: document.getElementById('categoryDescInput'),
    emojiPicker: document.getElementById('emojiPicker'),
    floatingTimer: document.getElementById('floatingTimer'),
    timerLabel: document.getElementById('timerLabel'),
    timerDisplay: document.getElementById('timerDisplay'),
    timerPauseBtn: document.getElementById('timerPauseBtn'),
    timerStopBtn: document.getElementById('timerStopBtn'),
    toast: document.getElementById('toast'),
  };

  let toastTimeout = null;

  function showToast(message) {
    els.toast.textContent = message;
    els.toast.hidden = false;
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => {
      els.toast.hidden = true;
    }, 2800);
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getCategoryObj(categoryId) {
    return (
      state.categories.find((c) => c.id === categoryId) || {
        id: categoryId,
        label: '其他美食',
        icon: '🍽️',
        description: '',
        defaultImage: FALLBACK_DEFAULT_IMAGE,
      }
    );
  }

  function getCategoryLabel(categoryId) {
    return getCategoryObj(categoryId).label;
  }

  function getCategoryDefaultImage(categoryId) {
    return getCategoryObj(categoryId).defaultImage || FALLBACK_DEFAULT_IMAGE;
  }

  function getDifficultyMeta(diffKey) {
    return (window.DIFFICULTY_LEVELS && window.DIFFICULTY_LEVELS[diffKey]) || {
      label: '常规制作',
      order: 2,
    };
  }

  function getTotalMinutes(recipe) {
    return (Number(recipe.prepMinutes) || 0) + (Number(recipe.cookMinutes) || 0);
  }

  function formatNumber(val) {
    if (typeof val !== 'number' || Number.isNaN(val)) return String(val || '');
    const rounded = Math.round(val * 10) / 10;
    return Number.isInteger(rounded) ? String(rounded) : String(rounded);
  }

  function extractTimersFromText(text) {
    if (!text) return [];
    const mins = [];
    const regex = /(\d+)\s*分钟/g;
    let match;
    while ((match = regex.exec(text)) !== null) {
      const val = Number(match[1]);
      if (val >= 1 && val <= 180 && !mins.includes(val)) {
        mins.push(val);
      }
    }
    return mins;
  }

  // ==================== 1. 烤温与蒸煮速查提取 ====================
  function extractOvenHighlights(text) {
    if (!text) return [];
    const cleaned = text.replace(/\xa0/g, ' ');
    const segments = cleaned.split(/[。！？\n]+/);
    const hits = [];
    const tempPattern =
      /((?:小烤箱|大烤箱|烤箱|上火|下火|蒸锅|上锅|水开|提前预热|模式\d+)[^，。,\n；;]{0,36}(?:\d+\s*(?:度|℃)|(?:蒸|烤|煮)\s*\d+\s*分钟)[^，。,\n；;]{0,20}|(?:上火|下火)?\d{2,3}\s*(?:度|℃)[^，。,\n；;]{0,22}|(?:蒸|烤)\s*\d+\s*分钟)/g;

    segments.forEach((seg) => {
      let m;
      while ((m = tempPattern.exec(seg)) !== null) {
        const phrase = m[0].trim().replace(/^[，,、\s]+|[，,、\s]+$/g, '');
        if (phrase.length >= 4 && !hits.includes(phrase)) {
          hits.push(phrase);
        }
      }
    });
    return hits.slice(0, 6);
  }

  // ==================== 2. 原文一键倍量 / 模具换算 ====================
  function scaleVerbatimText(text, mult, asHtml = true) {
    if (!text) return '';
    if (mult === 1) return asHtml ? escapeHtml(text) : text;

    // 仅匹配食材数量单位，天然避开 度/℃/分钟/小时/寸/元/块/模式
    const qtyRegex =
      /(\d+(?:\.\d+)?)\s*(克|g|G|毫升|ml|ML|斤|两|个|颗|片|滴|勺|小勺|盒|包|袋|碗|张)/g;

    let result = '';
    let lastIndex = 0;
    let match;

    while ((match = qtyRegex.exec(text)) !== null) {
      const fullMatch = match[0];
      const numStr = match[1];
      const unit = match[2];
      const start = match.index;
      const before = text.slice(Math.max(0, start - 6), start);
      const after = text.slice(start + fullMatch.length, start + fullMatch.length + 4);

      // 智能跳过：定价/出品个数/分剂重量/容器描述（如“10元4个”“能做14个”“分成25克一个”“装200克一袋”）
      const skipBecauseBefore =
        /(?:元|能做|可做|可以做|可以分|分成|分|装|切|每|做|一盒|一份|模式|约|大约)$/.test(
          before.replace(/\s+/g, '')
        );
      const skipBecauseAfter = /^(?:一个|一盒|一袋|一份|的面剂|面剂|馅剂|左右)/.test(after) &&
        /(?:分成|分|装|做)/.test(before);
      const skipPriceCombo = unit === '个' && /(?:元|块|\d+寸)/.test(before);

      const plainPrefix = text.slice(lastIndex, start);
      result += asHtml ? escapeHtml(plainPrefix) : plainPrefix;

      if (skipBecauseBefore || skipBecauseAfter || skipPriceCombo) {
        result += asHtml ? escapeHtml(fullMatch) : fullMatch;
      } else {
        const scaled = formatNumber(parseFloat(numStr) * mult);
        const replacement = `${scaled}${unit}`;
        result += asHtml
          ? `<mark class="scaled-num" title="原方：${escapeHtml(fullMatch)}">${escapeHtml(replacement)}</mark>`
          : replacement;
      }
      lastIndex = start + fullMatch.length;
    }

    const tail = text.slice(lastIndex);
    result += asHtml ? escapeHtml(tail) : tail;
    return result;
  }

  // ==================== 3. 屏幕常亮 Wake Lock (厨房模式) ====================
  async function requestScreenWakeLock() {
    if (!('wakeLock' in navigator)) return false;
    try {
      wakeLockSentinel = await navigator.wakeLock.request('screen');
      wakeLockSentinel.addEventListener('release', () => {
        wakeLockSentinel = null;
      });
      return true;
    } catch {
      return false;
    }
  }

  async function releaseScreenWakeLock() {
    if (wakeLockSentinel) {
      try {
        await wakeLockSentinel.release();
      } catch {
        // ignore
      }
      wakeLockSentinel = null;
    }
  }

  // ==================== 4. 备料篮原料解析与合并 ====================
  function normalizeIngName(rawName) {
    let name = rawName
      .replace(/^(?:材料|食材|面团|馅料|内馅|內馅|油皮|油酥|水油皮|水油面|面包体|蛋糕坯|奶油|表面装饰|淋面|酱汁|卡仕达酱|巧克力酱|墨西哥酱|撒面酥粒|麻薯|月饼皮|月饼馅)[A-Za-z]?[:：，,\s]*/g, '')
      .replace(/^[，,、.。\s]+|[，,、.。\s]+$/g, '');
    if (!name || name.length > 10) return '';
    if (/(?:烤箱|温度|上火|下火|分钟|小时|模具|能做|可做|可以做|分成|装|一盒|一个|一份|一袋|元|模式)/.test(name)) {
      return '';
    }
    return INGREDIENT_ALIASES[name] || name;
  }

  function extractStructuredIngredientsFromRecipe(recipe, mult = 1) {
    const items = [];
    if (recipe.ingredients && recipe.ingredients.length > 0) {
      recipe.ingredients.forEach((i) => {
        const norm = normalizeIngName(i.name);
        if (!norm) return;
        items.push({
          name: norm,
          amount: typeof i.amount === 'number' ? i.amount * mult : null,
          unit: i.unit || '适量',
        });
      });
      return items;
    }

    const raw = (recipe.rawContent || '').replace(/\xa0/g, ' ');
    // 匹配 “食材名 + 数字 + 单位” 或 “数字 + 单位 + 食材名”
    const pattern =
      /([\u4e00-\u9fa5]{1,8})\s*(\d+(?:\.\d+)?)\s*(克|g|G|毫升|ml|ML|斤|两|个|颗|片|滴|勺|小勺|盒|包|袋|碗|张)/g;
    let m;
    while ((m = pattern.exec(raw)) !== null) {
      const name = normalizeIngName(m[1]);
      if (!name) continue;
      const unit = m[3] === 'g' || m[3] === 'G' ? '克' : m[3] === 'ml' || m[3] === 'ML' ? '毫升' : m[3];
      items.push({
        name,
        amount: parseFloat(m[2]) * mult,
        unit,
      });
    }

    // 匹配 “食材名 + 适量”
    const approxPattern = /([\u4e00-\u9fa5]{2,7})适量/g;
    while ((m = approxPattern.exec(raw)) !== null) {
      const name = normalizeIngName(m[1]);
      if (!name) continue;
      if (!items.some((x) => x.name === name)) {
        items.push({ name, amount: null, unit: '适量' });
      }
    }
    return items;
  }

  function buildMergedBasketList() {
    const map = new Map();
    Object.entries(state.basket).forEach(([recipeId, mult]) => {
      const recipe = state.recipes.find((r) => r.id === recipeId);
      if (!recipe) return;
      const list = extractStructuredIngredientsFromRecipe(recipe, Number(mult) || 1);
      list.forEach((item) => {
        const key = `${item.name}__${item.unit}`;
        if (!map.has(key)) {
          map.set(key, {
            key,
            name: item.name,
            unit: item.unit,
            total: item.amount,
            parts: item.amount !== null ? [item.amount] : [],
            sources: [recipe.title],
          });
        } else {
          const entry = map.get(key);
          if (item.amount !== null) {
            entry.total = (entry.total || 0) + item.amount;
            entry.parts.push(item.amount);
          }
          if (!entry.sources.includes(recipe.title)) {
            entry.sources.push(recipe.title);
          }
        }
      });
    });

    return [...map.values()].sort((a, b) => {
      if (a.total !== null && b.total === null) return -1;
      if (a.total === null && b.total !== null) return 1;
      return b.parts.length - a.parts.length;
    });
  }

  // ==================== 存储读写 ====================
  function loadStorage() {
    try {
      const savedCats = localStorage.getItem(STORAGE_CATEGORIES_KEY);
      state.categories = savedCats
        ? JSON.parse(savedCats)
        : structuredClone(window.RECIPE_CATEGORIES || []);
      if (!Array.isArray(state.categories) || state.categories.length === 0) {
        state.categories = structuredClone(window.RECIPE_CATEGORIES || []);
      }
    } catch {
      state.categories = structuredClone(window.RECIPE_CATEGORIES || []);
    }

    try {
      const savedRecipes = localStorage.getItem(STORAGE_RECIPES_KEY);
      state.recipes = savedRecipes
        ? JSON.parse(savedRecipes)
        : structuredClone(window.INITIAL_RECIPES || []);
      if (!Array.isArray(state.recipes) || state.recipes.length === 0) {
        state.recipes = structuredClone(window.INITIAL_RECIPES || []);
      }
    } catch {
      state.recipes = structuredClone(window.INITIAL_RECIPES || []);
    }

    try {
      const savedFavs = localStorage.getItem(STORAGE_FAVS_KEY);
      if (savedFavs) {
        const arr = JSON.parse(savedFavs);
        if (Array.isArray(arr)) state.favorites = new Set(arr);
      }
    } catch {
      state.favorites = new Set();
    }

    try {
      const savedBasket = localStorage.getItem(STORAGE_BASKET_KEY);
      if (savedBasket) {
        const obj = JSON.parse(savedBasket);
        if (obj && typeof obj === 'object') state.basket = obj;
      }
    } catch {
      state.basket = {};
    }

    try {
      const savedLogs = localStorage.getItem(STORAGE_LOGS_KEY);
      if (savedLogs) {
        const obj = JSON.parse(savedLogs);
        if (obj && typeof obj === 'object') state.logs = obj;
      }
    } catch {
      state.logs = {};
    }

    try {
      const savedMenu = localStorage.getItem(STORAGE_MENU_KEY);
      if (savedMenu) {
        const obj = JSON.parse(savedMenu);
        if (obj && typeof obj === 'object') {
          state.menuSettings = { ...state.menuSettings, ...obj };
        }
      }
    } catch {
      // ignore
    }
  }

  function saveRecipes() {
    try {
      localStorage.setItem(STORAGE_RECIPES_KEY, JSON.stringify(state.recipes));
    } catch {
      showToast('本地存储空间不足，建议压缩图片或导出 JSON 备份');
    }
  }

  function saveCategories() {
    try {
      localStorage.setItem(STORAGE_CATEGORIES_KEY, JSON.stringify(state.categories));
    } catch {}
  }

  function saveFavorites() {
    try {
      localStorage.setItem(STORAGE_FAVS_KEY, JSON.stringify([...state.favorites]));
    } catch {}
  }

  function saveBasket() {
    try {
      localStorage.setItem(STORAGE_BASKET_KEY, JSON.stringify(state.basket));
    } catch {}
  }

  function saveLogs() {
    try {
      localStorage.setItem(STORAGE_LOGS_KEY, JSON.stringify(state.logs));
    } catch {
      showToast('本地存储空间紧张，建议导出 JSON 备份后清理旧照片');
    }
  }

  function saveMenuSettings() {
    try {
      localStorage.setItem(STORAGE_MENU_KEY, JSON.stringify(state.menuSettings));
    } catch {}
  }

  // ==================== 渲染：分类、食材反查、精选、目录 ====================
  function renderCategorySelectOptions() {
    const foodCategories = state.categories.filter((c) => c.id !== 'all');
    els.recipeCategory.innerHTML = foodCategories
      .map(
        (cat) =>
          `<option value="${escapeHtml(cat.id)}">${escapeHtml(cat.icon || '🍽️')} ${escapeHtml(cat.label)}</option>`
      )
      .join('');
  }

  function renderCategoryTabs() {
    const counts = {};
    state.recipes.forEach((r) => {
      counts[r.category] = (counts[r.category] || 0) + 1;
    });

    els.categoryTabs.innerHTML = state.categories
      .map((cat) => {
        const isActive = state.category === cat.id;
        const count = cat.id === 'all' ? state.recipes.length : counts[cat.id] || 0;
        return `
          <button
            type="button"
            role="tab"
            class="category-tab ${isActive ? 'active' : ''}"
            aria-selected="${isActive}"
            data-category="${escapeHtml(cat.id)}"
            title="${escapeHtml(cat.description || cat.label)}"
          >
            <span class="cat-icon" aria-hidden="true">${escapeHtml(cat.icon || '🍽️')}</span>
            <span>${escapeHtml(cat.label)}</span>
            <span class="cat-count">${count}</span>
          </button>
        `;
      })
      .join('');
  }

  function recipeMatchesIngredientDef(recipe, ingDef) {
    const corpus = `${recipe.title || ''} ${recipe.rawContent || ''} ${(recipe.tags || []).join(' ')} ${(recipe.ingredients || []).map((i) => i.name).join(' ')}`;
    return ingDef.patterns.some((p) => corpus.includes(p));
  }

  function renderIngredientFinder() {
    const selectedCount = state.selectedIngredients.size;
    els.selectedIngBadge.textContent = String(selectedCount);
    els.selectedIngBadge.hidden = selectedCount === 0;
    els.toggleIngredientFinderBtn.classList.toggle('has-selected', selectedCount > 0);
    els.toggleIngredientFinderBtn.setAttribute('aria-expanded', String(state.finderOpen));
    els.ingredientFinderPanel.hidden = !state.finderOpen;

    els.ingredientFinderChips.innerHTML = FINDER_INGREDIENTS.map((ing) => {
      const count = state.recipes.filter((r) => recipeMatchesIngredientDef(r, ing)).length;
      if (count === 0) return '';
      const selected = state.selectedIngredients.has(ing.id);
      return `
        <button type="button" class="finder-chip ${selected ? 'selected' : ''}" data-finder-ing="${escapeHtml(ing.id)}">
          <span>${escapeHtml(ing.label)}</span>
          <span class="fc-count">${count}</span>
        </button>
      `;
    }).join('');
  }

  function renderHero() {
    const featured = state.recipes.find((r) => r.featured) || state.recipes[0];
    if (!featured) {
      els.heroCard.hidden = true;
      return;
    }
    els.heroCard.hidden = false;
    const isFav = state.favorites.has(featured.id);
    const cat = getCategoryObj(featured.category);
    const timers =
      featured.timers && featured.timers.length
        ? featured.timers
        : extractTimersFromText(featured.rawContent);

    els.heroCard.innerHTML = `
      <div class="hero-media">
        <img src="${escapeHtml(featured.image || getCategoryDefaultImage(featured.category))}" alt="${escapeHtml(featured.title)}" />
        <span class="hero-badge">${featured.priceTag ? escapeHtml(featured.priceTag) : '完整原文已导入'}</span>
      </div>
      <div class="hero-body">
        <span class="hero-kicker">精选配方 · ${escapeHtml(cat.icon || '')} ${escapeHtml(cat.label)}</span>
        <h1 class="hero-title">${escapeHtml(featured.title)}</h1>
        <p class="hero-subtitle">${escapeHtml(featured.subtitle || '点击查看完整未删减原文配方与做法。')}</p>
        <div class="hero-meta-row">
          ${featured.sourceFile ? `<span class="meta-pill">来源：${escapeHtml(featured.sourceFile)}</span>` : ''}
          ${featured.priceTag ? `<span class="meta-pill">标注：${escapeHtml(featured.priceTag)}</span>` : ''}
          ${timers.length ? `<span class="meta-pill">含 ${timers.length} 个计时节点</span>` : ''}
        </div>
        <div class="hero-cta-row">
          <button type="button" class="btn btn-primary" data-open-recipe="${escapeHtml(featured.id)}">查看完整原文</button>
          <button type="button" class="btn btn-outline" data-toggle-fav="${escapeHtml(featured.id)}">
            ${isFav ? '已收藏 ★' : '加入收藏夹'}
          </button>
        </div>
      </div>
    `;
  }

  function getFilteredRecipes() {
    const keyword = state.search.trim().toLowerCase();

    let list = state.recipes.filter((recipe) => {
      if (state.category !== 'all' && recipe.category !== state.category) {
        return false;
      }

      if (state.onlyFavorites && !state.favorites.has(recipe.id)) {
        return false;
      }

      if (state.quickFilters.has('priced') && !recipe.priceTag) {
        return false;
      }

      if (state.quickFilters.has('fast') && getTotalMinutes(recipe) > 30) {
        return false;
      }

      if (state.quickFilters.has('logged')) {
        const entryList = state.logs[recipe.id];
        if (!entryList || entryList.length === 0) return false;
      }

      if (state.quickFilters.has('custom') && recipe.isImported) {
        return false;
      }

      if (state.selectedIngredients.size > 0) {
        for (const ingId of state.selectedIngredients) {
          const def = FINDER_INGREDIENTS.find((i) => i.id === ingId);
          if (def && !recipeMatchesIngredientDef(recipe, def)) {
            return false;
          }
        }
      }

      if (keyword) {
        const cat = getCategoryObj(recipe.category);
        const logText = (state.logs[recipe.id] || []).map((l) => l.note).join(' ');
        const haystack = [
          recipe.title,
          recipe.subtitle,
          recipe.rawContent,
          recipe.sourceFile,
          recipe.priceTag,
          cat.label,
          cat.description,
          logText,
          ...(recipe.tags || []),
          ...(recipe.ingredients || []).map((i) => i.name),
          ...(recipe.steps || []).map((s) => `${s.title || ''} ${s.detail || ''}`),
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(keyword)) {
          return false;
        }
      }

      return true;
    });

    if (state.sortBy === 'time-asc') {
      list = [...list].sort((a, b) => getTotalMinutes(a) - getTotalMinutes(b));
    } else if (state.sortBy === 'difficulty-asc') {
      list = [...list].sort(
        (a, b) => getDifficultyMeta(a.difficulty).order - getDifficultyMeta(b.difficulty).order
      );
    } else if (state.sortBy === 'newest') {
      list = [...list].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    }

    return list;
  }

  function renderRecipeCardHtml(recipe) {
    const isFav = state.favorites.has(recipe.id);
    const inBasket = Boolean(state.basket[recipe.id]);
    const logCount = (state.logs[recipe.id] || []).length;
    const cat = getCategoryObj(recipe.category);
    const coverSrc = recipe.image || getCategoryDefaultImage(recipe.category);

    const previewChips =
      (recipe.ingredients || []).length > 0
        ? recipe.ingredients.slice(0, 4).map((i) => i.name)
        : (recipe.tags || []).filter((t) => t !== recipe.priceTag).slice(0, 4);

    const footerMeta = recipe.noteIndex
      ? `笔记 #${String(recipe.noteIndex).padStart(2, '0')}`
      : `⏱ ${getTotalMinutes(recipe)} 分钟`;

    return `
      <article class="recipe-card" data-open-recipe="${escapeHtml(recipe.id)}" tabindex="0" role="button" aria-label="查看${escapeHtml(recipe.title)}完整配方">
        <div class="card-media">
          <img src="${escapeHtml(coverSrc)}" alt="${escapeHtml(recipe.title)}" loading="lazy" />
          <div class="card-top-badges">
            <span class="card-badge category">${escapeHtml(cat.icon || '')} ${escapeHtml(cat.label)}</span>
            ${
              recipe.priceTag
                ? `<span class="card-badge price">${escapeHtml(recipe.priceTag)}</span>`
                : recipe.isImported
                  ? ''
                  : '<span class="card-badge custom">新增</span>'
            }
          </div>
          <button
            type="button"
            class="fav-icon-btn ${isFav ? 'is-fav' : ''}"
            data-toggle-fav="${escapeHtml(recipe.id)}"
            aria-label="${isFav ? '取消收藏' : '收藏菜谱'}"
            title="${isFav ? '取消收藏' : '收藏菜谱'}"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
              <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path>
            </svg>
          </button>
        </div>
        <div class="card-body">
          <h2 class="card-title">${escapeHtml(recipe.title)}</h2>
          <p class="card-subtitle">${escapeHtml(recipe.subtitle || '点击查看完整原文与配比。')}</p>
          ${
            previewChips.length > 0
              ? `
            <div class="card-ingredients-preview">
              ${previewChips.map((chip) => `<span class="ing-mini-tag">${escapeHtml(chip)}</span>`).join('')}
              ${logCount > 0 ? `<span class="ing-mini-tag">📝 ${logCount}条心得</span>` : ''}
            </div>
          `
              : ''
          }
          <div class="card-footer">
            <div class="card-stats">
              <span>${escapeHtml(footerMeta)}</span>
              ${
                recipe.timers && recipe.timers.length
                  ? `<span>·</span><span>⏱ ${recipe.timers[0]}分</span>`
                  : ''
              }
            </div>
            <div class="card-footer-actions">
              <button
                type="button"
                class="card-basket-btn ${inBasket ? 'in-basket' : ''}"
                data-toggle-basket="${escapeHtml(recipe.id)}"
                title="${inBasket ? '移出今日备料篮' : '加入今日备料篮'}"
              >
                ${inBasket ? '✓ 已入篮' : '+ 备料篮'}
              </button>
              <span class="card-open-hint">看原文 →</span>
            </div>
          </div>
        </div>
      </article>
    `;
  }

  function renderCatalog() {
    const filtered = getFilteredRecipes();
    els.resultCount.textContent = `共 ${filtered.length} 道美食`;
    els.favoritesCount.textContent = String(state.favorites.size);
    els.basketCount.textContent = String(Object.keys(state.basket).length);
    els.favoritesToggleBtn.setAttribute('aria-pressed', String(state.onlyFavorites));

    document.querySelectorAll('[data-view-mode]').forEach((btn) => {
      const active = btn.dataset.viewMode === state.viewMode;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    });

    if (filtered.length === 0) {
      els.recipeCatalog.innerHTML = '';
      if (
        state.category !== 'all' &&
        !state.search &&
        !state.onlyFavorites &&
        state.quickFilters.size === 0 &&
        state.selectedIngredients.size === 0
      ) {
        const cat = getCategoryObj(state.category);
        els.emptyIllustration.textContent = cat.icon || '🍽️';
        els.emptyTitle.textContent = `「${cat.label}」分类下还没有录入美食`;
        els.emptyDesc.textContent =
          cat.description || '点击下方按钮，立即在此分类下添加第一道美食做法吧。';
        els.emptyAddBtn.textContent = `+ 在「${cat.label}」录入菜谱`;
      } else {
        els.emptyIllustration.textContent = '🍲';
        els.emptyTitle.textContent = '没有找到符合条件的美食';
        els.emptyDesc.textContent =
          state.selectedIngredients.size > 0
            ? '试试减少选中的手头食材，或清空筛选查看全部配方。'
            : '试试更换关键词、重置筛选条件，或者直接录入一道新菜谱吧。';
        els.emptyAddBtn.textContent = '+ 录入新菜谱';
      }
      els.emptyState.hidden = false;
      return;
    }

    els.emptyState.hidden = true;

    const shouldGroup = state.viewMode === 'grouped' && state.category === 'all';

    if (!shouldGroup) {
      const catHeader =
        state.category !== 'all'
          ? (() => {
              const cat = getCategoryObj(state.category);
              return `
                <div class="category-group-header">
                  <div class="category-group-title-wrap">
                    <span class="category-group-icon" aria-hidden="true">${escapeHtml(cat.icon || '🍽️')}</span>
                    <h2 class="category-group-title">${escapeHtml(cat.label)}</h2>
                    <span class="category-group-count">${filtered.length} 道</span>
                    ${cat.description ? `<p class="category-group-desc">${escapeHtml(cat.description)}</p>` : ''}
                  </div>
                  <button type="button" class="group-add-btn" data-add-in-category="${escapeHtml(cat.id)}">+ 添加到「${escapeHtml(cat.label)}」</button>
                </div>
              `;
            })()
          : '';

      els.recipeCatalog.innerHTML = `
        <section class="category-group-section">
          ${catHeader}
          <div class="recipe-grid">
            ${filtered.map(renderRecipeCardHtml).join('')}
          </div>
        </section>
      `;
      return;
    }

    const foodCategories = state.categories.filter((c) => c.id !== 'all');
    const groupedHtml = foodCategories
      .map((cat) => {
        const items = filtered.filter((r) => r.category === cat.id);
        if (items.length === 0) return '';
        return `
          <section class="category-group-section" id="group-${escapeHtml(cat.id)}">
            <div class="category-group-header">
              <div class="category-group-title-wrap">
                <span class="category-group-icon" aria-hidden="true">${escapeHtml(cat.icon || '🍽️')}</span>
                <h2 class="category-group-title">${escapeHtml(cat.label)}</h2>
                <span class="category-group-count">${items.length} 道</span>
                ${cat.description ? `<p class="category-group-desc">${escapeHtml(cat.description)}</p>` : ''}
              </div>
              <button type="button" class="group-add-btn" data-add-in-category="${escapeHtml(cat.id)}">+ 添加到「${escapeHtml(cat.label)}」</button>
            </div>
            <div class="recipe-grid">
              ${items.map(renderRecipeCardHtml).join('')}
            </div>
          </section>
        `;
      })
      .filter(Boolean)
      .join('');

    els.recipeCatalog.innerHTML = groupedHtml;
  }

  function renderAll() {
    renderCategorySelectOptions();
    renderCategoryTabs();
    renderIngredientFinder();
    renderHero();
    renderCatalog();
  }

  // ==================== 菜谱详情弹窗 ====================
  function openRecipeDetail(recipeId) {
    const recipe = state.recipes.find((r) => r.id === recipeId);
    if (!recipe) return;

    state.activeRecipeId = recipe.id;
    state.currentMultiplier = 1;
    state.kitchenMode = false;
    state.kitchenDoneLines = new Set();
    state.currentServings = Number(recipe.servings) || 1;
    state.checkedIngredients = new Set();
    state.pendingLogPhotoDataUrl = '';
    state.pendingLogRating = 5;

    els.detailPanel.classList.remove('kitchen-mode');
    renderDetailContent();
    els.detailModal.hidden = false;
    document.body.style.overflow = 'hidden';
  }

  function closeRecipeDetail() {
    els.detailModal.hidden = true;
    els.detailPanel.classList.remove('kitchen-mode');
    state.activeRecipeId = null;
    state.kitchenMode = false;
    releaseScreenWakeLock();
    if (els.editorModal.hidden && els.categoryModal.hidden && els.basketModal.hidden && els.menuModal.hidden) {
      document.body.style.overflow = '';
    }
  }

  function renderJournalHtml(recipe) {
    const entries = state.logs[recipe.id] || [];
    const starsPickerHtml = [1, 2, 3, 4, 5]
      .map(
        (n) =>
          `<button type="button" class="star-btn ${n <= state.pendingLogRating ? 'active' : ''}" data-log-star="${n}" aria-label="${n}星">★</button>`
      )
      .join('');

    const entriesHtml =
      entries.length === 0
        ? '<p class="metric-label">还没有制作记录。下次烤完或蒸完，可以把自家烤箱实测温度、减糖心得和成品照片记在这里！</p>'
        : entries
            .map(
              (entry) => `
            <article class="journal-entry-card">
              <div class="journal-entry-head">
                <div>
                  <span class="journal-stars">${'★'.repeat(entry.rating || 5)}${'☆'.repeat(5 - (entry.rating || 5))}</span>
                  <span style="margin-left:8px;">${escapeHtml(entry.date)}</span>
                </div>
                <button type="button" class="text-action-btn" data-delete-log="${escapeHtml(entry.id)}">删除</button>
              </div>
              ${entry.note ? `<p class="journal-entry-text">${escapeHtml(entry.note)}</p>` : ''}
              ${entry.photo ? `<img class="journal-entry-photo" src="${escapeHtml(entry.photo)}" alt="成品实拍" />` : ''}
            </article>
          `
            )
            .join('');

    return `
      <section class="journal-section" aria-label="制作心得与实拍相册">
        <div class="raw-note-header">
          <h3 class="detail-section-title">📝 我的制作心得 & 成品实拍（${entries.length}）</h3>
        </div>
        <div class="journal-form">
          <div class="journal-form-top">
            <span class="multiplier-label">本次成品满意度：</span>
            <div class="star-picker">${starsPickerHtml}</div>
          </div>
          <textarea id="journalNoteInput" rows="2" placeholder="记下本次实战心得，例如：自家烤箱偏高 10℃，下次改 150℃ 烤 22 分钟，糖减 10 克刚刚好..."></textarea>
          <div class="journal-form-bottom">
            <label class="journal-photo-label">
              📷 ${state.pendingLogPhotoDataUrl ? '已选成品图（点击更换）' : '上传成品实拍图（可选）'}
              <input type="file" id="journalPhotoInput" accept="image/*" hidden />
            </label>
            <button type="button" class="btn btn-primary" data-save-log="${escapeHtml(recipe.id)}">保存制作记录</button>
          </div>
        </div>
        <div class="journal-entries">${entriesHtml}</div>
      </section>
    `;
  }

  function renderDetailContent(preserveScroll = false) {
    const recipe = state.recipes.find((r) => r.id === state.activeRecipeId);
    if (!recipe) return;

    const savedScrollTop = preserveScroll ? els.detailContent.scrollTop : 0;

    const isFav = state.favorites.has(recipe.id);
    const inBasket = Boolean(state.basket[recipe.id]);
    const cat = getCategoryObj(recipe.category);
    const coverSrc = recipe.image || getCategoryDefaultImage(recipe.category);
    const hasRawContent = Boolean(recipe.rawContent && recipe.rawContent.trim());
    const hasStructured =
      (recipe.ingredients && recipe.ingredients.length > 0) ||
      (recipe.steps && recipe.steps.length > 0);
    const timers =
      recipe.timers && recipe.timers.length > 0
        ? recipe.timers
        : extractTimersFromText(recipe.rawContent);
    const ovenHighlights = extractOvenHighlights(recipe.rawContent);

    els.detailPanel.classList.toggle('kitchen-mode', state.kitchenMode);

    let mainBodyHtml = '';

    if (hasRawContent) {
      const ovenBarHtml =
        ovenHighlights.length > 0
          ? `
            <div class="oven-temp-bar">
              <span class="oven-bar-title">🔥 烤温 / 蒸煮火候速查（自动提炼自原文）：</span>
              <div class="oven-chips-wrap">
                ${ovenHighlights.map((h) => `<span class="oven-chip">${escapeHtml(h)}</span>`).join('')}
              </div>
            </div>
          `
          : '';

      const timersBarHtml =
        timers.length > 0
          ? `
            <div class="quick-timers-bar">
              <span class="quick-timers-label">⏱ 快捷倒计时：</span>
              ${timers
                .map(
                  (mins) =>
                    `<button type="button" class="step-timer-btn" data-start-timer="${mins}" data-timer-label="${escapeHtml(recipe.title)} · ${mins}分钟">⏱ ${mins} 分钟</button>`
                )
                .join('')}
            </div>
          `
          : '';

      const multipliers = [
        { val: 0.5, label: '×0.5 半份' },
        { val: 1, label: '×1 原文' },
        { val: 2, label: '×2 双份' },
        { val: 3, label: '×3 三份' },
        { val: 1.78, label: '6寸→8寸' },
        { val: 0.56, label: '8寸→6寸' },
      ];

      const multBarHtml = `
        <div class="multiplier-bar">
          <span class="multiplier-label">⚖️ 一键倍量 / 模具换算：</span>
          <div class="multiplier-pills">
            ${multipliers
              .map(
                (m) =>
                  `<button type="button" class="mult-btn ${state.currentMultiplier === m.val ? 'active' : ''}" data-set-mult="${m.val}">${m.label}</button>`
              )
              .join('')}
          </div>
        </div>
        ${
          state.currentMultiplier !== 1
            ? `<div class="scaled-notice">当前已按 <strong>×${state.currentMultiplier}</strong> 自动换算原料数量（已智能避开烤温、时间、尺寸与定价）。点击「×1 原文」随时还原未删减原稿。</div>`
            : ''
        }
      `;

      let contentBoxHtml = '';
      if (state.kitchenMode) {
        const lines = recipe.rawContent
          .split(/\n+/)
          .map((l) => l.trim())
          .filter(Boolean);
        contentBoxHtml = `
          <div class="kitchen-mode-banner">
            <span>👨‍🍳 厨房大字模式已开启${wakeLockSentinel ? ' · 屏幕常亮已激活' : ' · 轻点每段文字可勾选完成'}</span>
            <button type="button" class="timer-btn" data-toggle-kitchen>退出厨房模式</button>
          </div>
          <div class="kitchen-lines-list">
            ${lines
              .map((line, idx) => {
                const done = state.kitchenDoneLines.has(idx);
                return `
                  <button type="button" class="kitchen-line-item ${done ? 'done' : ''}" data-kitchen-line="${idx}">
                    <span class="kitchen-check-dot" aria-hidden="true">✓</span>
                    <span>${scaleVerbatimText(line, state.currentMultiplier, true)}</span>
                  </button>
                `;
              })
              .join('')}
          </div>
        `;
      } else {
        contentBoxHtml = `<div class="raw-note-box">${scaleVerbatimText(recipe.rawContent, state.currentMultiplier, true)}</div>`;
      }

      mainBodyHtml += `
        <section class="raw-note-section" aria-label="完整原文笔记">
          <div class="raw-note-header">
            <h3 class="detail-section-title">完整配方与做法原文</h3>
            <span class="raw-note-badge">✓ 完整保留原文 · 一字未删</span>
          </div>
          ${ovenBarHtml}
          ${timersBarHtml}
          ${multBarHtml}
          ${contentBoxHtml}
          ${
            recipe.sourceFile
              ? `<div class="source-meta-line"><span>原始笔记文件：</span><span class="source-file-pill">${escapeHtml(recipe.sourceFile)}</span></div>`
              : ''
          }
        </section>
      `;
    }

    if (hasStructured) {
      const baseServings = Number(recipe.servings) || 2;
      const scale = state.currentServings / baseServings;

      const ingredientsHtml = (recipe.ingredients || [])
        .map((item, idx) => {
          const checked = state.checkedIngredients.has(idx);
          let amountDisplay = '';
          if (typeof item.amount === 'number' && !Number.isNaN(item.amount) && item.amount > 0) {
            amountDisplay = `${formatNumber(item.amount * scale)} ${item.unit || ''}`.trim();
          } else {
            amountDisplay = `${item.amount || ''} ${item.unit || '适量'}`.trim();
          }
          return `
            <li class="ingredient-item ${checked ? 'checked' : ''}">
              <label>
                <span class="ingredient-left">
                  <input type="checkbox" data-ing-index="${idx}" ${checked ? 'checked' : ''} />
                  <span>
                    <span>${escapeHtml(item.name)}</span>
                    ${item.note ? `<span class="ingredient-note">${escapeHtml(item.note)}</span>` : ''}
                  </span>
                </span>
                <span class="ingredient-amount">${escapeHtml(amountDisplay)}</span>
              </label>
            </li>
          `;
        })
        .join('');

      const stepsHtml = (recipe.steps || [])
        .map((step, idx) => {
          const timerBtn =
            step.timerMinutes && Number(step.timerMinutes) > 0
              ? `<button type="button" class="step-timer-btn" data-start-timer="${Number(step.timerMinutes)}" data-timer-label="${escapeHtml(recipe.title)} · 步骤 ${idx + 1}">⏱ 计时 ${Number(step.timerMinutes)} 分钟</button>`
              : '';
          return `
            <li class="step-card">
              <div class="step-index">${idx + 1}</div>
              <div>
                <div class="step-title-row">
                  <h4 class="step-title">${escapeHtml(step.title || `第 ${idx + 1} 步`)}</h4>
                  ${timerBtn}
                </div>
                <p class="step-detail">${escapeHtml(step.detail)}</p>
              </div>
            </li>
          `;
        })
        .join('');

      mainBodyHtml += `
        <div class="detail-layout" style="${hasRawContent ? 'margin-top: 28px; padding-top: 24px; border-top: 1px solid var(--border);' : ''}">
          <section aria-label="食材清单">
            <div class="section-heading-row">
              <h3 class="detail-section-title">食材清单</h3>
              <div class="servings-stepper" aria-label="调整份量">
                <button type="button" class="stepper-btn" data-servings-delta="-1" aria-label="减少份量">−</button>
                <span><strong>${state.currentServings}</strong> 人份</span>
                <button type="button" class="stepper-btn" data-servings-delta="1" aria-label="增加份量">+</button>
              </div>
            </div>
            <ul class="ingredient-list">${ingredientsHtml}</ul>
          </section>
          <section aria-label="做法步骤">
            <div class="section-heading-row">
              <h3 class="detail-section-title">分步做法</h3>
            </div>
            <ol class="steps-list">${stepsHtml}</ol>
          </section>
        </div>
      `;
    }

    if (recipe.tips) {
      mainBodyHtml += `
        <div class="tips-box">
          <h4>备注 / 小贴士</h4>
          <p>${escapeHtml(recipe.tips)}</p>
        </div>
      `;
    }

    mainBodyHtml += renderJournalHtml(recipe);

    els.detailContent.innerHTML = `
      <div class="detail-hero">
        <img src="${escapeHtml(coverSrc)}" alt="${escapeHtml(recipe.title)}" />
      </div>
      <div class="detail-body">
        <div class="detail-header-row">
          <div>
            <h2 class="detail-title" id="detailTitle">${escapeHtml(recipe.title)}</h2>
            ${
              recipe.priceTag
                ? `<p class="detail-subtitle">定价 / 份量参考：<strong>${escapeHtml(recipe.priceTag)}</strong></p>`
                : ''
            }
          </div>
          <div class="detail-toolbar">
            <button type="button" class="btn btn-outline ${state.kitchenMode ? 'btn-kitchen-active' : ''}" data-toggle-kitchen>
              ${state.kitchenMode ? '👨‍🍳 退出厨房模式' : '👨‍🍳 厨房大字防息屏'}
            </button>
            <button type="button" class="btn btn-outline" data-detail-basket="${escapeHtml(recipe.id)}">
              ${inBasket ? '✓ 已在备料篮' : '+ 加入备料篮'}
            </button>
            <button type="button" class="btn btn-outline" data-detail-fav="${escapeHtml(recipe.id)}">
              ${isFav ? '已收藏 ★' : '收藏'}
            </button>
            <button type="button" class="btn btn-outline" data-copy-recipe="${escapeHtml(recipe.id)}">
              ${state.currentMultiplier === 1 ? '复制全文' : `复制 ×${state.currentMultiplier} 换算版`}
            </button>
            <button type="button" class="btn btn-outline" data-edit-recipe="${escapeHtml(recipe.id)}">
              编辑内容
            </button>
            <button type="button" class="btn btn-ghost" data-delete-recipe="${escapeHtml(recipe.id)}">
              删除
            </button>
          </div>
        </div>

        <div class="detail-metrics">
          <div class="metric-item">
            <span class="metric-label">食物分类</span>
            <span class="metric-value">${escapeHtml(cat.icon || '')} ${escapeHtml(cat.label)}</span>
          </div>
          <div class="metric-item">
            <span class="metric-label">定价 / 出品标注</span>
            <span class="metric-value">${escapeHtml(recipe.priceTag || '见正文说明')}</span>
          </div>
          <div class="metric-item">
            <span class="metric-label">核心食材</span>
            <span class="metric-value">${escapeHtml((recipe.tags || []).filter((t) => t !== recipe.priceTag).slice(0, 3).join(' · ') || '—')}</span>
          </div>
          <div class="metric-item">
            <span class="metric-label">来源编号</span>
            <span class="metric-value">${recipe.noteIndex ? `原笔记 #${String(recipe.noteIndex).padStart(2, '0')}` : '手动录入'}</span>
          </div>
        </div>

        ${mainBodyHtml}
      </div>
    `;

    if (preserveScroll) {
      els.detailContent.scrollTop = savedScrollTop;
    } else {
      els.detailContent.scrollTop = 0;
    }
  }

  function copyRecipeAsText(recipeId) {
    const recipe = state.recipes.find((r) => r.id === recipeId);
    if (!recipe) return;

    let text = '';
    if (recipe.rawContent && recipe.rawContent.trim()) {
      text =
        state.currentMultiplier === 1
          ? recipe.rawContent
          : `【${recipe.title}（×${state.currentMultiplier} 换算版）】\n` +
            scaleVerbatimText(recipe.rawContent, state.currentMultiplier, false);
    } else {
      const lines = [
        `【${recipe.title}】`,
        recipe.subtitle ? recipe.subtitle : '',
        ...(recipe.ingredients || []).map((i) => `- ${i.name} ${i.amount || ''}${i.unit || ''}`),
        ...(recipe.steps || []).map((s, idx) => `${idx + 1}. ${s.title ? `${s.title}：` : ''}${s.detail}`),
      ];
      text = lines.filter(Boolean).join('\n');
    }

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard
        .writeText(text)
        .then(() => showToast('配方内容已复制到剪贴板'))
        .catch(() => showToast('复制失败，请检查浏览器权限'));
    } else {
      showToast('当前环境不支持一键复制');
    }
  }

  // ==================== 5. 备料篮弹窗 ====================
  function openBasketModal() {
    renderBasketModal();
    els.basketModal.hidden = false;
    document.body.style.overflow = 'hidden';
  }

  function closeBasketModal() {
    els.basketModal.hidden = true;
    if (els.detailModal.hidden && els.editorModal.hidden && els.categoryModal.hidden && els.menuModal.hidden) {
      document.body.style.overflow = '';
    }
  }

  function syncBasketBadgesInPlace(recipeId) {
    const inBasket = Boolean(state.basket[recipeId]);
    els.basketCount.textContent = String(Object.keys(state.basket).length);
    document.querySelectorAll(`[data-toggle-basket="${CSS.escape(recipeId)}"]`).forEach((btn) => {
      btn.classList.toggle('in-basket', inBasket);
      btn.textContent = inBasket ? '✓ 已入篮' : '+ 备料篮';
      btn.title = inBasket ? '移出今日备料篮' : '加入今日备料篮';
    });
    document.querySelectorAll(`[data-detail-basket="${CSS.escape(recipeId)}"]`).forEach((btn) => {
      btn.textContent = inBasket ? '✓ 已在备料篮' : '+ 加入备料篮';
    });
  }

  function toggleBasket(recipeId) {
    if (state.basket[recipeId]) {
      delete state.basket[recipeId];
      showToast('已移出今日备料篮');
    } else {
      state.basket[recipeId] = 1;
      showToast('已加入今日备料篮 🛒');
    }
    saveBasket();
    syncBasketBadgesInPlace(recipeId);
  }

  function renderBasketModal() {
    const ids = Object.keys(state.basket).filter((id) => state.recipes.some((r) => r.id === id));
    if (ids.length === 0) {
      els.basketContent.innerHTML = `
        <div class="empty-state">
          <div class="empty-illustration" aria-hidden="true">🛒</div>
          <h3>今日备料篮还是空的</h3>
          <p>在菜谱卡片或详情页点击「+ 备料篮」，可以把今天要做的几道甜点/面点自动合并成一份称重采购清单。</p>
        </div>
      `;
      return;
    }

    const selectedHtml = ids
      .map((id) => {
        const r = state.recipes.find((x) => x.id === id);
        const mult = state.basket[id] || 1;
        return `
          <div class="basket-recipe-row">
            <div class="basket-recipe-info">
              <img class="basket-recipe-thumb" src="${escapeHtml(r.image || getCategoryDefaultImage(r.category))}" alt="" />
              <div>
                <strong>${escapeHtml(r.title)}</strong>
                <div class="metric-label">${escapeHtml(getCategoryLabel(r.category))}${r.priceTag ? ` · ${escapeHtml(r.priceTag)}` : ''}</div>
              </div>
            </div>
            <div class="basket-recipe-controls">
              <button type="button" class="mult-btn ${mult === 0.5 ? 'active' : ''}" data-basket-mult="${escapeHtml(id)}" data-val="0.5">×0.5</button>
              <button type="button" class="mult-btn ${mult === 1 ? 'active' : ''}" data-basket-mult="${escapeHtml(id)}" data-val="1">×1</button>
              <button type="button" class="mult-btn ${mult === 2 ? 'active' : ''}" data-basket-mult="${escapeHtml(id)}" data-val="2">×2</button>
              <button type="button" class="text-action-btn" data-remove-basket="${escapeHtml(id)}">移除</button>
            </div>
          </div>
        `;
      })
      .join('');

    const merged = buildMergedBasketList();
    const mergedHtml =
      merged.length === 0
        ? '<p class="metric-label">所选菜谱暂未识别到带克数的原料，请直接点开菜谱查看原文。</p>'
        : `
          <ul class="merged-ing-list">
            ${merged
              .map((item) => {
                const checked = state.basketChecked.has(item.key);
                const amtText =
                  item.total !== null
                    ? `${formatNumber(item.total)} ${item.unit}`
                    : item.unit;
                return `
                  <li class="merged-ing-row ${checked ? 'checked' : ''}">
                    <label>
                      <span class="merged-ing-left">
                        <input type="checkbox" data-basket-check="${escapeHtml(item.key)}" ${checked ? 'checked' : ''} />
                        <span>${escapeHtml(item.name)}</span>
                      </span>
                      <span class="merged-ing-amt">${escapeHtml(amtText)}</span>
                    </label>
                  </li>
                `;
              })
              .join('')}
          </ul>
        `;

    els.basketContent.innerHTML = `
      <div class="basket-selected-list">${selectedHtml}</div>
      <div class="basket-merged-box">
        <div class="raw-note-header">
          <h3 class="detail-section-title">合并后的采购 / 称重清单（共 ${merged.length} 项）</h3>
          <span class="metric-label">同类原料克数已自动相加</span>
        </div>
        ${mergedHtml}
      </div>
      <div class="basket-toolbar">
        <button type="button" class="btn btn-outline" id="clearBasketBtn">清空备料篮</button>
        <button type="button" class="btn btn-primary" id="copyBasketListBtn">复制采购清单（发微信）</button>
      </div>
    `;
  }

  function copyBasketShoppingList() {
    const ids = Object.keys(state.basket);
    const titles = ids
      .map((id) => {
        const r = state.recipes.find((x) => x.id === id);
        if (!r) return '';
        const mult = state.basket[id] || 1;
        return mult === 1 ? r.title : `${r.title} (×${mult})`;
      })
      .filter(Boolean);
    const merged = buildMergedBasketList();
    const lines = [
      '🛒 今日烘焙备料清单',
      `计划制作：${titles.join('、')}`,
      '',
      ...merged.map((item) => {
        const amt = item.total !== null ? `${formatNumber(item.total)}${item.unit}` : item.unit;
        return `□ ${item.name}：${amt}`;
      }),
    ];
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard
        .writeText(lines.join('\n'))
        .then(() => showToast('备料清单已复制，可直接粘贴到微信'))
        .catch(() => showToast('复制失败，请检查浏览器权限'));
    }
  }

  // ==================== 6. 私房价目表 / 客户菜单模式 ====================
  function openMenuModal() {
    renderMenuModal();
    els.menuModal.hidden = false;
    document.body.style.overflow = 'hidden';
  }

  function closeMenuModal() {
    els.menuModal.hidden = true;
    if (els.detailModal.hidden && els.editorModal.hidden && els.categoryModal.hidden && els.basketModal.hidden) {
      document.body.style.overflow = '';
    }
  }

  function extractPriceSummaryForMenu(recipe) {
    if (recipe.priceTag) return recipe.priceTag;
    const raw = recipe.rawContent || '';
    const m = raw.match(/\d+(?:\.\d+)?\s*元[^\n，,。]*/);
    return m ? m[0].trim() : '私房现做 · 详询';
  }

  function renderMenuModal() {
    const { shopTitle, tagline, footerNote, onlyPriced } = state.menuSettings;
    const foodCategories = state.categories.filter((c) => c.id !== 'all');

    const blocksHtml = foodCategories
      .map((cat) => {
        const items = state.recipes.filter(
          (r) => r.category === cat.id && (!onlyPriced || Boolean(r.priceTag))
        );
        if (items.length === 0) return '';
        return `
          <div class="menu-cat-block">
            <h3 class="menu-cat-heading">${escapeHtml(cat.icon || '')} ${escapeHtml(cat.label)}</h3>
            <div class="menu-items-grid">
              ${items
                .map((r) => {
                  const cleanName = r.title.replace(/（[^）]*元[^）]*）|\([^)]*元[^)]*\)/g, '').trim() || r.title;
                  return `
                    <div class="menu-item-card">
                      <img class="menu-item-img" src="${escapeHtml(r.image || getCategoryDefaultImage(r.category))}" alt="${escapeHtml(cleanName)}" />
                      <div class="menu-item-info">
                        <p class="menu-item-name">${escapeHtml(cleanName)}</p>
                        <span class="menu-item-price">${escapeHtml(extractPriceSummaryForMenu(r))}</span>
                      </div>
                    </div>
                  `;
                })
                .join('')}
            </div>
          </div>
        `;
      })
      .filter(Boolean)
      .join('');

    els.menuContent.innerHTML = `
      <div class="menu-controls">
        <div class="menu-edit-inputs">
          <input type="text" id="menuShopTitleInput" value="${escapeHtml(shopTitle)}" placeholder="店名 / 菜单主标题" />
          <input type="text" id="menuTaglineInput" value="${escapeHtml(tagline)}" placeholder="副标题 / 接单说明" />
        </div>
        <div class="card-footer-actions">
          <button type="button" class="chip-btn" id="toggleMenuOnlyPriced" aria-pressed="${onlyPriced}">
            ${onlyPriced ? '✓ 仅显示含定价' : '显示全部66道'}
          </button>
          <button type="button" class="btn btn-primary" id="copyMenuTextBtn">复制文字菜单</button>
        </div>
      </div>

      <div class="menu-poster-surface">
        <div class="menu-poster-head">
          <h2 class="menu-poster-title">${escapeHtml(shopTitle)}</h2>
          <p class="menu-poster-tagline">${escapeHtml(tagline)}</p>
        </div>
        ${blocksHtml || '<p class="metric-label" style="text-align:center;">暂无符合条件的菜单项。</p>'}
        <div class="menu-poster-footer">${escapeHtml(footerNote)}</div>
      </div>
    `;
  }

  function copyMenuAsWechatText() {
    const { shopTitle, tagline, footerNote, onlyPriced } = state.menuSettings;
    const foodCategories = state.categories.filter((c) => c.id !== 'all');
    const lines = [`✨ ${shopTitle}`, tagline, ''];

    foodCategories.forEach((cat) => {
      const items = state.recipes.filter(
        (r) => r.category === cat.id && (!onlyPriced || Boolean(r.priceTag))
      );
      if (items.length === 0) return;
      lines.push(`${cat.icon || ''}【${cat.label}】`);
      items.forEach((r) => {
        const cleanName = r.title.replace(/（[^）]*元[^）]*）|\([^)]*元[^)]*\)/g, '').trim() || r.title;
        lines.push(`  · ${cleanName} —— ${extractPriceSummaryForMenu(r)}`);
      });
      lines.push('');
    });
    lines.push(footerNote);

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard
        .writeText(lines.join('\n'))
        .then(() => showToast('文字版私房价目表已复制（不含秘方克数）'))
        .catch(() => showToast('复制失败，请检查浏览器权限'));
    }
  }

  // ==================== 7. 添加 / 编辑菜谱弹窗 ====================
  function openEditorModal(recipeToEdit = null, presetCategoryId = null) {
    state.pendingImageDataUrl = '';
    els.recipeForm.reset();
    els.recipeImageInput.value = '';
    renderCategorySelectOptions();

    if (recipeToEdit) {
      els.editorModalTitle.textContent = `编辑菜谱 · ${recipeToEdit.title}`;
      els.editRecipeId.value = recipeToEdit.id;
      els.recipeTitle.value = recipeToEdit.title || '';
      els.recipeSubtitle.value = recipeToEdit.subtitle || '';
      els.recipeCategory.value = recipeToEdit.category || 'cake';
      els.recipePriceTag.value = recipeToEdit.priceTag || '';
      els.recipeDifficulty.value = recipeToEdit.difficulty || 'medium';
      els.recipePrep.value = recipeToEdit.prepMinutes ?? 0;
      els.recipeCook.value = recipeToEdit.cookMinutes ?? 20;
      els.recipeServings.value = recipeToEdit.servings ?? 1;
      els.recipeTags.value = (recipeToEdit.tags || []).join(' ');
      els.recipeRawContent.value = recipeToEdit.rawContent || '';
      els.recipeIngredients.value = (recipeToEdit.ingredients || [])
        .map((i) =>
          `${i.name} ${i.amount || ''} ${i.unit || ''}${i.note ? ` (${i.note})` : ''}`
            .replace(/\s+/g, ' ')
            .trim()
        )
        .join('\n');
      els.recipeSteps.value = (recipeToEdit.steps || [])
        .map((s) => (s.title ? `${s.title}：${s.detail}` : s.detail))
        .join('\n');
      els.recipeTips.value = recipeToEdit.tips || '';
      state.pendingImageDataUrl = recipeToEdit.image || '';
      els.uploadHint.textContent = recipeToEdit.image
        ? '当前已有封面图；重新选择文件可替换'
        : '未上传时将使用分类默认卡通插画';
    } else {
      const targetCat =
        presetCategoryId && presetCategoryId !== 'all'
          ? presetCategoryId
          : state.category !== 'all'
            ? state.category
            : state.categories.find((c) => c.id !== 'all')?.id || 'cake';
      els.editorModalTitle.textContent = '录入新菜谱';
      els.editRecipeId.value = '';
      els.recipeCategory.value = targetCat;
      els.uploadHint.textContent = '未上传时将使用分类默认卡通插画';
    }

    els.editorModal.hidden = false;
    document.body.style.overflow = 'hidden';
    setTimeout(() => els.recipeTitle.focus(), 40);
  }

  function closeEditorModal() {
    els.editorModal.hidden = true;
    if (els.detailModal.hidden && els.categoryModal.hidden && els.basketModal.hidden && els.menuModal.hidden) {
      document.body.style.overflow = '';
    }
  }

  // ==================== 新建自定义分类弹窗 ====================
  function openCategoryModal() {
    els.categoryForm.reset();
    state.selectedEmoji = '🥟';
    els.emojiPicker.querySelectorAll('.emoji-option').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.emoji === state.selectedEmoji);
    });
    els.categoryModal.hidden = false;
    document.body.style.overflow = 'hidden';
    setTimeout(() => els.categoryNameInput.focus(), 40);
  }

  function closeCategoryModal() {
    els.categoryModal.hidden = true;
    if (els.detailModal.hidden && els.editorModal.hidden && els.basketModal.hidden && els.menuModal.hidden) {
      document.body.style.overflow = '';
    }
  }

  function handleSaveCategory(event) {
    event.preventDefault();
    const label = els.categoryNameInput.value.trim();
    if (!label) {
      showToast('请输入分类名称');
      return;
    }

    const exists = state.categories.some((c) => c.label === label);
    if (exists) {
      showToast(`分类「${label}」已存在`);
      return;
    }

    const newCat = {
      id: `cat-${Date.now()}`,
      label,
      icon: state.selectedEmoji || '🍽️',
      description: els.categoryDescInput.value.trim() || `${label}相关美食与做法`,
      defaultImage: FALLBACK_DEFAULT_IMAGE,
      isCustom: true,
    };

    state.categories.push(newCat);
    state.category = newCat.id;
    saveCategories();
    closeCategoryModal();
    renderAll();
    showToast(`已创建新分类「${newCat.icon} ${newCat.label}」`);
  }

  function parseIngredientsText(raw) {
    return raw
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        let note = '';
        let cleaned = line;
        const noteMatch = line.match(/[（(]([^）)]+)[）)]/);
        if (noteMatch) {
          note = noteMatch[1].trim();
          cleaned = line.replace(noteMatch[0], '').trim();
        }
        const parts = cleaned.split(/\s+/);
        if (parts.length >= 2) {
          const num = parseFloat(parts[1]);
          if (!Number.isNaN(num)) {
            return {
              name: parts[0],
              amount: num,
              unit: parts.slice(2).join(' ') || '份',
              note,
            };
          }
          return { name: parts[0], amount: '', unit: parts.slice(1).join(' '), note };
        }
        return { name: cleaned, amount: '', unit: '适量', note };
      });
  }

  function parseStepsText(raw) {
    return raw
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line, index) => {
        const cleaned = line.replace(/^\d+[\.、\s]+/, '');
        const colonIdx = cleaned.search(/[:：]/);
        let title = `第 ${index + 1} 步`;
        let detail = cleaned;

        if (colonIdx > 0 && colonIdx <= 16) {
          title = cleaned.slice(0, colonIdx).trim();
          detail = cleaned.slice(colonIdx + 1).trim();
        }

        const timeMatch = detail.match(/(\d+)\s*分钟/);
        const timerMinutes = timeMatch ? Math.min(Number(timeMatch[1]), 180) : 0;

        return { title, detail, timerMinutes };
      });
  }

  function compressImageFile(file, maxWidth, quality, cb) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width);
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        cb(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  }

  function handleSaveRecipe(event) {
    event.preventDefault();
    const title = els.recipeTitle.value.trim();
    if (!title) {
      showToast('请填写美食名称');
      return;
    }

    const category = els.recipeCategory.value;
    const editId = els.editRecipeId.value;
    const rawContent = els.recipeRawContent.value.trim();
    const tags = els.recipeTags.value
      .split(/[\s,，、]+/)
      .map((t) => t.trim())
      .filter(Boolean);

    const existing = editId ? state.recipes.find((r) => r.id === editId) : null;
    const autoSnippet = rawContent
      ? rawContent
          .split('\n')
          .map((l) => l.trim())
          .filter(Boolean)
          .slice(0, 2)
          .join(' ')
          .slice(0, 90)
      : '';

    const payload = {
      id: editId || `custom-${Date.now()}`,
      noteIndex: existing ? existing.noteIndex : undefined,
      sourceFile: existing ? existing.sourceFile : undefined,
      priceTag: els.recipePriceTag.value.trim(),
      title,
      subtitle: els.recipeSubtitle.value.trim() || autoSnippet || '点击查看完整配方与做法。',
      category,
      categoryLabel: getCategoryLabel(category),
      difficulty: els.recipeDifficulty.value,
      prepMinutes: Math.max(0, Number(els.recipePrep.value) || 0),
      cookMinutes: Math.max(1, Number(els.recipeCook.value) || 15),
      servings: Math.max(1, Number(els.recipeServings.value) || 1),
      image: state.pendingImageDataUrl || getCategoryDefaultImage(category),
      featured: existing ? existing.featured : false,
      isSample: false,
      isImported: existing ? existing.isImported : false,
      createdAt: Date.now(),
      tags,
      timers: extractTimersFromText(rawContent),
      rawContent,
      ingredients: parseIngredientsText(els.recipeIngredients.value),
      steps: parseStepsText(els.recipeSteps.value),
      tips: els.recipeTips.value.trim(),
    };

    if (editId) {
      const idx = state.recipes.findIndex((r) => r.id === editId);
      if (idx !== -1) state.recipes[idx] = payload;
      showToast(`已更新「${title}」`);
    } else {
      state.recipes.unshift(payload);
      showToast(`已添加「${title}」到「${getCategoryLabel(category)}」`);
    }

    saveRecipes();
    closeEditorModal();
    renderAll();

    if (editId && state.activeRecipeId === editId) {
      renderDetailContent();
    }
  }

  // ==================== 8. 倒计时器 ====================
  function formatClock(totalSeconds) {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }

  function startTimer(minutes, label) {
    stopTimer(true);
    timerState.remainingSeconds = Math.max(1, Math.round(minutes * 60));
    timerState.paused = false;
    timerState.label = label || '烹饪计时中';

    els.timerLabel.textContent = timerState.label;
    els.timerDisplay.textContent = formatClock(timerState.remainingSeconds);
    els.timerPauseBtn.textContent = '暂停';
    els.floatingTimer.hidden = false;

    timerState.intervalId = setInterval(() => {
      if (timerState.paused) return;
      timerState.remainingSeconds -= 1;
      els.timerDisplay.textContent = formatClock(Math.max(0, timerState.remainingSeconds));
      if (timerState.remainingSeconds <= 0) {
        stopTimer(true);
        showToast(`⏰ 计时结束：${timerState.label}`);
      }
    }, 1000);

    showToast(`已开启 ${minutes} 分钟倒计时`);
  }

  function togglePauseTimer() {
    timerState.paused = !timerState.paused;
    els.timerPauseBtn.textContent = timerState.paused ? '继续' : '暂停';
  }

  function stopTimer(silent = false) {
    if (timerState.intervalId) {
      clearInterval(timerState.intervalId);
      timerState.intervalId = null;
    }
    els.floatingTimer.hidden = true;
    if (!silent) showToast('已结束倒计时');
  }

  // ==================== 收藏、JSON 完整导出 & 导入恢复 ====================
  function syncFavoriteBadgesInPlace(recipeId) {
    const isFav = state.favorites.has(recipeId);
    els.favoritesCount.textContent = String(state.favorites.size);
    document.querySelectorAll(`.fav-icon-btn[data-toggle-fav="${CSS.escape(recipeId)}"]`).forEach((btn) => {
      btn.classList.toggle('is-fav', isFav);
      btn.setAttribute('aria-label', isFav ? '取消收藏' : '收藏菜谱');
      btn.title = isFav ? '取消收藏' : '收藏菜谱';
    });
    document.querySelectorAll(`.hero-cta-row [data-toggle-fav="${CSS.escape(recipeId)}"]`).forEach((btn) => {
      btn.textContent = isFav ? '已收藏 ★' : '加入收藏夹';
    });
    document.querySelectorAll(`[data-detail-fav="${CSS.escape(recipeId)}"]`).forEach((btn) => {
      btn.textContent = isFav ? '已收藏 ★' : '收藏';
    });
  }

  function toggleFavorite(recipeId) {
    if (state.favorites.has(recipeId)) {
      state.favorites.delete(recipeId);
      showToast('已从收藏夹移除');
    } else {
      state.favorites.add(recipeId);
      showToast('已加入收藏夹 ★');
    }
    saveFavorites();
    if (state.onlyFavorites) {
      renderHero();
      renderCatalog();
    } else {
      syncFavoriteBadgesInPlace(recipeId);
    }
  }

  function exportRecipesJson() {
    const exportBundle = {
      version: 4,
      exportedAt: new Date().toISOString(),
      categories: state.categories,
      recipes: state.recipes,
      favorites: [...state.favorites],
      basket: state.basket,
      logs: state.logs,
      menuSettings: state.menuSettings,
    };
    const blob = new Blob([JSON.stringify(exportBundle, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `shiguang-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast('已导出完整备份 JSON（含菜谱、收藏、备料篮与制作心得）');
  }

  function handleImportJsonFile(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const parsed = JSON.parse(e.target.result);
        const importedRecipes = Array.isArray(parsed)
          ? parsed
          : Array.isArray(parsed.recipes)
            ? parsed.recipes
            : null;
        if (!importedRecipes || importedRecipes.length === 0) {
          showToast('备份文件格式无效：未找到菜谱列表');
          return;
        }
        if (
          !window.confirm(
            `检测到备份包含 ${importedRecipes.length} 道菜谱${parsed.logs ? '及制作心得' : ''}，确定导入并覆盖当前本地数据吗？`
          )
        ) {
          return;
        }

        state.recipes = importedRecipes;
        if (Array.isArray(parsed.categories) && parsed.categories.length > 0) {
          state.categories = parsed.categories;
        }
        if (Array.isArray(parsed.favorites)) {
          state.favorites = new Set(parsed.favorites);
        }
        if (parsed.basket && typeof parsed.basket === 'object') {
          state.basket = parsed.basket;
        }
        if (parsed.logs && typeof parsed.logs === 'object') {
          state.logs = parsed.logs;
        }
        if (parsed.menuSettings && typeof parsed.menuSettings === 'object') {
          state.menuSettings = { ...state.menuSettings, ...parsed.menuSettings };
        }

        saveRecipes();
        saveCategories();
        saveFavorites();
        saveBasket();
        saveLogs();
        saveMenuSettings();
        resetAllFilters();
        showToast(`✓ 成功恢复 ${state.recipes.length} 道菜谱与全部个人记录！`);
      } catch {
        showToast('JSON 解析失败，请确认选择的是正确的备份文件');
      } finally {
        els.importJsonInput.value = '';
      }
    };
    reader.readAsText(file, 'utf-8');
  }

  function resetAllFilters() {
    state.category = 'all';
    state.search = '';
    state.onlyFavorites = false;
    state.quickFilters.clear();
    state.selectedIngredients.clear();
    state.sortBy = 'default';

    els.searchInput.value = '';
    els.clearSearchBtn.hidden = true;
    els.sortSelect.value = 'default';
    document.querySelectorAll('[data-quick-filter]').forEach((btn) => {
      btn.setAttribute('aria-pressed', 'false');
    });

    renderAll();
  }

  // ==================== 事件绑定 ====================
  function bindEvents() {
    els.brandReset.addEventListener('click', (e) => {
      e.preventDefault();
      resetAllFilters();
    });

    els.searchInput.addEventListener('input', (e) => {
      state.search = e.target.value;
      els.clearSearchBtn.hidden = !state.search;
      renderCatalog();
    });

    els.clearSearchBtn.addEventListener('click', () => {
      state.search = '';
      els.searchInput.value = '';
      els.clearSearchBtn.hidden = true;
      renderCatalog();
      els.searchInput.focus();
    });

    els.categoryTabs.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-category]');
      if (!btn) return;
      state.category = btn.dataset.category;
      renderCategoryTabs();
      renderCatalog();
    });

    // 食材反查面板交互
    els.toggleIngredientFinderBtn.addEventListener('click', () => {
      state.finderOpen = !state.finderOpen;
      renderIngredientFinder();
    });

    els.ingredientFinderChips.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-finder-ing]');
      if (!btn) return;
      const id = btn.dataset.finderIng;
      if (state.selectedIngredients.has(id)) {
        state.selectedIngredients.delete(id);
      } else {
        state.selectedIngredients.add(id);
      }
      renderIngredientFinder();
      renderCatalog();
    });

    els.clearIngredientsBtn.addEventListener('click', () => {
      state.selectedIngredients.clear();
      renderIngredientFinder();
      renderCatalog();
    });

    // 备料篮与私房价目表弹窗
    els.openBasketModalBtn.addEventListener('click', openBasketModal);
    els.closeBasketBtn.addEventListener('click', closeBasketModal);
    els.basketModal.addEventListener('click', (e) => {
      if (e.target === els.basketModal) closeBasketModal();
    });

    els.basketContent.addEventListener('click', (e) => {
      const multBtn = e.target.closest('[data-basket-mult]');
      if (multBtn) {
        state.basket[multBtn.dataset.basketMult] = Number(multBtn.dataset.val);
        saveBasket();
        renderBasketModal();
        return;
      }
      const removeBtn = e.target.closest('[data-remove-basket]');
      if (removeBtn) {
        delete state.basket[removeBtn.dataset.removeBasket];
        saveBasket();
        renderBasketModal();
        renderCatalog();
        return;
      }
      if (e.target.id === 'clearBasketBtn') {
        state.basket = {};
        state.basketChecked.clear();
        saveBasket();
        renderBasketModal();
        renderCatalog();
        showToast('已清空备料篮');
        return;
      }
      if (e.target.id === 'copyBasketListBtn') {
        copyBasketShoppingList();
      }
    });

    els.basketContent.addEventListener('change', (e) => {
      const cb = e.target.closest('[data-basket-check]');
      if (!cb) return;
      const key = cb.dataset.basketCheck;
      if (cb.checked) state.basketChecked.add(key);
      else state.basketChecked.delete(key);
      cb.closest('.merged-ing-row').classList.toggle('checked', cb.checked);
    });

    els.openMenuModalBtn.addEventListener('click', openMenuModal);
    els.closeMenuBtn.addEventListener('click', closeMenuModal);
    els.menuModal.addEventListener('click', (e) => {
      if (e.target === els.menuModal) closeMenuModal();
    });

    els.menuContent.addEventListener('click', (e) => {
      if (e.target.id === 'toggleMenuOnlyPriced') {
        state.menuSettings.onlyPriced = !state.menuSettings.onlyPriced;
        saveMenuSettings();
        renderMenuModal();
        return;
      }
      if (e.target.id === 'copyMenuTextBtn') {
        copyMenuAsWechatText();
      }
    });

    els.menuContent.addEventListener('input', (e) => {
      if (e.target.id === 'menuShopTitleInput') {
        state.menuSettings.shopTitle = e.target.value;
        saveMenuSettings();
        const titleEl = els.menuContent.querySelector('.menu-poster-title');
        if (titleEl) titleEl.textContent = e.target.value;
      } else if (e.target.id === 'menuTaglineInput') {
        state.menuSettings.tagline = e.target.value;
        saveMenuSettings();
        const tagEl = els.menuContent.querySelector('.menu-poster-tagline');
        if (tagEl) tagEl.textContent = e.target.value;
      }
    });

    // 自定义分类弹窗
    els.openCategoryModalBtn.addEventListener('click', openCategoryModal);
    els.closeCategoryModalBtn.addEventListener('click', closeCategoryModal);
    els.cancelCategoryBtn.addEventListener('click', closeCategoryModal);
    els.categoryModal.addEventListener('click', (e) => {
      if (e.target === els.categoryModal) closeCategoryModal();
    });

    els.emojiPicker.addEventListener('click', (e) => {
      const btn = e.target.closest('.emoji-option');
      if (!btn) return;
      state.selectedEmoji = btn.dataset.emoji;
      els.emojiPicker.querySelectorAll('.emoji-option').forEach((item) => {
        item.classList.toggle('active', item === btn);
      });
    });

    els.categoryForm.addEventListener('submit', handleSaveCategory);

    document.querySelectorAll('[data-view-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.viewMode = btn.dataset.viewMode;
        if (state.viewMode === 'grouped' && state.category !== 'all') {
          state.category = 'all';
          renderCategoryTabs();
        }
        renderCatalog();
      });
    });

    document.querySelectorAll('[data-quick-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.quickFilter;
        if (state.quickFilters.has(key)) {
          state.quickFilters.delete(key);
          btn.setAttribute('aria-pressed', 'false');
        } else {
          state.quickFilters.add(key);
          btn.setAttribute('aria-pressed', 'true');
        }
        renderCatalog();
      });
    });

    els.sortSelect.addEventListener('change', (e) => {
      state.sortBy = e.target.value;
      renderCatalog();
    });

    els.favoritesToggleBtn.addEventListener('click', () => {
      state.onlyFavorites = !state.onlyFavorites;
      renderCatalog();
    });

    els.randomDishBtn.addEventListener('click', () => {
      if (state.recipes.length === 0) return;
      const picked = state.recipes[Math.floor(Math.random() * state.recipes.length)];
      openRecipeDetail(picked.id);
      showToast(`🎲 今日灵感推荐：${picked.title}`);
    });

    els.openAddModalBtn.addEventListener('click', () => openEditorModal());
    els.emptyAddBtn.addEventListener('click', () => openEditorModal(null, state.category));
    els.resetFiltersBtn.addEventListener('click', resetAllFilters);

    els.exportJsonBtn.addEventListener('click', exportRecipesJson);
    els.footerExportBtn.addEventListener('click', exportRecipesJson);
    els.importJsonBtn.addEventListener('click', () => els.importJsonInput.click());
    els.footerImportBtn.addEventListener('click', () => els.importJsonInput.click());
    els.importJsonInput.addEventListener('change', (e) => {
      handleImportJsonFile(e.target.files[0]);
    });

    els.resetSampleBtn.addEventListener('click', () => {
      if (
        !window.confirm(
          '确定恢复到初始导入的 50 份笔记（66 道美食）吗？您在网页里手动修改的内容会被重置（建议先导出 JSON 备份）。'
        )
      ) {
        return;
      }
      state.categories = structuredClone(window.RECIPE_CATEGORIES || []);
      state.recipes = structuredClone(window.INITIAL_RECIPES || []);
      state.favorites.clear();
      state.basket = {};
      state.logs = {};
      saveCategories();
      saveRecipes();
      saveFavorites();
      saveBasket();
      saveLogs();
      resetAllFilters();
      showToast('已恢复初始导入的 66 道完整美食配方');
    });

    // Hero 与菜谱目录事件委托
    [els.heroCard, els.recipeCatalog].forEach((container) => {
      container.addEventListener('click', (e) => {
        const basketBtn = e.target.closest('[data-toggle-basket]');
        if (basketBtn) {
          e.stopPropagation();
          toggleBasket(basketBtn.dataset.toggleBasket);
          return;
        }
        const addInCatBtn = e.target.closest('[data-add-in-category]');
        if (addInCatBtn) {
          e.stopPropagation();
          openEditorModal(null, addInCatBtn.dataset.addInCategory);
          return;
        }
        const favBtn = e.target.closest('[data-toggle-fav]');
        if (favBtn) {
          e.stopPropagation();
          toggleFavorite(favBtn.dataset.toggleFav);
          return;
        }
        const openTrigger = e.target.closest('[data-open-recipe]');
        if (openTrigger) {
          openRecipeDetail(openTrigger.dataset.openRecipe);
        }
      });

      container.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          const card = e.target.closest('.recipe-card[data-open-recipe]');
          if (card) {
            e.preventDefault();
            openRecipeDetail(card.dataset.openRecipe);
          }
        }
      });
    });

    // 详情弹窗内交互（烤温、倍量、厨房常亮、打卡、心得相册、备料篮）
    els.detailContent.addEventListener('click', async (e) => {
      const multBtn = e.target.closest('[data-set-mult]');
      if (multBtn) {
        state.currentMultiplier = Number(multBtn.dataset.setMult);
        renderDetailContent(true);
        return;
      }

      if (e.target.closest('[data-toggle-kitchen]')) {
        state.kitchenMode = !state.kitchenMode;
        if (state.kitchenMode) {
          const locked = await requestScreenWakeLock();
          showToast(
            locked
              ? '👨‍🍳 厨房大字模式已开启，手机屏幕保持常亮'
              : '👨‍🍳 厨房大字打卡模式已开启，点击文字可逐行标记完成'
          );
        } else {
          await releaseScreenWakeLock();
          showToast('已退出厨房大字模式');
        }
        renderDetailContent(true);
        return;
      }

      const kitchenLine = e.target.closest('[data-kitchen-line]');
      if (kitchenLine) {
        const idx = Number(kitchenLine.dataset.kitchenLine);
        if (state.kitchenDoneLines.has(idx)) state.kitchenDoneLines.delete(idx);
        else state.kitchenDoneLines.add(idx);
        kitchenLine.classList.toggle('done', state.kitchenDoneLines.has(idx));
        return;
      }

      const detailBasketBtn = e.target.closest('[data-detail-basket]');
      if (detailBasketBtn) {
        toggleBasket(detailBasketBtn.dataset.detailBasket);
        return;
      }

      const starBtn = e.target.closest('[data-log-star]');
      if (starBtn) {
        state.pendingLogRating = Number(starBtn.dataset.logStar);
        els.detailContent.querySelectorAll('[data-log-star]').forEach((b) => {
          b.classList.toggle('active', Number(b.dataset.logStar) <= state.pendingLogRating);
        });
        return;
      }

      const saveLogBtn = e.target.closest('[data-save-log]');
      if (saveLogBtn) {
        const recipeId = saveLogBtn.dataset.saveLog;
        const noteEl = document.getElementById('journalNoteInput');
        const noteText = noteEl ? noteEl.value.trim() : '';
        if (!noteText && !state.pendingLogPhotoDataUrl) {
          showToast('请先写点制作心得或上传一张成品图');
          return;
        }
        const now = new Date();
        const dateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
        if (!state.logs[recipeId]) state.logs[recipeId] = [];
        state.logs[recipeId].unshift({
          id: `log-${Date.now()}`,
          date: dateStr,
          rating: state.pendingLogRating,
          note: noteText,
          photo: state.pendingLogPhotoDataUrl,
        });
        state.pendingLogPhotoDataUrl = '';
        state.pendingLogRating = 5;
        saveLogs();
        renderDetailContent(true);
        renderCatalog();
        showToast('✓ 已保存本次制作心得与实拍记录');
        return;
      }

      const delLogBtn = e.target.closest('[data-delete-log]');
      if (delLogBtn && state.activeRecipeId) {
        const logId = delLogBtn.dataset.deleteLog;
        state.logs[state.activeRecipeId] = (state.logs[state.activeRecipeId] || []).filter(
          (l) => l.id !== logId
        );
        saveLogs();
        renderDetailContent(true);
        renderCatalog();
        showToast('已删除该条制作记录');
        return;
      }

      const servingsBtn = e.target.closest('[data-servings-delta]');
      if (servingsBtn) {
        const delta = Number(servingsBtn.dataset.servingsDelta);
        state.currentServings = Math.max(1, Math.min(20, state.currentServings + delta));
        renderDetailContent(true);
        return;
      }

      const timerBtn = e.target.closest('[data-start-timer]');
      if (timerBtn) {
        startTimer(Number(timerBtn.dataset.startTimer), timerBtn.dataset.timerLabel);
        return;
      }

      const favBtn = e.target.closest('[data-detail-fav]');
      if (favBtn) {
        toggleFavorite(favBtn.dataset.detailFav);
        return;
      }

      const copyBtn = e.target.closest('[data-copy-recipe]');
      if (copyBtn) {
        copyRecipeAsText(copyBtn.dataset.copyRecipe);
        return;
      }

      const editBtn = e.target.closest('[data-edit-recipe]');
      if (editBtn) {
        const target = state.recipes.find((r) => r.id === editBtn.dataset.editRecipe);
        if (target) openEditorModal(target);
        return;
      }

      const deleteBtn = e.target.closest('[data-delete-recipe]');
      if (deleteBtn) {
        const targetId = deleteBtn.dataset.deleteRecipe;
        if (!window.confirm('确定删除这道菜谱吗？')) return;
        state.recipes = state.recipes.filter((r) => r.id !== targetId);
        state.favorites.delete(targetId);
        delete state.basket[targetId];
        saveRecipes();
        saveFavorites();
        saveBasket();
        closeRecipeDetail();
        renderAll();
        showToast('菜谱已删除');
      }
    });

    els.detailContent.addEventListener('change', (e) => {
      if (e.target.id === 'journalPhotoInput') {
        const file = e.target.files[0];
        if (!file) return;
        compressImageFile(file, 720, 0.78, (dataUrl) => {
          state.pendingLogPhotoDataUrl = dataUrl;
          const label = els.detailContent.querySelector('.journal-photo-label');
          if (label && label.firstChild) {
            label.firstChild.textContent = `📷 已选成品图：${file.name} `;
          }
          showToast('已选择成品实拍图');
        });
        return;
      }
      const checkbox = e.target.closest('input[type="checkbox"][data-ing-index]');
      if (!checkbox) return;
      const idx = Number(checkbox.dataset.ingIndex);
      if (checkbox.checked) state.checkedIngredients.add(idx);
      else state.checkedIngredients.delete(idx);
      checkbox.closest('.ingredient-item').classList.toggle('checked', checkbox.checked);
    });

    els.closeDetailBtn.addEventListener('click', closeRecipeDetail);
    els.detailModal.addEventListener('click', (e) => {
      if (e.target === els.detailModal) closeRecipeDetail();
    });

    // 编辑器弹窗
    els.closeEditorBtn.addEventListener('click', closeEditorModal);
    els.cancelEditorBtn.addEventListener('click', closeEditorModal);
    els.editorModal.addEventListener('click', (e) => {
      if (e.target === els.editorModal) closeEditorModal();
    });
    els.recipeImageInput.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      compressImageFile(file, 800, 0.82, (dataUrl) => {
        state.pendingImageDataUrl = dataUrl;
        els.uploadHint.textContent = `已选择图片：${file.name}`;
      });
    });
    els.recipeForm.addEventListener('submit', handleSaveRecipe);

    // 计时器控制
    els.timerPauseBtn.addEventListener('click', togglePauseTimer);
    els.timerStopBtn.addEventListener('click', () => stopTimer(false));

    // Esc 关闭弹窗
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (!els.categoryModal.hidden) closeCategoryModal();
        else if (!els.editorModal.hidden) closeEditorModal();
        else if (!els.basketModal.hidden) closeBasketModal();
        else if (!els.menuModal.hidden) closeMenuModal();
        else if (!els.detailModal.hidden) closeRecipeDetail();
      }
    });
  }

  let appInitialized = false;
  function init() {
    if (appInitialized) return;
    appInitialized = true;
    loadStorage();
    bindEvents();
    renderAll();
  }

  window.__SHIGUANG_START_APP__ = init;
  if (
    window.__SHIGUANG_OFFLINE_DIRECT__ === true ||
    (!window.ENCRYPTED_RECIPES_PAYLOAD && Array.isArray(window.INITIAL_RECIPES))
  ) {
    init();
  }
})();
