/**
 * CardioArab — Supabase Client
 * supabase.js — v1.0
 * أضفه في كل صفحة: <script src="supabase.js"></script>
 */

const SUPABASE_URL = 'https://ikisgwnsxadiujueeava.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImlraXNnd25zeGFkaXVqdWVlYXZhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODI2NzU5ODYsImV4cCI6MjA5ODI1MTk4Nn0.Ar45kQJPOgJ9ITqGVv9XeSxpGgyx53s6CTmFCNDBa-g';

// ─── Supabase REST API Helper ────────────────────────────────────────────────
const db = {

  // headers مشتركة
  _headers() {
    return {
      'Content-Type': 'application/json',
      'apikey': SUPABASE_KEY,
      'Authorization': 'Bearer ' + SUPABASE_KEY
    };
  },

  // SELECT
  async select(table, query = '') {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}${query}`, {
      headers: { ...this._headers(), 'Prefer': 'return=representation' }
    });
    if (!res.ok) throw await res.json();
    return res.json();
  },

  // INSERT
  async insert(table, data) {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}`, {
      method: 'POST',
      headers: { ...this._headers(), 'Prefer': 'return=representation' },
      body: JSON.stringify(data)
    });
    if (!res.ok) throw await res.json();
    return res.json();
  },

  // UPDATE
  async update(table, query, data) {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}${query}`, {
      method: 'PATCH',
      headers: { ...this._headers(), 'Prefer': 'return=representation' },
      body: JSON.stringify(data)
    });
    if (!res.ok) throw await res.json();
    return res.json();
  },

  // DELETE
  async delete(table, query) {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}${query}`, {
      method: 'DELETE',
      headers: this._headers()
    });
    if (!res.ok) throw await res.json();
    return true;
  }
};

// ─── فتح مجاني مؤقت لكل الأقسام ─────────────────────────────────────────────
// ينتهي تلقائياً عند منتصف ليل 31 كانون الثاني 2027 بتوقيت دمشق
const FREE_UNTIL = new Date('2027-02-01T00:00:00+03:00');
const isFreePeriod = () => Date.now() < FREE_UNTIL.getTime();

// ─── Session Helper ──────────────────────────────────────────────────────────
const session = {
  get() {
    try { return JSON.parse(localStorage.getItem('currentUser')); }
    catch { return null; }
  },
  set(user) {
    localStorage.setItem('currentUser', JSON.stringify(user));
  },
  clear() {
    localStorage.removeItem('currentUser');
  },
  isLoggedIn() {
    const u = this.get();
    return !!u && !u.guest;
  },
  isAdmin() {
    return this.get()?.is_admin === true;
  },
  // فحص انتهاء الاشتراك
  async isSubscribed() {
    if (isFreePeriod()) return true;
    const user = this.get();
    if (!user || user.guest) return false;
    if (user.is_admin) return true;
    try {
      const subs = await db.select('subscriptions', `?user_id=eq.${user.id}&active=eq.true`);
      if (!subs.length) return false;
      const sub = subs[0];
      if (sub.end_date && new Date() > new Date(sub.end_date)) {
        // انتهى الاشتراك — حدّث قاعدة البيانات
        await db.update('subscriptions', `?id=eq.${sub.id}`, { active: false });
        return false;
      }
      return true;
    } catch { return false; }
  }
};

// ─── الزائر أثناء الفترة المجانية ───────────────────────────────────────────
// صفحات المحتوى تشترط وجود currentUser، فنضع "زائراً" مؤقتاً ونحذفه بعد انتهاء المدة
(function () {
  try {
    const u = session.get();
    if (isFreePeriod() && !u) session.set({ guest: true, is_admin: false });
    else if (!isFreePeriod() && u && u.guest) session.clear();
  } catch (e) {}
})();

// ─── شريط الإعلان في الصفحة الرئيسية ────────────────────────────────────────
document.addEventListener('DOMContentLoaded', function () {
  if (!isFreePeriod() || !/(^\/|\/index\.html)$/.test(location.pathname)) return;
  const bar = document.createElement('div');
  bar.dir = 'rtl';
  bar.textContent = '🎁 بمناسبة العام الجديد: جميع أقسام CardioArab مفتوحة مجاناً حتى 31 كانون الثاني 2027';
  bar.style.cssText = 'background:#7c3aed;color:#fff;text-align:center;padding:10px 56px;font-weight:700;';
  document.body.prepend(bar);
});

// ─── Device Helper (لتقييد الحساب بجهاز واحد) ──────────────────────────────
const device = {
  // معرف ثابت لهذا الجهاز/المتصفح، يُنشأ مرة واحدة ويُحفظ محلياً
  getId() {
    let id = localStorage.getItem('deviceId');
    if (!id) {
      id = (crypto.randomUUID ? crypto.randomUUID() : ('dev-' + Date.now() + '-' + Math.random().toString(36).slice(2)));
      localStorage.setItem('deviceId', id);
    }
    return id;
  }
};

// ─── Log Helper ──────────────────────────────────────────────────────────────
async function addLog(message, email = '') {
  try {
    await db.insert('activity_log', { message, email });
  } catch (e) {
    console.warn('Log error:', e);
  }
}
