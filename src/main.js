import { createClient } from '@supabase/supabase-js';
import './style.css';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || '';
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

const supabase = SUPABASE_URL && SUPABASE_ANON_KEY
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
  : null;

const app = document.querySelector('#app');
let session = null;
let profile = null;
let activePage = 'home';

const money = n => `৳${Number(n || 0).toLocaleString('en-BD', { maximumFractionDigits: 2 })}`;

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[c]));

function notice(msg, bad = false) {
  const el = document.querySelector('#notice');
  if (el) {
    el.textContent = msg;
    el.className = `notice ${bad ? 'bad' : ''}`;
    el.hidden = false;
  }
}

function hideNotice() {
  const el = document.querySelector('#notice');
  if (el) el.hidden = true;
}

/* Home Page Notice Bar */
function noticeBar() {
  return `
    <style>
      .home-notice-bar {
        display: flex;
        align-items: center;
        gap: 9px;
        width: 100%;
        box-sizing: border-box;
        overflow: hidden;
        padding: 9px 12px;
        margin: 0 0 14px;
        background: #ecfdf5;
        color: #15803d;
        border: 1px solid #bbf7d0;
        border-radius: 7px;
      }

      .home-notice-label {
        flex-shrink: 0;
        font-size: 11px;
        font-weight: 800;
      }

      .home-notice-track {
        flex: 1;
        min-width: 0;
        overflow: hidden;
        white-space: nowrap;
      }

      .home-notice-text {
        display: inline-block;
        min-width: 100%;
        white-space: nowrap;
        font-size: 13px;
        font-weight: 600;
        animation: easyIncomeNoticeMove 18s linear infinite;
      }

      .home-notice-bar:hover .home-notice-text {
        animation-play-state: paused;
      }

      @keyframes easyIncomeNoticeMove {
        0% {
          transform: translateX(100%);
        }
        100% {
          transform: translateX(-100%);
        }
      }
    </style>

    <div id="homeNoticeBar" class="home-notice-bar" hidden>
      <strong class="home-notice-label">📢 NOTICE</strong>
      <div class="home-notice-track">
        <span id="homeNoticeText" class="home-notice-text"></span>
      </div>
    </div>
  `;
}

/* Database থেকে Home Notice লোড */
async function loadHomeNotice() {
  if (!supabase) return;

  const bar = document.querySelector('#homeNoticeBar');
  const text = document.querySelector('#homeNoticeText');

  if (!bar || !text) return;

  const { data, error } = await supabase
    .from('settings')
    .select('value')
    .eq('key', 'home_notice')
    .maybeSingle();

  if (error || !data?.value) {
    bar.hidden = true;
    return;
  }

  text.textContent = String(data.value);
  bar.hidden = false;
}

function shell(content) {
  app.innerHTML = `
    <header class="top">
      <div class="brand">🌱 EasyIncome</div>
      <a class="download" href="/app-release.apk" download>⬇ App Download</a>
    </header>
    <main>${content}</main>
    <div id="notice" class="notice" hidden></div>
  `;
}

function setupScreen() {
  shell(`
    <section class="hero">
      <div class="pill">সহজ • নিরাপদ • স্বচ্ছ</div>
      <h1>EasyIncome-এ স্বাগতম</h1>
      <p>আপনার অ্যাকাউন্টে প্রবেশ করুন অথবা নতুন অ্যাকাউন্ট তৈরি করুন।</p>
    </section>

    <section class="panel">
      <div class="tabs">
        <button class="tab selected" data-tab="login">Login</button>
        <button class="tab" data-tab="register">Create Account</button>
      </div>

      <form id="authForm">
        <label>Email</label>
        <input name="email" type="email" required placeholder="আপনার ইমেইল">

        <label>Password</label>
        <input name="password" type="password" minlength="6" required placeholder="কমপক্ষে ৬ অক্ষর">

        <div id="extraFields" hidden>
          <label>নাম</label>
          <input name="full_name" placeholder="আপনার নাম">

          <label>Referral Code (ঐচ্ছিক)</label>
          <input name="referral_code" placeholder="Referral code">
        </div>

        <button class="primary" type="submit" id="authSubmit">Login</button>
      </form>

      <p class="muted small">পাসওয়ার্ড কারও সঙ্গে শেয়ার করবেন না।</p>
    </section>
  `);

  let mode = 'login';

  document.querySelectorAll('[data-tab]').forEach(b => {
    b.onclick = () => {
      mode = b.dataset.tab;

      document.querySelectorAll('[data-tab]').forEach(x => {
        x.classList.toggle('selected', x === b);
      });

      document.querySelector('#extraFields').hidden = mode !== 'register';
      document.querySelector('#authSubmit').textContent =
        mode === 'register' ? 'Create Account' : 'Login';
    };
  });

  document.querySelector('#authForm').onsubmit = async e => {
    e.preventDefault();
    hideNotice();

    if (!supabase) {
      return notice('Supabase URL ও Key সেট করুন।', true);
    }

    const fd = new FormData(e.target);
    const email = fd.get('email').trim();
    const password = fd.get('password');

    try {
      if (mode === 'register') {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: {
              full_name: fd.get('full_name'),
              referral_code: fd.get('referral_code')
            }
          }
        });

        if (error) throw error;
        notice('অ্যাকাউন্ট তৈরি হয়েছে। এখন Login করুন।');
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password
        });

        if (error) throw error;
        await boot();
      }
    } catch (err) {
      notice(err.message || 'কাজটি সম্পন্ন হয়নি।', true);
    }
  };
}

