// netlify/functions/_lib/honeypot.cjs
// Единая проверка скрытого поля-ловушки для ботов во всех формах (заказ, контакты, newsletter).

const HONEYPOT_FIELD = 'company_fax';

/**
 * Возвращает true, если honeypot-поле `company_fax` заполнено ботом.
 * Старое поле `website` полностью игнорируется (ложные срабатывания автозаполнения браузера).
 * - Не-объекты, отсутствие поля, undefined/null/''/false/0 → false.
 * - Строка → value.trim() !== ''.
 * - Любое другое truthy не-строковое значение (число, объект, массив, true) → true (бот).
 */
function isHoneypotTripped(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return false;
  if (!Object.hasOwn(data, HONEYPOT_FIELD)) return false;
  const value = data[HONEYPOT_FIELD];
  if (typeof value === 'string') return value.trim() !== '';
  return Boolean(value);
}

module.exports = {
  HONEYPOT_FIELD,
  isHoneypotTripped,
};
