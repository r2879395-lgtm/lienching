const statusNode = document.querySelector('[data-status]');
const tableBody = document.querySelector('[data-table-body]');
const refreshButton = document.querySelector('[data-refresh]');
const tokenInput = document.querySelector('[data-token]');

function getLang() {
  return document.body.getAttribute('data-lang') === 'en' ? 'en' : 'zh';
}

function t(key, vars = {}) {
  const lang = getLang();
  const dict = window.translations?.[lang] || window.translations?.zh || {};
  let str = dict[key] || '';
  Object.keys(vars).forEach((k) => {
    str = str.replace(new RegExp(`\\{${k}\\}`, 'g'), vars[k]);
  });
  return str;
}

function tokenHeaders() {
  const token = tokenInput?.value.trim();
  return token ? { 'Content-Type': 'application/json', 'x-admin-token': token } : { 'Content-Type': 'application/json' };
}

function statusLabel(status) {
  const lang = getLang();
  if (status === 'low') return translations[lang].adminStatusLow;
  if (status === 'out') return translations[lang].adminStatusOut;
  return translations[lang].adminStatusIn;
}

function rowTemplate(product) {
  const lang = getLang();
  const saveText = translations[lang].adminSave || 'Save';
  return `
    <tr data-row="${product.id}">
      <td>
        <strong>${product.nameZh}</strong>
        <div>${product.nameEn}</div>
      </td>
      <td>${product.categoryZh}</td>
      <td><input type="number" min="0" step="1" data-stock value="${product.stock}" /></td>
      <td><input type="number" min="0" step="1" data-reorder value="${product.reorderPoint}" /></td>
      <td><input type="number" min="0" step="1" data-target value="${product.targetStock}" /></td>
      <td><span class="inventory-badge status-${product.status}">${statusLabel(product.status)}</span></td>
      <td><button class="button button-primary compact" type="button" data-save>${saveText}</button></td>
    </tr>
  `;
}

async function loadInventory() {
  statusNode.textContent = t('adminLoading');

  try {
    const response = await fetch('/api/inventory', { cache: 'no-store' });
    const items = await response.json();
    tableBody.innerHTML = items.map(rowTemplate).join('');
    statusNode.textContent = t('adminLoaded', { n: items.length }) || `已載入 ${items.length} 項商品。`;

    tableBody.querySelectorAll('[data-save]').forEach((button) => {
      button.addEventListener('click', () => saveRow(button.closest('tr')));
    });
  } catch (error) {
    console.error(error);
    statusNode.textContent = t('adminLoadFailed');
  }
}

async function saveRow(row) {
  if (!row) {
    return;
  }

  const id = row.getAttribute('data-row');
  const stock = Number(row.querySelector('[data-stock]').value);
  const reorderPoint = Number(row.querySelector('[data-reorder]').value);
  const targetStock = Number(row.querySelector('[data-target]').value);

  statusNode.textContent = `儲存 ${id}…`;

  try {
    const response = await fetch(`/api/inventory/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: tokenHeaders(),
      body: JSON.stringify({ stock, reorderPoint, targetStock }),
    });

    const payload = await response.json();
    if (!response.ok) {
      throw new Error(payload.error || 'Save failed');
    }

    row.querySelector('.inventory-badge').className = `inventory-badge status-${payload.status}`;
    row.querySelector('.inventory-badge').textContent = statusLabel(payload.status);
    row.querySelector('[data-stock]').value = payload.stock;
    row.querySelector('[data-reorder]').value = payload.reorderPoint;
    row.querySelector('[data-target]').value = payload.targetStock;
    statusNode.textContent = t('adminUpdated', { name: payload.nameZh }) || `已更新 ${payload.nameZh}。`;
  } catch (error) {
    console.error(error);
    statusNode.textContent = t('adminSaveFailed');
  }
}

refreshButton?.addEventListener('click', loadInventory);
loadInventory();

// set token placeholder and update on language change
function applyAdminLocale() {
  const lang = getLang();
  if (tokenInput) tokenInput.placeholder = translations[lang].adminTokenPlaceholder || '';
  if (refreshButton) refreshButton.textContent = translations[lang].adminRefresh || refreshButton.textContent;
}

document.addEventListener('languagechange', () => {
  applyAdminLocale();
  loadInventory();
});

applyAdminLocale();