async function loadProfile() {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', session.user.id)
    .single();

  if (error) throw error;
  profile = data;
}

function nav() {
  const items = [
    ['home', '⌂', 'Home'],
    ['deposit', '↓', 'Deposit'],
    ['withdraw', '↑', 'Withdraw'],
    ['projects', '▦', 'Projects'],
    ['myprojects', '▣', 'My Projects'],
    ['referral', '♧', 'Referral']
  ];

  if (profile?.is_admin) items.push(['admin', '⚙', 'Admin']);

  return `
    <nav class="nav">
      ${items.map(([id, ic, title]) => `
        <button data-page="${id}" class="${activePage === id ? 'on' : ''}">
          <b>${ic}</b><span>${title}</span>
        </button>
      `).join('')}
    </nav>
  `;
}

function dashboard() {
  shell(`
    ${noticeBar()}

    <div class="welcome">
      <div>
        <span class="muted">স্বাগতম</span>
        <h2>${esc(profile.full_name || session.user.email)}</h2>
      </div>
      <button class="outline" id="logout">Logout</button>
    </div>

    <section class="balance">
      <span>মোট Main Balance</span>
      <strong>${money(profile.main_balance)}</strong>
      <div class="balance-row">
        <span>Bonus Balance</span>
        <b>${money(profile.bonus_balance)}</b>
      </div>
    </section>

    <div class="quick">
      ${[
        ['deposit', '↓', 'Deposit'],
        ['withdraw', '↑', 'Withdraw'],
        ['projects', '▦', 'Projects'],
        ['myprojects', '▣', 'My Projects'],
        ['referral', '♧', 'Referral']
      ].map(([id, ic, title]) => `
        <button data-page="${id}"><i>${ic}</i>${title}</button>
      `).join('')}
    </div>

    <section class="panel">
      <h3>সাম্প্রতিক লেনদেন</h3>
      <div id="recent" class="muted">লোড হচ্ছে…</div>
    </section>

    ${nav()}
  `);

  document.querySelector('#logout').onclick = async () => {
    await supabase.auth.signOut();
    session = null;
    profile = null;
    setupScreen();
  };

  wireNav();
  loadRecent();
  loadHomeNotice();
}

async function loadRecent() {
  const { data, error } = await supabase
    .from('transactions')
    .select('type,amount,status,created_at')
    .order('created_at', { ascending: false })
    .limit(5);

  const el = document.querySelector('#recent');
  if (!el) return;

  el.innerHTML = error
    ? 'লেনদেন দেখানো যাচ্ছে না।'
    : (data?.length
      ? data.map(x => `
          <div class="tx">
            <span>${esc(x.type)}
              <small>${new Date(x.created_at).toLocaleDateString('bn-BD')}</small>
            </span>
            <b>${money(x.amount)} <small>${esc(x.status)}</small></b>
          </div>
        `).join('')
      : 'এখনো কোনো লেনদেন নেই।');
}

function page(title, body) {
  shell(`
    <div class="pagehead">
      <button class="back" data-page="home">←</button>
      <h2>${title}</h2>
    </div>
    ${body}
    ${nav()}
  `);

  wireNav();
}

