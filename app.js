const envArea = document.getElementById('envArea');
const btnTest = document.getElementById('btnTest');
const btnCheck = document.getElementById('btnCheck');
const btnSformirovat = document.getElementById('btnSformirovat');
const btnCopy = document.getElementById('btnCopy');
const btnDownload = document.getElementById('btnDownload');
const filterSelect = document.getElementById('filter');
const tableBody = document.getElementById('table');
const envExample = document.getElementById('envExample');
const allRows = document.getElementById('allRows');
const validRows = document.getElementById('validRows');
const wrongRows = document.getElementById('wrongRows');
const syntaxErrors = document.getElementById('syntaxErrors');

let lastResults = [];
let generatedExample = '';

const LINE_RE = /^\s*(?<key>[^=\s][^=]*?)\s*=\s*(?<value>.*?)\s*$/;
const KEY_RE = /^[A-Z][A-Z0-9_]*$/;
const PORT_RE = /^\d+$/;
const URL_RE = /^https?:\/\/(?:[a-z0-9-]+\.)+[a-z]{2,}(?::\d{1,5})?(?:\/[^\s]*)?$/i;
const URL_LOCALHOST_RE = /^https?:\/\/localhost(?::\d{1,5})?(?:\/[^\s]*)?$/i;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;
const SECRET_RE = /^(?=.{10,}$)(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?!.*\s).*$/;

btnTest.addEventListener('click', ()=>{
    envArea.textContent = `# Основные настройки сервера
NODE_ENV=production
PORT=3000
appName=MyService
BACKUP_PORT=70000

# Сеть и контакты
API_URL=https://api.myapp.ru
WRONG_URL=ftp://files.local
ADMIN_EMAIL=dev@company.ru
SUPPORT_EMAIL=broken-mail@site

# Секреты и ключи
JWT_SECRET=Str0ng!Pass99
DB_PASSWORD=qwerty
STRIPE_API_KEY="Sk_Live_987654321"
NODE_ENV=staging
BROKEN LINE WITHOUT EQUALS`
})

function parseEnv(text) {
  const lines = text.split(/\r?\n/);
  const results = [];
  const seenKeys = new Map();

  lines.forEach((rawLine, index) => {
    const lineNumber = index + 1;
    const trimmed = rawLine.trim();

    if (trimmed === '' || trimmed.startsWith('#')) return;

    const match = rawLine.match(LINE_RE);

    if (!match || !match.groups || match.groups.key === undefined) {
      results.push({
        line: lineNumber,
        key: '—',
        value: rawLine.trim(),
        status: 'syntax',
        errors: ['Синтаксическая ошибка: строка не соответствует формату КЛЮЧ=ЗНАЧЕНИЕ'],
      });
      return;
    }

    const rawKey = match.groups.key.trim();
    const rawValue = match.groups.value.trim();
    const value = rawValue.replace(/^["']|["']$/g, '');

    const errors = [];

    if (seenKeys.has(rawKey)) {
      errors.push(`Дубликат ключа (впервые объявлен в строке ${seenKeys.get(rawKey)})`);
    } else {
      seenKeys.set(rawKey, lineNumber);
    }

    if (!KEY_RE.test(rawKey)) {
      errors.push('Неверный формат ключа: ожидается UPPER_SNAKE_CASE (A-Z, 0-9, _)');
    }

    if (value === '') {
      errors.push('Пустое значение');
    }

    if (/PORT$/.test(rawKey) && value !== '') {
      if (!PORT_RE.test(value)) {
        errors.push('Порт должен состоять только из цифр');
      } else {
        const port = Number(value);
        if (port < 1 || port > 65535) {
          errors.push(`Порт ${value} вне диапазона 1–65535`);
        }
      }
    }

    if (/URL$/.test(rawKey) && value !== '') {
      if (!URL_RE.test(value) && !URL_LOCALHOST_RE.test(value)) {
        errors.push('URL должен начинаться с http:// или https:// и содержать корректный домен');
      }
    }

    if (/EMAIL/.test(rawKey) && value !== '') {
      if (!EMAIL_RE.test(value)) {
        errors.push('Некорректный формат email');
      }
    }

    if (/(SECRET|PASSWORD|TOKEN|KEY)$/.test(rawKey) && value !== '') {
      if (!SECRET_RE.test(value)) {
        errors.push('Слабый секрет: нужно ≥10 символов, строчная и заглавная латинские буквы, цифра, без пробелов');
      }
    }

    results.push({
      line: lineNumber,
      key: rawKey,
      value,
      status: errors.length ? 'error' : 'valid',
      errors,
    });
  });

  return results;
}

function renderStats(results) {
  const total = results.length;
  const syntax = results.filter((r) => r.status === 'syntax').length;
  const invalid = results.filter((r) => r.status === 'error').length;
  const valid = results.filter((r) => r.status === 'valid').length;

  allRows.textContent = String(total);
  validRows.textContent = String(valid);
  wrongRows.textContent = String(invalid);
  syntaxErrors.textContent = String(syntax);
}

function renderTable() {
  const filter = filterSelect.value;
  const rows = lastResults.filter((r) => filter === 'all' || r.status !== 'valid');

  tableBody.textContent = '';

  rows.forEach((r) => {
    const tr = document.createElement('tr');

    const tdLine = document.createElement('td');
    tdLine.textContent = String(r.line);

    const tdKey = document.createElement('td');
    tdKey.textContent = r.key;

    const tdValue = document.createElement('td');
    tdValue.textContent = r.value;

    const tdStatus = document.createElement('td');
    if (r.status === 'valid') {
      tdStatus.textContent = 'Валидно';
    } else if (r.status === 'syntax') {
      tdStatus.textContent = r.errors[0] || 'Синтаксическая ошибка';
    } else {
      const ul = document.createElement('ul');
      r.errors.forEach((msg) => {
        const li = document.createElement('li');
        li.textContent = msg;
        ul.appendChild(li);
      });
      tdStatus.appendChild(ul);
    }

    tr.append(tdLine, tdKey, tdValue, tdStatus);
    tableBody.appendChild(tr);
  });
}


function generateExample(text) {
  return text
    .replace(/^(\s*[A-Z][A-Z0-9_]*(?:SECRET|PASSWORD|TOKEN|KEY)\s*=).*$/gm, '$1CHANGE_ME')
    .replace(/^(\s*[A-Z][A-Z0-9_]*EMAIL[A-Z0-9_]*\s*=).*$/gm, '$1admin@example.com');
}

btnCheck.addEventListener('click', () => {
  lastResults = parseEnv(envArea.value);
  renderStats(lastResults);
  renderTable();
});

filterSelect.addEventListener('change', renderTable);

btnSformirovat.addEventListener('click', () => {
  generatedExample = generateExample(envArea.value);
  envExample.textContent = generatedExample;
});

btnCopy.addEventListener('click', async () => {
  if (!generatedExample) {
    envExample.textContent = 'Сначала сформируйте .env.example';
    return;
  }
  try {
    await navigator.clipboard.writeText(generatedExample);
    envExample.textContent = 'Скопировано в буфер обмена';
    setTimeout(() => { envExample.textContent = generatedExample; }, 1500);
  } catch (e) {
    envExample.textContent = 'Не удалось скопировать: ' + e.message;
    setTimeout(() => { envExample.textContent = generatedExample; }, 2000);
  }
});

btnDownload.addEventListener('click', () => {
  if (!generatedExample) {
    envExample.textContent = 'Сначала сформируйте .env.example';
    return;
  }
  const blob = new Blob([generatedExample], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = '.env.example';
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
});