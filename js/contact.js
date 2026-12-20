/* =========================================================
   Contact form (/contact/)

   Sends the form without leaving the page and shows the result under it.
   It goes to the Stra API, POST /public/v1/contact (the address is in js/api.js),
   as JSON: { name, email, phone, topic, message, consent, language, page }.
   The API answers 201 when the message is saved, 400 when a field is wrong and
   429 when the same person sends too many. No login, token or key is needed.
   The hidden "bot-field" catches spam bots: people never see or fill it.
   ========================================================= */
(function () {
  'use strict';
  var form = document.querySelector('form.contact-form');
  if (!form) return;
  var hi = document.documentElement.lang === 'hi';
  function L(en, h) { return hi ? h : en; }
  var btn = form.querySelector('.contact-send');
  var label = btn && btn.querySelector('span');
  var status = form.querySelector('.contact-status');
  var endpoint = window.STRA_API + '/contact';

  function show(kind, text) {
    status.className = 'contact-status is-' + kind;
    status.textContent = text;
    status.hidden = false;
  }

  // a clear message for each field, in the page's language
  var MSG = {
    name: L('Please enter your name.', 'कृपया अपना नाम लिखें।'),
    email: L('Please enter a valid email address, like name@example.com.', 'कृपया सही ईमेल लिखें, जैसे name@example.com।'),
    phone: L('Please enter a valid mobile number, or leave it empty.', 'कृपया सही मोबाइल नंबर लिखें, या इसे खाली छोड़ दें।'),
    message: L('Please write your message (at least 10 letters).', 'कृपया अपना मैसेज लिखें (कम से कम 10 अक्षर)।'),
    consent: L('Please tick this box so we can reply to you.', 'जवाब पाने के लिए कृपया यह बॉक्स चुनें।')
  };
  [].forEach.call(form.elements, function (f) {
    if (!MSG[f.name]) return;
    f.addEventListener('invalid', function () { f.setCustomValidity(f.validity.valid ? '' : MSG[f.name]); });
    f.addEventListener('input', function () { f.setCustomValidity(''); });
    f.addEventListener('change', function () { f.setCustomValidity(''); });
  });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    status.hidden = true;
    [].forEach.call(form.elements, function (f) { if (f.setCustomValidity) f.setCustomValidity(''); });
    if (!form.checkValidity()) { form.reportValidity(); return; }
    var data = new FormData(form);
    if (data.get('bot-field')) return;
    if (btn) btn.disabled = true;
    var was = label ? label.textContent : '';
    if (label) label.textContent = L('Sending…', 'भेजा जा रहा है…');

    var body = {
      name: String(data.get('name') || '').trim(),
      email: String(data.get('email') || '').trim(),
      phone: String(data.get('phone') || '').trim(),
      topic: String(data.get('topic') || ''),
      message: String(data.get('message') || '').trim(),
      consent: data.get('consent') === 'yes',
      language: hi ? 'hi' : 'en',
      page: location.pathname
    };
    fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify(body)
    }).then(function (r) {
      if (r.status === 429) {
        show('error', L('You have sent several messages already. Please try again after some time.', 'आप पहले ही कई मैसेज भेज चुके हैं। कृपया कुछ समय बाद फिर कोशिश करें।'));
        return;
      }
      if (!r.ok) throw new Error(r.status);
      form.reset();
      show('ok', L('Thank you. Your message has reached the Stra team, and we will reply by email.', 'धन्यवाद। आपका मैसेज Stra टीम तक पहुँच गया है, हम ईमेल से जवाब देंगे।'));
    }).catch(function () {
      show('error', L('Your message could not be sent. Please try again, or use the Help section in the Stra app.', 'आपका मैसेज नहीं भेजा जा सका। कृपया फिर से कोशिश करें, या Stra ऐप का ‘हेल्प’ सेक्शन इस्तेमाल करें।'));
    }).then(function () {
      if (btn) btn.disabled = false;
      if (label) label.textContent = was;
    });
  });
})();