/* Deposit এবং Withdraw Form */
function formPage(type) {
  const isDep = type === 'deposit';

  page(
    isDep ? 'Deposit Request' : 'Withdraw Request',
    `
      <section class="panel">
        <p class="muted">
          ${isDep ? 'সর্বনিম্ন Deposit ৳২০০' : 'সর্বনিম্ন Withdraw ৳৫০০'}
        </p>

        ${isDep ? `
          <div class="paybox">
            <span>Admin-এর পেমেন্ট নম্বর</span>
            <b id="payNumber">লোড হচ্ছে…</b>
          </div>
        ` : ''}

        <form id="moneyForm">

          ${!isDep ? `
            <label>পেমেন্ট মাধ্যম</label>
            <select name="method" required>
              <option value="">পেমেন্ট মাধ্যম নির্বাচন করুন</option>
              <option value="bKash">বিকাশ</option>
              <option value="Nagad">নগদ</option>
            </select>
          ` : ''}

          <label>পরিমাণ (৳)</label>
          <input name="amount" type="number"
            min="${isDep ? 200 : 500}" step="1" required
            placeholder="টাকার পরিমাণ">

          ${isDep ? `
            <label>যে নম্বর থেকে পাঠিয়েছেন</label>
            <input name="sender_number" required placeholder="মোবাইল নম্বর">

            <label>Transaction ID</label>
            <input name="trx_id" required placeholder="TrxID">
          ` : `
            <label>আপনার টাকা গ্রহণের নম্বর</label>
            <input name="payout_number" required placeholder="বিকাশ/নগদ নম্বর">
          `}

          <button class="primary" type="submit">Request Submit</button>
        </form>

        <p class="muted small">অনুরোধ Admin যাচাই করার পর আপডেট হবে।</p>
      </section>
    `
  );

  if (isDep) {
    supabase.from('settings')
      .select('value')
      .eq('key', 'payment_number')
      .maybeSingle()
      .then(({ data }) => {
        const x = document.querySelector('#payNumber');
        if (x) x.textContent = data?.value || 'Admin এখনো নম্বর দেননি';
      });
  }

  document.querySelector('#moneyForm').onsubmit = async e => {
    e.preventDefault();

    const fd = new FormData(e.target);

    try {
      const payload = {
        p_type: type,
        p_amount: Number(fd.get('amount')),
        p_details: isDep
          ? {
              sender_number: fd.get('sender_number'),
              trx_id: fd.get('trx_id')
            }
          : {
              method: fd.get('method'),
              payout_number: fd.get('payout_number')
            }
      };

      const { error } = await supabase.rpc('create_money_request', payload);
      if (error) throw error;

      notice('অনুরোধ জমা হয়েছে। Admin যাচাই করবেন।');
      e.target.reset();
    } catch (err) {
      notice(err.message || 'অনুরোধ জমা হয়নি।', true);
    }
  };
}

async function projectsPage() {
  page('Projects', `
    <section class="panel">
      <p class="muted">Project কিনতে Main Balance ব্যবহার হবে। কেনার আগে Project-এর বিবরণ ভালোভাবে দেখুন।</p>
      <div id="projectList">লোড হচ্ছে…</div>
    </section>
  `);

  const { data, error } = await supabase
    .from('projects')
    .select('*')
    .eq('is_active', true)
    .order('created_at', { ascending: false });

  const el = document.querySelector('#projectList');
  if (!el) return;

  if (error) {
    el.textContent = 'Project লোড করা যায়নি: ' + error.message;
    return;
  }

  el.innerHTML = data?.length
    ? data.map(p => `
        <article class="project">
          <div>
            <h3>${esc(p.name)}</h3>
            <p>${esc(p.description || '')}</p>
            <b>Project Price: ${money(p.price)}</b>
            <p>দৈনিক Reward Amount: <b>${money(p.daily_reward)}</b></p>
            <p class="muted small">মেয়াদ: ৪৫ দিন</p>
            <p class="muted small">Reward Amount তথ্য হিসেবে দেখানো হচ্ছে; এটি নিশ্চিত বা স্বয়ংক্রিয় পেমেন্ট নয়। Claim Admin-এর অনুমোদনসাপেক্ষ।</p>
            <button class="primary" data-buy="${esc(p.id)}">Buy Project</button>
          </div>
          ${p.image_url ? `<img src="${esc(p.image_url)}" alt="">` : ''}
        </article>
      `).join('')
    : 'এখনো কোনো Project নেই।';

  el.querySelectorAll('[data-buy]').forEach(btn => {
    btn.onclick = async () => {
      if (!confirm('এই Project Main Balance দিয়ে কিনতে চান?')) return;

      btn.disabled = true;

      try {
        const { error } = await supabase.rpc('buy_project', {
          p_project_id: btn.dataset.buy
        });

        if (error) throw error;

        await loadProfile();
        notice('Project কেনা সফল হয়েছে। My Projects-এ দেখুন।');
        await projectsPage();
      } catch (err) {
        notice(err.message || 'Project কেনা যায়নি।', true);
        btn.disabled = false;
      }
    };
  });
}

