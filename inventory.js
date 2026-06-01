const inventoryGrid = document.querySelector('[data-inventory-grid]');
const inventorySummary = document.querySelector('[data-inventory-summary]');

const statusCopy = {
  zh: {
    in: '有貨',
    low: '低庫存',
    out: '缺貨',
    count: '項商品',
    stock: '現有庫存',
    reorder: '建議補貨',
    updated: '最後更新',
    loading: '正在讀取庫存…',
    empty: '目前沒有庫存資料。',
  },
  en: {
    in: 'In stock',
    low: 'Low stock',
    out: 'Out of stock',
    count: 'products',
    stock: 'Current stock',
    reorder: 'Suggested restock',
    updated: 'Last updated',
    loading: 'Loading inventory…',
    empty: 'No inventory data yet.',
  },
};

function getLanguage() {
  return document.body.getAttribute('data-lang') === 'en' ? 'en' : 'zh';
}

function formatDate(value, lang) {
  if (!value) {
    return lang === 'zh' ? '尚未更新' : 'Not updated yet';
  }

  return new Intl.DateTimeFormat(lang === 'zh' ? 'zh-TW' : 'en', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value));
}

function renderInventory(items = []) {
  if (!inventoryGrid || !inventorySummary) {
    return;
  }

  const lang = getLanguage();
  const copy = statusCopy[lang];

  if (!items.length) {
    inventorySummary.textContent = copy.empty;
    inventoryGrid.innerHTML = '';
    return;
  }

  const counts = items.reduce(
    (accumulator, product) => {
      accumulator.total += 1;
      accumulator.stock += Number(product.stock) || 0;
      accumulator.low += product.status === 'low' ? 1 : 0;
      accumulator.out += product.status === 'out' ? 1 : 0;
      return accumulator;
    },
    { total: 0, stock: 0, low: 0, out: 0 },
  );

  inventorySummary.textContent = lang === 'zh'
    ? `共 ${counts.total} 項商品，${counts.low} 項低庫存，${counts.out} 項缺貨。`
    : `${counts.total} ${copy.count}, ${counts.low} low, ${counts.out} out.`;

  inventoryGrid.innerHTML = items
    .map((product) => {
      const name = lang === 'zh' ? product.nameZh : product.nameEn;
      const category = lang === 'zh' ? product.categoryZh : product.categoryEn;
      const unit = lang === 'zh' ? product.unitZh : product.unitEn;
      const note = lang === 'zh' ? product.noteZh : product.noteEn;
      const status = copy[product.status] || copy.in;
      const updated = formatDate(product.lastUpdated, lang);

      return `
        <article class="inventory-card status-${product.status}">
          <div class="inventory-card-top">
            <div>
              <p class="inventory-category">${category}</p>
              <h3>${name}</h3>
            </div>
            <span class="inventory-badge status-${product.status}">${status}</span>
          </div>
          <div class="inventory-metrics">
            <div>
              <span>${copy.stock}</span>
              <strong>${product.stock} ${unit}</strong>
            </div>
            <div>
              <span>${copy.reorder}</span>
              <strong>${product.suggestedReorder} ${unit}</strong>
            </div>
          </div>
          <p class="inventory-note">${note}</p>
          <p class="inventory-updated">${copy.updated}: ${updated}</p>
        </article>
      `;
    })
    .join('');
}

async function loadInventory() {
  if (!inventoryGrid || !inventorySummary) {
    return;
  }

  const lang = getLanguage();
  inventorySummary.textContent = statusCopy[lang].loading;

  try {
    const response = await fetch('/api/inventory', { cache: 'no-store' });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const items = await response.json();
    renderInventory(items);
  } catch (error) {
    inventorySummary.textContent = lang === 'zh'
      ? '庫存資料載入失敗，請稍後再試。'
      : 'Failed to load inventory data. Please try again later.';
    inventoryGrid.innerHTML = '';
    console.error(error);
  }
}

document.addEventListener('languagechange', loadInventory);
loadInventory();
