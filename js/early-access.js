/* =========================================================
   Early-access sign-up popup

   Until the apps are in the Play Store and the App Store, every "Download Stra",
   "Get it on Google Play" and "Download on the App Store" button opens this
   short form instead: "Be the first to know when we're live".

   It goes to the Stra API, POST /public/v1/early-access (the address is in js/api.js),
   as JSON: { firstName, lastName, phone, email, consent, language, page }.
   The API answers 201 (saved), 400 (a field is wrong, with "fields"), 429 (too many
   from one network) or 500. No login, token, key or cookie is sent.
   The person lands on the "Early access" list in the admin portal; it is not an app account.

   When the apps are live: change the buttons' href back to the store links (they stop
   opening the popup because they no longer end in #download) and remove this file's
   <script> line from the pages.
   Texts are in both languages with L('English', 'हिंदी').
   ========================================================= */
(function () {
  'use strict';
  if (typeof HTMLDialogElement === 'undefined' || !document.createElement('dialog').showModal) return; // very old browsers: the link scrolls to the download section as before
  var root = document.documentElement;
  var hi = root.lang === 'hi';
  function L(en, h) { return hi ? h : en; }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  // the same rules as the API, so a mistake is shown before anything is sent
  var MSG = {
    firstName: L('Please enter your first name', 'कृपया अपना पहला नाम लिखें'),
    lastName: L('Last name is too long', 'सरनेम बहुत लंबा है'),
    phone: L('Please enter a valid mobile number', 'कृपया सही मोबाइल नंबर लिखें'),
    email: L('Please enter a valid email', 'कृपया सही ईमेल लिखें'),
    consent: L('Please tick the box so we can contact you', 'कृपया बॉक्स चुनें ताकि हम आपसे संपर्क कर सकें')
  };
  var COUNTRIES = [
    ['India', 'भारत', '+91', '🇮🇳'], ['United States / Canada', 'अमेरिका / कनाडा', '+1', '🇺🇸'], ['United Kingdom', 'यूनाइटेड किंगडम', '+44', '🇬🇧'],
    ['United Arab Emirates', 'संयुक्त अरब अमीरात', '+971', '🇦🇪'], ['Saudi Arabia', 'सऊदी अरब', '+966', '🇸🇦'], ['Qatar', 'क़तर', '+974', '🇶🇦'],
    ['Kuwait', 'कुवैत', '+965', '🇰🇼'], ['Oman', 'ओमान', '+968', '🇴🇲'], ['Bahrain', 'बहरीन', '+973', '🇧🇭'],
    ['Singapore', 'सिंगापुर', '+65', '🇸🇬'], ['Malaysia', 'मलेशिया', '+60', '🇲🇾'], ['Australia', 'ऑस्ट्रेलिया', '+61', '🇦🇺'],
    ['New Zealand', 'न्यूज़ीलैंड', '+64', '🇳🇿'], ['Germany', 'जर्मनी', '+49', '🇩🇪'], ['France', 'फ़्रांस', '+33', '🇫🇷'],
    ['Nepal', 'नेपाल', '+977', '🇳🇵'], ['Bangladesh', 'बांग्लादेश', '+880', '🇧🇩'], ['Sri Lanka', 'श्रीलंका', '+94', '🇱🇰'],
    ['Mauritius', 'मॉरीशस', '+230', '🇲🇺'], ['South Africa', 'दक्षिण अफ़्रीका', '+27', '🇿🇦']
  ];

  var dlg, form, f, status, send, sendLabel, opener = null, busy = false, closeTimer = 0, store = 'play';

  function digits(s) { return String(s || '').replace(/\D+/g, ''); }

  function subtitle() {
    return store === 'apple'
      ? L('We’ll message you the moment Stra is on the App Store.', 'Stra के App Store पर आते ही हम आपको मैसेज करेंगे।')
      : L('We’ll message you the moment Stra is on the Play Store.', 'Stra के Play Store पर आते ही हम आपको मैसेज करेंगे।');
  }

  function field(name, label, input, required) {
    var w = el('div', 'field');
    var lab = el('label', null, label);
    lab.setAttribute('for', input.id);
    if (required) { var star = el('span', null, ' *'); star.setAttribute('aria-hidden', 'true'); lab.appendChild(star); }
    var err = el('div', 'ea-err'); err.id = 'ea-err-' + name; err.hidden = true;
    input.setAttribute('aria-describedby', err.id);
    w.appendChild(lab); w.appendChild(input); w.appendChild(err);
    return { box: w, err: err };
  }

  function build() {
    dlg = el('dialog', 'ea-dialog');
    dlg.setAttribute('aria-labelledby', 'ea-title');
    var card = el('div', 'ea-card');
    var close = el('button', 'ea-close');
    close.type = 'button';
    close.setAttribute('aria-label', L('Close', 'बंद करें'));
    close.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';
    close.addEventListener('click', function () { dlg.close(); });
    var title = el('h2', 'ea-title', L('Be the first to know when we’re live', 'लाइव होते ही सबसे पहले जानें'));
    title.id = 'ea-title';
    var sub = el('p', 'ea-sub', subtitle()); sub.id = 'ea-sub';

    form = el('form', 'contact-form ea-form');
    form.noValidate = true;
    f = {};
    f.firstName = el('input'); f.firstName.id = 'ea-first'; f.firstName.type = 'text'; f.firstName.name = 'firstName'; f.firstName.autocomplete = 'given-name'; f.firstName.maxLength = 120;
    f.lastName = el('input'); f.lastName.id = 'ea-last'; f.lastName.type = 'text'; f.lastName.name = 'lastName'; f.lastName.autocomplete = 'family-name'; f.lastName.maxLength = 120;
    var row = el('div', 'contact-row');
    var fFirst = field('firstName', L('First name', 'पहला नाम'), f.firstName, true);
    var fLast = field('lastName', L('Last name', 'सरनेम'), f.lastName, false);
    row.appendChild(fFirst.box); row.appendChild(fLast.box);

    f.code = el('select'); f.code.id = 'ea-code'; f.code.name = 'countryCode';
    f.code.setAttribute('aria-label', L('Country code', 'देश का कोड'));
    COUNTRIES.forEach(function (c) {
      var o = el('option', null, c[3] + ' ' + c[2]);
      o.value = c[2]; o.title = hi ? c[1] : c[0]; o.setAttribute('aria-label', (hi ? c[1] : c[0]) + ' ' + c[2]);
      f.code.appendChild(o);
    });
    f.code.value = '+91';
    f.phone = el('input'); f.phone.id = 'ea-phone'; f.phone.type = 'tel'; f.phone.name = 'phone'; f.phone.autocomplete = 'tel-national'; f.phone.inputMode = 'tel'; f.phone.maxLength = 20;
    f.phone.placeholder = '98765 43210';
    var fPhone = field('phone', L('Mobile number', 'मोबाइल नंबर'), f.phone, true);
    var pair = el('div', 'ea-phone');
    fPhone.box.insertBefore(pair, f.phone); pair.appendChild(f.code); pair.appendChild(f.phone);

    f.email = el('input'); f.email.id = 'ea-email'; f.email.type = 'email'; f.email.name = 'email'; f.email.autocomplete = 'email'; f.email.maxLength = 254;
    var fEmail = field('email', L('Email', 'ईमेल'), f.email, true);

    var consentBox = el('label', 'contact-consent');
    f.consent = el('input'); f.consent.type = 'checkbox'; f.consent.name = 'consent'; f.consent.id = 'ea-consent';
    var ctext = el('span');
    var privacy = el('a', null, L('Privacy Policy', 'प्राइवेसी पॉलिसी'));
    privacy.href = hi ? '/hi/privacy/' : '/privacy/';
    privacy.target = '_blank'; privacy.rel = 'noopener';
    ctext.appendChild(document.createTextNode(L(
      'I’d like Stra to tell me when the app is live and send me offers by email, WhatsApp and SMS. I can unsubscribe at any time. See the ',
      'मैं चाहता/चाहती हूँ कि ऐप लाइव होने पर Stra मुझे बताए और मुझे ईमेल, WhatsApp और SMS से ऑफ़र भेजे। मैं कभी भी सदस्यता छोड़ सकता/सकती हूँ। देखें: ')));
    ctext.appendChild(privacy);
    ctext.appendChild(document.createTextNode(hi ? '।' : '.'));
    consentBox.appendChild(f.consent); consentBox.appendChild(ctext);
    var consentErr = el('div', 'ea-err'); consentErr.id = 'ea-err-consent'; consentErr.hidden = true;
    f.consent.setAttribute('aria-describedby', consentErr.id);

    status = el('div', 'contact-status'); status.hidden = true; status.setAttribute('role', 'status');

    send = el('button', 'btn btn-primary ea-send'); send.type = 'submit';
    sendLabel = el('span', null, L('Notify me', 'मुझे सूचित करें'));
    var spin = el('i', 'ea-spin'); spin.setAttribute('aria-hidden', 'true');
    send.appendChild(spin); send.appendChild(sendLabel);

    f.err = { firstName: fFirst.err, lastName: fLast.err, phone: fPhone.err, email: fEmail.err, consent: consentErr };
    [row, fPhone.box, fEmail.box, consentBox, consentErr, status, send].forEach(function (n) { form.appendChild(n); });
    card.appendChild(close); card.appendChild(title); card.appendChild(sub); card.appendChild(form);
    dlg.appendChild(card);
    document.body.appendChild(dlg);

    // clear a message as soon as the person fixes the field
    ['firstName', 'lastName', 'phone', 'email'].forEach(function (k) {
      f[k].addEventListener('input', function () { setErr(k, ''); });
    });
    f.code.addEventListener('change', function () { setErr('phone', ''); });
    f.consent.addEventListener('change', function () { setErr('consent', ''); });

    form.addEventListener('submit', submit);
    // a click on the dark area outside the card closes it
    dlg.addEventListener('mousedown', function (e) { if (e.target === dlg) dlg.close(); });
    dlg.addEventListener('close', function () {
      clearTimeout(closeTimer);
      root.classList.remove('ea-open');
      if (opener && opener.focus) { try { opener.focus(); } catch (e) {} }
    });
  }

  function setErr(k, text) {
    var box = f.err[k], input = k === 'consent' ? f.consent : f[k];
    box.textContent = text; box.hidden = !text;
    if (text) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid');
  }
  function showStatus(kind, text) {
    status.className = 'contact-status is-' + kind;
    status.textContent = text;
    status.hidden = !text;
  }

  // returns the list of fields that are wrong (the API checks the same rules again)
  function check() {
    var bad = [];
    var first = f.firstName.value.trim(), last = f.lastName.value.trim(), email = f.email.value.trim();
    if (!first || first.length > 80) bad.push('firstName');
    if (last.length > 80) bad.push('lastName');
    var code = f.code.value, num = digits(f.phone.value), all = digits(code) + num;
    if (code === '+91') {
      var n = num.replace(/^(0091|91|0)(?=\d{10}$)/, '');
      if (!/^[6-9]\d{9}$/.test(n)) bad.push('phone');
    } else if (!num || all.length < 8 || all.length > 15) bad.push('phone');
    if (!email || email.length > 254 || !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]{2,}$/.test(email)) bad.push('email');
    if (!f.consent.checked) bad.push('consent');
    return bad;
  }

  function setBusy(on) {
    busy = on;
    send.disabled = on;
    send.classList.toggle('is-busy', on);
    sendLabel.textContent = on ? L('Sending…', 'भेजा जा रहा है…') : L('Notify me', 'मुझे सूचित करें');
  }

  function submit(e) {
    e.preventDefault();
    if (busy) return;
    showStatus('', '');
    ['firstName', 'lastName', 'phone', 'email', 'consent'].forEach(function (k) { setErr(k, ''); });
    var bad = check();
    if (bad.length) {
      bad.forEach(function (k) { setErr(k, MSG[k]); });
      var target = bad[0] === 'consent' ? f.consent : f[bad[0]];
      target.focus();
      return;
    }
    var code = f.code.value, num = digits(f.phone.value);
    // one clean form, like +91 9876543210: no spaces or dashes, no leading 0 / 91 in front of the number
    num = code === '+91' ? num.replace(/^(0091|91|0)(?=\d{10}$)/, '') : num.replace(/^0+/, '');
    var body = {
      firstName: f.firstName.value.trim(),
      lastName: f.lastName.value.trim(),
      phone: code + ' ' + num,
      email: f.email.value.trim(),
      consent: true,
      language: hi ? 'hi' : 'en',
      page: location.pathname.slice(0, 200)
    };
    setBusy(true);
    fetch(window.STRA_API + '/early-access', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify(body)
    }).then(function (r) {
      if (r.status === 201 || r.status === 200) { done(); return; }
      if (r.status === 429) { showStatus('error', L('Too many tries from this network. Please try again later.', 'इस नेटवर्क से बहुत ज़्यादा कोशिशें हुईं। कृपया थोड़ी देर बाद फिर कोशिश करें।')); return; }
      if (r.status === 400) {
        return r.json().then(function (j) {
          var fields = (j && j.fields) || {}, any = false;
          Object.keys(fields).forEach(function (k) { if (f.err[k]) { setErr(k, MSG[k]); any = true; } });
          if (!any) showStatus('error', L('Something went wrong. Please try again.', 'कुछ गड़बड़ हो गई। कृपया फिर कोशिश करें।'));
          else { var first = ['firstName', 'lastName', 'phone', 'email', 'consent'].filter(function (k) { return fields[k]; })[0]; (first === 'consent' ? f.consent : f[first]).focus(); }
        }).catch(function () { showStatus('error', L('Something went wrong. Please try again.', 'कुछ गड़बड़ हो गई। कृपया फिर कोशिश करें।')); });
      }
      throw new Error(r.status);
    }).catch(function () {
      // 500 or no network: keep what the person typed
      showStatus('error', L('Something went wrong. Please try again.', 'कुछ गड़बड़ हो गई। कृपया फिर कोशिश करें।'));
    }).then(function () { setBusy(false); });
  }

  function done() {
    form.reset();
    f.code.value = '+91';
    form.hidden = true;
    var ok = el('div', 'ea-thanks');
    ok.setAttribute('role', 'status');
    ok.appendChild(el('b', null, L('You’re on the list!', 'आप लिस्ट में हैं!')));
    ok.appendChild(el('p', null, L('We’ll tell you the moment Stra is live.', 'Stra लाइव होते ही हम आपको बताएँगे।')));
    dlg.querySelector('.ea-card').appendChild(ok);
    dlg.querySelector('.ea-sub').hidden = true;
    closeTimer = setTimeout(function () { if (dlg.open) dlg.close(); }, 4500);
  }

  function open(trigger) {
    if (!dlg) build();
    // start fresh each time (a finished thank-you goes away)
    var t = dlg.querySelector('.ea-thanks'); if (t) t.remove();
    form.hidden = false;
    var s = dlg.querySelector('.ea-sub'); s.hidden = false; s.textContent = subtitle();
    showStatus('', '');
    opener = trigger;
    root.classList.add('ea-open');
    if (!dlg.open) dlg.showModal();
    f.firstName.focus();
  }

  // every button that points at #download (the nav, the hero and the store badges)
  document.addEventListener('click', function (e) {
    if (e.defaultPrevented || e.button > 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target.closest && e.target.closest('a[href$="#download"]');
    if (!a) return;
    e.preventDefault();
    store = /apple|app store/i.test((a.innerHTML || '') + ' ' + (a.getAttribute('aria-label') || '')) ? 'apple' : 'play';
    open(a);
  });
})();
