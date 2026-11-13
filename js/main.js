/* ==========================================================================
   Our Bakery — shared interactions
   - Header scroll state
   - Full-screen menu (focus trap, ESC, focus return)
   - Order cart (localStorage, drawer, quantity, totals)
   - Toast notifications
   - FAQ accordion
   - Product category filter + scroll spy
   - Gallery lightbox
   - Contact form + order summary
   - Scroll reveal + auto year
   ========================================================================== */
(() => {
    'use strict';

    const CART_KEY = 'our-bakery-cart-v1';
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const numberFormat = new Intl.NumberFormat('en-US');
    const formatMoney = (value) => `${numberFormat.format(Math.round(value))} MAD`;

    const $ = (selector, root = document) => root.querySelector(selector);
    const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

    const escapeHtml = (value) =>
        String(value).replace(/[&<>"']/g, (char) => ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#39;',
        }[char]));

    const icon = (paths, extra = '') =>
        `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"${extra}>${paths}</svg>`;

    const ICONS = {
        plus: icon('<path d="M12 5v14M5 12h14"/>'),
        minus: icon('<path d="M5 12h14"/>'),
        trash: icon('<path d="M4 7h16"/><path d="M9 7V5h6v2"/><path d="m6 7 1 13h10l1-13"/>'),
        check: icon('<path d="m4 12 5 5L20 6"/>'),
        arrow: icon('<path d="M4 12h15"/><path d="m13 6 6 6-6 6"/>'),
        close: icon('<path d="M6 6l12 12M18 6 6 18"/>'),
    };

    /* ---------------------------------------------------------------------
       Cart state
       --------------------------------------------------------------------- */
    let cart = readCart();

    function readCart() {
        try {
            const raw = localStorage.getItem(CART_KEY);
            if (!raw) return [];
            const parsed = JSON.parse(raw);
            if (!Array.isArray(parsed)) return [];
            return parsed
                .filter((item) => item && typeof item.name === 'string' && item.name)
                .map((item) => ({
                    name: item.name,
                    price: Number(item.price) || 0,
                    image: typeof item.image === 'string' ? item.image : '',
                    qty: Math.min(99, Math.max(1, parseInt(item.qty, 10) || 1)),
                }));
        } catch (error) {
            return [];
        }
    }

    function writeCart() {
        try {
            localStorage.setItem(CART_KEY, JSON.stringify(cart));
        } catch (error) {
            /* Storage can be unavailable (private mode) — the cart still works in memory. */
        }
    }

    const cartCount = () => cart.reduce((total, item) => total + item.qty, 0);
    const cartTotal = () => cart.reduce((total, item) => total + item.price * item.qty, 0);

    /* ---------------------------------------------------------------------
       Toast
       --------------------------------------------------------------------- */
    const toast = $('.toast');
    let toastTimer;

    function showToast(message) {
        if (!toast) return;
        const target = $('[data-toast-message]', toast);
        if (target) target.textContent = message;
        toast.classList.add('show');
        window.clearTimeout(toastTimer);
        toastTimer = window.setTimeout(() => toast.classList.remove('show'), 2800);
    }

    /* ---------------------------------------------------------------------
       Focus trap
       --------------------------------------------------------------------- */
    let trapElement = null;
    const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

    function setTrap(element) {
        trapElement = element;
    }

    function releaseTrap(element) {
        if (trapElement === element) trapElement = null;
    }

    /* Visibility transitions make freshly opened panels unfocusable for one frame. */
    function focusAfterPaint(element) {
        if (!element) return;
        window.requestAnimationFrame(() => {
            window.requestAnimationFrame(() => element.focus());
        });
    }

    document.addEventListener('keydown', (event) => {
        if (event.key !== 'Tab' || !trapElement) return;
        const items = $$(FOCUSABLE, trapElement).filter((node) => node.getClientRects().length > 0);
        if (!items.length) return;
        const first = items[0];
        const last = items[items.length - 1];
        if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first.focus();
        }
    });

    /* ---------------------------------------------------------------------
       Header scroll state + scroll progress
       --------------------------------------------------------------------- */
    const header = $('[data-header]');
    const root = document.documentElement;

    function updateHeader() {
        const y = window.scrollY;
        if (header) header.classList.toggle('is-scrolled', y > 30);

        const max = root.scrollHeight - window.innerHeight;
        const progress = max > 0 ? Math.min(1, Math.max(0, y / max)) : 0;
        root.style.setProperty('--scroll-progress', progress.toFixed(4));
    }

    let scrollQueued = false;

    function onScroll() {
        if (scrollQueued) return;
        scrollQueued = true;
        window.requestAnimationFrame(() => {
            scrollQueued = false;
            updateHeader();
        });
    }

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    updateHeader();

    /* ---------------------------------------------------------------------
       Full-screen menu
       --------------------------------------------------------------------- */
    const menu = $('[data-menu]');
    const menuToggle = $('[data-menu-toggle]');

    function openMenu() {
        if (!menu || !menuToggle) return;
        closeCart(false);
        menu.classList.add('is-open');
        menu.setAttribute('aria-hidden', 'false');
        menuToggle.setAttribute('aria-expanded', 'true');
        document.body.classList.add('menu-open');
        setTrap(menu);
        const firstLink = $('.menu-link', menu);
        focusAfterPaint(firstLink);
    }

    function closeMenu(restoreFocus = true) {
        if (!menu || !menuToggle) return;
        if (!menu.classList.contains('is-open')) return;
        menu.classList.remove('is-open');
        menu.setAttribute('aria-hidden', 'true');
        menuToggle.setAttribute('aria-expanded', 'false');
        document.body.classList.remove('menu-open');
        releaseTrap(menu);
        if (restoreFocus) menuToggle.focus();
    }

    if (menuToggle && menu) {
        menuToggle.addEventListener('click', () => {
            if (menu.classList.contains('is-open')) closeMenu();
            else openMenu();
        });
        $$('.menu-link', menu).forEach((link) => {
            link.addEventListener('click', () => closeMenu(false));
        });
    }

    /* ---------------------------------------------------------------------
       Cart drawer
       --------------------------------------------------------------------- */
    const cartDrawer = $('[data-cart-drawer]');
    const cartList = $('[data-cart-list]');
    const cartEmpty = $('[data-cart-empty]');
    const cartFoot = $('[data-cart-foot]');
    const cartTotalEl = $('[data-cart-total]');
    let cartOpener = null;

    function openCart() {
        if (!cartDrawer) return;
        closeMenu(false);
        cartOpener = document.activeElement;
        renderCart();
        cartDrawer.classList.add('is-open');
        cartDrawer.setAttribute('aria-hidden', 'false');
        document.body.classList.add('drawer-open');
        setTrap(cartDrawer);
        const closeButton = $('[data-cart-close]', cartDrawer);
        focusAfterPaint(closeButton);
    }

    function closeCart(restoreFocus = true) {
        if (!cartDrawer) return;
        if (!cartDrawer.classList.contains('is-open')) return;
        cartDrawer.classList.remove('is-open');
        cartDrawer.setAttribute('aria-hidden', 'true');
        document.body.classList.remove('drawer-open');
        releaseTrap(cartDrawer);
        if (restoreFocus && cartOpener && typeof cartOpener.focus === 'function') cartOpener.focus();
        cartOpener = null;
    }

    $$('[data-cart-open]').forEach((button) => {
        button.addEventListener('click', openCart);
    });

    $$('[data-cart-close]').forEach((button) => {
        button.addEventListener('click', () => closeCart());
    });

    if (cartDrawer) {
        cartDrawer.addEventListener('click', (event) => {
            if (event.target === cartDrawer) closeCart();
        });
    }

    /* ---------------------------------------------------------------------
       Cart rendering
       --------------------------------------------------------------------- */
    function renderCart() {
        const count = cartCount();

        $$('[data-cart-count]').forEach((badge) => {
            badge.textContent = String(count);
            badge.hidden = count === 0;
        });

        const cartToggle = $('.cart-toggle');
        if (cartToggle) {
            cartToggle.setAttribute(
                'aria-label',
                count ? `Open your order, ${count} item${count === 1 ? '' : 's'}` : 'Open your order'
            );
        }

        if (cartList) {
            cartList.innerHTML = cart
                .map(
                    (item) => `                <li class="cart-item">
                    <img src="${escapeHtml(item.image)}" alt="" width="70" height="70" loading="lazy" decoding="async">
                    <div>
                        <p class="cart-item-name">${escapeHtml(item.name)}</p>
                        <p class="cart-item-price">${formatMoney(item.price)} each</p>
                        <div class="cart-item-controls">
                            <button class="qty-btn" type="button" data-cart-step="-1" data-name="${escapeHtml(item.name)}"
                                aria-label="Decrease quantity of ${escapeHtml(item.name)}">${ICONS.minus}</button>
                            <span class="cart-item-qty" aria-label="Quantity">${item.qty}</span>
                            <button class="qty-btn" type="button" data-cart-step="1" data-name="${escapeHtml(item.name)}"
                                aria-label="Increase quantity of ${escapeHtml(item.name)}">${ICONS.plus}</button>
                            <button class="cart-remove" type="button" data-cart-remove data-name="${escapeHtml(item.name)}"
                                aria-label="Remove ${escapeHtml(item.name)} from your order">${ICONS.trash}</button>
                        </div>
                    </div>
                </li>`
                )
                .join('');
            cartList.hidden = cart.length === 0;
        }

        if (cartEmpty) cartEmpty.hidden = cart.length > 0;
        if (cartFoot) cartFoot.hidden = cart.length === 0;
        if (cartTotalEl) cartTotalEl.textContent = formatMoney(cartTotal());

        renderOrderSummary();
    }

    function focusCartControl(name, step) {
        if (!cartDrawer) return;
        const target = $$('[data-cart-step]', cartDrawer).find(
            (button) => button.dataset.name === name && Number(button.dataset.cartStep) === step
        );
        if (target) target.focus();
    }

    if (cartList) {
        cartList.addEventListener('click', (event) => {
            const stepButton = event.target.closest('[data-cart-step]');
            if (stepButton) {
                const name = stepButton.dataset.name;
                const step = Number(stepButton.dataset.cartStep);
                const item = cart.find((entry) => entry.name === name);
                if (!item) return;
                item.qty = Math.min(99, Math.max(1, item.qty + step));
                writeCart();
                renderCart();
                focusCartControl(name, step);
                return;
            }

            const removeButton = event.target.closest('[data-cart-remove]');
            if (removeButton) {
                cart = cart.filter((entry) => entry.name !== removeButton.dataset.name);
                writeCart();
                renderCart();
                showToast('Item removed from your order');
                const closeButton = $('[data-cart-close]', cartDrawer);
                if (cart.length === 0 && closeButton) closeButton.focus();
            }
        });
    }

    const clearButton = $('[data-cart-clear]');
    if (clearButton) {
        clearButton.addEventListener('click', () => {
            cart = [];
            writeCart();
            renderCart();
            showToast('Your order has been cleared');
        });
    }

    function addItem(item) {
        const existing = cart.find((entry) => entry.name === item.name);
        if (existing) {
            existing.qty = Math.min(99, existing.qty + item.qty);
        } else {
            cart.push(item);
        }
        writeCart();
        renderCart();
    }

    $$('[data-add-to-cart]').forEach((button) => {
        button.addEventListener('click', () => {
            const card = button.closest('[data-product]');
            if (!card) return;
            const name = card.dataset.product;
            if (!name) return;
            const price = Number(card.dataset.price) || 0;
            const image = card.dataset.image || '';
            const qtyInput = $('.qty input', card);
            const qty = Math.min(99, Math.max(1, parseInt(qtyInput && qtyInput.value, 10) || 1));
            addItem({ name, price, image, qty });
            if (qtyInput) qtyInput.value = '1';
            showToast(`${name} added to your order`);
        });
    });

    $$('.qty').forEach((qty) => {
        const input = $('input', qty);
        if (!input) return;
        $$('[data-step]', qty).forEach((button) => {
            button.addEventListener('click', () => {
                const step = Number(button.dataset.step) || 0;
                const current = Math.min(99, Math.max(1, parseInt(input.value, 10) || 1));
                input.value = String(Math.min(99, Math.max(1, current + step)));
            });
        });
        input.addEventListener('change', () => {
            const value = parseInt(input.value, 10) || 1;
            input.value = String(Math.min(99, Math.max(1, value)));
        });
    });

    /* ---------------------------------------------------------------------
       Order summary (contact page)
       --------------------------------------------------------------------- */
    function renderOrderSummary() {
        const summary = $('[data-order-summary]');
        if (!summary) return;
        const itemsEl = $('[data-order-items]', summary);
        const totalEl = $('[data-order-total]', summary);
        const hasItems = cart.length > 0;
        summary.hidden = !hasItems;
        if (!hasItems) return;
        if (itemsEl) {
            itemsEl.innerHTML = cart
                .map(
                    (item) =>
                        `<li><span>${escapeHtml(item.name)} &times; ${item.qty}</span> <span>${formatMoney(
                            item.price * item.qty
                        )}</span></li>`
                )
                .join('');
        }
        if (totalEl) totalEl.textContent = formatMoney(cartTotal());
    }

    /* ---------------------------------------------------------------------
       Keep the cart in sync across tabs
       --------------------------------------------------------------------- */
    window.addEventListener('storage', (event) => {
        if (event.key !== CART_KEY) return;
        cart = readCart();
        renderCart();
    });

    /* ---------------------------------------------------------------------
       FAQ accordion
       --------------------------------------------------------------------- */
    $$('.accordion-trigger').forEach((trigger) => {
        const panelId = trigger.getAttribute('aria-controls');
        const panel = panelId ? document.getElementById(panelId) : null;
        trigger.addEventListener('click', () => {
            const isOpen = trigger.getAttribute('aria-expanded') === 'true';
            trigger.setAttribute('aria-expanded', String(!isOpen));
            if (panel) panel.hidden = isOpen;
        });
    });

    /* ---------------------------------------------------------------------
       Product category filter + scroll spy
       --------------------------------------------------------------------- */
    const filterLinks = $$('[data-filter]');
    if (filterLinks.length) {
        const sections = filterLinks
            .map((link) => document.getElementById((link.getAttribute('href') || '').replace('#', '')))
            .filter(Boolean);

        const setActive = (id) => {
            filterLinks.forEach((link) => {
                const active = link.getAttribute('href') === `#${id}`;
                link.classList.toggle('is-active', active);
                if (active) link.setAttribute('aria-current', 'true');
                else link.removeAttribute('aria-current');
            });
        };

        filterLinks.forEach((link) => {
            link.addEventListener('click', () => setActive((link.getAttribute('href') || '').replace('#', '')));
        });

        if (sections.length && 'IntersectionObserver' in window) {
            const spy = new IntersectionObserver(
                (entries) => {
                    const visible = entries
                        .filter((entry) => entry.isIntersecting)
                        .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
                    if (visible[0]) setActive(visible[0].target.id);
                },
                { rootMargin: '-30% 0px -55% 0px', threshold: [0, 0.2, 0.5] }
            );
            sections.forEach((section) => spy.observe(section));
        }
    }

    /* ---------------------------------------------------------------------
       Gallery lightbox
       --------------------------------------------------------------------- */
    const lightbox = $('[data-lightbox]');
    const lightboxImage = $('[data-lightbox-img]');
    const lightboxCaption = $('[data-lightbox-caption]');
    let lightboxOpener = null;

    function openLightbox(item) {
        if (!lightbox || !lightboxImage) return;
        const image = $('img', item);
        const src = item.getAttribute('href') || (image && image.src) || '';
        lightboxImage.src = src;
        lightboxImage.alt = image ? image.alt : '';
        if (lightboxCaption) {
            lightboxCaption.textContent = item.dataset.caption || (image ? image.alt : '');
        }
        lightboxOpener = item;
        lightbox.classList.add('is-open');
        lightbox.setAttribute('aria-hidden', 'false');
        document.body.classList.add('drawer-open');
        setTrap(lightbox);
        const closeButton = $('[data-lightbox-close]', lightbox);
        focusAfterPaint(closeButton);
    }

    function closeLightbox() {
        if (!lightbox) return;
        if (!lightbox.classList.contains('is-open')) return;
        lightbox.classList.remove('is-open');
        lightbox.setAttribute('aria-hidden', 'true');
        document.body.classList.remove('drawer-open');
        releaseTrap(lightbox);
        if (lightboxOpener && typeof lightboxOpener.focus === 'function') lightboxOpener.focus();
        lightboxOpener = null;
    }

    $$('[data-lightbox-item]').forEach((item) => {
        item.addEventListener('click', (event) => {
            event.preventDefault();
            openLightbox(item);
        });
    });

    if (lightbox) {
        lightbox.addEventListener('click', (event) => {
            if (event.target === lightbox) closeLightbox();
        });
        $$('[data-lightbox-close]', lightbox).forEach((button) => {
            button.addEventListener('click', closeLightbox);
        });
    }

    /* ---------------------------------------------------------------------
       Contact form
       --------------------------------------------------------------------- */
    const contactForm = $('[data-contact-form]');
    if (contactForm) {
        contactForm.addEventListener('submit', (event) => {
            event.preventDefault();
            if (!contactForm.checkValidity()) {
                contactForm.reportValidity();
                return;
            }
            const success = $('[data-form-success]');
            if (success) {
                success.hidden = false;
                success.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' });
            }
            contactForm.reset();
            cart = [];
            writeCart();
            renderCart();
            showToast('Thanks — we will get back to you shortly');
        });
    }

    /* ---------------------------------------------------------------------
       ESC closes the topmost layer
       --------------------------------------------------------------------- */
    document.addEventListener('keydown', (event) => {
        if (event.key !== 'Escape') return;
        if (lightbox && lightbox.classList.contains('is-open')) {
            closeLightbox();
            return;
        }
        if (cartDrawer && cartDrawer.classList.contains('is-open')) {
            closeCart();
            return;
        }
        if (menu && menu.classList.contains('is-open')) closeMenu();
    });

    /* ---------------------------------------------------------------------
       Reveal on scroll
       --------------------------------------------------------------------- */
    const reveals = $$('.reveal');
    const STAGGER_GROUPS = '.category-grid, .product-grid, .discover-grid, .gallery-grid, .stats';

    if (reveals.length) {
        if (reduceMotion || !('IntersectionObserver' in window)) {
            reveals.forEach((element) => element.classList.add('is-visible'));
        } else {
            const observer = new IntersectionObserver(
                (entries, instance) => {
                    entries.forEach((entry) => {
                        if (!entry.isIntersecting) return;
                        const element = entry.target;
                        const parent = element.parentElement;

                        if (parent && parent.matches(STAGGER_GROUPS)) {
                            const siblings = $$('.reveal', parent);
                            const index = siblings.indexOf(element);
                            if (index > 0) {
                                element.style.transitionDelay = `${Math.min(index, 9) * 70}ms`;
                                element.addEventListener(
                                    'transitionend',
                                    () => {
                                        element.style.transitionDelay = '';
                                    },
                                    { once: true }
                                );
                            }
                        }

                        element.classList.add('is-visible');
                        instance.unobserve(element);
                    });
                },
                { rootMargin: '0px 0px -8% 0px', threshold: 0.08 }
            );
            reveals.forEach((element) => observer.observe(element));
        }
    }

    /* ---------------------------------------------------------------------
       Auto year
       --------------------------------------------------------------------- */
    $$('[data-year]').forEach((element) => {
        element.textContent = String(new Date().getFullYear());
    });

    /* ---------------------------------------------------------------------
       Initial paint
       --------------------------------------------------------------------- */
    renderCart();
})();
