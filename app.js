(function(){
  var P=window.PRODUCTS||[], g=document.getElementById('productsGrid');
  function e(s){return String(s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
  var cart='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 3h2l2.4 12.4a2 2 0 0 0 2 1.6h7.2a2 2 0 0 0 2-1.6L21 8H6"/></svg>';
  g.innerHTML=P.map(function(p){
    return '<div class="card" data-category="'+e(p.c)+'" data-sizes="'+e(p.s)+'" data-gros="'+e(p.g)+'">'+
      '<div class="card-photo"><img src="'+e(p.i)+'" alt="'+e(p.n)+' — Camoora" loading="lazy"><span class="card-cat">'+e(p.l)+'</span></div>'+
      '<div class="card-body"><h3>'+e(p.n)+'</h3><div class="size-row"></div><p>'+e(p.d)+'</p>'+
      '<div class="card-actions" data-product-id="'+e(p.id)+'" data-product-name="'+e(p.n)+'" data-product-img="'+e(p.i)+'">'+
      '<div class="qty"><button type="button" class="qty-minus" aria-label="Diminuer la quantité">−</button><input class="qty-val qty-input" type="text" inputmode="numeric" pattern="[0-9]*" value="1" maxlength="3" aria-label="Quantité"><button type="button" class="qty-plus" aria-label="Augmenter la quantité">+</button></div>'+
      '<button type="button" class="add-btn">'+cart+' Ajouter</button></div></div></div>';
  }).join('');
})();
(function(){
  "use strict";
  var WA = "221771553911";
  var STORE = "camoora_cart_v2";
  function $(s){ return document.querySelector(s); }
  function $$(s){ return Array.prototype.slice.call(document.querySelectorAll(s)); }
  function fmt(p){ return p.toLocaleString('fr-FR').replace(/[  ]/g, ' ') + ' F'; }
  function norm(s){ return (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); }
  function esc(s){ return String(s).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  function clampQty(v){ v = parseInt(v, 10); if (isNaN(v) || v < 1) return 1; return v > 999 ? 999 : v; }

  var cart = {};
  var mode = 'detail';
  var recv = 'livraison';
  try {
    var saved = JSON.parse(localStorage.getItem(STORE) || '{}');
    Object.keys(saved).forEach(function(k){
      var it = saved[k];
      if (it && typeof it.name === 'string' && typeof it.img === 'string' && it.img.indexOf('assets/') === 0 && it.qty > 0 && typeof it.price === 'number') {
        cart[k] = { id: String(it.id || ''), name: it.name, label: String(it.label || ''), price: it.price, qty: clampQty(it.qty), img: it.img, gros: String(it.gros || '') };
      }
    });
  } catch (e) { cart = {}; }
  function persist(){ try { localStorage.setItem(STORE, JSON.stringify(cart)); } catch (e) {} }

  var lastFocus = null;
  function lock(){ document.body.classList.add('locked'); }
  function unlock(){ if (!$('.open')) document.body.classList.remove('locked'); }

  // ---------- Menu mobile ----------
  var mobileNav = $('#mobileNav');
  function openMobileNav(){ mobileNav.classList.add('open'); lock(); }
  function closeMobileNav(){ mobileNav.classList.remove('open'); unlock(); }
  $('#burgerBtn').addEventListener('click', openMobileNav);
  $('#mobileCloseBtn').addEventListener('click', closeMobileNav);
  mobileNav.addEventListener('click', function(e){ if (e.target === mobileNav) closeMobileNav(); });
  $$('.mobile-link').forEach(function(a){ a.addEventListener('click', closeMobileNav); });

  // ---------- Toast ----------
  var toast = $('#toast'), toastTxt = $('#toastTxt'), toastTimer;
  function showToast(txt){
    toastTxt.textContent = txt; toast.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(function(){ toast.classList.remove('show'); }, 3200);
  }
  $('#toastBtn').addEventListener('click', function(){ toast.classList.remove('show'); openCart(); });

  // ---------- Produits ----------
  function parseSizes(str){
    if (!str) return [];
    return str.split('|').map(function(p){ var b = p.split(':'); return { label: b[0], price: parseInt(b[1], 10) || 0 }; });
  }
  var grid = $('#productsGrid');
  var cards = $$('#productsGrid .card').filter(function(c){ return c.querySelector('.card-actions'); });
  cards.forEach(function(card, i){
    var act = card.querySelector('.card-actions');
    card._i = i;
    card._id = act.dataset.productId;
    card._name = act.dataset.productName;
    card._img = act.dataset.productImg;
    card._sizes = parseSizes(card.dataset.sizes);
    card._sel = 0;
    card._gros = card.dataset.gros || '';
    var cat = card.querySelector('.card-cat'), p = card.querySelector('.card-body > p');
    card._cat = cat ? cat.textContent : '';
    card._desc = p ? p.textContent : '';
    card._search = norm([card._name, card._cat, card.dataset.category, card._desc, card._gros].concat(card._sizes.map(function(s){ return s.label + ' ' + s.price; })).join(' '));
    card._min = card._sizes.length ? Math.min.apply(null, card._sizes.map(function(s){ return s.price; })) : 0;

    // sélecteur de format
    var row = card.querySelector('.size-row');
    if (row && card._sizes.length) {
      if (card._sizes.length === 1) {
        row.innerHTML = '<span class="size-price">' + esc(card._sizes[0].label) + ' · ' + fmt(card._sizes[0].price) + '</span>';
      } else {
        var h = '<select class="size-select" aria-label="Format de ' + esc(card._name) + '">';
        card._sizes.forEach(function(s, k){ h += '<option value="' + k + '">' + esc(s.label) + ' — ' + fmt(s.price) + '</option>'; });
        row.innerHTML = h + '</select>';
        row.querySelector('select').addEventListener('change', function(){ card._sel = parseInt(this.value, 10); refreshTotal(card); });
      }
    }
    // sous-total
    var tot = document.createElement('div'); tot.className = 'card-total';
    act.parentNode.insertBefore(tot, act); card._tot = tot;
    var input = act.querySelector('.qty-input');
    card._input = input;
    function setQ(v){ input.value = clampQty(v); refreshTotal(card); }
    act.querySelector('.qty-minus').addEventListener('click', function(){ setQ(clampQty(input.value) - 1); });
    act.querySelector('.qty-plus').addEventListener('click', function(){ setQ(clampQty(input.value) + 1); });
    input.addEventListener('input', function(){ input.value = input.value.replace(/\D/g, '').slice(0, 3); refreshTotal(card); });
    input.addEventListener('blur', function(){ setQ(input.value); });
    act.querySelector('.add-btn').addEventListener('click', function(){
      var s = card._sizes[card._sel] || { label: '', price: 0 };
      addToCart(card._id, card._name, card._img, s.label, s.price, clampQty(input.value), card._gros);
      input.value = 1; refreshTotal(card);
      flash(this);
    });
    // ouverture de la fiche
    var photo = card.querySelector('.card-photo');
    photo.setAttribute('role', 'button'); photo.setAttribute('tabindex', '0'); photo.setAttribute('aria-label', 'Voir la fiche : ' + card._name);
    photo.addEventListener('click', function(){ openModal(card); });
    photo.addEventListener('keydown', function(e){ if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openModal(card); } });
    var h3 = card.querySelector('h3'); h3.style.cursor = 'pointer'; h3.addEventListener('click', function(){ openModal(card); });
    refreshTotal(card);
  });
  function refreshTotal(card){
    var s = card._sizes[card._sel];
    var q = clampQty(card._input.value);
    card._tot.textContent = s && s.price && q > 1 ? q + ' × ' + fmt(s.price) + ' = ' + fmt(s.price * q) : '';
  }
  function flash(btn){
    var o = btn.innerHTML;
    btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M20 6 9 17l-5-5"/></svg> Ajouté';
    setTimeout(function(){ btn.innerHTML = o; }, 1200);
  }
  var tc = $('#trustCount'); if (tc) tc.textContent = cards.length;

  // ---------- Menu des catégories ----------
  var catBtn = $('#catBtn'), catMenu = $('#catMenu');
  function setCat(open){ catMenu.classList.toggle('open', open); catBtn.setAttribute('aria-expanded', open); }
  catBtn.addEventListener('click', function(e){ e.stopPropagation(); setCat(!catMenu.classList.contains('open')); });
  document.addEventListener('click', function(e){ if (!e.target.closest('.shop-bar')) setCat(false); });

  // ---------- Filtres, recherche ----------
  var state = { cat: 'tous', cats: null, q: '', sort: 'default' };
  var filterBtns = $$('.filter-btn'), chips = $$('.chip');
  filterBtns.forEach(function(b){
    var key = b.dataset.filter; b._name = b.textContent.replace(/\s+/g,' ').trim();
    var n = key === 'tous' ? cards.length : cards.filter(function(c){ return (c.dataset.category || '').split(' ').indexOf(key) > -1; }).length;
    var sp = document.createElement('span'); sp.className = 'count'; sp.textContent = n; b.appendChild(sp);
    b.addEventListener('click', function(){ state.cat = key; state.cats = null; setCat(false); apply(true); });
  });
  cards.forEach(function(c){
    var ks = (c.dataset.category || '').split(' ');
    filterBtns.forEach(function(b){ if (ks.indexOf(b.dataset.filter) > -1) c._search += ' ' + norm(b._name); });
    c._search = ' ' + c._search.replace(/[^a-z0-9]+/g, ' ') + ' ';
  });

  // ---------- Recherche : produit, catégorie, ingrédient, prix ----------
  var STOP = ['de','du','des','la','le','les','l','d','et','a','au','aux','en','pour','avec','un','une','sur','par','f','fr','fcfa','cfa','franc','francs','prix','produit','produits','cher','pas','mon','ma','je','cherche','veux','ingredient','ingredients','matiere','matieres','base','contient','naturel','naturelle','naturels'];
  var CATW = { poudres:['poudre'], precuits:['precuit','plat'], cereales:['cereale'], snacks:['snack','collation'], graines:['graine'], epices:['epice','aromate'], patespulpes:['pulpe','pate'], autres:['autre'] };
  var SYN = {
    baobab:['bouye'], bouye:['baobab'], hibiscus:['bissap'], bissap:['hibiscus'], oseille:['bissap'],
    nigelle:['habbatou','sawda'], cumin:['nigelle'], arachide:['noflaye','guerte','mbourake','pate d arachide'], cacahuete:['arachide','guerte','noflaye'],
    souchet:['ndir'], tamarin:['solom','tamarinier'], courge:['nadio'], citrouille:['courge','nadio'],
    the:['infusion','wass','quinkeliba'], tisane:['infusion','wass'], cafe:['cafe touba'], piment:['poivre','diar'],
    jus:['bissap','bouye','pulpe','souchet','solom','tamarin','madd'], boisson:['bissap','bouye','pulpe','jus'],
    farine:['poudre','farine'], chips:['coco'], noix:['cajou','noix','amande','noisette'], fruit:['mangue','ananas','papaye','corossol','passion','madd','tamarin','bouye','pulpe'],
    biscuit:['kherou','sidem','biscuit'], bonbon:['nougat','guerte','madd'], couscous:['thiere','araw','sankhal','fonio'], bouillie:['bouillie','ngalakh','araw','sankhal'],
    gros:['gros'], detail:['detail']
  };
  function toNum(t){
    t = t.replace(/\s/g, '').replace(/(fcfa|cfa|frs?|f)$/, '');
    var k = /k$/.test(t); t = t.replace(/k$/, '').replace(',', '.');
    var v = parseFloat(t); if (isNaN(v)) return null; return Math.round(k ? v * 1000 : v);
  }
  function parseQuery(q){
    var t = norm(q).replace(/(\d)[\s.](?=\d{3}\b)/g, '$1'), price = null, m;
    var NUM = '(\\d+(?:[.,]\\d+)?\\s*k?)\\s*(?:f\\b|fcfa|cfa|frs?\\b|francs?)?';
    var rx = [
      [new RegExp('entre\\s+' + NUM + '\\s+et\\s+' + NUM), function(m){ return { min: toNum(m[1]), max: toNum(m[2]) }; }],
      [new RegExp('(?:de\\s+)?' + NUM + '\\s*(?:-|a|à)\\s*' + NUM), function(m){ return { min: toNum(m[1]), max: toNum(m[2]) }; }],
      [new RegExp('(?:moins\\s+de|<=?|max(?:imum)?|jusqu(?:\'|\\s)?a|pas\\s+plus\\s+de|sous)\\s*' + NUM), function(m){ return { min: 0, max: toNum(m[1]) }; }],
      [new RegExp('(?:plus\\s+de|>=?|min(?:imum)?|a\\s+partir\\s+de|des|au\\s+moins)\\s*' + NUM), function(m){ return { min: toNum(m[1]), max: Infinity }; }],
      [new RegExp('(?:environ|autour\\s+de|vers|~)\\s*' + NUM), function(m){ var v = toNum(m[1]); return { min: v * 0.8, max: v * 1.2 }; }],
      [new RegExp('(?:^|\\s)' + NUM + '(?!\\s*(?:g|kg|l|ml|cl)\\b)(?=\\s|$)'), function(m){ var v = toNum(m[1]); return { min: v, max: v }; }]
    ];
    for (var i = 0; i < rx.length && !price; i++) {
      m = t.match(rx[i][0]);
      if (m) { price = rx[i][1](m); if (price.min > price.max) price = { min: price.max, max: price.min }; t = t.replace(m[0], ' '); }
    }
    var words = t.replace(/[^a-z0-9]+/g, ' ').split(' ').filter(function(w){ return w && STOP.indexOf(w) < 0; });
    var terms = words.map(function(w){
      var stem = w.length > 3 ? w.replace(/(s|x)$/, '') : w;
      var alts = [stem].concat(SYN[stem] || SYN[w] || []);
      return alts;
    });
    var cat = null;
    if (words.length) {
      Object.keys(CATW).forEach(function(k){
        if (words.every(function(w){ var st = w.length > 3 ? w.replace(/(s|x)$/, '') : w; return CATW[k].indexOf(st) > -1; })) cat = k;
      });
    }
    return { terms: cat ? [] : terms, price: price, cat: cat };
  }
  function priceHits(c, pr){
    var hits = [];
    c._sizes.forEach(function(s, k){ if (s.price >= pr.min && s.price <= pr.max) hits.push(k); });
    return hits;
  }

  chips.forEach(function(c){
    c.addEventListener('click', function(){
      var on = c.getAttribute('aria-pressed') === 'true';
      state.cats = on ? null : c.dataset.cats.split(' '); state.cat = 'tous'; apply(true);
    });
  });
  var search = $('#searchInput');
  search.addEventListener('input', function(){
    if (!state.q.trim() && search.value.trim()) { state.cat = 'tous'; state.cats = null; }
    state.q = search.value; apply(false);
  });
  search.addEventListener('keydown', function(e){ if (e.key === 'Enter') { e.preventDefault(); search.blur(); apply(true); } });
  $('#resetBtn').addEventListener('click', function(){ state = { cat: 'tous', cats: null, q: '', sort: 'default' }; search.value = ''; apply(true); });

  function apply(scroll){
    var pq = parseQuery(state.q), terms = pq.terms, n = 0;
    if (pq.price) terms = terms.concat([['__prix__']]);
    cards.forEach(function(c){
      var cats = (c.dataset.category || '').split(' ');
      var catOk = state.cats ? state.cats.some(function(x){ return cats.indexOf(x) > -1; }) : (state.cat === 'tous' || cats.indexOf(state.cat) > -1);
      var qOk = pq.terms.every(function(alts){ return alts.some(function(a){ return c._search.indexOf(' ' + a) > -1; }); });
      if (pq.cat) qOk = cats.indexOf(pq.cat) > -1;
      if (qOk && pq.price) {
        var hits = priceHits(c, pq.price);
        qOk = hits.length > 0;
        if (qOk && hits.indexOf(c._sel) < 0) {
          c._sel = hits[0];
          var sel = c.querySelector('.size-select'); if (sel) sel.value = String(hits[0]);
          refreshTotal(c);
        }
      }
      c.hidden = !(catOk && qOk); if (!c.hidden) n++;
    });
    var arr = cards.slice();
    if (state.sort === 'az') arr.sort(function(a, b){ return a._name.localeCompare(b._name, 'fr'); });
    else if (state.sort === 'price-asc') arr.sort(function(a, b){ return a._min - b._min || a._i - b._i; });
    else if (state.sort === 'price-desc') arr.sort(function(a, b){ return b._min - a._min || a._i - b._i; });
    else arr.sort(function(a, b){ return a._i - b._i; });
    arr.forEach(function(c){ grid.appendChild(c); });
    filterBtns.forEach(function(b){ var on = !state.cats && b.dataset.filter === state.cat; b.classList.toggle('active', on); b.setAttribute('aria-pressed', on); });
    chips.forEach(function(c){ c.setAttribute('aria-pressed', !!state.cats && c.dataset.cats === state.cats.join(' ')); });
    var cur = filterBtns.filter(function(b){ return b.dataset.filter === state.cat; })[0];
    $('#catLabel').textContent = state.cat === 'tous' || !cur ? 'Catégories' : cur._name.replace(/\s*\d+$/, '');
    var filtered = state.cat !== 'tous' || state.cats || state.q.trim();
    $('#resultCount').textContent = n + (n > 1 ? ' produits' : ' produit') + (state.q.trim() ? ' pour « ' + state.q.trim() + ' »' : '') + (state.cat !== 'tous' && cur ? ' · ' + cur._name.replace(/\s*\d+$/, '') : '');
    $('#resetBtn').hidden = !(filtered || state.sort !== 'default');
    var empty = $('#emptyState'); empty.hidden = n > 0;
    if (!n) {
      var msg = 'Bonjour Camoora, je cherche : ' + (state.q.trim() || 'un produit qui n\'est pas dans la liste') + '. Est-ce disponible ?';
      $('#emptyWa').href = 'https://wa.me/' + WA + '?text=' + encodeURIComponent(msg);
      $('#emptyText').textContent = state.q.trim() ? 'Aucun résultat pour « ' + state.q.trim() + ' ». Vérifiez l\'orthographe ou demandez-le directement à Camoora.' : 'Essayez un autre mot ou une autre catégorie.';
    }
    if (scroll) {
      var r = $('#productsTop').getBoundingClientRect();
      if (r.top < 0) $('#productsTop').scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  // ---------- Mode détail / gros ----------
  function setMode(m){
    mode = m; document.body.classList.toggle('mode-gros', m === 'gros');
    $$('.mode-btn').forEach(function(b){ b.setAttribute('aria-pressed', b.dataset.mode === m); });
    updateLink();
  }
  $$('.mode-btn').forEach(function(b){ b.addEventListener('click', function(){ setMode(b.dataset.mode); }); });
  $$('.recv-btn').forEach(function(b){
    b.addEventListener('click', function(){
      recv = b.dataset.recv; $$('.recv-btn').forEach(function(x){ x.setAttribute('aria-pressed', x === b); });
      $('#addrField').hidden = recv === 'retrait'; updateLink();
    });
  });

  // ---------- Panier ----------
  function addToCart(id, name, img, label, price, qty, gros){
    var key = id + '::' + label;
    if (cart[key]) cart[key].qty = clampQty(cart[key].qty + qty);
    else cart[key] = { id: id, name: name, label: label, price: price, qty: qty, img: img, gros: gros || '' };
    persist(); renderCart();
    showToast(name + (label ? ' (' + label + ')' : '') + ' ajouté');
  }
  function totalItems(){ return Object.keys(cart).reduce(function(s, k){ return s + cart[k].qty; }, 0); }
  function totalPrice(){ return Object.keys(cart).reduce(function(s, k){ return s + cart[k].price * cart[k].qty; }, 0); }

  var overlay = $('#cartOverlay'), items = $('#cartItems'), extras = $('#cartExtras'), checkout = $('#cartCheckoutBtn');
  function renderCart(){
    var keys = Object.keys(cart), n = totalItems(), total = totalPrice();
    var cnt = $('#cartCount'); cnt.textContent = n; cnt.classList.toggle('hide', n === 0);
    var bar = $('#mobileCartBar'); bar.classList.toggle('show', n > 0); document.body.classList.toggle('has-bar', n > 0);
    $('#mobileCartLabel').textContent = n + (n > 1 ? ' articles' : ' article') + (total ? ' · ' + fmt(total) : '');
    if (!keys.length) {
      items.innerHTML = '<div class="cart-empty"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M3 3h2l2.4 12.4a2 2 0 0 0 2 1.6h7.2a2 2 0 0 0 2-1.6L21 8H6"/><circle cx="9" cy="20" r="1.4"/><circle cx="17" cy="20" r="1.4"/></svg><p>Votre commande est vide.<br>Ajoutez des produits pour préparer votre message WhatsApp.</p></div>';
      extras.hidden = true;
      checkout.setAttribute('aria-disabled', 'true'); checkout.style.opacity = '.5'; checkout.style.pointerEvents = 'none';
      return;
    }
    checkout.removeAttribute('aria-disabled'); checkout.style.opacity = '1'; checkout.style.pointerEvents = 'auto';
    extras.hidden = false;
    var h = '';
    keys.forEach(function(k){
      var it = cart[k];
      h += '<div class="cart-item"><img src="' + esc(it.img) + '" alt="">' +
        '<div class="cart-item-info"><h4>' + esc(it.name) + (it.label ? '<small>' + esc(it.label) + ' · ' + fmt(it.price) + '</small>' : '') + '</h4>' +
        '<div class="cart-item-row"><span class="cart-step"><button type="button" data-act="minus" data-k="' + esc(k) + '" aria-label="Diminuer">−</button><b>' + it.qty + '</b><button type="button" data-act="plus" data-k="' + esc(k) + '" aria-label="Augmenter">+</button></span>' +
        '<span class="weight">' + (it.price ? fmt(it.price * it.qty) : '') + '</span>' +
        '<button class="cart-item-remove" data-act="del" data-k="' + esc(k) + '">Retirer</button></div></div></div>';
    });
    items.innerHTML = h;
    $('#cartTotalRow').innerHTML = '<span>Total estimé' + (mode === 'gros' ? ' (tarif détail)' : '') + '</span><strong>' + fmt(total) + '</strong>';
    updateLink();
  }
  items.addEventListener('click', function(e){
    var b = e.target.closest('[data-act]'); if (!b) return;
    var k = b.dataset.k, it = cart[k]; if (!it) return;
    if (b.dataset.act === 'plus') it.qty = clampQty(it.qty + 1);
    else if (b.dataset.act === 'minus') { if (it.qty > 1) it.qty--; else delete cart[k]; }
    else delete cart[k];
    persist(); renderCart();
  });
  $('#clearCart').addEventListener('click', function(){ cart = {}; persist(); renderCart(); });
  ['fName', 'fAddr', 'fNote'].forEach(function(id){ $('#' + id).addEventListener('input', updateLink); });

  function buildMessage(list, opts){
    var m = '*Nouvelle commande — Camoora*\n';
    if (opts.gros) m += '_Commande en gros (revendeur / professionnel)_\n';
    m += '\n*Produits :*\n';
    var total = 0;
    list.forEach(function(it, i){
      var line = it.price * it.qty; total += line;
      m += (i + 1) + '. ' + it.name + (it.label ? ' — ' + it.label : '') + '\n    Quantité : ' + it.qty + (it.price ? ' × ' + fmt(it.price) + ' = ' + fmt(line) : '') + '\n';
      if (opts.gros && it.gros) m += '    Tarif de gros : ' + it.gros + '\n';
    });
    if (total) m += '\n*Total estimé : ' + fmt(total) + '*' + (opts.gros ? ' (au tarif détail, merci d\'appliquer le tarif de gros)' : '') + '\n';
    if (opts.info) {
      m += '\n*Mes informations :*\n';
      if (opts.name) m += 'Nom : ' + opts.name + '\n';
      m += 'Réception : ' + (opts.recv === 'retrait' ? 'retrait à Zac Mbao' : 'livraison' + (opts.addr ? ' — ' + opts.addr : ' (adresse à préciser)')) + '\n';
      if (opts.note) m += 'Précisions : ' + opts.note + '\n';
    }
    m += '\nMerci de me confirmer la disponibilité, le prix final et la livraison.';
    return m;
  }
  var currentMsg = '';
  function updateLink(){
    var keys = Object.keys(cart); if (!keys.length) return;
    currentMsg = buildMessage(keys.map(function(k){ return cart[k]; }), {
      gros: mode === 'gros', info: true, name: $('#fName').value.trim(), recv: recv, addr: $('#fAddr').value.trim(), note: $('#fNote').value.trim()
    });
    checkout.href = 'https://wa.me/' + WA + '?text=' + encodeURIComponent(currentMsg);
  }
  checkout.addEventListener('click', function(e){
    if (checkout.href.length > 3500) {
      e.preventDefault();
      var go = function(){ window.open('https://wa.me/' + WA, '_blank', 'noopener'); };
      if (navigator.clipboard) navigator.clipboard.writeText(currentMsg).then(function(){ showToast('Message copié : collez-le dans WhatsApp'); go(); }, go); else go();
    }
  });

  function openCart(){ lastFocus = document.activeElement; overlay.classList.add('open'); lock(); $('#cartCloseBtn').focus(); }
  function closeCart(){ overlay.classList.remove('open'); unlock(); if (lastFocus) lastFocus.focus(); }
  $('#cartOpenBtn').addEventListener('click', openCart);
  $('#mobileCartOpenBtn').addEventListener('click', openCart);
  $('#cartCloseBtn').addEventListener('click', closeCart);
  overlay.addEventListener('click', function(e){ if (e.target === overlay) closeCart(); });

  // ---------- Fiche produit ----------
  var modal = $('#productModal'), mCard = null, mQty = $('#pmQtyVal'), mSel = 0;
  function mTotal(){
    var s = mCard._sizes[mSel], q = clampQty(mQty.value);
    $('#pmTotal').textContent = s && s.price ? (q > 1 ? q + ' × ' + fmt(s.price) + ' = ' : 'Total : ') + fmt(s.price * q) : '';
    var msg = buildMessage([{ name: mCard._name, label: s ? s.label : '', price: s ? s.price : 0, qty: q, gros: mCard._gros }], { gros: mode === 'gros', info: false });
    $('#pmWaBtn').href = 'https://wa.me/' + WA + '?text=' + encodeURIComponent(msg);
  }
  function openModal(card){
    mCard = card; mSel = 0; mQty.value = 1; lastFocus = document.activeElement;
    $('#pmImage').src = card._img; $('#pmImage').alt = card._name;
    $('#pmCat').textContent = card._cat; $('#pmTitle').textContent = card._name; $('#pmDesc').textContent = card._desc;
    var w = $('#pmWeight'); w.innerHTML = '';
    if (card._sizes.length > 1) {
      var h = '<select class="size-select" aria-label="Format">';
      card._sizes.forEach(function(s, k){ h += '<option value="' + k + '">' + esc(s.label) + ' — ' + fmt(s.price) + '</option>'; });
      w.innerHTML = h + '</select>';
      w.querySelector('select').addEventListener('change', function(){ mSel = parseInt(this.value, 10); mTotal(); });
    } else if (card._sizes.length === 1) {
      w.innerHTML = '<span class="size-price">' + esc(card._sizes[0].label) + ' · ' + fmt(card._sizes[0].price) + '</span>';
    }
    if (card._gros) w.insertAdjacentHTML('beforeend', '<div class="gros-note" style="margin-top:8px">En gros : ' + esc(card._gros.replace(/^En gros\s*:\s*/i, '')) + '</div>');
    mTotal();
    modal.classList.add('open'); lock(); $('#pmCloseBtn').focus();
  }
  function closeModal(){ modal.classList.remove('open'); unlock(); if (lastFocus) lastFocus.focus(); }
  $('#pmQtyMinus').addEventListener('click', function(){ mQty.value = clampQty(clampQty(mQty.value) - 1); mTotal(); });
  $('#pmQtyPlus').addEventListener('click', function(){ mQty.value = clampQty(clampQty(mQty.value) + 1); mTotal(); });
  mQty.addEventListener('input', function(){ mQty.value = mQty.value.replace(/\D/g, '').slice(0, 3); mTotal(); });
  mQty.addEventListener('blur', function(){ mQty.value = clampQty(mQty.value); mTotal(); });
  $('#pmAddBtn').addEventListener('click', function(){
    var s = mCard._sizes[mSel] || { label: '', price: 0 };
    addToCart(mCard._id, mCard._name, mCard._img, s.label, s.price, clampQty(mQty.value), mCard._gros);
    mQty.value = 1; mTotal(); flash(this);
  });
  $('#pmCloseBtn').addEventListener('click', closeModal);
  modal.addEventListener('click', function(e){ if (e.target === modal) closeModal(); });
  document.addEventListener('keydown', function(e){
    if (e.key !== 'Escape') return;
    if (catMenu.classList.contains('open')) { setCat(false); return; }
    if (modal.classList.contains('open')) closeModal();
    else if (overlay.classList.contains('open')) closeCart();
    else if (mobileNav.classList.contains('open')) closeMobileNav();
  });

  var fab=$('#waFab');
  function fabShow(){ fab.classList.toggle('show', window.scrollY > 500); }
  window.addEventListener('scroll', fabShow, {passive:true}); fabShow();

  setMode('detail');
  apply(false);
  renderCart();
})();
