/* =========================================================
   The Stra API the website reads courses and blogs from.

   One address for the whole site: js/courses.js and js/blogs.js both use it.
   It is the consumer API (the same one the learner app uses) followed by
   /public/v1. These calls need no login, token or key.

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
})();