async function myProjectsPage() {
  page('My Projects', `
    <section class="panel">
      <h3>আপনার কেনা Project</h3>
      <div id="myProjectList">লোড হচ্ছে…</div>
    </section>
  `);

  const { data, error } = await supabase
    .from('user_projects')
    .select('*, projects(name, description, price)')
    .eq('user_id', session.user.id)
    .order('purchased_at', { ascending: false });

  const el = document.querySelector('#myProjectList');
  if (!el) return;

  if (error) {
    el.textContent = 'Project লোড হয়নি: ' + error.message;
    return;
  }

  if (!data?.length) {
    el.textContent = 'আপনি এখনো কোনো Project কেনেননি।';
    return;
  }

  el.innerHTML = data.map(up => {
    const expired = up.expires_at && new Date(up.expires_at) <= new Date();
    const active = up.status === 'active' && !expired;

    return `
      <article class="project">
        <div>
          <h3>${esc(up.projects?.name || 'Project')}</h3>
          <p>${esc(up.projects?.description || '')}</p>
          <p>কেনার মূল্য: <b>${money(up.purchase_price)}</b></p>
          <p>দৈনিক Reward Amount: <b>${money(up.daily_reward)}</b></p>
          <p class="muted small">এই Amount নিশ্চিত পেমেন্ট নয়; Claim Admin অনুমোদন করবেন।</p>
          <p class="muted small">
            কেনার তারিখ: ${up.purchased_at ? new Date(up.purchased_at).toLocaleDateString('bn-BD') : '—'}
          </p>
          <p class="muted small">
            শেষ হওয়ার তারিখ: ${up.expires_at ? new Date(up.expires_at).toLocaleDateString('bn-BD') : '—'}
          </p>
          <p><b>অবস্থা:</b> ${active ? 'Active' : 'মেয়াদ শেষ / Inactive'}</p>
          ${active
            ? `<button class="primary" data-claim="${esc(up.id)}">Claim Request</button>`
            : ''}
        </div>
      </article>
    `;
  }).join('');

  el.querySelectorAll('[data-claim]').forEach(btn => {
    btn.onclick = async () => {
      if (!confirm('এই Project-এর জন্য আজকের Claim Request জমা দেবেন?')) return;

      btn.disabled = true;

      try {
        const { error } = await supabase.rpc('request_project_claim', {
          p_user_project_id: btn.dataset.claim
        });

        if (error) throw error;

        notice('Claim Request জমা হয়েছে। Admin যাচাই করবেন।');
        await myProjectsPage();
      } catch (err) {
        notice(err.message || 'Claim Request জমা হয়নি।', true);
        btn.disabled = false;
      }
    };
  });

  const { data: claims, error: claimError } = await supabase
    .from('project_claim_requests')
    .select('id, requested_amount, approved_amount, status, created_at')
    .eq('user_id', session.user.id)
    .order('created_at', { ascending: false })
    .limit(20);

  const current = document.querySelector('#myProjectList');
  if (!current || claimError) return;

  current.insertAdjacentHTML('beforeend', `
    <section class="panel">
      <h3>Claim History</h3>
      ${claims?.length ? claims.map(c => `
        <div class="tx">
          <span>
            ${new Date(c.created_at).toLocaleDateString('bn-BD')}
            <small>${esc(c.status)}</small>
          </span>
          <b>${c.status === 'approved' ? money(c.approved_amount) : '—'}</b>
        </div>
      `).join('') : '<p class="muted">এখনো Claim Request নেই।</p>'}
      <p class="muted small">Admin অনুমোদন করলে Reward Main Balance-এ যোগ হবে।</p>
    </section>
  `);
}

