/* Google Analytics 4 (gtag.js)
   Paste the Measurement ID from Google Analytics (Admin > Data streams > the website stream, like G-ABC123XYZ4)
   between the quotes below. While it is empty nothing is loaded and nothing is sent.
   It only runs on the real site (stralive.com), never on a test copy, and not for visitors who send "Do Not Track". */
(function () {
  'use strict';
  var GA_ID = 'G-0HTKZWLS3V';
  if (!/^G-[A-Z0-9]{6,14}$/.test(GA_ID)) return;
  if (!/(^|\.)stralive\.com$/.test(location.hostname)) return;
  if (navigator.doNotTrack === '1' || window.doNotTrack === '1') return;
  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }
  window.gtag = gtag;
  gtag('js', new Date());
  gtag('config', GA_ID, { anonymize_ip: true });
  var s = document.createElement('script');
  s.async = true;
  s.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(GA_ID);
  document.head.appendChild(s);
})();
