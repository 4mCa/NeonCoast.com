/**
 * NEONCOAST CYBERPUNK ENGINE (Vanilla JS - RTL & Cloudflare Pages Ready)
 * Handles WebGL shaders, Telegram Ordering System, Interactive Map, Characters DB, Sound FX
 */

(function () {
  'use strict';

  // ==========================================
  // 1. SOUND FX ENGINE (Web Audio API Synthesizer)
  // ==========================================
  let audioCtx = null;
  let soundEnabled = true;

  function initAudio() {
    if (!audioCtx && typeof (window.AudioContext || window.webkitAudioContext) !== 'undefined') {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      audioCtx = new AudioContextClass();
    }
  }

  function playUiSound(type = 'click') {
    if (!soundEnabled) return;
    try {
      initAudio();
      if (!audioCtx) return;
      if (audioCtx.state === 'suspended') {
        audioCtx.resume();
      }

      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.connect(gain);
      gain.connect(audioCtx.destination);

      const now = audioCtx.currentTime;

      if (type === 'hover') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(600, now);
        osc.frequency.exponentialRampToValueAtTime(900, now + 0.04);
        gain.gain.setValueAtTime(0.02, now);
        gain.gain.linearRampToValueAtTime(0.001, now + 0.04);
        osc.start(now);
        osc.stop(now + 0.04);
      } else if (type === 'click') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(440, now);
        osc.frequency.exponentialRampToValueAtTime(880, now + 0.08);
        gain.gain.setValueAtTime(0.05, now);
        gain.gain.linearRampToValueAtTime(0.001, now + 0.08);
        osc.start(now);
        osc.stop(now + 0.08);
      } else if (type === 'success') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(523.25, now); // C5
        osc.frequency.setValueAtTime(659.25, now + 0.08); // E5
        osc.frequency.setValueAtTime(783.99, now + 0.16); // G5
        gain.gain.setValueAtTime(0.06, now);
        gain.gain.linearRampToValueAtTime(0.001, now + 0.25);
        osc.start(now);
        osc.stop(now + 0.25);
      } else if (type === 'scan') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(200, now);
        osc.frequency.linearRampToValueAtTime(1200, now + 0.15);
        gain.gain.setValueAtTime(0.03, now);
        gain.gain.linearRampToValueAtTime(0.001, now + 0.15);
        osc.start(now);
        osc.stop(now + 0.15);
      }
    } catch (e) {
      // Audio autoplay policy fallback
    }
  }

  // ==========================================
  // 2. TOAST NOTIFICATION SYSTEM
  // ==========================================
  function showToast(title, message, icon = 'info') {
    let container = document.getElementById('toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toast-container';
      document.body.appendChild(container);
    }

    const toast = document.createElement('div');
    toast.className = 'cyber-toast';
    toast.innerHTML = `
      <span class="material-symbols-outlined text-surface-tint">${icon}</span>
      <div>
        <div class="font-bold text-xs text-surface-tint uppercase">${title}</div>
        <div class="text-xs text-zinc-300">${message}</div>
      </div>
    `;

    container.appendChild(toast);
    playUiSound('success');

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateX(100%)';
      toast.style.transition = 'all 0.3s ease';
      setTimeout(() => toast.remove(), 300);
    }, 4000);
  }

  // ==========================================
  // 3. CART & TELEGRAM ORDERING SYSTEM
  // ==========================================
  const CART_KEY = 'neoncoast_cart_v1';
  let cart = [];

  function loadCart() {
    try {
      const saved = localStorage.getItem(CART_KEY);
      cart = saved ? JSON.parse(saved) : [];
    } catch (e) {
      cart = [];
    }
    updateCartUi();
  }

  function saveCart() {
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(cart));
    } catch (e) {}
    updateCartUi();
  }

  function addToCart(item) {
    const existing = cart.find((i) => i.id === item.id);
    if (existing) {
      existing.qty = (existing.qty || 1) + 1;
    } else {
      cart.push({ ...item, qty: 1 });
    }
    saveCart();
    showToast('افزوده شد به سبد خرید', `${item.title_fa} به لیست سفارش اضافه شد.`, 'shopping_cart');
  }

  function removeFromCart(id) {
    cart = cart.filter((i) => i.id !== id);
    saveCart();
    playUiSound('click');
  }

  function clearCart() {
    cart = [];
    saveCart();
  }

  function updateCartUi() {
    const badges = document.querySelectorAll('.cart-count-badge');
    const totalItems = cart.reduce((acc, i) => acc + (i.qty || 1), 0);

    badges.forEach((b) => {
      b.textContent = totalItems;
      b.style.display = totalItems > 0 ? 'inline-flex' : 'none';
    });

    const cartList = document.getElementById('cart-items-list');
    const cartTotalEl = document.getElementById('cart-total-price');

    if (cartList) {
      if (cart.length === 0) {
        cartList.innerHTML = `
          <div class="text-center py-12 text-zinc-500 font-label-mono">
            <span class="material-symbols-outlined text-4xl mb-2 text-zinc-600">shopping_bag</span>
            <p>سبد سفارش شما در حال حاضر خالی است.</p>
            <span class="text-xs text-surface-tint mt-1 block">پکیج‌ها و وسایل نقلیه را از فروشگاه انتخاب کنید.</span>
          </div>
        `;
        if (cartTotalEl) cartTotalEl.textContent = '۰ دلار / ۰ CR';
      } else {
        let totalUsd = 0;
        let totalCr = 0;
        let html = '';

        cart.forEach((item) => {
          if (item.priceUsd) totalUsd += item.priceUsd * (item.qty || 1);
          if (item.priceCr) totalCr += item.priceCr * (item.qty || 1);

          html += `
            <div class="flex items-center justify-between p-3 bg-surface-container-low border border-zinc-800 rounded-sm mb-2 group hover:border-surface-tint/40 transition-colors">
              <div class="flex items-center gap-3">
                <div class="w-10 h-10 bg-surface-container flex items-center justify-center text-surface-tint border border-surface-tint/20">
                  <span class="material-symbols-outlined text-sm">${item.icon || 'deployed_code'}</span>
                </div>
                <div>
                  <h5 class="font-bold text-sm text-zinc-100">${item.title_fa}</h5>
                  <div class="text-xs text-surface-tint font-mono-tech">${item.priceText} × ${item.qty}</div>
                </div>
              </div>
              <button class="remove-cart-item text-zinc-500 hover:text-error transition-colors p-1" data-id="${item.id}" title="حذف">
                <span class="material-symbols-outlined text-sm">close</span>
              </button>
            </div>
          `;
        });

        cartList.innerHTML = html;

        if (cartTotalEl) {
          let str = '';
          if (totalUsd > 0) str += `$${totalUsd.toFixed(2)}`;
          if (totalCr > 0) str += (str ? ' + ' : '') + `${totalCr.toLocaleString()} CR`;
          cartTotalEl.textContent = str || '۰';
        }

        // Bind delete buttons
        cartList.querySelectorAll('.remove-cart-item').forEach((btn) => {
          btn.addEventListener('click', () => {
            const id = btn.getAttribute('data-id');
            removeFromCart(id);
          });
        });
      }
    }
  }

  // Open Telegram Order Modal with custom or pre-filled items
  function openTelegramOrderModal(singleItem = null) {
    playUiSound('click');
    const modal = document.getElementById('telegram-order-modal');
    if (!modal) return;

    let itemsToOrder = [];
    if (singleItem) {
      itemsToOrder = [{ ...singleItem, qty: 1 }];
    } else {
      itemsToOrder = [...cart];
    }

    if (itemsToOrder.length === 0) {
      showToast('سبد سفارش خالی است', 'لطفاً ابتدا یک محصول یا پکیج را انتخاب کنید.', 'warning');
      return;
    }

    // Populate order summary preview
    const summaryItemsList = document.getElementById('tg-modal-items-summary');
    const codeSpan = document.getElementById('tg-tracking-code');
    const randomCode = 'NC-' + Math.floor(100000 + Math.random() * 900000);
    if (codeSpan) codeSpan.textContent = randomCode;

    let itemsSummaryFa = '';
    let totalText = '';
    let totalUsd = 0;
    let totalCr = 0;

    itemsToOrder.forEach((item) => {
      if (item.priceUsd) totalUsd += item.priceUsd * (item.qty || 1);
      if (item.priceCr) totalCr += item.priceCr * (item.qty || 1);
      itemsSummaryFa += `• ${item.title_fa} (${item.title_en || ''}) - ${item.priceText}\n`;
    });

    if (totalUsd > 0) totalText += `$${totalUsd.toFixed(2)}`;
    if (totalCr > 0) totalText += (totalText ? ' + ' : '') + `${totalCr.toLocaleString()} CR`;

    if (summaryItemsList) {
      summaryItemsList.innerHTML = itemsToOrder
        .map(
          (i) => `
        <div class="flex justify-between text-xs py-1 border-b border-zinc-800/60">
          <span class="text-zinc-200 font-medium">${i.title_fa}</span>
          <span class="text-surface-tint font-mono-tech">${i.priceText}</span>
        </div>
      `
        )
        .join('');
    }

    const modalTotalEl = document.getElementById('tg-modal-total-price');
    if (modalTotalEl) modalTotalEl.textContent = totalText;

    // Show modal
    modal.classList.add('active');
    modal.classList.remove('opacity-0', 'pointer-events-none', 'invisible');

    // Helper to generate full message
    function generateTelegramMessage() {
      const nameInput = document.getElementById('tg-input-name')?.value.trim() || 'کاربر مهمان نئونکوست';
      const contactInput = document.getElementById('tg-input-contact')?.value.trim() || 'ثبت نشده';
      const paymentMethod = document.getElementById('tg-input-payment')?.value || 'تتر (USDT / کریپتو)';
      const noteInput = document.getElementById('tg-input-note')?.value.trim() || 'ندارد';

      return `🚀 سفارش جدید بازی نئونکوست (NEONCOAST)
━━━━━━━━━━━━━━━━━━━━
👤 نام خریدار: ${nameInput}
📱 آیدی تلگرام / شماره تماس: ${contactInput}
💳 روش پرداخت پیشنهادی: ${paymentMethod}
🔖 کد رهگیری امنیتی: ${randomCode}
━━━━━━━━━━━━━━━━━━━━
🎮 آیتم‌های سفارش:
${itemsSummaryFa}
💰 مبلغ قابل پرداخت: ${totalText}
━━━━━━━━━━━━━━━━━━━━
📝 توضیحات تکمیلی: ${noteInput}
⏱ زمان ثبت سفارش: ${new Date().toLocaleDateString('fa-IR')} - ${new Date().toLocaleTimeString('fa-IR')}
━━━━━━━━━━━━━━━━━━━━
لطفاً راهنمایی پرداخت و فعال‌سازی بازی نئونکوست را ارسال فرمایید.`;
    }

    // Direct Telegram Send Button
    const sendTgBtn = document.getElementById('btn-send-telegram');
    if (sendTgBtn) {
      sendTgBtn.onclick = () => {
        const msg = generateTelegramMessage();
        const encoded = encodeURIComponent(msg);
        // Direct link to Telegram bot or username
        const tgUrl = `https://t.me/NeoncoastGameBot?text=${encoded}`;
        window.open(tgUrl, '_blank');
        showToast('در حال انتقال به تلگرام', 'پیام آماده شده برای ربات پشتیبانی ارسال می‌شود.', 'send');
      };
    }

    // Copy Message Button
    const copyTgBtn = document.getElementById('btn-copy-order-text');
    if (copyTgBtn) {
      copyTgBtn.onclick = () => {
        const msg = generateTelegramMessage();
        navigator.clipboard.writeText(msg).then(() => {
          showToast('متن سفارش کپی شد', 'متن را در تلگرام به آیدی پشتیبانی ارسال فرمایید.', 'content_copy');
        });
      };
    }
  }

  // ==========================================
  // 4. WEBGL CYBERPUNK SHADER CANVAS
  // ==========================================
  function initCyberShader(canvasId) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;

    function syncSize() {
      const w = canvas.clientWidth || window.innerWidth || 1280;
      const h = canvas.clientHeight || window.innerHeight || 720;
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
    }

    if (typeof ResizeObserver !== 'undefined') {
      new ResizeObserver(syncSize).observe(canvas);
    }
    syncSize();

    const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
    if (!gl) return;

    const vs = `attribute vec2 a_position;
varying vec2 v_texCoord;
void main() {
  v_texCoord = a_position * 0.5 + 0.5;
  gl_Position = vec4(a_position, 0.0, 1.0);
}`;

    const fs = `precision highp float;
varying vec2 v_texCoord;
uniform float u_time;
uniform vec2 u_resolution;
uniform vec2 u_mouse;

float hash(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
}

void main() {
    vec2 uv = v_texCoord;
    vec2 p = (uv * 2.0 - 1.0) * vec2(u_resolution.x / u_resolution.y, 1.0);
    
    // Dark deep cyberpunk base
    vec3 color = vec3(0.015, 0.02, 0.04);
    
    // Glowing neon towers & city horizon
    float glow = 0.0;
    for(float i = 0.0; i < 4.0; i++) {
        vec2 pos = vec2(sin(u_time * 0.15 + i * 1.5) * 0.6, -0.35 - i * 0.08);
        float d = length(p - pos);
        glow += 0.012 / (d * d + 0.08);
    }
    color += glow * vec3(0.0, 0.95, 1.0) * 0.35; // Cyan glow
    
    // Atmospheric fog/clouds
    float noise = 0.0;
    vec2 q = uv * 2.0;
    noise += 0.5 * hash(q + u_time * 0.03);
    color += noise * 0.04;
    
    // Neon purple highlights
    float purpleGlow = sin(uv.x * 2.5 + u_time * 0.5) * 0.5 + 0.5;
    color += vec3(0.8, 0.1, 1.0) * purpleGlow * 0.03 * (1.0 - uv.y);

    // Subtle grid scan overlay
    float scan = sin(uv.y * 400.0 + u_time * 5.0) * 0.015;
    color += scan;
    
    gl_FragColor = vec4(color, 1.0);
}`;

    function cs(type, src) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return s;
    }

    const prog = gl.createProgram();
    gl.attachShader(prog, cs(gl.VERTEX_SHADER, vs));
    gl.attachShader(prog, cs(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(prog);
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

    const pos = gl.getAttribLocation(prog, 'a_position');
    gl.enableVertexAttribArray(pos);
    gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 0, 0);

    const uTime = gl.getUniformLocation(prog, 'u_time');
    const uRes = gl.getUniformLocation(prog, 'u_resolution');
    const uMouse = gl.getUniformLocation(prog, 'u_mouse');

    let mouse = { x: canvas.width / 2, y: canvas.height / 2 };
    window.addEventListener('mousemove', (event) => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width && rect.height) {
        mouse.x = event.clientX - rect.left;
        mouse.y = event.clientY - rect.top;
      }
    });

    function render(t) {
      syncSize();
      gl.viewport(0, 0, canvas.width, canvas.height);
      if (uTime) gl.uniform1f(uTime, t * 0.001);
      if (uRes) gl.uniform2f(uRes, canvas.width, canvas.height);
      if (uMouse) gl.uniform2f(uMouse, mouse.x, mouse.y);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      requestAnimationFrame(render);
    }
    requestAnimationFrame(render);
  }

  // ==========================================
  // 5. GLOBAL DOM EVENT LISTENERS & MODULES
  // ==========================================
  document.addEventListener('DOMContentLoaded', () => {
    loadCart();

    // 5.1 Initialize Shader if canvas exists
    if (document.getElementById('shader-canvas-ANIMATION_15')) {
      initCyberShader('shader-canvas-ANIMATION_15');
    }
    if (document.getElementById('hero-bg-shader')) {
      initCyberShader('hero-bg-shader');
    }

    // 5.2 Sound Toggle Button
    const soundToggle = document.getElementById('sound-toggle-btn');
    if (soundToggle) {
      soundToggle.addEventListener('click', () => {
        soundEnabled = !soundEnabled;
        soundToggle.classList.toggle('sound-active', soundEnabled);
        const icon = soundToggle.querySelector('.material-symbols-outlined');
        if (icon) icon.textContent = soundEnabled ? 'volume_up' : 'volume_off';
        showToast(
          'تنظیمات صدا',
          soundEnabled ? 'افکت‌های صوتی سایبری فعال شد.' : 'صدا غیرفعال شد.',
          soundEnabled ? 'volume_up' : 'volume_off'
        );
      });
    }

    // 5.3 Global Audio Hover & Click bindings for cyber elements
    document.querySelectorAll('button, a, .interactive-card, .char-trigger').forEach((el) => {
      el.addEventListener('mouseenter', () => playUiSound('hover'));
      el.addEventListener('click', () => playUiSound('click'));
    });

    // 5.4 Magnetic Buttons Effect
    document.querySelectorAll('.magnetic-btn').forEach((btn) => {
      btn.addEventListener('mousemove', (e) => {
        const rect = btn.getBoundingClientRect();
        const x = e.clientX - rect.left - rect.width / 2;
        const y = e.clientY - rect.top - rect.height / 2;
        btn.style.transform = `translate(${x * 0.15}px, ${y * 0.15}px)`;
      });
      btn.addEventListener('mouseleave', () => {
        btn.style.transform = 'translate(0px, 0px)';
      });
    });

    // 5.5 Mobile Navigation Drawer Toggle
    const mobileMenuBtn = document.getElementById('mobile-menu-btn');
    const mobileDrawer = document.getElementById('mobile-nav-drawer');
    const closeMobileBtn = document.getElementById('close-mobile-drawer');

    if (mobileMenuBtn && mobileDrawer) {
      mobileMenuBtn.addEventListener('click', () => {
        mobileDrawer.classList.toggle('hidden');
        playUiSound('click');
      });
    }
    if (closeMobileBtn && mobileDrawer) {
      closeMobileBtn.addEventListener('click', () => {
        mobileDrawer.classList.add('hidden');
        playUiSound('click');
      });
    }

    // 5.6 Cart Drawer & Trigger
    const cartTriggers = document.querySelectorAll('.cart-open-trigger');
    const cartDrawer = document.getElementById('cart-drawer-modal');
    const closeCartBtn = document.getElementById('close-cart-drawer');
    const proceedCheckoutBtn = document.getElementById('cart-proceed-checkout');
    const clearCartBtn = document.getElementById('cart-clear-btn');

    cartTriggers.forEach((btn) => {
      btn.addEventListener('click', () => {
        if (cartDrawer) {
          cartDrawer.classList.remove('hidden', 'opacity-0', 'pointer-events-none');
          cartDrawer.classList.add('flex');
          playUiSound('click');
        }
      });
    });

    if (closeCartBtn && cartDrawer) {
      closeCartBtn.addEventListener('click', () => {
        cartDrawer.classList.add('hidden', 'opacity-0', 'pointer-events-none');
        cartDrawer.classList.remove('flex');
      });
    }

    if (clearCartBtn) {
      clearCartBtn.addEventListener('click', () => {
        clearCart();
        showToast('سبد پاکسازی شد', 'تمام آیتم‌های سبد خرید حذف شدند.', 'delete');
      });
    }

    if (proceedCheckoutBtn) {
      proceedCheckoutBtn.addEventListener('click', () => {
        if (cartDrawer) cartDrawer.classList.add('hidden');
        openTelegramOrderModal();
      });
    }

    // 5.7 Add to Cart buttons
    document.querySelectorAll('.btn-add-to-cart').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        const id = btn.getAttribute('data-id');
        const titleFa = btn.getAttribute('data-title-fa') || 'محصول نئونکوست';
        const titleEn = btn.getAttribute('data-title-en') || 'Neoncoast Item';
        const priceText = btn.getAttribute('data-price-text') || '$0.00';
        const priceUsd = parseFloat(btn.getAttribute('data-price-usd')) || 0;
        const priceCr = parseInt(btn.getAttribute('data-price-cr')) || 0;
        const icon = btn.getAttribute('data-icon') || 'deployed_code';

        addToCart({
          id,
          title_fa: titleFa,
          title_en: titleEn,
          priceText,
          priceUsd,
          priceCr,
          icon,
        });
      });
    });

    // 5.8 Direct Telegram Order Buttons
    document.querySelectorAll('.btn-direct-telegram').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        const id = btn.getAttribute('data-id');
        const titleFa = btn.getAttribute('data-title-fa') || 'محصول نئونکوست';
        const titleEn = btn.getAttribute('data-title-en') || 'Neoncoast Item';
        const priceText = btn.getAttribute('data-price-text') || '$0.00';
        const priceUsd = parseFloat(btn.getAttribute('data-price-usd')) || 0;
        const priceCr = parseInt(btn.getAttribute('data-price-cr')) || 0;
        const icon = btn.getAttribute('data-icon') || 'deployed_code';

        openTelegramOrderModal({
          id,
          title_fa: titleFa,
          title_en: titleEn,
          priceText,
          priceUsd,
          priceCr,
          icon,
        });
      });
    });

    // 5.9 Close Telegram Order Modal
    const closeTgModalBtn = document.getElementById('close-telegram-modal');
    const tgModal = document.getElementById('telegram-order-modal');
    if (closeTgModalBtn && tgModal) {
      closeTgModalBtn.addEventListener('click', () => {
        tgModal.classList.add('opacity-0', 'pointer-events-none', 'invisible');
        tgModal.classList.remove('active');
      });
    }

    // 5.10 Video Trailer Modal
    const trailerBtns = document.querySelectorAll('.open-trailer-modal');
    const trailerModal = document.getElementById('trailer-modal');
    const closeTrailerBtn = document.getElementById('close-trailer-modal');

    trailerBtns.forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        if (trailerModal) {
          trailerModal.classList.remove('hidden', 'opacity-0', 'pointer-events-none');
          trailerModal.classList.add('flex');
          playUiSound('scan');
        }
      });
    });

    if (closeTrailerBtn && trailerModal) {
      closeTrailerBtn.addEventListener('click', () => {
        trailerModal.classList.add('hidden', 'opacity-0', 'pointer-events-none');
        trailerModal.classList.remove('flex');
      });
    }

    // 5.11 Character Dossier Switcher (for about.html / characters view)
    const charTriggers = document.querySelectorAll('.char-trigger');
    const charBgs = document.querySelectorAll('[id^="bg-layer-"]');
    const charInfos = document.querySelectorAll('.char-info');

    charTriggers.forEach((trigger) => {
      trigger.addEventListener('click', () => {
        const target = trigger.getAttribute('data-target');
        playUiSound('scan');

        // Reset Triggers
        charTriggers.forEach((t) => {
          t.setAttribute('data-active', 'false');
          t.classList.remove('bg-surface-container/70', 'border-surface-tint');
          t.classList.add('bg-surface-container/30', 'border-zinc-800');
          const ind = t.querySelector('.active-indicator');
          if (ind) ind.classList.remove('scale-y-100');
        });

        // Set Active Trigger
        trigger.setAttribute('data-active', 'true');
        trigger.classList.add('bg-surface-container/70', 'border-surface-tint');
        trigger.classList.remove('bg-surface-container/30', 'border-zinc-800');
        const activeInd = trigger.querySelector('.active-indicator');
        if (activeInd) activeInd.classList.add('scale-y-100');

        // Background Crossfade
        charBgs.forEach((bg) => {
          if (bg.id === `bg-layer-${target}`) {
            bg.classList.remove('opacity-0');
            bg.classList.add('opacity-100');
          } else {
            bg.classList.remove('opacity-100');
            bg.classList.add('opacity-0');
          }
        });

        // Info Switch
        charInfos.forEach((info) => {
          if (info.id === `info-${target}`) {
            info.classList.remove('opacity-0', 'pointer-events-none', 'translate-y-4');
            info.classList.add('opacity-100', 'pointer-events-auto', 'translate-y-0');
          } else {
            info.classList.remove('opacity-100', 'pointer-events-auto', 'translate-y-0');
            info.classList.add('opacity-0', 'pointer-events-none', 'translate-y-4');
          }
        });
      });
    });

    // 5.12 Vehicle Filter Tabs (for products.html)
    const vehicleFilterBtns = document.querySelectorAll('.vehicle-filter-btn');
    const vehicleCards = document.querySelectorAll('.vehicle-card-item');

    vehicleFilterBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        playUiSound('click');
        const filter = btn.getAttribute('data-filter');

        vehicleFilterBtns.forEach((b) => {
          b.classList.remove('bg-surface-tint/20', 'border-surface-tint', 'text-surface-tint');
          b.classList.add('text-zinc-400', 'border-zinc-800');
        });
        btn.classList.add('bg-surface-tint/20', 'border-surface-tint', 'text-surface-tint');
        btn.classList.remove('text-zinc-400', 'border-zinc-800');

        vehicleCards.forEach((card) => {
          const category = card.getAttribute('data-category');
          if (filter === 'all' || category === filter) {
            card.style.display = 'flex';
          } else {
            card.style.display = 'none';
          }
        });
      });
    });

    // 5.13 Interactive Map District Waypoint Setters
    document.querySelectorAll('.btn-set-waypoint').forEach((btn) => {
      btn.addEventListener('click', () => {
        const district = btn.getAttribute('data-district') || 'ناشناخته';
        const coords = btn.getAttribute('data-coords') || '35.6892° N, 51.3890° E';
        playUiSound('success');
        showToast(
          'نقطه ناوبری تنظیم شد',
          `مقصد: ${district} // مختصات: ${coords} روی HUD بازیکن ثبت شد.`,
          'near_me'
        );
      });
    });
  });

  // Global exports
  window.NeoncoastEngine = {
    addToCart,
    removeFromCart,
    openTelegramOrderModal,
    showToast,
    playUiSound,
  };
})();