/* Referral Page with Statistics */
async function referralPage() {
  page('Referral', `
    <style>
      .ref-stats {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 9px;
        margin: 15px 0;
      }

      .ref-stat {
        background: #ecfdf5;
        border: 1px solid #bbf7d0;
        border-radius: 10px;
        padding: 13px 7px;
        text-align: center;
        min-width: 0;
      }

      .ref-stat strong {
        display: block;
        color: #15803d;
        font-size: 23px;
        margin-bottom: 5px;
      }

      .ref-stat span {
        font-size: 11px;
        color: #166534;
        font-weight: 600;
      }

      @media (max-width: 360px) {
        .ref-stat { padding: 10px 4px; }
        .ref-stat strong { font-size: 19px; }
        .ref-stat span { font-size: 10px; }
      }
    </style>

    <section class="panel">
      <h3>আপনার Referral Statistics</h3>

      <div class="ref-stats">
        <div class="ref-stat">
          <strong id="totalReferrals">...</strong>
          <span>মোট রেফার</span>
        </div>

        <div class="ref-stat">
          <strong id="successfulReferrals">...</strong>
          <span>সফল রেফার</span>
        </div>

        <div class="ref-stat">
          <strong id="pendingReferrals">...</strong>
          <span>এখনো সফল হয়নি</span>
        </div>
      </div>

      <p class="muted small" id="referralStatsMessage">
        রেফারের হিসাব লোড হচ্ছে...
      </p>
    </section>

    <section class="panel">
      <h3>আপনার Referral Code</h3>
      <div class="code">${esc(profile.referral_code || 'তৈরি হয়নি')}</div>

      <button class="primary" id="copyRef">
        Copy Referral Code
      </button>

      <p>সফল রেফারে ৳৯৯ সরাসরি Main Balance-এ যোগ হবে।</p>
      <p class="muted small">
        নতুন সদস্যের প্রথম Deposit Admin অনুমোদন করলে রেফার সফল হিসেবে গণনা হবে।
      </p>
    </section>
  `);

  const totalEl = document.querySelector('#totalReferrals');
  const successEl = document.querySelector('#successfulReferrals');
  const pendingEl = document.querySelector('#pendingReferrals');
  const messageEl = document.querySelector('#referralStatsMessage');

  try {
    const [totalResult, successResult] = await Promise.all([
      supabase
        .from('profiles')
        .select('id', { count: 'exact', head: true })
        .eq('referred_by', session.user.id),

      supabase
        .from('referral_bonus_payments')
        .select('id', { count: 'exact', head: true })
        .eq('referrer_user_id', session.user.id)
    ]);

    if (totalResult.error) throw totalResult.error;
    if (successResult.error) throw successResult.error;

    const total = totalResult.count || 0;
    const successful = successResult.count || 0;
    const pending = Math.max(0, total - successful);

    totalEl.textContent = total;
    successEl.textContent = successful;
    pendingEl.textContent = pending;

    messageEl.textContent =
      'আপনার Referral হিসাব সফলভাবে আপডেট হয়েছে।';

  } catch (err) {
    totalEl.textContent = '—';
    successEl.textContent = '—';
    pendingEl.textContent = '—';

    messageEl.textContent =
      'রেফার হিসাব লোড হয়নি: ' +
      (err.message || 'Database permission সমস্যা');
  }

  document.querySelector('#copyRef').onclick = async () => {
    try {
      await navigator.clipboard.writeText(profile.referral_code || '');
      notice('Referral code কপি হয়েছে।');
    } catch {
      notice('কপি করা যায়নি।', true);
    }
  };
}

/* Project Edit */
async function loadAdminProjects() {
  const box = document.querySelector('#adminProjectList');
  if (!box) return;

  box.textContent = 'Project লোড হচ্ছে…';

  const { data, error } = await supabase
    .from('projects')
    .select('id,name,price,daily_reward,image_url,description,is_active')
    .order('created_at', { ascending: false });

  if (error) {
    box.textContent = 'Project লোড হয়নি: ' + error.message;
    return;
  }

  if (!data?.length) {
    box.textContent = 'কোনো Project পাওয়া যায়নি।';
    return;
  }

  box.innerHTML = data.map(p => `
    <div class="adminrow">
      <div>
        <b>${esc(p.name)}</b>
        <small>
          Price: ${money(p.price)}<br>
          Daily Reward: ${money(p.daily_reward)}
        </small>
      </div>
      <button class="outline" type="button" data-edit-project="${esc(p.id)}">
        Edit Project
      </button>
    </div>

    <form class="panel" data-edit-form="${esc(p.id)}" hidden>
      <h3>Project Edit</h3>

      <label>Project Name</label>
      <input name="name" value="${esc(p.name)}" required>

      <label>Project Price (৳)</label>
      <input name="price" type="number" min="1" step="0.01"
        value="${esc(p.price)}" required>

      <label>দৈনিক Reward Amount (৳)</label>
      <input name="daily_reward" type="number" min="0" step="0.01"
        value="${esc(p.daily_reward ?? 0)}" required>

      <label>Image URL</label>
      <input name="image_url" value="${esc(p.image_url || '')}">

      <label>Description</label>
      <textarea name="description">${esc(p.description || '')}</textarea>

      <button class="primary" type="submit">Save Changes</button>
      <button class="outline" type="button" data-cancel-edit="${esc(p.id)}">
        Cancel
      </button>
    </form>
  `).join('');

  box.querySelectorAll('[data-edit-project]').forEach(btn => {
    btn.onclick = () => {
      const form = box.querySelector(
        `[data-edit-form="${btn.dataset.editProject}"]`
      );

      if (form) form.hidden = !form.hidden;
    };
  });

  box.querySelectorAll('[data-cancel-edit]').forEach(btn => {
    btn.onclick = () => {
      const form = box.querySelector(
        `[data-edit-form="${btn.dataset.cancelEdit}"]`
      );

      if (form) form.hidden = true;
    };
  });

  box.querySelectorAll('[data-edit-form]').forEach(form => {
    form.onsubmit = async e => {
      e.preventDefault();

      const fd = new FormData(form);
      const price = Number(fd.get('price'));
      const dailyReward = Number(fd.get('daily_reward'));

      if (!Number.isFinite(price) || price <= 0 ||
          !Number.isFinite(dailyReward) || dailyReward < 0) {
        return notice('Project Price ও Daily Reward Amount সঠিকভাবে লিখুন।', true);
      }

      const saveButton = form.querySelector('button[type="submit"]');
      saveButton.disabled = true;
      saveButton.textContent = 'Saving…';

      const { error } = await supabase
        .from('projects')
        .update({
          name: fd.get('name'),
          price,
          daily_reward: dailyReward,
          image_url: fd.get('image_url') || null,
          description: fd.get('description') || ''
        })
        .eq('id', form.dataset.editForm);

      if (error) {
        notice('Project Update হয়নি: ' + error.message, true);
        saveButton.disabled = false;
        saveButton.textContent = 'Save Changes';
        return;
      }

      notice('Project সফলভাবে Update হয়েছে।');
      await loadAdminProjects();
    };
  });
}

