/* =========================================================
   The Stra API the website reads courses and blogs from.

   One address for the whole site: js/courses.js, js/course.js and js/blogs.js use it.
   It is the consumer API (the same one the learner app uses) followed by
   /public/v1 (/consumer/v1 for one course with its lessons). These calls
   need no login, token or key.

   To move to another server (for example from the dev server to the live
   one), change API below. The server must allow this website's address
   (CORS), or the browser blocks the calls.

   On localhost the site calls /public/v1 on its own address instead, so a
   local proxy can pass the calls on (see README, "Run it locally").
   ========================================================= */
(function () {
  'use strict';
  var API = 'https://consumer-api-596826133600.asia-south1.run.app/public/v1';
  var local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  window.STRA_API = local ? '/public/v1' : API;
  // one course with its lessons: the call the learner app makes
  window.STRA_APP_API = window.STRA_API.replace(/\/public\/v1$/, '/consumer/v1');
})();

/* Search results cut a title after about 60 letters and a description after about 155.
   The same rules are in netlify/edge-functions/lib/render.js: change both together. */
window.STRA_HEAD = {
  title: function (t) { return t.length > 55 ? t : t + ' | Stra'; },
  desc: function (d) {
    d = String(d || '').replace(/\s+/g, ' ').trim();
    if (d.length <= 158) return d;
    return d.slice(0, 156).replace(/\s+\S*$/, '').replace(/[\s,;:–-]+$/, '') + '…';
  }
};
