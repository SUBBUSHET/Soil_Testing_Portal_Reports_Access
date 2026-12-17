(function () {
  const state = {
    token: localStorage.getItem('agripulse_token') || '',
    lang: localStorage.getItem('agripulse_lang') || 'en',
    theme: localStorage.getItem('agripulse_theme') || 'light',
    loginRole: 'farmer',
    signupRole: 'farmer',
    user: null,
    profile: null,
    currentView: 'home',
    farmerSoilTests: [],
    farmerCrops: [],
    adminFarmers: [],
    adminSoilTests: [],
    adminCrops: [],
    adminLoginHistory: [],
    labSoilTests: [],
    labFarmers: [],
    mktListings: [],
    mktType: '',
    cart: JSON.parse(localStorage.getItem('agripulse_cart') || '[]'),
    mapZoom: 1,
    selectedRegion: 'devanahalli',
    scenePlayer: null,
  };

  const $ = (id) => document.getElementById(id);

  const REGIONS = {
    devanahalli: {
      name: 'Kundana, Devanahalli',
      sub: 'Bengaluru Rural, Karnataka (13.23°N, 77.70°E)',
      temp: '27°C', cond: 'Partly Cloudy', rain: '14 mm', humidity: '68%', wind: '11 km/h',
      forecast: [
        { day: 'Sat', temp: '27°', rain: '10%' },
        { day: 'Sun', temp: '26°', rain: '30%' },
        { day: 'Mon', temp: '25°', rain: '65%' },
        { day: 'Tue', temp: '24°', rain: '80%' },
        { day: 'Wed', temp: '28°', rain: '15%' },
      ],
      pins: [
        { x: 0.45, y: 0.56, title: 'AgriLab Soil Testing Center', type: 'Accredited Soil Lab', dist: '1.2 km', info: 'Full NPK, pH, EC & Micronutrient Lab • Open 8 AM – 7 PM' },
        { x: 0.58, y: 0.44, title: 'Devanahalli Raitha Samparka Kendra', type: 'Fertilizer & Seed Depot', dist: '2.1 km', info: 'Subsidized Bio-Fertilizers, Drip Kits & Certified Seeds' },
        { x: 0.30, y: 0.34, title: 'NH-207 Krishi Seva Shop', type: 'Agri Input Store', dist: '4.5 km', info: 'Organic Neem Cake, Lime, Gypsum & Sprayers' },
        { x: 0.52, y: 0.50, title: 'Kundana Soil Sample Drop Point', type: 'Sample Collection Booth', dist: '0.8 km', info: 'Fast sample pickup & digital report printing' },
      ],
    },
    kolar: {
      name: 'Nandigama, Kolar',
      sub: 'Kolar District, Karnataka (13.14°N, 78.13°E)',
      temp: '28°C', cond: 'Sunny & Breezy', rain: '6 mm', humidity: '59%', wind: '14 km/h',
      forecast: [
        { day: 'Sat', temp: '28°', rain: '5%' },
        { day: 'Sun', temp: '29°', rain: '15%' },
        { day: 'Mon', temp: '27°', rain: '40%' },
        { day: 'Tue', temp: '26°', rain: '55%' },
        { day: 'Wed', temp: '28°', rain: '10%' },
      ],
      pins: [
        { x: 0.48, y: 0.50, title: 'Kolar District Soil Health Lab', type: 'Accredited Soil Lab', dist: '1.8 km', info: 'Soil pH, Organic Carbon & Drip Water Testing' },
        { x: 0.65, y: 0.40, title: 'APMC Kolar Fertilizer Hub', type: 'Wholesale Input Depot', dist: '3.0 km', info: 'Bulk Urea, DAP, MOP & Bio-Compost' },
        { x: 0.32, y: 0.60, title: 'Tomato & Paddy Advisory Center', type: 'Agri Clinic', dist: '2.4 km', info: 'Crop disease inspection & micronutrient packs' },
      ],
    },
    mandya: {
      name: 'Mandya Cauvery Basin',
      sub: 'Mandya District, Karnataka (12.52°N, 76.89°E)',
      temp: '29°C', cond: 'Warm & Humid', rain: '18 mm', humidity: '74%', wind: '9 km/h',
      forecast: [
        { day: 'Sat', temp: '29°', rain: '25%' },
        { day: 'Sun', temp: '28°', rain: '50%' },
        { day: 'Mon', temp: '27°', rain: '70%' },
        { day: 'Tue', temp: '27°', rain: '45%' },
        { day: 'Wed', temp: '30°', rain: '15%' },
      ],
      pins: [
        { x: 0.50, y: 0.48, title: 'VC Farm Soil Testing Lab', type: 'Research Soil Lab', dist: '1.5 km', info: 'Sugarcane & Paddy Soil Fertility Diagnostics' },
        { x: 0.36, y: 0.58, title: 'Mandya Sugarcane Growers Depot', type: 'Co-op Input Center', dist: '2.8 km', info: 'Gypsum, Bio-Potash & Seed Setts' },
        { x: 0.68, y: 0.55, title: 'Cauvery Agro Tools & Pumps', type: 'Equipment Store', dist: '3.6 km', info: 'Sprayers, Drip Laterals & Soil Meters' },
      ],
    },
    mysuru: {
      name: 'Nanjangud Road, Mysuru',
      sub: 'Mysuru District, Karnataka (12.30°N, 76.64°E)',
      temp: '26°C', cond: 'Light Showers', rain: '22 mm', humidity: '76%', wind: '12 km/h',
      forecast: [
        { day: 'Sat', temp: '26°', rain: '60%' },
        { day: 'Sun', temp: '25°', rain: '75%' },
        { day: 'Mon', temp: '26°', rain: '45%' },
        { day: 'Tue', temp: '27°', rain: '20%' },
        { day: 'Wed', temp: '28°', rain: '10%' },
      ],
      pins: [
        { x: 0.44, y: 0.52, title: 'Mysuru Regional Soil Lab', type: 'Accredited Soil Lab', dist: '1.9 km', info: 'NPK, Sulphur, Zinc & Soil Texture Lab' },
        { x: 0.62, y: 0.42, title: 'Sahyadri Organic Inputs', type: 'Bio-Input Store', dist: '2.7 km', info: 'Vermicompost, Trichoderma & Neem Cake' },
      ],
    },
    tumakuru: {
      name: 'Gubbi Road, Tumakuru',
      sub: 'Tumakuru District, Karnataka (13.34°N, 77.10°E)',
      temp: '28°C', cond: 'Clear Sky', rain: '4 mm', humidity: '52%', wind: '15 km/h',
      forecast: [
        { day: 'Sat', temp: '28°', rain: '5%' },
        { day: 'Sun', temp: '29°', rain: '10%' },
        { day: 'Mon', temp: '29°', rain: '15%' },
        { day: 'Tue', temp: '28°', rain: '30%' },
        { day: 'Wed', temp: '27°', rain: '40%' },
      ],
      pins: [
        { x: 0.49, y: 0.47, title: 'Tumakuru Krishi Vigyan Lab', type: 'KVK Soil Lab', dist: '2.0 km', info: 'Groundnut, Coconut & Millet Soil Testing' },
        { x: 0.35, y: 0.38, title: 'Kalpataru Agri Mart', type: 'Fertilizer & Seed Shop', dist: '3.2 km', info: 'Micronutrients, Drip Fittings & Seeds' },
      ],
    },
  };

  const GUIDE_DETAILS = {
    soilWater: {
      title: 'Soil Types, Water Flow & Best Crops',
      html: `
        <p class="muted" style="margin-bottom:12px;">Understanding soil texture helps schedule irrigation and pick high-yield crops:</p>
        <ul style="padding-left:18px;display:flex;flex-direction:column;gap:8px;font-size:0.9rem;">
          <li><strong>Red Loamy Soil:</strong> Balanced drainage and aeration. Ideal for Ragi, Groundnut, Maize, and Pulses. Water every 5–7 days via drip.</li>
          <li><strong>Black Cotton Soil:</strong> High clay content swells when wet and holds moisture deeply. Ideal for Cotton, Soybean, Chickpea, and Sorghum. Avoid over-watering.</li>
          <li><strong>Sandy Loam Soil:</strong> Fast water percolation and warm root zone. Ideal for Onion, Carrot, Watermelon, and Bajra using frequent short drip cycles.</li>
          <li><strong>Alluvial & Clay Loam:</strong> Rich nutrient & water retention. Ideal for Paddy, Sugarcane, and Leafy Vegetables.</li>
        </ul>
      `,
    },
    sampling: {
      title: 'Step-by-Step Soil Sampling Checklist',
      html: `
        <ol style="padding-left:18px;display:flex;flex-direction:column;gap:8px;font-size:0.9rem;">
          <li>Sample <strong>before</strong> applying basal fertilizers or at least 45 days after the last application.</li>
          <li>Divide uneven fields into uniform blocks by slope, color, and previous crop.</li>
          <li>Collect 8–10 sub-samples in a zig-zag path using a clean spade at 15 cm depth (30 cm for deep-rooted orchard crops).</li>
          <li>Mix thoroughly on a clean plastic sheet, quarter the pile, and keep <strong>500 g</strong>.</li>
          <li>Shade-dry the sample on clean paper, label with Sample Code / Plot Name, and book pickup on the portal.</li>
        </ol>
      `,
    },
    minerals: {
      title: 'Soil Minerals & Long-Term Soil Health',
      html: `
        <ul style="padding-left:18px;display:flex;flex-direction:column;gap:8px;font-size:0.9rem;">
          <li><strong>Primary Nutrients (N-P-K):</strong> Nitrogen drives vegetative leaf growth; Phosphorus builds root architecture; Potassium boosts drought tolerance and grain weight.</li>
          <li><strong>Secondary Nutrients (Ca, Mg, S):</strong> Strengthen cell walls, chlorophyll, and oil/protein synthesis.</li>
          <li><strong>Micronutrients (Zn, B, Fe, Mn):</strong> Needed in trace amounts; Zinc deficiency is common in intensive paddy soils.</li>
          <li><strong>pH Management:</strong> Optimal pH is <strong>6.0–7.2</strong>. Use agricultural lime for acidic soils (pH &lt; 5.8) and gypsum for alkaline/sodic soils (pH &gt; 8.0).</li>
        </ul>
      `,
    },
    climate: {
      title: 'Climate Crops, Diseases & Integrated Pest Guide',
      html: `
        <ul style="padding-left:18px;display:flex;flex-direction:column;gap:8px;font-size:0.9rem;">
          <li><strong>Kharif (June–Oct):</strong> Paddy, Ragi, Maize, Groundnut, Cotton. Ensure proper field drainage during heavy monsoon spells.</li>
          <li><strong>Rabi (Nov–Feb):</strong> Chickpea, Wheat, Mustard, Tomato, Onion. Ideal for residual soil moisture conservation with mulching.</li>
          <li><strong>Zaid (Mar–May):</strong> Watermelon, Cucumber, Green Gram. Use drip irrigation and shade nets where needed.</li>
          <li><strong>Integrated Pest Management:</strong> Combine deep summer ploughing, neem cake soil treatment, pheromone traps, and Trichoderma bio-fungicides before chemical sprays.</li>
        </ul>
      `,
    },
  };

  function esc(val) {
    if (val === null || val === undefined) return '';
    return String(val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatDateTime(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString();
  }

  function soilStatusBadgeClass(status) {
    if (status === 'Completed') return 'badge-success';
    if (status === 'Sample Collected') return 'badge-collected';
    if (status === 'Testing In Progress') return 'badge-testing';
    if (status === 'Action Needed') return 'badge-action';
    return 'badge-pending';
  }

  function showToast(msg, isError = false) {
    const container = $('toastContainer');
    const el = document.createElement('div');
    el.className = `toast${isError ? ' error' : ''}`;
    el.textContent = msg;
    container.appendChild(el);
    setTimeout(() => el.remove(), 3500);
  }

  function showAuthAlert(msg, isSuccess = false) {
    const box = $('authAlert');
    box.textContent = msg;
    box.className = `alert ${isSuccess ? 'alert-success' : 'alert-error'}`;
  }

  function clearAuthAlert() {
    const box = $('authAlert');
    box.className = 'alert hidden';
    box.textContent = '';
  }

  async function api(url, options = {}) {
    const headers = {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    };
    if (state.token) {
      headers.Authorization = `Bearer ${state.token}`;
    }
    const res = await fetch(url, { ...options, headers, credentials: 'same-origin' });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `Request failed (${res.status})`);
    }
    return data;
  }

  // --- THEME & MULTI-LANGUAGE ---
  function initLanguagesAndTheme() {
    const langs = window.AgriI18n.LANGUAGES;
    const optsHtml = langs.map((l) => `<option value="${l.code}">${esc(l.label)}</option>`).join('');
    const fullOptsHtml = langs.map((l) => `<option value="${l.code}">${esc(l.name)}</option>`).join('');

    $('langSelect').innerHTML = optsHtml;
    $('authLangSelect').innerHTML = optsHtml;
    $('profLang').innerHTML = fullOptsHtml;

    setLanguage(state.lang);
    applyTheme(state.theme);

    $('langSelect').addEventListener('change', (e) => setLanguage(e.target.value));
    $('authLangSelect').addEventListener('change', (e) => setLanguage(e.target.value));
    $('themeToggleBtn').addEventListener('click', () => {
      applyTheme(state.theme === 'dark' ? 'light' : 'dark');
    });
  }

  function setLanguage(lang) {
    state.lang = lang || 'en';
    localStorage.setItem('agripulse_lang', state.lang);
    $('langSelect').value = state.lang;
    $('authLangSelect').value = state.lang;
    if ($('profLang')) $('profLang').value = state.lang;
    window.AgriI18n.applyLanguage(state.lang);
  }

  function applyTheme(theme) {
    state.theme = theme === 'dark' ? 'dark' : 'light';
    localStorage.setItem('agripulse_theme', state.theme);
    document.body.classList.toggle('dark-theme', state.theme === 'dark');
    $('themeIcon').textContent = state.theme === 'dark' ? '☀️' : '🌙';
  }

  // --- AUTH SCREEN CONTROLS ---
  document.querySelectorAll('[data-auth-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      clearAuthAlert();
      const target = btn.getAttribute('data-auth-tab');
      document.querySelectorAll('[data-auth-tab]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      $('loginForm').classList.toggle('hidden', target !== 'login');
      $('signupForm').classList.toggle('hidden', target !== 'signup');
    });
  });

  document.querySelectorAll('[data-login-role]').forEach((btn) => {
    btn.addEventListener('click', () => {
      clearAuthAlert();
      state.loginRole = btn.getAttribute('data-login-role');
      document.querySelectorAll('[data-login-role]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
    });
  });

  document.querySelectorAll('[data-signup-role]').forEach((btn) => {
    btn.addEventListener('click', () => {
      clearAuthAlert();
      state.signupRole = btn.getAttribute('data-signup-role');
      document.querySelectorAll('[data-signup-role]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      const isLab = state.signupRole === 'testing_center';
      $('signupFarmerFields').classList.toggle('hidden', isLab);
      $('signupLabFields').classList.toggle('hidden', !isLab);
      $('signupNameLabel').textContent = isLab ? 'Center / Contact Name *' : 'Full Name *';
    });
  });

  document.querySelectorAll('.toggle-pass').forEach((btn) => {
    btn.addEventListener('click', () => {
      const input = $(btn.getAttribute('data-target'));
      if (!input) return;
      const isPass = input.type === 'password';
      input.type = isPass ? 'text' : 'password';
      btn.textContent = isPass ? 'Hide' : 'Show';
    });
  });

  $('loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    clearAuthAlert();
    try {
      const data = await api('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email: $('loginEmail').value.trim(),
          password: $('loginPassword').value,
          expected_role: state.loginRole,
        }),
      });
      state.token = data.token;
      localStorage.setItem('agripulse_token', data.token);
      state.user = data.user;
      state.profile = data.profile;
      if (data.profile?.preferred_language) {
        setLanguage(data.profile.preferred_language);
      }
      showToast(`Welcome, ${data.user.full_name}!`);
      await enterPortal();
    } catch (err) {
      showAuthAlert(err.message);
    }
  });

  $('signupForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    clearAuthAlert();
    const isLab = state.signupRole === 'testing_center';
    const payload = {
      role: state.signupRole,
      full_name: $('signupName').value.trim(),
      phone: $('signupPhone').value.trim(),
      email: $('signupEmail').value.trim(),
      password: $('signupPassword').value,
      village: isLab ? $('signupLabCity').value.trim() : $('signupVillage').value.trim(),
      farm_size_acres: isLab ? 0 : $('signupAcres').value,
      primary_crop: isLab ? '' : $('signupCrop').value.trim(),
      lab_name: isLab ? $('signupLabName').value.trim() : '',
      preferred_language: state.lang,
    };

    try {
      const data = await api('/api/auth/signup', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      if (data.pendingVerification) {
        e.target.reset();
        showAuthAlert(data.message || 'Registration submitted! Waiting for Admin verification.', true);
        showToast('Testing Center registered — pending Admin approval.');
        return;
      }
      state.token = data.token;
      localStorage.setItem('agripulse_token', data.token);
      state.user = data.user;
      state.profile = data.profile;
      showToast('Account created and saved to database!');
      await enterPortal();
    } catch (err) {
      showAuthAlert(err.message);
    }
  });

  async function logoutAndSwitch(targetRole = null) {
    try {
      await api('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    state.token = '';
    state.user = null;
    state.profile = null;
    localStorage.removeItem('agripulse_token');
    showAuthScreen();
    if (targetRole) {
      const roleBtn = document.querySelector(`[data-login-role="${targetRole}"]`);
      if (roleBtn) roleBtn.click();
      const loginTabBtn = document.querySelector('[data-auth-tab="login"]');
      if (loginTabBtn) loginTabBtn.click();
    }
  }

  $('logoutBtn').addEventListener('click', () => {
    logoutAndSwitch();
    showToast('Signed out successfully.');
  });

  $('mobileLogoutBtn').addEventListener('click', () => {
    $('mobileDrawer').classList.add('hidden');
    logoutAndSwitch();
    showToast('Signed out successfully.');
  });

  $('mobileMenuBtn').addEventListener('click', () => {
    const isHidden = $('mobileDrawer').classList.toggle('hidden');
    $('mobileMenuBtn').setAttribute('aria-expanded', String(!isHidden));
  });

  function showAuthScreen() {
    $('portalView').classList.add('hidden');
    $('authView').classList.remove('hidden');
    clearAuthAlert();
    if (state.scenePlayer) state.scenePlayer.start();
  }

  async function enterPortal() {
    if (state.scenePlayer) state.scenePlayer.stop();
    $('authView').classList.add('hidden');
    $('portalView').classList.remove('hidden');
    updateUserChrome();
    await navigate('home');
  }

  function updateUserChrome() {
    const u = state.user;
    const p = state.profile || {};
    const role = u.role;
    const roleLabel = role === 'testing_center' ? 'TESTING CENTER' : role.toUpperCase();
    const loc = [p.village, p.district, p.state].filter(Boolean).join(', ') || 'Karnataka, India';

    $('heroUserName').textContent = u.full_name;
    $('sidebarUserName').textContent = u.full_name;
    $('sidebarUserLoc').textContent = loc;
    $('sidebarAvatar').textContent = role === 'admin' ? '🛡️' : (role === 'testing_center' ? '🔬' : '👨‍🌾');

    const badge = $('sidebarRoleBadge');
    badge.textContent = roleLabel;
    badge.className = `role-badge ${role}`;
    $('menuUserRoleText').textContent = roleLabel;

    // Update top nav and mobile drawer portal button label for the user's role
    const navPortalBtn = $('navRolePortalBtn');
    const mobilePortalBtn = $('mobileRolePortalBtn');
    const sideDashLabel = $('sideRoleDashLabel');
    if (role === 'admin') {
      navPortalBtn.setAttribute('data-i18n', 'navAdminPortal');
      navPortalBtn.textContent = window.AgriI18n.t(state.lang, 'navAdminPortal');
      mobilePortalBtn.setAttribute('data-i18n', 'navAdminPortal');
      mobilePortalBtn.textContent = navPortalBtn.textContent;
      sideDashLabel.textContent = 'Admin & Login History';
    } else if (role === 'testing_center') {
      navPortalBtn.setAttribute('data-i18n', 'navTestCenter');
      navPortalBtn.textContent = window.AgriI18n.t(state.lang, 'navTestCenter');
      mobilePortalBtn.setAttribute('data-i18n', 'navTestCenter');
      mobilePortalBtn.textContent = navPortalBtn.textContent;
      sideDashLabel.textContent = 'Testing Center Queue';
    } else {
      navPortalBtn.setAttribute('data-i18n', 'navFarmerPortal');
      navPortalBtn.textContent = window.AgriI18n.t(state.lang, 'navFarmerPortal');
      mobilePortalBtn.setAttribute('data-i18n', 'navFarmerPortal');
      mobilePortalBtn.textContent = navPortalBtn.textContent;
      sideDashLabel.textContent = 'Farmer Dashboard';
    }

    $('sideFarmlandsBtn').classList.toggle('hidden', role === 'testing_center');
    updateCartBadge();
  }

  // --- NAVIGATION & MORE DROPDOWN ---
  async function navigate(view) {
    state.currentView = view;
    $('moreMenuDropdown').classList.add('hidden');
    $('mobileDrawer').classList.add('hidden');
    $('mobileMenuBtn').setAttribute('aria-expanded', 'false');

    // Highlight top nav & mobile drawer
    document.querySelectorAll('#mainNav .nav-link, #mobileDrawer .mobile-nav-item').forEach((btn) => {
      const target = btn.getAttribute('data-nav');
      const isMatch = target === view || (view === 'soilReports' && target === 'soilBooking');
      btn.classList.toggle('active', isMatch);
    });

    // Highlight sidebar
    document.querySelectorAll('#sidebarNav .side-link').forEach((btn) => {
      const target = btn.getAttribute('data-nav');
      const isMatch = target === view || (view === 'soilReports' && target === 'soilReports');
      btn.classList.toggle('active', isMatch);
    });

    if (view === 'home') {
      $('homeView').classList.remove('hidden');
      $('workspaceShell').classList.add('hidden');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    $('homeView').classList.add('hidden');
    $('workspaceShell').classList.remove('hidden');
    document.querySelectorAll('.ws-panel').forEach((p) => p.classList.add('hidden'));

    if (view === 'roleDashboard') {
      if (state.user.role === 'admin') {
        $('panelAdmin').classList.remove('hidden');
        await loadAdminDashboard();
      } else if (state.user.role === 'testing_center') {
        $('panelTestingCenter').classList.remove('hidden');
        await loadTestingCenterDashboard();
      } else {
        $('panelFarmerDashboard').classList.remove('hidden');
        await loadFarmerDashboard();
      }
    } else if (view === 'farmlands') {
      $('panelFarmlands').classList.remove('hidden');
      await loadFarmerCrops();
    } else if (view === 'soilBooking' || view === 'soilReports') {
      if (state.user.role === 'testing_center') {
        $('panelTestingCenter').classList.remove('hidden');
        await loadTestingCenterDashboard();
      } else {
        $('panelSoilTesting').classList.remove('hidden');
        await loadFarmerSoilTests();
      }
    } else if (view === 'marketplace') {
      $('panelMarketplace').classList.remove('hidden');
      await loadMarketplace();
    } else if (view === 'weather') {
      $('panelWeatherMap').classList.remove('hidden');
      renderWeatherAndMap();
    } else if (view === 'services') {
      $('panelAgriServices').classList.remove('hidden');
    } else if (view === 'support') {
      $('panelSupport').classList.remove('hidden');
    } else if (view === 'editProfile') {
      $('panelEditProfile').classList.remove('hidden');
      populateUniversalProfileForm();
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  document.addEventListener('click', (e) => {
    const navEl = e.target.closest('[data-nav]');
    if (navEl) {
      e.preventDefault();
      navigate(navEl.getAttribute('data-nav'));
      return;
    }

    const portalSwitch = e.target.closest('[data-switch-portal]');
    if (portalSwitch) {
      const targetRole = portalSwitch.getAttribute('data-switch-portal');
      $('moreMenuDropdown').classList.add('hidden');
      $('mobileDrawer').classList.add('hidden');
      if (state.user && state.user.role === targetRole) {
        navigate('roleDashboard');
      } else {
        const label = targetRole === 'testing_center' ? 'Testing Center' : targetRole.toUpperCase();
        showToast(`Signing out to switch to ${label} portal...`);
        logoutAndSwitch(targetRole);
      }
      return;
    }

    const guideBtn = e.target.closest('[data-guide]');
    if (guideBtn) {
      const g = GUIDE_DETAILS[guideBtn.getAttribute('data-guide')];
      if (g) openInfoModal(g.title, g.html, false);
      return;
    }

    if (!e.target.closest('.more-menu-wrap')) {
      $('moreMenuDropdown').classList.add('hidden');
    }
  });

  $('moreMenuBtn').addEventListener('click', (e) => {
    e.stopPropagation();
    $('moreMenuDropdown').classList.toggle('hidden');
  });

  // --- UNIVERSAL PROFILE EDITOR (FARMER, TESTING CENTER, ADMIN) ---
  function populateUniversalProfileForm() {
    const u = state.user;
    const p = state.profile || {};
    $('profFullName').value = u.full_name || '';
    $('profEmail').value = u.email || '';
    $('profPhone').value = p.phone || '';
    $('profVillage').value = p.village || '';
    $('profDistrict').value = p.district || '';
    $('profState').value = p.state || '';
    $('profAcres').value = p.farm_size_acres ?? 0;
    $('profCrop').value = p.primary_crop || '';
    $('profSoilType').value = p.soil_type || 'Loamy';
    $('profIrrigation').value = p.irrigation_method || 'Drip Irrigation';
    $('profLabName').value = p.lab_name || '';
    $('profExp').value = p.experience_years ?? 0;
    $('profLang').value = p.preferred_language || state.lang || 'en';
    $('profBio').value = p.bio || '';
    $('profileUpdatedAt').textContent = `Last saved: ${formatDateTime(p.updated_at)}`;

    const isFarmer = u.role === 'farmer';
    $('profFarmerOnlyRow').classList.toggle('hidden', !isFarmer);
    $('profLabWrap').classList.toggle('hidden', isFarmer);
  }

  $('universalProfileForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = {
      full_name: $('profFullName').value.trim(),
      phone: $('profPhone').value.trim(),
      village: $('profVillage').value.trim(),
      district: $('profDistrict').value.trim(),
      state: $('profState').value.trim(),
      farm_size_acres: $('profAcres').value,
      primary_crop: $('profCrop').value.trim(),
      soil_type: $('profSoilType').value,
      irrigation_method: $('profIrrigation').value,
      lab_name: $('profLabName').value.trim(),
      experience_years: $('profExp').value,
      preferred_language: $('profLang').value,
      bio: $('profBio').value.trim(),
    };
    try {
      const data = await api('/api/profile', {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      state.user = data.user;
      state.profile = data.profile;
      setLanguage(payload.preferred_language);
      updateUserChrome();
      populateUniversalProfileForm();
      showToast('Profile saved to database!');
    } catch (err) {
      showToast(err.message, true);
    }
  });

  // --- FARMER DASHBOARD, SOIL TESTS, CROPS ---
  async function loadFarmerDashboard() {
    $('farmerGreeting').textContent = `Welcome, ${state.user.full_name}`;
    await Promise.all([loadFarmerSoilTests(), loadFarmerCrops()]);
    const p = state.profile || {};
    $('fKpiAcres').textContent = `${Number(p.farm_size_acres || 0)} ac`;
    $('fKpiCrop').textContent = p.primary_crop || 'Not set';
    $('fKpiSoil').textContent = String(state.farmerSoilTests.length);
    $('fKpiCrops').textContent = String(state.farmerCrops.length);

    const dashTbody = $('farmerDashSoilTbody');
    const recent = state.farmerSoilTests.slice(0, 5);
    dashTbody.innerHTML = recent.length
      ? recent.map((t) => `
          <tr>
            <td><strong>${esc(t.sample_code)}</strong></td>
            <td>${esc(t.field_name)}</td>
            <td>${esc(t.testing_center_name || 'Any Verified Center')}</td>
            <td>pH: <strong>${esc(t.ph_level ?? '—')}</strong> (${esc(t.nitrogen_n ?? '—')}/${esc(t.phosphorus_p ?? '—')}/${esc(t.potassium_k ?? '—')})</td>
            <td><span class="badge ${soilStatusBadgeClass(t.status)}">${esc(t.status)}</span></td>
            <td>${esc(t.recommendation || 'Pending evaluation')}</td>
          </tr>
        `).join('')
      : '<tr><td colspan="6" class="muted">No soil samples booked yet.</td></tr>';
  }

  async function loadVerifiedTestingCenters() {
    const sel = $('fSoilTestingCenter');
    if (!sel) return;
    try {
      const data = await api('/api/testing-centers');
      const centers = data.testingCenters || [];
      if (!centers.length) {
        sel.innerHTML = '<option value="">No verified testing centers available yet</option>';
        return;
      }
      sel.innerHTML = centers.map((c) => {
        const loc = [c.village, c.district].filter(Boolean).join(', ');
        return `<option value="${c.id}">${esc(c.lab_name)}${loc ? ` (${esc(loc)})` : ''}</option>`;
      }).join('');
    } catch {
      sel.innerHTML = '<option value="">Could not load testing centers</option>';
    }
  }

  async function loadFarmerSoilTests() {
    const [data] = await Promise.all([
      api('/api/soil-tests'),
      loadVerifiedTestingCenters(),
    ]);
    state.farmerSoilTests = data.soilTests || [];
    const tbody = $('farmerSoilTbody');
    if (!tbody) return;
    if (!state.farmerSoilTests.length) {
      tbody.innerHTML = '<tr><td colspan="8" class="muted">No soil tests recorded yet. Book a pickup on the left.</td></tr>';
      return;
    }

    tbody.innerHTML = state.farmerSoilTests.map((t) => {
      const npk = `${t.nitrogen_n ?? '—'} / ${t.phosphorus_p ?? '—'} / ${t.potassium_k ?? '—'}`;
      return `
        <tr>
          <td><strong>${esc(t.sample_code)}</strong><div class="muted small">${esc(t.soil_texture)}</div></td>
          <td>${esc(t.field_name)}</td>
          <td><strong>${esc(t.testing_center_name || 'Assigned Center')}</strong></td>
          <td>pH: <strong>${esc(t.ph_level ?? '—')}</strong><div class="muted small">NPK: ${esc(npk)}</div></td>
          <td>${t.moisture_pct !== null && t.moisture_pct !== undefined ? `${esc(t.moisture_pct)}%` : '—'}</td>
          <td><span class="badge ${soilStatusBadgeClass(t.status)}">${esc(t.status)}</span></td>
          <td>${esc(t.recommendation || 'Pending lab evaluation')}</td>
          <td class="toolbar">
            <button type="button" class="btn btn-sm btn-outline" data-report-soil="${t.id}">Report</button>
            <button type="button" class="btn btn-danger-sm" data-del-soil="${t.id}">Delete</button>
          </td>
        </tr>
      `;
    }).join('');

    tbody.querySelectorAll('[data-report-soil]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const sid = Number(btn.getAttribute('data-report-soil'));
        const t = state.farmerSoilTests.find((x) => x.id === sid);
        if (!t) return;
        openInfoModal(`Soil Health Report — ${t.sample_code}`, `
          <div style="display:flex;flex-direction:column;gap:10px;font-size:0.9rem;">
            <p><strong>Farmer:</strong> ${esc(t.farmer_name)} &nbsp;|&nbsp; <strong>Plot:</strong> ${esc(t.field_name)}</p>
            <p><strong>Testing Center:</strong> ${esc(t.testing_center_name || 'Assigned Center')}</p>
            <p><strong>Status:</strong> ${esc(t.status)} &nbsp;|&nbsp; <strong>Texture:</strong> ${esc(t.soil_texture)}</p>
            <p><strong>pH:</strong> ${esc(t.ph_level ?? 'Pending')} &nbsp;|&nbsp; <strong>EC:</strong> ${esc(t.ec_ds_m ?? '—')} dS/m &nbsp;|&nbsp; <strong>Moisture:</strong> ${esc(t.moisture_pct ?? '—')}%</p>
            <p><strong>NPK (kg/ha):</strong> N = ${esc(t.nitrogen_n ?? '—')}, P = ${esc(t.phosphorus_p ?? '—')}, K = ${esc(t.potassium_k ?? '—')}</p>
            <p><strong>Organic Carbon:</strong> ${esc(t.organic_carbon ?? '—')}%</p>
            <p><strong>Collected By:</strong> ${esc(t.collected_by || 'Pending')} &nbsp;|&nbsp; <strong>Tested By:</strong> ${esc(t.tested_by || 'Pending')}</p>
            <div style="padding:12px;background:#dcfce7;color:#14532d;border-radius:10px;">
              <strong>Agronomist Recommendation:</strong><br/>${esc(t.recommendation || 'Lab analysis in progress.')}
            </div>
          </div>
        `, true);
      });
    });

    tbody.querySelectorAll('[data-del-soil]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        try {
          await api(`/api/soil-tests/${btn.getAttribute('data-del-soil')}`, { method: 'DELETE' });
          await loadFarmerSoilTests();
          showToast('Soil test removed.');
        } catch (err) {
          showToast(err.message, true);
        }
      });
    });
  }

  $('refreshFarmerSoilBtn').addEventListener('click', loadFarmerSoilTests);

  $('farmerSoilForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await api('/api/soil-tests', {
        method: 'POST',
        body: JSON.stringify({
          field_name: $('fSoilField').value.trim(),
          testing_center_id: $('fSoilTestingCenter').value,
          soil_texture: $('fSoilTexture').value,
          moisture_pct: $('fSoilMoisture').value,
          ph_level: $('fSoilPh').value,
          nitrogen_n: $('fSoilN').value,
          phosphorus_p: $('fSoilP').value,
          potassium_k: $('fSoilK').value,
          recommendation: $('fSoilNotes').value.trim(),
        }),
      });
      e.target.reset();
      await loadFarmerSoilTests();
      showToast('Soil sample pickup booked & saved to database!');
    } catch (err) {
      showToast(err.message, true);
    }
  });

  async function loadFarmerCrops() {
    const data = await api('/api/crops');
    state.farmerCrops = data.crops || [];
    const tbody = $('farmerCropsTbody');
    if (!tbody) return;
    if (!state.farmerCrops.length) {
      tbody.innerHTML = '<tr><td colspan="7" class="muted">No crop records yet. Add one on the left.</td></tr>';
      return;
    }

    tbody.innerHTML = state.farmerCrops.map((c) => `
      <tr>
        <td><strong>${esc(c.crop_name)}</strong></td>
        <td>${esc(c.season)}</td>
        <td>${esc(c.area_acres)} ac</td>
        <td>${esc(c.sowing_date)}</td>
        <td><span class="badge ${c.health_status === 'Healthy' ? 'badge-success' : 'badge-pending'}">${esc(c.health_status)}</span></td>
        <td>${esc(c.notes || '—')}</td>
        <td><button type="button" class="btn btn-danger-sm" data-del-crop="${c.id}">Delete</button></td>
      </tr>
    `).join('');

    tbody.querySelectorAll('[data-del-crop]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        try {
          await api(`/api/crops/${btn.getAttribute('data-del-crop')}`, { method: 'DELETE' });
          await loadFarmerCrops();
          showToast('Crop record deleted.');
        } catch (err) {
          showToast(err.message, true);
        }
      });
    });
  }

  $('farmerCropForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await api('/api/crops', {
        method: 'POST',
        body: JSON.stringify({
          crop_name: $('fCropName').value.trim(),
          season: $('fCropSeason').value.trim(),
          area_acres: $('fCropArea').value,
          sowing_date: $('fCropSowing').value,
          health_status: $('fCropHealth').value,
          notes: $('fCropNotes').value.trim(),
        }),
      });
      e.target.reset();
      $('fCropSeason').value = 'Rabi 2026';
      $('fCropArea').value = '1.5';
      await loadFarmerCrops();
      showToast('Crop record saved to database!');
    } catch (err) {
      showToast(err.message, true);
    }
  });

  // --- MARKETPLACE & CART ---
  function categoryEmoji(cat) {
    if (cat === 'Equipment') return '🚿';
    if (cat === 'Seeds') return '🌱';
    if (cat === 'Farmer Produce') return '🌾';
    if (cat === 'Wholesale') return '📦';
    return '🧪';
  }

  async function loadMarketplace() {
    const type = encodeURIComponent(state.mktType);
    const search = encodeURIComponent($('mktSearchInput').value.trim());
    const data = await api(`/api/marketplace?type=${type}&search=${search}`);
    state.mktListings = data.listings || [];
    const grid = $('mktGrid');

    if (!state.mktListings.length) {
      grid.innerHTML = '<div class="card panel muted">No marketplace listings found for this filter.</div>';
      return;
    }

    grid.innerHTML = state.mktListings.map((item) => {
      const oos = !item.in_stock || item.stock_qty <= 0;
      return `
        <article class="card mkt-card">
          <div class="mkt-card-media">
            <span class="mkt-cat-tag">${esc(item.category)}</span>
            ${oos ? '<span class="mkt-oos-tag">Out of Stock</span>' : ''}
            <span>${categoryEmoji(item.category)}</span>
          </div>
          <div class="mkt-card-body">
            <div class="mkt-title-row">
              <h4>${esc(item.title)}</h4>
              <span class="mkt-rating">★ ${esc(item.rating)}</span>
            </div>
            <p class="muted small">${esc(item.description)}</p>
            <div class="muted small">Seller: ${esc(item.seller_name)} • ${esc(item.location)}</div>
            <div class="mkt-card-footer">
              <div>
                <div class="mkt-price">₹${Number(item.price).toLocaleString('en-IN')}</div>
                <div class="muted small">${esc(item.unit)}</div>
              </div>
              <div class="toolbar">
                <button type="button" class="btn btn-sm btn-outline" data-mkt-details="${item.id}">Details</button>
                <button type="button" class="btn btn-sm btn-primary" data-mkt-add="${item.id}" ${oos ? 'disabled' : ''}>Add</button>
              </div>
            </div>
          </div>
        </article>
      `;
    }).join('');

    grid.querySelectorAll('[data-mkt-details]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = Number(btn.getAttribute('data-mkt-details'));
        const item = state.mktListings.find((x) => x.id === id);
        if (!item) return;
        openInfoModal(item.title, `
          <div style="display:flex;flex-direction:column;gap:8px;font-size:0.92rem;">
            <p><strong>Category:</strong> ${esc(item.category)} (${esc(item.listing_type)})</p>
            <p><strong>Seller:</strong> ${esc(item.seller_name)} — ${esc(item.location)}</p>
            <p><strong>Price:</strong> ₹${Number(item.price).toLocaleString('en-IN')} ${esc(item.unit)}</p>
            <p><strong>Available Stock:</strong> ${esc(item.stock_qty)}</p>
            <p>${esc(item.description)}</p>
          </div>
        `, false);
      });
    });

    grid.querySelectorAll('[data-mkt-add]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = Number(btn.getAttribute('data-mkt-add'));
        const item = state.mktListings.find((x) => x.id === id);
        if (!item) return;
        const existing = state.cart.find((c) => c.id === item.id);
        if (existing) existing.qty += 1;
        else state.cart.push({ id: item.id, title: item.title, price: item.price, unit: item.unit, qty: 1 });
        saveCart();
        showToast(`Added "${item.title}" to cart.`);
      });
    });
  }

  document.querySelectorAll('[data-mkt-type]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.mktType = btn.getAttribute('data-mkt-type');
      document.querySelectorAll('[data-mkt-type]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      loadMarketplace();
    });
  });

  $('mktSearchInput').addEventListener('input', loadMarketplace);

  $('openListProductBtn').addEventListener('click', () => {
    const p = state.profile || {};
    $('mktNewLocation').value = [p.village, p.district].filter(Boolean).join(', ') || 'Karnataka';
    $('listProductModal').classList.remove('hidden');
  });

  $('listProductForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await api('/api/marketplace', {
        method: 'POST',
        body: JSON.stringify({
          listing_type: $('mktNewType').value,
          category: $('mktNewCategory').value,
          title: $('mktNewTitle').value.trim(),
          price: $('mktNewPrice').value,
          unit: $('mktNewUnit').value.trim(),
          stock_qty: $('mktNewQty').value,
          location: $('mktNewLocation').value.trim(),
          description: $('mktNewDesc').value.trim(),
        }),
      });
      $('listProductModal').classList.add('hidden');
      e.target.reset();
      await loadMarketplace();
      showToast('Listing published to Marketplace database!');
    } catch (err) {
      showToast(err.message, true);
    }
  });

  function saveCart() {
    localStorage.setItem('agripulse_cart', JSON.stringify(state.cart));
    updateCartBadge();
  }

  function updateCartBadge() {
    const count = state.cart.reduce((sum, i) => sum + i.qty, 0);
    $('cartCountBadge').textContent = String(count);
  }

  function renderCartModal() {
    const body = $('cartItemsBody');
    if (!state.cart.length) {
      body.innerHTML = '<div class="muted">Your marketplace cart is empty.</div>';
      $('cartTotalPrice').textContent = '₹0';
    } else {
      body.innerHTML = state.cart.map((c, idx) => `
        <div class="cart-item-row">
          <div>
            <strong>${esc(c.title)}</strong>
            <div class="muted small">₹${Number(c.price).toLocaleString('en-IN')} ${esc(c.unit)} × ${c.qty}</div>
          </div>
          <div class="toolbar">
            <button type="button" class="btn btn-sm btn-outline" data-cart-dec="${idx}">-</button>
            <span><strong>${c.qty}</strong></span>
            <button type="button" class="btn btn-sm btn-outline" data-cart-inc="${idx}">+</button>
            <button type="button" class="btn btn-danger-sm" data-cart-rem="${idx}">×</button>
          </div>
        </div>
      `).join('');

      const total = state.cart.reduce((sum, c) => sum + c.price * c.qty, 0);
      $('cartTotalPrice').textContent = `₹${total.toLocaleString('en-IN')}`;

      body.querySelectorAll('[data-cart-dec]').forEach((b) => b.addEventListener('click', () => {
        const i = Number(b.getAttribute('data-cart-dec'));
        if (state.cart[i].qty > 1) state.cart[i].qty -= 1;
        else state.cart.splice(i, 1);
        saveCart();
        renderCartModal();
      }));
      body.querySelectorAll('[data-cart-inc]').forEach((b) => b.addEventListener('click', () => {
        const i = Number(b.getAttribute('data-cart-inc'));
        state.cart[i].qty += 1;
        saveCart();
        renderCartModal();
      }));
      body.querySelectorAll('[data-cart-rem]').forEach((b) => b.addEventListener('click', () => {
        state.cart.splice(Number(b.getAttribute('data-cart-rem')), 1);
        saveCart();
        renderCartModal();
      }));
    }
    const p = state.profile || {};
    if (!$('cartAddress').value) {
      $('cartAddress').value = [p.village, p.district, p.state].filter(Boolean).join(', ');
    }
    $('cartModal').classList.remove('hidden');
  }

  $('cartNavBtn').addEventListener('click', renderCartModal);

  $('placeOrderBtn').addEventListener('click', async () => {
    if (!state.cart.length) {
      showToast('Your cart is empty.', true);
      return;
    }
    try {
      const data = await api('/api/marketplace/orders', {
        method: 'POST',
        body: JSON.stringify({
          items: state.cart,
          delivery_address: $('cartAddress').value.trim(),
        }),
      });
      state.cart = [];
      saveCart();
      $('cartModal').classList.add('hidden');
      showToast(`Order #${data.order.id} placed and saved to database!`);
    } catch (err) {
      showToast(err.message, true);
    }
  });

  $('openOrdersBtn').addEventListener('click', async () => {
    $('moreMenuDropdown').classList.add('hidden');
    try {
      const data = await api('/api/marketplace/orders');
      const orders = data.orders || [];
      const html = orders.length
        ? orders.map((o) => {
            const items = JSON.parse(o.items_json || '[]');
            return `
              <div class="service-item" style="margin-bottom:10px;">
                <strong>Order #${o.id} — ₹${Number(o.total_amount).toLocaleString('en-IN')} (${esc(o.status)})</strong>
                <div class="muted small">${esc(formatDateTime(o.created_at))} • ${esc(o.delivery_address)}</div>
                <div class="small" style="margin-top:4px;">${items.map((x) => `${esc(x.title)} × ${x.qty}`).join(', ')}</div>
              </div>
            `;
          }).join('')
        : '<p class="muted">You have not placed any marketplace orders yet.</p>';
      openInfoModal('My Marketplace Orders', html, false);
    } catch (err) {
      showToast(err.message, true);
    }
  });

  // --- WEATHER & INTERACTIVE GPS MAP ---
  function renderWeatherAndMap() {
    const reg = REGIONS[state.selectedRegion] || REGIONS.devanahalli;
    $('wLocationName').textContent = reg.name;
    $('wLocationCoords').textContent = reg.sub;
    $('wTemp').textContent = reg.temp;
    $('wCond').textContent = reg.cond;
    $('wRain').textContent = reg.rain;
    $('wHumidity').textContent = reg.humidity;
    $('wWind').textContent = reg.wind;
    $('wForecastGrid').innerHTML = reg.forecast.map((d) => `
      <div class="forecast-day">
        <div>${esc(d.day)}</div>
        <strong>${esc(d.temp)}</strong>
        <div class="forecast-rain">💧 ${esc(d.rain)}</div>
      </div>
    `).join('');

    $('mapPinPopup').classList.add('hidden');
    drawInteractiveMap(reg);
  }

  function drawInteractiveMap(reg) {
    const canvas = $('gpsMapCanvas');
    if (!canvas) return;
    const rect = canvas.parentElement.getBoundingClientRect();
    const w = Math.max(rect.width || 540, 320);
    const h = 310;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Warm map terrain background
    ctx.fillStyle = '#efe9d5';
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    const z = state.mapZoom;
    ctx.translate(w * 0.5, h * 0.5);
    ctx.scale(z, z);
    ctx.translate(-w * 0.5, -h * 0.5);

    // Agricultural green patches
    ctx.fillStyle = '#dcecd4';
    ctx.fillRect(w * 0.08, h * 0.12, w * 0.28, h * 0.24);
    ctx.fillRect(w * 0.62, h * 0.56, w * 0.30, h * 0.32);
    ctx.fillStyle = '#d3e5f5';
    ctx.beginPath();
    ctx.ellipse(w * 0.22, h * 0.72, 46, 22, 0.2, 0, Math.PI * 2);
    ctx.fill();

    // Secondary roads
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, h * 0.35);
    ctx.lineTo(w, h * 0.48);
    ctx.moveTo(w * 0.38, 0);
    ctx.lineTo(w * 0.54, h);
    ctx.moveTo(w * 0.12, h * 0.85);
    ctx.lineTo(w * 0.88, h * 0.18);
    ctx.stroke();

    // Highway NH / AH43
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(0, h * 0.24);
    ctx.quadraticCurveTo(w * 0.5, h * 0.36, w, h * 0.62);
    ctx.stroke();

    // Highway shield label
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(w * 0.26, h * 0.26, 46, 18);
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1;
    ctx.strokeRect(w * 0.26, h * 0.26, 46, 18);
    ctx.fillStyle = '#334155';
    ctx.font = 'bold 10px sans-serif';
    ctx.fillText('NH-207', w * 0.27, h * 0.26 + 13);

    ctx.fillStyle = '#475569';
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText(reg.name.split(',')[0], w * 0.44, h * 0.42);

    // Draw clickable blue markers
    reg._screenPins = reg.pins.map((pin) => {
      const px = pin.x * w;
      const py = pin.y * h;

      // Pin shadow
      ctx.fillStyle = 'rgba(0,0,0,0.2)';
      ctx.beginPath();
      ctx.ellipse(px, py + 2, 7, 3, 0, 0, Math.PI * 2);
      ctx.fill();

      // Blue teardrop marker
      ctx.fillStyle = '#2563eb';
      ctx.beginPath();
      ctx.arc(px, py - 14, 10, Math.PI, 0, false);
      ctx.lineTo(px, py);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(px, py - 14, 4, 0, Math.PI * 2);
      ctx.fill();

      return { ...pin, px, py };
    });

    ctx.restore();
  }

  $('weatherRegionSelect').addEventListener('change', (e) => {
    state.selectedRegion = e.target.value;
    renderWeatherAndMap();
  });

  $('detectGpsBtn').addEventListener('click', () => {
    if (!navigator.geolocation) {
      showToast('GPS detected regional zone: Devanahalli, Bengaluru Rural.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude.toFixed(2);
        const lon = pos.coords.longitude.toFixed(2);
        $('wLocationCoords').textContent = `GPS Confirmed (${lat}°N, ${lon}°E)`;
        showToast(`GPS coordinates locked (${lat}°N, ${lon}°E).`);
      },
      () => {
        showToast('Using regional farm station: ' + REGIONS[state.selectedRegion].name);
      },
      { timeout: 3500 }
    );
  });

  $('mapZoomIn').addEventListener('click', () => {
    state.mapZoom = Math.min(state.mapZoom + 0.2, 1.8);
    drawInteractiveMap(REGIONS[state.selectedRegion]);
  });

  $('mapZoomOut').addEventListener('click', () => {
    state.mapZoom = Math.max(state.mapZoom - 0.2, 0.8);
    drawInteractiveMap(REGIONS[state.selectedRegion]);
  });

  $('gpsMapCanvas').addEventListener('click', (e) => {
    const reg = REGIONS[state.selectedRegion];
    const rect = e.target.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;
    const z = state.mapZoom;
    const w = rect.width;
    const h = rect.height;

    // Reverse zoom transform
    const mapX = (clickX - w * 0.5) / z + w * 0.5;
    const mapY = (clickY - h * 0.5) / z + h * 0.5;

    const hit = (reg._screenPins || []).find((p) => {
      const dx = mapX - p.px;
      const dy = mapY - (p.py - 10);
      return Math.hypot(dx, dy) < 22;
    });

    const popup = $('mapPinPopup');
    if (hit) {
      popup.innerHTML = `
        <div>
          <strong>${esc(hit.title)}</strong> <span class="badge badge-collected">${esc(hit.type)} • ${esc(hit.dist)}</span>
          <div class="muted small">${esc(hit.info)}</div>
        </div>
        <button type="button" class="btn btn-sm btn-primary" data-nav="soilBooking">Book Test</button>
      `;
      popup.classList.remove('hidden');
    } else {
      popup.classList.add('hidden');
    }
  });

  // --- NPK DOSAGE CALCULATOR ---
  $('npkCalcForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const crop = $('calcCrop').value;
    const acres = Number($('calcAcres').value) || 1;
    const ph = Number($('calcPh').value) || 6.5;
    const baseRates = {
      paddy: { n: 40, p: 20, k: 20 },
      ragi: { n: 25, p: 15, k: 12 },
      tomato: { n: 45, p: 25, k: 30 },
      sugarcane: { n: 90, p: 35, k: 45 },
      groundnut: { n: 12, p: 25, k: 18 },
    };
    const r = baseRates[crop] || baseRates.paddy;
    const limeNote = ph < 5.8
      ? `Soil is acidic (pH ${ph}). Add ${Math.round(150 * acres)} kg agricultural lime before sowing.`
      : (ph > 7.8 ? `Soil is alkaline (pH ${ph}). Add ${Math.round(120 * acres)} kg gypsum.` : `Soil pH (${ph}) is in optimal range.`);

    const box = $('calcResultBox');
    box.innerHTML = `
      <strong>Recommended Plan for ${acres} acre(s):</strong><br/>
      • Urea (Nitrogen): <strong>${Math.round(r.n * acres * 2.17)} kg</strong><br/>
      • DAP / SSP (Phosphorus): <strong>${Math.round(r.p * acres * 2.2)} kg</strong><br/>
      • MOP (Potash): <strong>${Math.round(r.k * acres * 1.67)} kg</strong><br/>
      <div style="margin-top:6px;">${limeNote}</div>
    `;
    box.classList.remove('hidden');
  });

  // --- TESTING CENTER PORTAL ---
  async function loadTestingCenterDashboard() {
    $('labGreeting').textContent = `${state.user.full_name} — Soil Testing Portal`;
    const [soilData, farmersData] = await Promise.all([
      api('/api/soil-tests'),
      api('/api/farmers-list'),
    ]);
    state.labSoilTests = soilData.soilTests || [];
    state.labFarmers = farmersData.farmers || [];

    $('lKpiTotal').textContent = String(state.labSoilTests.length);
    $('lKpiPending').textContent = String(state.labSoilTests.filter((t) => t.status === 'Pending').length);
    $('lKpiActive').textContent = String(state.labSoilTests.filter((t) => ['Sample Collected', 'Testing In Progress'].includes(t.status)).length);
    $('lKpiDone').textContent = String(state.labSoilTests.filter((t) => ['Completed', 'Action Needed'].includes(t.status)).length);
    renderLabSoilTable();
  }

  function renderLabSoilTable() {
    const search = $('labSearchInput').value.trim().toLowerCase();
    const statusFilter = $('labStatusFilter').value;
    const filtered = state.labSoilTests.filter((t) => {
      if (statusFilter && t.status !== statusFilter) return false;
      if (search) {
        const hay = `${t.sample_code} ${t.farmer_name} ${t.field_name} ${t.village || ''}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });

    const tbody = $('labSoilTbody');
    if (!filtered.length) {
      tbody.innerHTML = '<tr><td colspan="10" class="muted">No soil samples match your filter.</td></tr>';
      return;
    }

    tbody.innerHTML = filtered.map((t) => {
      const staffInfo = [t.collected_by ? `Col: ${t.collected_by}` : '', t.tested_by ? `Lab: ${t.tested_by}` : ''].filter(Boolean).join(' | ') || 'Not assigned';
      return `
        <tr>
          <td><strong>${esc(t.sample_code)}</strong><div class="muted small">${esc(t.soil_texture)}</div></td>
          <td><strong>${esc(t.farmer_name)}</strong><div class="muted small">${esc(t.village || t.farmer_email)} ${t.farmer_phone ? `• ${esc(t.farmer_phone)}` : ''}</div></td>
          <td>${esc(t.field_name)}</td>
          <td>pH: <strong>${esc(t.ph_level ?? '—')}</strong><div class="muted small">EC: ${esc(t.ec_ds_m ?? '—')}</div></td>
          <td>${esc(t.nitrogen_n ?? '—')} / ${esc(t.phosphorus_p ?? '—')} / ${esc(t.potassium_k ?? '—')}</td>
          <td>${esc(t.moisture_pct ?? '—')}%</td>
          <td><span class="badge ${soilStatusBadgeClass(t.status)}">${esc(t.status)}</span></td>
          <td class="muted small">${esc(staffInfo)}</td>
          <td>${esc(t.recommendation || '—')}</td>
          <td class="toolbar">
            ${t.status === 'Pending' ? `<button type="button" class="btn btn-sm btn-primary" data-lab-collect="${t.id}">Mark Collected</button>` : ''}
            <button type="button" class="btn btn-sm btn-outline" data-lab-edit="${t.id}">Test &amp; Status</button>
          </td>
        </tr>
      `;
    }).join('');

    tbody.querySelectorAll('[data-lab-collect]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        try {
          await api(`/api/soil-tests/${btn.getAttribute('data-lab-collect')}`, {
            method: 'PUT',
            body: JSON.stringify({ status: 'Sample Collected' }),
          });
          await loadTestingCenterDashboard();
          showToast('Sample marked as Collected in database!');
        } catch (err) {
          showToast(err.message, true);
        }
      });
    });

    tbody.querySelectorAll('[data-lab-edit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const row = state.labSoilTests.find((x) => x.id === Number(btn.getAttribute('data-lab-edit')));
        if (row) openSoilEditModal(row);
      });
    });
  }

  $('labSearchInput').addEventListener('input', renderLabSoilTable);
  $('labStatusFilter').addEventListener('change', renderLabSoilTable);
  $('labRefreshBtn').addEventListener('click', async () => {
    await loadTestingCenterDashboard();
    showToast('Soil sample queue refreshed.');
  });

  $('labCollectSampleBtn').addEventListener('click', () => {
    $('soilModalTitle').textContent = 'Collect New Soil Sample';
    $('soilFarmerSelectWrap').classList.remove('hidden');
    $('editSoilFarmerId').innerHTML = state.labFarmers.map((f) => (
      `<option value="${f.id}">${esc(f.full_name)} (${esc(f.village || f.email)})</option>`
    )).join('');
    $('adminSoilForm').reset();
    $('editSoilId').value = '';
    $('editSoilTexture').value = 'Loamy';
    $('editSoilStatus').value = 'Sample Collected';
    $('soilModal').classList.remove('hidden');
  });

  function openSoilEditModal(row) {
    $('soilModalTitle').textContent = `Update Soil Test (${row.sample_code})`;
    $('soilFarmerSelectWrap').classList.add('hidden');
    $('editSoilId').value = row.id;
    $('editSoilField').value = row.field_name || '';
    $('editSoilPh').value = row.ph_level ?? '';
    $('editSoilN').value = row.nitrogen_n ?? '';
    $('editSoilP').value = row.phosphorus_p ?? '';
    $('editSoilK').value = row.potassium_k ?? '';
    $('editSoilOc').value = row.organic_carbon ?? '';
    $('editSoilMoisture').value = row.moisture_pct ?? '';
    $('editSoilEc').value = row.ec_ds_m ?? '';
    $('editSoilStatus').value = row.status || 'Sample Collected';
    $('editSoilTexture').value = row.soil_texture || 'Loamy';
    $('editSoilRec').value = row.recommendation || '';
    $('soilModal').classList.remove('hidden');
  }

  // --- ADMIN PORTAL ---
  document.querySelectorAll('[data-admin-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tab = btn.getAttribute('data-admin-tab');
      document.querySelectorAll('[data-admin-tab]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      $('adminTabLoginHistory').classList.toggle('hidden', tab !== 'loginHistory');
      $('adminTabTestingCenters').classList.toggle('hidden', tab !== 'testingCenters');
      $('adminTabFarmers').classList.toggle('hidden', tab !== 'farmers');
      $('adminTabSoil').classList.toggle('hidden', tab !== 'soil');
      $('adminTabCrops').classList.toggle('hidden', tab !== 'crops');
      $('adminTabDbInspector').classList.toggle('hidden', tab !== 'dbInspector');
    });
  });

  async function loadAdminDashboard() {
    await Promise.all([
      loadAdminOverview(),
      loadAdminLoginHistory(),
      loadAdminTestingCenters(),
      loadAdminFarmers(),
      loadAdminSoilTests(),
      loadAdminCrops(),
    ]);
  }

  async function loadAdminTestingCenters() {
    const data = await api('/api/admin/testing-centers');
    const centers = data.testingCenters || [];
    const pendingCount = centers.filter((c) => c.verification_status === 'Pending').length;
    const badgeEl = $('adminPendingLabsBadge');
    badgeEl.textContent = String(pendingCount);
    badgeEl.classList.toggle('hidden', pendingCount === 0);

    const tbody = $('adminTestingCentersTbody');
    if (!centers.length) {
      tbody.innerHTML = '<tr><td colspan="7" class="muted">No testing centers registered yet.</td></tr>';
      return;
    }

    tbody.innerHTML = centers.map((c) => {
      const loc = [c.village, c.district, c.state].filter(Boolean).join(', ') || '—';
      const statusCls = c.verification_status === 'Verified'
        ? 'badge-success'
        : (c.verification_status === 'Rejected' ? 'badge-failed' : 'badge-pending');

      return `
        <tr>
          <td>#${esc(c.id)}</td>
          <td><strong>${esc(c.lab_name)}</strong></td>
          <td>${esc(c.full_name)}<div class="muted small">${esc(c.email)}</div></td>
          <td>${esc(loc)}<div class="muted small">${esc(c.phone || 'No phone')}</div></td>
          <td>${esc(c.assigned_tests)} sample(s)</td>
          <td><span class="badge ${statusCls}">${esc(c.verification_status)}</span></td>
          <td class="toolbar">
            ${c.verification_status !== 'Verified' ? `<button type="button" class="btn btn-sm btn-primary" data-verify-center="${c.id}" data-verify-status="Verified">Approve</button>` : ''}
            ${c.verification_status !== 'Rejected' ? `<button type="button" class="btn btn-danger-sm" data-verify-center="${c.id}" data-verify-status="Rejected">Reject</button>` : ''}
          </td>
        </tr>
      `;
    }).join('');

    tbody.querySelectorAll('[data-verify-center]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const cid = btn.getAttribute('data-verify-center');
        const nextStatus = btn.getAttribute('data-verify-status');
        try {
          await api(`/api/admin/testing-centers/${cid}/verify`, {
            method: 'PUT',
            body: JSON.stringify({ status: nextStatus }),
          });
          await Promise.all([loadAdminTestingCenters(), loadAdminOverview()]);
          showToast(`Testing Center marked as ${nextStatus}!`);
        } catch (err) {
          showToast(err.message, true);
        }
      });
    });
  }

  $('adminRefreshAllBtn').addEventListener('click', async () => {
    await loadAdminDashboard();
    showToast('All databases refreshed.');
  });

  async function loadAdminOverview() {
    const data = await api('/api/admin/overview');
    const s = data.stats;
    $('aKpiLogins').textContent = String(s.totalLogins);
    $('aKpiFailed').textContent = `${s.failedLogins} failed attempts`;
    $('aKpiFarmers').textContent = String(s.totalFarmers);
    $('aKpiUsers').textContent = `${s.totalUsers} total accounts`;
    $('aKpiSoil').textContent = String(s.totalSoilTests);
    $('aKpiPendingSoil').textContent = `${s.pendingSoilTests} pending / action`;
    $('aKpiCrops').textContent = String(s.totalCrops);
    $('aKpiOrders').textContent = `${s.totalOrders || 0} marketplace orders`;

    $('adminDbTablesTbody').innerHTML = (data.tables || []).map((t) => `
      <tr>
        <td><code>${esc(t.name)}</code></td>
        <td>${esc(t.label)}</td>
        <td><strong>${esc(t.rows)}</strong></td>
        <td class="toolbar">
          <button type="button" class="btn btn-sm btn-primary" data-inspect-table="${esc(t.name)}">Inspect Rows</button>
          <a class="btn btn-sm btn-outline" href="/api/admin/export/${esc(t.name)}?format=csv">CSV</a>
          <a class="btn btn-sm btn-outline" href="/api/admin/export/${esc(t.name)}?format=json">JSON</a>
        </td>
      </tr>
    `).join('');

    $('adminDbTablesTbody').querySelectorAll('[data-inspect-table]').forEach((btn) => {
      btn.addEventListener('click', () => inspectDbTable(btn.getAttribute('data-inspect-table')));
    });
  }

  async function inspectDbTable(tableName) {
    try {
      const data = await api(`/api/admin/table/${encodeURIComponent(tableName)}`);
      $('dbPreviewTitle').textContent = `Table: ${data.table} (${data.rows.length} rows shown)`;
      if (!data.rows.length) {
        $('dbPreviewThead').innerHTML = '';
        $('dbPreviewTbody').innerHTML = '<tr><td class="muted">No rows in this table yet.</td></tr>';
      } else {
        $('dbPreviewThead').innerHTML = `<tr>${data.columns.map((c) => `<th>${esc(c)}</th>`).join('')}</tr>`;
        $('dbPreviewTbody').innerHTML = data.rows.map((row) => (
          `<tr>${data.columns.map((c) => `<td class="small">${esc(row[c] ?? '—')}</td>`).join('')}</tr>`
        )).join('');
      }
      $('dbTablePreviewCard').classList.remove('hidden');
    } catch (err) {
      showToast(err.message, true);
    }
  }

  $('closeDbPreviewBtn').addEventListener('click', () => $('dbTablePreviewCard').classList.add('hidden'));

  async function loadAdminLoginHistory() {
    const search = encodeURIComponent($('loginSearchInput').value.trim());
    const status = encodeURIComponent($('loginStatusFilter').value);
    const data = await api(`/api/admin/login-history?search=${search}&status=${status}`);
    state.adminLoginHistory = data.loginHistory || [];
    const tbody = $('adminLoginHistoryTbody');
    if (!state.adminLoginHistory.length) {
      tbody.innerHTML = '<tr><td colspan="8" class="muted">No matching login history records found.</td></tr>';
      return;
    }

    tbody.innerHTML = state.adminLoginHistory.map((row) => {
      const statusCls = row.status === 'SUCCESS' ? 'badge-success' : (row.status === 'SIGNUP' ? 'badge-signup' : 'badge-failed');
      const roleCls = row.role === 'admin' ? 'badge-admin' : (row.role === 'testing_center' ? 'badge-testing_center' : 'badge-farmer');
      return `
        <tr>
          <td>#${esc(row.id)}</td>
          <td><strong>${esc(row.full_name)}</strong></td>
          <td>${esc(row.email)}</td>
          <td><span class="badge ${roleCls}">${esc(row.role)}</span></td>
          <td><span class="badge ${statusCls}">${esc(row.status)}</span></td>
          <td><code>${esc(row.ip_address)}</code></td>
          <td class="muted small">${esc(row.user_agent)}</td>
          <td>${esc(formatDateTime(row.logged_in_at))}</td>
        </tr>
      `;
    }).join('');
  }

  $('loginSearchInput').addEventListener('input', loadAdminLoginHistory);
  $('loginStatusFilter').addEventListener('change', loadAdminLoginHistory);

  async function loadAdminFarmers() {
    const data = await api('/api/admin/farmers');
    state.adminFarmers = data.farmers || [];
    const tbody = $('adminFarmersTbody');
    if (!state.adminFarmers.length) {
      tbody.innerHTML = '<tr><td colspan="9" class="muted">No farmer accounts registered yet.</td></tr>';
      return;
    }

    tbody.innerHTML = state.adminFarmers.map((f) => {
      const loc = [f.village, f.district, f.state].filter(Boolean).join(', ') || '—';
      return `
        <tr>
          <td>#${esc(f.user_id)}</td>
          <td><strong>${esc(f.full_name)}</strong></td>
          <td>${esc(f.email)}<div class="muted small">${esc(f.phone || 'No phone')}</div></td>
          <td>${esc(loc)}</td>
          <td>${esc(f.farm_size_acres ?? 0)} acres</td>
          <td>${esc(f.primary_crop || '—')}<div class="muted small">${esc(f.soil_type || 'Loamy')}</div></td>
          <td>${esc(f.soil_test_count)} tests / ${esc(f.crop_count)} crops</td>
          <td class="small">${esc(formatDateTime(f.last_login_at))}</td>
          <td><button type="button" class="btn btn-sm btn-outline" data-edit-farmer="${f.user_id}">Edit Profile</button></td>
        </tr>
      `;
    }).join('');

    tbody.querySelectorAll('[data-edit-farmer]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const farmer = state.adminFarmers.find((x) => x.user_id === Number(btn.getAttribute('data-edit-farmer')));
        if (!farmer) return;
        $('editFarmerUserId').value = farmer.user_id;
        $('editFarmerName').value = farmer.full_name || '';
        $('editFarmerPhone').value = farmer.phone || '';
        $('editFarmerVillage').value = farmer.village || '';
        $('editFarmerDistrict').value = farmer.district || '';
        $('editFarmerState').value = farmer.state || '';
        $('editFarmerAcres').value = farmer.farm_size_acres ?? 0;
        $('editFarmerCrop').value = farmer.primary_crop || '';
        $('editFarmerSoil').value = farmer.soil_type || 'Loamy';
        $('editFarmerIrrigation').value = farmer.irrigation_method || 'Drip Irrigation';
        $('editFarmerExp').value = farmer.experience_years ?? 0;
        $('editFarmerBio').value = farmer.bio || '';
        $('farmerModal').classList.remove('hidden');
      });
    });
  }

  $('adminEditFarmerForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const uid = $('editFarmerUserId').value;
    try {
      await api(`/api/admin/farmers/${uid}`, {
        method: 'PUT',
        body: JSON.stringify({
          full_name: $('editFarmerName').value.trim(),
          phone: $('editFarmerPhone').value.trim(),
          village: $('editFarmerVillage').value.trim(),
          district: $('editFarmerDistrict').value.trim(),
          state: $('editFarmerState').value.trim(),
          farm_size_acres: $('editFarmerAcres').value,
          primary_crop: $('editFarmerCrop').value.trim(),
          soil_type: $('editFarmerSoil').value.trim(),
          irrigation_method: $('editFarmerIrrigation').value.trim(),
          experience_years: $('editFarmerExp').value,
          bio: $('editFarmerBio').value.trim(),
        }),
      });
      $('farmerModal').classList.add('hidden');
      await loadAdminFarmers();
      showToast('Farmer profile updated in database!');
    } catch (err) {
      showToast(err.message, true);
    }
  });

  async function loadAdminSoilTests() {
    const data = await api('/api/soil-tests');
    state.adminSoilTests = data.soilTests || [];
    const tbody = $('adminSoilTbody');
    if (!state.adminSoilTests.length) {
      tbody.innerHTML = '<tr><td colspan="10" class="muted">No soil testing records in database.</td></tr>';
      return;
    }

    tbody.innerHTML = state.adminSoilTests.map((t) => {
      const staffInfo = [t.collected_by ? `Col: ${t.collected_by}` : '', t.tested_by ? `Lab: ${t.tested_by}` : ''].filter(Boolean).join(' | ') || '—';
      return `
        <tr>
          <td><strong>${esc(t.sample_code)}</strong><div class="muted small">${esc(t.soil_texture)}</div></td>
          <td><strong>${esc(t.farmer_name)}</strong><div class="muted small">${esc(t.farmer_email)}</div></td>
          <td>${esc(t.field_name)}<div class="muted small">${esc(t.testing_center_name || 'Unassigned')}</div></td>
          <td>pH: <strong>${esc(t.ph_level ?? '—')}</strong><div class="muted small">EC: ${esc(t.ec_ds_m ?? '—')}</div></td>
          <td>${esc(t.nitrogen_n ?? '—')} / ${esc(t.phosphorus_p ?? '—')} / ${esc(t.potassium_k ?? '—')}</td>
          <td>${esc(t.moisture_pct ?? '—')}%<div class="muted small">OC: ${esc(t.organic_carbon ?? '—')}%</div></td>
          <td><span class="badge ${soilStatusBadgeClass(t.status)}">${esc(t.status)}</span></td>
          <td class="muted small">${esc(staffInfo)}</td>
          <td>${esc(t.recommendation || '—')}</td>
          <td><button type="button" class="btn btn-sm btn-outline" data-edit-soil="${t.id}">Update</button></td>
        </tr>
      `;
    }).join('');

    tbody.querySelectorAll('[data-edit-soil]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const row = state.adminSoilTests.find((x) => x.id === Number(btn.getAttribute('data-edit-soil')));
        if (row) openSoilEditModal(row);
      });
    });
  }

  $('adminAddSoilBtn').addEventListener('click', () => {
    $('soilModalTitle').textContent = 'Add New Soil Test Record';
    $('soilFarmerSelectWrap').classList.remove('hidden');
    $('editSoilFarmerId').innerHTML = state.adminFarmers.map((f) => (
      `<option value="${f.user_id}">${esc(f.full_name)} (${esc(f.email)})</option>`
    )).join('');
    $('adminSoilForm').reset();
    $('editSoilId').value = '';
    $('editSoilTexture').value = 'Loamy';
    $('editSoilStatus').value = 'Completed';
    $('soilModal').classList.remove('hidden');
  });

  $('adminSoilForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = $('editSoilId').value;
    const payload = {
      farmer_id: $('editSoilFarmerId').value,
      field_name: $('editSoilField').value.trim(),
      ph_level: $('editSoilPh').value,
      nitrogen_n: $('editSoilN').value,
      phosphorus_p: $('editSoilP').value,
      potassium_k: $('editSoilK').value,
      organic_carbon: $('editSoilOc').value,
      moisture_pct: $('editSoilMoisture').value,
      ec_ds_m: $('editSoilEc').value,
      status: $('editSoilStatus').value,
      soil_texture: $('editSoilTexture').value.trim(),
      recommendation: $('editSoilRec').value.trim(),
    };
    try {
      if (id) {
        await api(`/api/soil-tests/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
        showToast('Soil test updated in database!');
      } else {
        await api('/api/soil-tests', { method: 'POST', body: JSON.stringify(payload) });
        showToast('New soil test added to database!');
      }
      $('soilModal').classList.add('hidden');
      if (state.user.role === 'testing_center') {
        await loadTestingCenterDashboard();
      } else {
        await Promise.all([loadAdminSoilTests(), loadAdminOverview(), loadAdminFarmers()]);
      }
    } catch (err) {
      showToast(err.message, true);
    }
  });

  async function loadAdminCrops() {
    const data = await api('/api/crops');
    state.adminCrops = data.crops || [];
    const tbody = $('adminCropsTbody');
    if (!state.adminCrops.length) {
      tbody.innerHTML = '<tr><td colspan="8" class="muted">No crop records in database.</td></tr>';
      return;
    }
    tbody.innerHTML = state.adminCrops.map((c) => `
      <tr>
        <td>#${esc(c.id)}</td>
        <td><strong>${esc(c.farmer_name)}</strong><div class="muted small">${esc(c.email || c.farmer_email || '')}</div></td>
        <td><strong>${esc(c.crop_name)}</strong></td>
        <td>${esc(c.season)}</td>
        <td>${esc(c.area_acres)} ac</td>
        <td>${esc(c.sowing_date)}</td>
        <td><span class="badge ${c.health_status === 'Healthy' ? 'badge-success' : 'badge-pending'}">${esc(c.health_status)}</span></td>
        <td>${esc(c.notes || '—')}</td>
      </tr>
    `).join('');
  }

  // --- INFO MODAL & PRINT ---
  function openInfoModal(title, html, printable = false) {
    $('infoModalTitle').textContent = title;
    $('infoModalBody').innerHTML = html;
    $('infoModalPrintBtn').classList.toggle('hidden', !printable);
    $('infoModal').classList.remove('hidden');
  }

  $('infoModalPrintBtn').addEventListener('click', () => window.print());

  document.querySelectorAll('[data-close-modal]').forEach((btn) => {
    btn.addEventListener('click', () => $(btn.getAttribute('data-close-modal')).classList.add('hidden'));
  });

  window.addEventListener('resize', () => {
    if (state.currentView === 'weather') {
      drawInteractiveMap(REGIONS[state.selectedRegion]);
    }
  });

  // --- BOOTSTRAP ---
  async function init() {
    initLanguagesAndTheme();
    const canvas = $('agriSceneCanvas');
    if (canvas && window.AgriScenePlayer) {
      state.scenePlayer = new window.AgriScenePlayer(canvas);
      state.scenePlayer.start();
    }

    if (state.token) {
      try {
        const data = await api('/api/auth/me');
        state.user = data.user;
        state.profile = data.profile;
        if (data.profile?.preferred_language) {
          setLanguage(data.profile.preferred_language);
        }
        await enterPortal();
        return;
      } catch {
        state.token = '';
        localStorage.removeItem('agripulse_token');
      }
    }
    showAuthScreen();
  }

  init();
})();