async function adminPage() {
  if (!profile?.is_admin) return dashboard();

  page('Admin Panel', `
    <section class="panel">
      <h3>Pending Requests</h3>
      <div id="adminRequests">লোড হচ্ছে…</div>
    </section>

    <section class="panel">
      <h3>Pending Claim Requests</h3>
      <p class="muted small">প্রতিটি Claim যাচাই করে প্রকৃত আয় বা Reward Budget অনুযায়ী অনুমোদিত Amount লিখুন।</p>
      <div id="adminClaims">লোড হচ্ছে…</div>
    </section>

    <section class="panel">
      <h3>Project Editing</h3>
      <div id="adminProjectList">লোড হচ্ছে…</div>
    </section>

    <!-- নতুন Notice Management -->
    <section class="panel">
      <h3>📢 Website Notice Board</h3>
      <p class="muted small">
        এখানে লিখলে Home Page-এর উপরে চলমান নোটিশ হিসেবে দেখা যাবে।
      </p>

      <form id="noticeForm">
        <label>নোটিশ লিখুন</label>
        <textarea
          name="home_notice"
          rows="3"
          maxlength="500"
          placeholder="আপনার নোটিশ লিখুন..."
        ></textarea>

        <button class="primary" type="submit">Save Notice</button>
        <button class="outline" type="button" id="deleteNotice">
          Delete Notice
        </button>
      </form>
    </section>

    <section class="panel">
      <h3>Settings</h3>
      <form id="settingsForm">
        <label>Deposit নম্বর</label>
        <input name="payment_number" placeholder="বিকাশ/নগদ নম্বর" required>
        <button class="primary">Save Number</button>
      </form>
    </section>

    <section class="panel">
      <h3>নতুন Project</h3>
      <form id="projectForm">
        <label>Project Name</label>
        <input name="name" required>

        <label>Project Price (৳)</label>
        <input name="price" type="number" min="1" step="0.01" required>

        <label>দৈনিক Reward Amount (৳)</label>
        <input name="daily_reward" type="number" min="0" step="0.01" required placeholder="যেমন ৩০">

        <label>Image URL (ঐচ্ছিক)</label>
        <input name="image_url">

        <label>Description</label>
        <textarea name="description"></textarea>

        <p class="muted small">দৈনিক Reward Amount তথ্য হিসেবে দেখানো হবে। এটি নিশ্চিত বা স্বয়ংক্রিয় পেমেন্ট নয়। Claim আলাদাভাবে যাচাই করে Approve করতে হবে।</p>

        <button class="primary">Add Project</button>
      </form>
    </section>
  `);

  // Deposit এবং Withdraw Requests
  const { data, error } = await supabase
    .from('transactions')
    .select('id,user_id,type,amount,details,created_at')
    .eq('status', 'pending')
    .order('created_at');

  const box = document.querySelector('#adminRequests');

  if (error) {
    box.textContent = 'রিকোয়েস্ট লোড হয়নি: ' + error.message;
  } else if (!data?.length) {
    box.textContent = 'Pending request নেই।';
  } else {
    box.innerHTML = data.map(x => {
      const details = x.details || {};
      const method = details.method === 'bKash'
        ? 'বিকাশ'
        : details.method === 'Nagad'
          ? 'নগদ'
          : details.method || 'পুরোনো রিকোয়েস্ট: মাধ্যম পাওয়া যায়নি';

      const extraDetails = x.type === 'withdraw'
        ? `
            <br>পেমেন্ট মাধ্যম: ${esc(method)}
            <br>টাকা গ্রহণের নম্বর: ${esc(details.payout_number || 'পাওয়া যায়নি')}
          `
        : `
            <br>যে নম্বর থেকে পাঠিয়েছে: ${esc(details.sender_number || 'পাওয়া যায়নি')}
            <br>Transaction ID: ${esc(details.trx_id || 'পাওয়া যায়নি')}
          `;

      return `
        <div class="adminrow">
          <div>
            <b>${esc(x.type)} • ${money(x.amount)}</b>
            <small>
              User ID: ${esc(x.user_id)}
              ${extraDetails}
              <br>Request Date: ${new Date(x.created_at).toLocaleString('bn-BD')}
            </small>
          </div>
          <div>
            <button class="approve" data-id="${esc(x.id)}" data-status="approved">Approve</button>
            <button class="reject" data-id="${esc(x.id)}" data-status="rejected">Reject</button>
          </div>
        </div>
      `;
    }).join('');

    box.querySelectorAll('[data-id]').forEach(b => {
      b.onclick = async () => {
        b.disabled = true;

        const { error } = await supabase.rpc('review_money_request', {
          p_transaction_id: b.dataset.id,
          p_new_status: b.dataset.status
        });

        if (error) {
          notice(error.message, true);
          b.disabled = false;
        } else {
          notice('Request আপডেট হয়েছে।');
          await adminPage();
        }
      };
    });
  }

  // Claim Requests
  const { data: claimData, error: claimError } = await supabase
    .from('project_claim_requests')
    .select('id,user_id,user_project_id,created_at')
    .eq('status', 'pending')
    .order('created_at');

  const claimBox = document.querySelector('#adminClaims');

  if (claimError) {
    claimBox.textContent = 'Claim Request লোড হয়নি: ' + claimError.message;
  } else if (!claimData?.length) {
    claimBox.textContent = 'Pending Claim নেই।';
  } else {
    const userIds = [...new Set(claimData.map(c => c.user_id))];
    const projectIds = [...new Set(claimData.map(c => c.user_project_id))];

    const [profileResult, projectResult] = await Promise.all([
      supabase.from('profiles')
        .select('id,full_name')
        .in('id', userIds),

      supabase.from('user_projects')
        .select('id,user_id,purchase_price,daily_reward,project_id,projects(name,price)')
        .in('id', projectIds)
    ]);

    if (profileResult.error || projectResult.error) {
      claimBox.textContent =
        'Claim-এর তথ্য লোড হয়নি: ' +
        (profileResult.error?.message || projectResult.error?.message);
    } else {
      const profileMap = new Map(
        (profileResult.data || []).map(p => [p.id, p])
      );

      const projectMap = new Map(
        (projectResult.data || []).map(p => [p.id, p])
      );

      claimBox.innerHTML = claimData.map(c => {
        const customer = profileMap.get(c.user_id);
        const boughtProject = projectMap.get(c.user_project_id);
        const projectName = boughtProject?.projects?.name || 'Project';
        const projectPrice = boughtProject?.purchase_price ?? boughtProject?.projects?.price ?? 0;
        const dailyReward = boughtProject?.daily_reward ?? 0;

        return `
          <div class="adminrow">
            <div>
              <b>${esc(customer?.full_name || 'নাম পাওয়া যায়নি')}</b>
              <small>
                User ID: ${esc(c.user_id)}<br>
                Project: ${esc(projectName)}<br>
                Project Price: ${money(projectPrice)}<br>
                Daily Reward Amount: ${money(dailyReward)}<br>
                Claim Date: ${new Date(c.created_at).toLocaleString('bn-BD')}
              </small>
            </div>
            <div>
              <input type="number" min="0.01" step="0.01"
                placeholder="Approved Reward ৳" data-reward="${esc(c.id)}">
              <button class="approve" data-claim-review="${esc(c.id)}" data-approve="yes">Approve</button>
              <button class="reject" data-claim-review="${esc(c.id)}" data-approve="no">Reject</button>
            </div>
          </div>
        `;
      }).join('');

      claimBox.querySelectorAll('[data-claim-review]').forEach(btn => {
        btn.onclick = async () => {
          const id = btn.dataset.claimReview;
          const approve = btn.dataset.approve === 'yes';
          const amountInput = claimBox.querySelector(`[data-reward="${id}"]`);
          const amount = approve ? Number(amountInput?.value) : 0;

          if (approve && (!Number.isFinite(amount) || amount <= 0)) {
            return notice('Approve করার আগে Reward-এর পরিমাণ লিখুন।', true);
          }

          if (!confirm(approve
            ? `${money(amount)} Main Balance-এ যোগ করে Approve করবেন?`
            : 'এই Claim Request Reject করবেন?')) return;

          btn.disabled = true;

          const { error } = await supabase.rpc('review_project_claim', {
            p_request_id: id,
            p_approve: approve,
            p_approved_amount: amount
          });

          if (error) {
            notice(error.message, true);
            btn.disabled = false;
          } else {
            notice(approve
              ? 'Claim Approve হয়েছে এবং Main Balance-এ Reward যোগ হয়েছে।'
              : 'Claim Reject হয়েছে।');
            await adminPage();
          }
        };
      });
    }
  }

  await loadAdminProjects();

  /* Load Existing Notice */
  const noticeResult = await supabase
    .from('settings')
    .select('value')
    .eq('key', 'home_notice')
    .maybeSingle();

  const noticeForm = document.querySelector('#noticeForm');

  if (noticeForm) {
    noticeForm.elements.home_notice.value =
      noticeResult.data?.value || '';

    /* Save Notice */
    noticeForm.onsubmit = async e => {
      e.preventDefault();

      const value = String(
        new FormData(noticeForm).get('home_notice') || ''
      ).trim();

      if (!value) {
        return notice('নোটিশ লিখুন।', true);
      }

      const saveButton = noticeForm.querySelector('button[type="submit"]');
      saveButton.disabled = true;
      saveButton.textContent = 'Saving…';

      const { error } = await supabase.from('settings').upsert({
        key: 'home_notice',
        value,
        updated_at: new Date().toISOString()
      });

      saveButton.disabled = false;
      saveButton.textContent = 'Save Notice';

      if (error) {
        notice('নোটিশ সেভ হয়নি: ' + error.message, true);
      } else {
        notice('নোটিশ সফলভাবে সেভ হয়েছে।');
      }
    };

    /* Delete Notice */
    document.querySelector('#deleteNotice').onclick = async () => {
      if (!confirm('আপনি কি Home Page-এর নোটিশ মুছে ফেলতে চান?')) {
        return;
      }

      const deleteButton = document.querySelector('#deleteNotice');
      deleteButton.disabled = true;

      const { error } = await supabase
        .from('settings')
        .delete()
        .eq('key', 'home_notice');

      deleteButton.disabled = false;

      if (error) {
        notice('নোটিশ মুছতে সমস্যা হয়েছে: ' + error.message, true);
      } else {
        notice('নোটিশ মুছে ফেলা হয়েছে।');
        noticeForm.elements.home_notice.value = '';
      }
    };
  }

  if (noticeResult.error) {
    notice('নোটিশ লোড হয়নি: ' + noticeResult.error.message, true);
  }

  // Save Payment Number
  document.querySelector('#settingsForm').onsubmit = async e => {
    e.preventDefault();

    const v = new FormData(e.target).get('payment_number');

    const { error } = await supabase.from('settings').upsert({
      key: 'payment_number',
      value: v,
      updated_at: new Date().toISOString()
    });

    notice(error?.message || 'পেমেন্ট নম্বর সেভ হয়েছে।', !!error);
  };

  // Add Project
  document.querySelector('#projectForm').onsubmit = async e => {
    e.preventDefault();

    const f = new FormData(e.target);
    const price = Number(f.get('price'));
    const dailyReward = Number(f.get('daily_reward'));

    if (!Number.isFinite(price) || price <= 0 ||
        !Number.isFinite(dailyReward) || dailyReward < 0) {
      return notice('Project Price ও Daily Reward Amount সঠিকভাবে লিখুন।', true);
    }

    const { error } = await supabase.from('projects').insert({
      name: f.get('name'),
      price,
      daily_reward: dailyReward,
      image_url: f.get('image_url') || null,
      description: f.get('description') || '',
      is_active: true
    });

    notice(error?.message || 'Project যোগ হয়েছে।', !!error);

    if (!error) {
      e.target.reset();
      await adminPage();
    }
  };
}

function wireNav() {
  document.querySelectorAll('[data-page]').forEach(b => {
    b.onclick = () => go(b.dataset.page);
  });
}

async function go(p) {
  activePage = p;

  if (p === 'home') return dashboard();
  if (p === 'deposit' || p === 'withdraw') return formPage(p);
  if (p === 'projects') return projectsPage();
  if (p === 'myprojects') return myProjectsPage();
  if (p === 'referral') return referralPage();
  if (p === 'admin' && profile.is_admin) return adminPage();

  return dashboard();
}

async function boot() {
  if (!supabase) {
    setupScreen();
    return;
  }

  const { data } = await supabase.auth.getSession();
  session = data.session;

  if (!session) {
    setupScreen();
    return;
  }

  try {
    await loadProfile();
    await go('home');
  } catch (e) {
    await supabase.auth.signOut();
    session = null;
    setupScreen();
    notice('Profile তৈরি হয়নি। Supabase SQL ধাপগুলো সম্পন্ন করুন।', true);
  }
}

boot();
