(() => {
  const STORAGE_RECIPES_KEY = 'shiguang_recipes_v4';
  const STORAGE_CATEGORIES_KEY = 'shiguang_categories_v4';
  const STORAGE_FAVS_KEY = 'shiguang_favorites_v4';

  const FALLBACK_DEFAULT_IMAGE = 'assets/images/basque-cake.svg';

  const state = {
    categories: [],
    recipes: [],
    favorites: new Set(),
    category: 'all',
    viewMode: 'grouped', // 'grouped' | 'grid'
    search: '',
    onlyFavorites: false,
    quickFilters: new Set(),
    sortBy: 'default',
    activeRecipeId: null,
    currentServings: 2,
    checkedIngredients: new Set(),
    pendingImageDataUrl: '',
    selectedEmoji: '🥟',
  };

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
    favoritesToggleBtn: document.getElementById('favoritesToggleBtn'),
    favoritesCount: document.getElementById('favoritesCount'),
    openAddModalBtn: document.getElementById('openAddModalBtn'),
    exportJsonBtn: document.getElementById('exportJsonBtn'),
    footerExportBtn: document.getElementById('footerExportBtn'),
    resetSampleBtn: document.getElementById('resetSampleBtn'),
    heroCard: document.getElementById('heroCard'),
    categoryTabs: document.getElementById('categoryTabs'),
    openCategoryModalBtn: document.getElementById('openCategoryModalBtn'),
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
    detailContent: document.getElementById('detailContent'),
    closeDetailBtn: document.getElementById('closeDetailBtn'),
    editorModal: document.getElementById('editorModal'),
    editorModalTitle: document.getElementById('editorModalTitle'),
    closeEditorBtn: document.getElementById('closeEditorBtn'),
    cancelEditorBtn: document.getElementById('cancelEditorBtn'),
    recipeForm: document.getElementById('recipeForm'),
    editRecipeId: document.getElementById('editRecipeId'),
    recipeTitle: document.getElementById('recipeTitle'),
    recipeSubtitle: document.getElementById('recipeSubtitle'),
    recipeCategory: document.getElementById('recipeCategory'),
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
    }, 2600);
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

  function loadStorage() {
    try {
      const savedCats = localStorage.getItem(STORAGE_CATEGORIES_KEY);
      if (savedCats) {
        const parsedCats = JSON.parse(savedCats);
        if (Array.isArray(parsedCats) && parsedCats.length > 0) {
          state.categories = parsedCats;
        } else {
          state.categories = structuredClone(window.RECIPE_CATEGORIES || []);
        }
      } else {
        state.categories = structuredClone(window.RECIPE_CATEGORIES || []);
      }
    } catch {
      state.categories = structuredClone(window.RECIPE_CATEGORIES || []);
    }

    try {
      const savedRecipes = localStorage.getItem(STORAGE_RECIPES_KEY);
      if (savedRecipes) {
        const parsed = JSON.parse(savedRecipes);
        if (Array.isArray(parsed) && parsed.length > 0) {
          state.recipes = parsed;
        } else {
          state.recipes = structuredClone(window.INITIAL_RECIPES || []);
        }
      } else {
        state.recipes = structuredClone(window.INITIAL_RECIPES || []);
      }
    } catch {
      state.recipes = structuredClone(window.INITIAL_RECIPES || []);
    }

    try {
      const savedFavs = localStorage.getItem(STORAGE_FAVS_KEY);
      if (savedFavs) {
        const arr = JSON.parse(savedFavs);
        if (Array.isArray(arr)) {
          state.favorites = new Set(arr);
        }
      }
    } catch {
      state.favorites = new Set();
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
    } catch {
      // ignore
    }
  }

  function saveFavorites() {
    try {
      localStorage.setItem(STORAGE_FAVS_KEY, JSON.stringify([...state.favorites]));
    } catch {
      // ignore
    }
  }

  // ==================== 渲染逻辑 ====================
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

  function renderHero() {
    const featured = state.recipes.find((r) => r.featured) || state.recipes[0];
    if (!featured) {
      els.heroCard.hidden = true;
      return;
    }
    els.heroCard.hidden = false;
    const isFav = state.favorites.has(featured.id);
    const cat = getCategoryObj(featured.category);
    const timers = (featured.timers && featured.timers.length)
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

      if (state.quickFilters.has('custom') && recipe.isImported) {
        return false;
      }

      if (keyword) {
        const cat = getCategoryObj(recipe.category);
        const haystack = [
          recipe.title,
          recipe.subtitle,
          recipe.rawContent,
          recipe.sourceFile,
          recipe.priceTag,
          cat.label,
          cat.description,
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
    const cat = getCategoryObj(recipe.category);
    const coverSrc = recipe.image || getCategoryDefaultImage(recipe.category);

    // 预览标签：优先展示食材关键词或标签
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
            <span class="card-open-hint">看完整原文 →</span>
          </div>
        </div>
      </article>
    `;
  }

  function renderCatalog() {
    const filtered = getFilteredRecipes();
    els.resultCount.textContent = `共 ${filtered.length} 道美食`;
    els.favoritesCount.textContent = String(state.favorites.size);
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
        state.quickFilters.size === 0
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
        els.emptyDesc.textContent = '试试更换关键词、重置筛选条件，或者直接录入一道新菜谱吧。';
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
    renderHero();
    renderCatalog();
  }

  // ==================== 菜谱详情弹窗 ====================
  function openRecipeDetail(recipeId) {
    const recipe = state.recipes.find((r) => r.id === recipeId);
    if (!recipe) return;

    state.activeRecipeId = recipe.id;
    state.currentServings = Number(recipe.servings) || 1;
    state.checkedIngredients = new Set();

    renderDetailContent();
    els.detailModal.hidden = false;
    document.body.style.overflow = 'hidden';
  }

  function closeRecipeDetail() {
    els.detailModal.hidden = true;
    state.activeRecipeId = null;
    if (els.editorModal.hidden && els.categoryModal.hidden) {
      document.body.style.overflow = '';
    }
  }

  function renderDetailContent() {
    const recipe = state.recipes.find((r) => r.id === state.activeRecipeId);
    if (!recipe) return;

    const isFav = state.favorites.has(recipe.id);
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

    let mainBodyHtml = '';

    if (hasRawContent) {
      const timersBarHtml =
        timers.length > 0
          ? `
            <div class="quick-timers-bar">
              <span class="quick-timers-label">快捷倒计时（自动识别原文时长）：</span>
              ${timers
                .map(
                  (mins) =>
                    `<button type="button" class="step-timer-btn" data-start-timer="${mins}" data-timer-label="${escapeHtml(recipe.title)} · ${mins}分钟">⏱ ${mins} 分钟</button>`
                )
                .join('')}
            </div>
          `
          : '';

      mainBodyHtml += `
        <section class="raw-note-section" aria-label="完整原文笔记">
          <div class="raw-note-header">
            <h3 class="detail-section-title">完整配方与做法原文</h3>
            <span class="raw-note-badge">✓ 完整保留原文 · 一字未删</span>
          </div>
          ${timersBarHtml}
          <div class="raw-note-box">${escapeHtml(recipe.rawContent)}</div>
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
            <button type="button" class="btn btn-outline" data-detail-fav="${escapeHtml(recipe.id)}">
              ${isFav ? '已收藏 ★' : '收藏'}
            </button>
            <button type="button" class="btn btn-outline" data-copy-recipe="${escapeHtml(recipe.id)}">
              复制全文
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
            <span class="metric-label">关键关键词</span>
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
  }

  function copyRecipeAsText(recipeId) {
    const recipe = state.recipes.find((r) => r.id === recipeId);
    if (!recipe) return;

    let text = '';
    if (recipe.rawContent && recipe.rawContent.trim()) {
      text = recipe.rawContent;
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
        .then(() => showToast('完整配方原文已复制到剪贴板'))
        .catch(() => showToast('复制失败，请检查浏览器权限'));
    } else {
      showToast('当前环境不支持一键复制');
    }
  }

  // ==================== 添加 / 编辑菜谱弹窗 ====================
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
        : '未上传时将使用分类默认封面插画';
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
      els.uploadHint.textContent = '未上传时将使用分类默认封面插画';
    }

    els.editorModal.hidden = false;
    document.body.style.overflow = 'hidden';
    setTimeout(() => els.recipeTitle.focus(), 40);
  }

  function closeEditorModal() {
    els.editorModal.hidden = true;
    if (els.detailModal.hidden && els.categoryModal.hidden) {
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
    if (els.detailModal.hidden && els.editorModal.hidden) {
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
          return {
            name: parts[0],
            amount: '',
            unit: parts.slice(1).join(' '),
            note,
          };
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

  function handleImageUpload(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const maxWidth = 800;
        const scale = Math.min(1, maxWidth / img.width);
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        state.pendingImageDataUrl = canvas.toDataURL('image/jpeg', 0.82);
        els.uploadHint.textContent = `已选择图片：${file.name}`;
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
      priceTag: existing ? existing.priceTag : '',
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
      if (idx !== -1) {
        state.recipes[idx] = payload;
      }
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

  // ==================== 倒计时器 ====================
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
    if (!silent) {
      showToast('已结束倒计时');
    }
  }

  // ==================== 收藏、随机与导出 ====================
  function toggleFavorite(recipeId) {
    if (state.favorites.has(recipeId)) {
      state.favorites.delete(recipeId);
      showToast('已从收藏夹移除');
    } else {
      state.favorites.add(recipeId);
      showToast('已加入收藏夹 ★');
    }
    saveFavorites();
    renderHero();
    renderCatalog();
    if (state.activeRecipeId === recipeId) {
      renderDetailContent();
    }
  }

  function exportRecipesJson() {
    const exportBundle = {
      exportedAt: new Date().toISOString(),
      categories: state.categories,
      recipes: state.recipes,
    };
    const blob = new Blob([JSON.stringify(exportBundle, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `shiguang-recipes-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast('已导出全部分类与 66 道菜谱 JSON 数据');
  }

  function resetAllFilters() {
    state.category = 'all';
    state.search = '';
    state.onlyFavorites = false;
    state.quickFilters.clear();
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

    els.resetSampleBtn.addEventListener('click', () => {
      if (!window.confirm('确定恢复到初始导入的 50 份笔记（66 道美食）吗？您在网页里手动修改的内容会被重置。')) {
        return;
      }
      state.categories = structuredClone(window.RECIPE_CATEGORIES || []);
      state.recipes = structuredClone(window.INITIAL_RECIPES || []);
      state.favorites.clear();
      saveCategories();
      saveRecipes();
      saveFavorites();
      resetAllFilters();
      showToast('已恢复初始导入的 66 道完整美食配方');
    });

    // Hero 与菜谱目录事件委托
    [els.heroCard, els.recipeCatalog].forEach((container) => {
      container.addEventListener('click', (e) => {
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

    // 详情弹窗内交互
    els.detailContent.addEventListener('click', (e) => {
      const servingsBtn = e.target.closest('[data-servings-delta]');
      if (servingsBtn) {
        const delta = Number(servingsBtn.dataset.servingsDelta);
        state.currentServings = Math.max(1, Math.min(20, state.currentServings + delta));
        renderDetailContent();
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
        saveRecipes();
        saveFavorites();
        closeRecipeDetail();
        renderAll();
        showToast('菜谱已删除');
      }
    });

    els.detailContent.addEventListener('change', (e) => {
      const checkbox = e.target.closest('input[type="checkbox"][data-ing-index]');
      if (!checkbox) return;
      const idx = Number(checkbox.dataset.ingIndex);
      if (checkbox.checked) {
        state.checkedIngredients.add(idx);
      } else {
        state.checkedIngredients.delete(idx);
      }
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
      handleImageUpload(e.target.files[0]);
    });
    els.recipeForm.addEventListener('submit', handleSaveRecipe);

    // 计时器控制
    els.timerPauseBtn.addEventListener('click', togglePauseTimer);
    els.timerStopBtn.addEventListener('click', () => stopTimer(false));

    // Esc 关闭弹窗
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (!els.categoryModal.hidden) {
          closeCategoryModal();
        } else if (!els.editorModal.hidden) {
          closeEditorModal();
        } else if (!els.detailModal.hidden) {
          closeRecipeDetail();
        }
      }
    });
  }

  function init() {
    loadStorage();
    bindEvents();
    renderAll();
  }

  init();
})();
