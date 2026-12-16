/* =========================================================
   Blogs: the home page section, the /blogs/ page and one blog post

   Three places use this file:
   - <section data-blogs>      on the home page: the latest few blogs
   - <section data-blog-list>  on /blogs/: every blog, with topic filters
   - <article data-blog-post>  on /blogs/post/?p=<slug>: one full blog

   Where the blogs come from:
   - data-api empty  -> the sample blogs below are shown, with a
                        "sample" note.
   - data-api set    -> the blogs are fetched from that URL (GET, JSON).
                        If the call fails, a short message is shown,
                        never the sample blogs.
   - On the post page, data-api-post (optional) is the URL for one blog,
     with {slug} where the slug goes. Without it, the list is fetched and
     the blog is found in it.

   Only approved blogs are ever shown. A blog written by someone goes to
   the admin first; the backend should send only approved blogs, and this
   file also hides any blog whose status says it is not approved (see
   isApproved() below).

   The API may answer with a list, or with { data: [...] }, { blogs: [...] },
   { posts: [...] }, { items: [...] } or { results: [...] }. Each blog goes
   through toBlog(), which accepts the field names listed there.
   ========================================================= */
(function () {
  'use strict';
  var root = document.documentElement;
  var hi = root.lang === 'hi';
  function L(en, h) { return hi ? h : en; }
  var me = document.currentScript && document.currentScript.getAttribute('src') || '';
  var BASE = me.indexOf('/js/blogs.js') > 0 ? me.slice(0, me.indexOf('/js/blogs.js')) : '';
  var LANG = hi ? '/hi' : '';
  var SITE = 'https://stralive.com';

  var home = document.querySelector('[data-blogs]');
  var list = document.querySelector('[data-blog-list]');
  var post = document.querySelector('[data-blog-post]');
  var host = home || list || post;
  if (!host) return;
  var API = (host.getAttribute('data-api') || window.STRA_BLOGS_API || '').trim();
  var API_POST = (host.getAttribute('data-api-post') || window.STRA_BLOG_POST_API || '').trim();

  /* ---------- Sample blogs (shown until the API is connected) ----------
     content: a list of blocks, ['h2', text], ['p', text] or ['ul', [items]]. */
  var IMG = BASE + '/assets/img/topics/';
  var SAMPLE = [
    {
      slug: 'how-to-start-reading-the-bhagavad-gita',
      title: 'How to start reading the Bhagavad Gita',
      title_hi: 'भगवद् गीता पढ़ना कैसे शुरू करें',
      excerpt: 'The Gita has 18 chapters and about 700 verses. Here is a simple way to begin, even if you have never read a scripture before.',
      excerpt_hi: 'गीता में 18 अध्याय और लगभग 700 श्लोक हैं। अगर आपने पहले कभी कोई ग्रंथ नहीं पढ़ा, तब भी इसे आसानी से ऐसे शुरू कर सकते हैं।',
      category: 'Scripture', category_hi: 'शास्त्र',
      author: 'Raghav Sharma', author_hi: 'राघव शर्मा', authorRole: 'Acharya', authorRole_hi: 'आचार्य',
      date: '2026-12-12', cover: IMG + 'gita-wide.webp',
      content: [
        ['p', 'The Bhagavad Gita is a conversation between Krishna and Arjuna on the battlefield of Kurukshetra, just before the war of the Mahabharata begins. Arjuna does not want to fight his own family, and Krishna answers his doubts.'],
        ['h2', 'Read a little every day'],
        ['p', 'You do not need to finish it in a week. Read a few verses a day, with their meaning. Ten minutes is enough to start.'],
        ['h2', 'Start with a translation you understand'],
        ['p', 'Pick an edition with the Sanskrit verse, the meaning of each word and a simple explanation in Hindi or English. Read the explanation first, then go back to the verse.'],
        ['h2', 'Chapters many people begin with'],
        ['ul', ['Chapter 2, where Krishna first speaks about the soul and about duty.', 'Chapter 12, a short chapter on bhakti, or devotion.', 'Chapter 18, which brings the whole teaching together.']],
        ['p', 'When something is not clear, ask. A teacher can explain a verse in the light of the whole Gita, which is hard to get from a book alone.']
      ],
      content_hi: [
        ['p', 'भगवद् गीता कुरुक्षेत्र के मैदान में कृष्ण और अर्जुन की बातचीत है, जो महाभारत का युद्ध शुरू होने से ठीक पहले हुई। अर्जुन अपने ही परिवार से लड़ना नहीं चाहते, और कृष्ण उनके सवालों का जवाब देते हैं।'],
        ['h2', 'रोज़ थोड़ा-थोड़ा पढ़िए'],
        ['p', 'इसे एक हफ़्ते में ख़त्म करने की ज़रूरत नहीं है। रोज़ कुछ श्लोक उनके अर्थ के साथ पढ़िए। शुरुआत के लिए दस मिनट काफ़ी हैं।'],
        ['h2', 'ऐसे अनुवाद से शुरू करें जो समझ आए'],
        ['p', 'ऐसी किताब चुनिए जिसमें संस्कृत श्लोक, हर शब्द का अर्थ और हिंदी या इंग्लिश में आसान व्याख्या हो। पहले व्याख्या पढ़िए, फिर श्लोक पर लौटिए।'],
        ['h2', 'वे अध्याय जिनसे बहुत लोग शुरुआत करते हैं'],
        ['ul', ['अध्याय 2, जिसमें कृष्ण पहली बार आत्मा और कर्तव्य की बात करते हैं।', 'अध्याय 12, भक्ति पर एक छोटा अध्याय।', 'अध्याय 18, जो पूरी सीख को एक साथ जोड़ता है।']],
        ['p', 'जब कुछ समझ न आए, तो पूछिए। आचार्य किसी श्लोक को पूरी गीता के संदर्भ में समझा सकते हैं, जो सिर्फ़ किताब से समझना मुश्किल होता है।']
      ]
    },
    {
      slug: 'why-we-light-diyas-on-diwali',
      title: 'Why we light diyas on Diwali',
      title_hi: 'दिवाली पर दीये क्यों जलाते हैं',
      excerpt: 'The story of Rama’s return to Ayodhya, the puja of Lakshmi, and what the small flame of a diya stands for.',
      excerpt_hi: 'राम के अयोध्या लौटने की कथा, लक्ष्मी पूजा, और दीये की छोटी-सी लौ का मतलब।',
      category: 'Festival', category_hi: 'त्योहार',
      author: 'Meera Joshi', author_hi: 'मीरा जोशी', authorRole: 'Acharya', authorRole_hi: 'आचार्य',
      date: '2026-12-08', cover: IMG + 'festivals-wide.webp',
      content: [
        ['p', 'Diwali falls on amavasya, the new-moon night, in the month of Kartik. On the darkest night of the month, homes are lit with rows of diyas.'],
        ['h2', 'Rama comes home'],
        ['p', 'In the Ramayana tradition, Diwali marks the day Rama returned to Ayodhya with Sita and Lakshmana after fourteen years in exile. The people of Ayodhya lit lamps to welcome him.'],
        ['h2', 'Lakshmi puja'],
        ['p', 'On Diwali evening, families worship Lakshmi, the goddess of wealth and well-being, along with Ganesha. Homes are cleaned before the festival so that she is welcomed into a clean, bright house.'],
        ['h2', 'What the diya stands for'],
        ['p', 'A diya is a small thing: clay, oil and a wick. Yet it pushes back the dark. That is why it is often seen as a sign of knowledge driving away ignorance.'],
        ['p', 'Different regions add their own stories. In some places, the day before Diwali is Naraka Chaturdashi, which remembers Krishna’s victory over the demon Narakasura.']
      ],
      content_hi: [
        ['p', 'दिवाली कार्तिक महीने की अमावस्या को आती है। महीने की सबसे अँधेरी रात में घरों को दीयों की कतारों से रोशन किया जाता है।'],
        ['h2', 'राम घर लौटते हैं'],
        ['p', 'रामायण की परंपरा में दिवाली उस दिन की याद है, जब राम चौदह साल का वनवास पूरा करके सीता और लक्ष्मण के साथ अयोध्या लौटे। अयोध्या के लोगों ने उनके स्वागत में दीये जलाए।'],
        ['h2', 'लक्ष्मी पूजा'],
        ['p', 'दिवाली की शाम परिवार धन और सुख-समृद्धि की देवी लक्ष्मी के साथ गणेश की पूजा करते हैं। त्योहार से पहले घर साफ़ किए जाते हैं, ताकि साफ़ और रोशन घर में उनका स्वागत हो।'],
        ['h2', 'दीया किस बात का प्रतीक है'],
        ['p', 'दीया छोटी-सी चीज़ है: मिट्टी, तेल और बाती। फिर भी वह अँधेरे को दूर करता है। इसीलिए इसे अज्ञान को दूर करने वाले ज्ञान का प्रतीक माना जाता है।'],
        ['p', 'अलग-अलग जगहों की अपनी कथाएँ भी हैं। कई जगह दिवाली से एक दिन पहले नरक चतुर्दशी मनाई जाती है, जो नरकासुर पर कृष्ण की जीत की याद है।']
      ]
    },
    {
      slug: 'hanuman-chalisa-who-wrote-it',
      title: 'Hanuman Chalisa: who wrote it and what it says',
      title_hi: 'हनुमान चालीसा: किसने लिखी और इसमें क्या है',
      excerpt: 'Forty verses in Awadhi by Goswami Tulsidas, and why so many people recite them every day.',
      excerpt_hi: 'गोस्वामी तुलसीदास की अवधी में लिखी चालीस चौपाइयाँ, और क्यों इतने लोग इन्हें रोज़ पढ़ते हैं।',
      category: 'Deity', category_hi: 'भगवान',
      author: 'Dev Prakash Mishra', author_hi: 'देव प्रकाश मिश्रा', authorRole: 'Acharya', authorRole_hi: 'आचार्य',
      date: '2026-12-03', cover: IMG + 'hanuman.webp',
      content: [
        ['p', 'The Hanuman Chalisa is a hymn to Hanuman by Goswami Tulsidas, the 16th-century poet who also wrote the Ramcharitmanas. It is written in Awadhi, a form of Hindi.'],
        ['h2', 'Why “Chalisa”'],
        ['p', 'Chalis means forty. The hymn has forty verses called chaupais, with dohas, or couplets, at the start and at the end.'],
        ['h2', 'What it speaks about'],
        ['p', 'The verses praise Hanuman’s strength, wisdom and devotion to Rama, and recall moments from the Ramayana: finding Sita in Lanka, bringing the sanjeevani herb for Lakshmana, and serving Rama with his whole heart.'],
        ['h2', 'Reciting it with meaning'],
        ['p', 'Many people recite the Chalisa every day, often on Tuesdays and Saturdays. Knowing the meaning of each verse makes it more personal. Try reading one verse and its meaning each day.']
      ],
      content_hi: [
        ['p', 'हनुमान चालीसा हनुमान जी की स्तुति है, जिसे 16वीं सदी के कवि गोस्वामी तुलसीदास ने लिखा, जिन्होंने रामचरितमानस भी लिखा। यह अवधी में है, जो हिंदी का ही एक रूप है।'],
        ['h2', '“चालीसा” क्यों'],
        ['p', 'चालीस का मतलब है 40। इसमें चालीस चौपाइयाँ हैं, और शुरुआत और अंत में दोहे हैं।'],
        ['h2', 'इसमें क्या कहा गया है'],
        ['p', 'चौपाइयाँ हनुमान जी के बल, बुद्धि और राम-भक्ति का गुणगान करती हैं, और रामायण के प्रसंग याद दिलाती हैं: लंका में सीता को ढूँढना, लक्ष्मण के लिए संजीवनी लाना, और पूरे मन से राम की सेवा करना।'],
        ['h2', 'अर्थ के साथ पाठ'],
        ['p', 'बहुत से लोग रोज़ चालीसा का पाठ करते हैं, ख़ासकर मंगलवार और शनिवार को। हर चौपाई का अर्थ जानने से पाठ और अपना लगता है। रोज़ एक चौपाई और उसका अर्थ पढ़कर देखिए।']
      ]
    },
    {
      slug: 'valmiki-ramayana-and-ramcharitmanas',
      title: 'Valmiki Ramayana and Ramcharitmanas: what is the difference?',
      title_hi: 'वाल्मीकि रामायण और रामचरितमानस में क्या अंतर है?',
      excerpt: 'Both tell the story of Rama. One is the ancient Sanskrit epic, the other a 16th-century retelling in Awadhi.',
      excerpt_hi: 'दोनों में राम की कथा है। एक प्राचीन संस्कृत महाकाव्य है, और दूसरा 16वीं सदी में अवधी में लिखा गया।',
      category: 'Scripture', category_hi: 'शास्त्र',
      author: 'Meera Joshi', author_hi: 'मीरा जोशी', authorRole: 'Acharya', authorRole_hi: 'आचार्य',
      date: '2026-11-27', cover: IMG + 'ramayana.webp',
      content: [
        ['p', 'When people say “Ramayana”, they may mean one of two famous works. Both tell the story of Rama, but they were written centuries apart, in different languages.'],
        ['h2', 'Valmiki Ramayana'],
        ['p', 'Composed in Sanskrit by the sage Valmiki, it is called the adi kavya, the first poem. It has about 24,000 shlokas in seven kands, or books.'],
        ['h2', 'Ramcharitmanas'],
        ['p', 'Goswami Tulsidas wrote it in Awadhi in the 16th century, so that everyone could read and sing the story. It also has seven kands, and it is the version recited in many homes and at Ramlila.'],
        ['h2', 'What changes between them'],
        ['p', 'The main story is the same. Tulsidas puts more weight on bhakti, devotion to Rama, and some events are told differently. Reading both side by side shows how a story lives on across the centuries.']
      ],
      content_hi: [
        ['p', 'जब लोग “रामायण” कहते हैं, तो उनका मतलब दो मशहूर ग्रंथों में से किसी एक से हो सकता है। दोनों में राम की कथा है, पर वे सदियों के अंतर पर, अलग-अलग भाषाओं में लिखे गए।'],
        ['h2', 'वाल्मीकि रामायण'],
        ['p', 'महर्षि वाल्मीकि ने इसे संस्कृत में रचा, और इसे आदि काव्य, यानी पहला काव्य कहा जाता है। इसमें सात कांडों में लगभग 24,000 श्लोक हैं।'],
        ['h2', 'रामचरितमानस'],
        ['p', 'इसे गोस्वामी तुलसीदास ने 16वीं सदी में अवधी में लिखा, ताकि हर कोई यह कथा पढ़ और गा सके। इसमें भी सात कांड हैं, और कई घरों और रामलीला में इसी का पाठ होता है।'],
        ['h2', 'दोनों में क्या अलग है'],
        ['p', 'मूल कथा एक ही है। तुलसीदास राम की भक्ति पर ज़्यादा ज़ोर देते हैं, और कुछ प्रसंग अलग तरह से कहे गए हैं। दोनों को साथ पढ़ने से पता चलता है कि एक कथा सदियों तक कैसे जीवित रहती है।']
      ]
    },
    {
      slug: 'ten-minutes-a-day',
      title: 'Ten minutes a day: how to make learning a habit',
      title_hi: 'रोज़ दस मिनट: सीखने को आदत कैसे बनाएँ',
      excerpt: 'Sadhana means steady practice. A few simple ways to keep learning a little every day.',
      excerpt_hi: 'साधना का मतलब है रोज़ का अभ्यास। रोज़ थोड़ा-थोड़ा सीखते रहने के कुछ आसान तरीके।',
      category: 'Daily practice', category_hi: 'रोज़ का अभ्यास',
      author: 'Raghav Sharma', author_hi: 'राघव शर्मा', authorRole: 'Acharya', authorRole_hi: 'आचार्य',
      date: '2026-11-20', cover: IMG + 'sampradaya-wide.webp',
      content: [
        ['p', 'Sadhana means steady practice. It is not about doing a lot once, but a little every day.'],
        ['h2', 'Pick a fixed time'],
        ['p', 'Tie your learning to something you already do, like morning tea or the ride to work. The same time every day makes it easier to keep going.'],
        ['h2', 'Keep it short'],
        ['p', 'Ten minutes is enough. A short lesson you finish is better than a long one you keep putting off.'],
        ['h2', 'Count your days'],
        ['p', 'Seeing a row of days builds momentum. The streak in the Stra app counts every day you learn, and if you miss a day, you can repair it and carry on.'],
        ['h2', 'Ask when you are stuck'],
        ['p', 'Doubts are part of learning. Write your question down and ask your Acharya, instead of skipping ahead.']
      ],
      content_hi: [
        ['p', 'साधना का मतलब है रोज़ का अभ्यास। बात एक बार में बहुत करने की नहीं, बल्कि रोज़ थोड़ा करने की है।'],
        ['h2', 'एक तय समय चुनिए'],
        ['p', 'सीखने को किसी ऐसे काम से जोड़िए जो आप पहले से रोज़ करते हैं, जैसे सुबह की चाय या ऑफ़िस का रास्ता। रोज़ एक ही समय हो, तो सिलसिला बनाए रखना आसान होता है।'],
        ['h2', 'छोटा रखिए'],
        ['p', 'दस मिनट काफ़ी हैं। पूरा किया गया छोटा पाठ उस लंबे पाठ से बेहतर है, जिसे आप टालते रहते हैं।'],
        ['h2', 'अपने दिन गिनिए'],
        ['p', 'दिनों की लगातार कतार देखकर हौसला बढ़ता है। Stra ऐप की स्ट्रीक सीखने का हर दिन गिनती है, और कोई दिन छूट जाए तो आप उसे ठीक करके आगे बढ़ सकते हैं।'],
        ['h2', 'अटकें तो पूछिए'],
        ['p', 'सवाल सीखने का हिस्सा हैं। आगे बढ़ जाने के बजाय अपना सवाल लिखिए और अपने आचार्य से पूछिए।']
      ]
    }
  ];

  /* ---------- Reading the API ---------- */
  function first(o, keys) {
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i], v = k.indexOf('.') > 0 ? k.split('.').reduce(function (a, p) { return a == null ? a : a[p]; }, o) : o[k];
      if (v !== undefined && v !== null && v !== '' && typeof v !== 'object') return v;
    }
  }
  function safeUrl(u) {
    if (typeof u !== 'string') return '';
    u = u.trim();
    return /^(https?:\/\/|\/(?!\/))/i.test(u) ? u : '';
  }
  // A blog is shown only if it is approved. A status field, when present, must say so;
  // so must an approved flag. With neither, the API is trusted to send approved blogs only.
  var OK_STATUS = ['approved', 'published', 'live', 'active', 'public'];
  function isApproved(b) {
    var st = first(b, ['status', 'state', 'approvalStatus', 'approval_status', 'reviewStatus', 'review_status', 'moderation.status']);
    if (st !== undefined) return OK_STATUS.indexOf(String(st).toLowerCase()) > -1;
    var flag = first(b, ['approved', 'isApproved', 'is_approved', 'adminApproved', 'admin_approved', 'isPublished', 'is_published', 'published']);
    if (flag !== undefined) return flag === true || flag === 'true' || flag === 1;
    return true;
  }
  function slugify(s) {
    return String(s || '').toLowerCase().replace(/[^a-z0-9ऀ-ॿ]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80);
  }
  function toBlog(b) {
    var title = (hi && b.title_hi) || first(b, ['title', 'heading', 'name']) || '';
    var content = (hi && b.content_hi) || b.content || b.body || b.blocks || first(b, ['contentHtml', 'content_html', 'html', 'text', 'description']) || '';
    var excerpt = (hi && b.excerpt_hi) || first(b, ['excerpt', 'summary', 'shortDescription', 'short_description', 'subtitle', 'metaDescription', 'meta_description']) || '';
    var slug = first(b, ['slug', 'id', '_id', 'uuid']) || slugify(title);
    return {
      slug: String(slug),
      title: String(title),
      excerpt: String(excerpt),
      content: content,
      category: (hi && b.category_hi) || first(b, ['category', 'category.name', 'categoryName', 'category_name', 'tags.0.name', 'tags.0', 'categories.0.name', 'categories.0']) || '',
      author: (hi && b.author_hi) || first(b, ['author', 'author.name', 'authorName', 'author_name', 'writer.name', 'createdBy.name', 'created_by.name', 'user.name']) || '',
      authorRole: (hi && b.authorRole_hi) || first(b, ['authorRole', 'author_role', 'author.role', 'author.title', 'author.designation']) || '',
      authorPhoto: safeUrl(first(b, ['authorPhoto', 'author_photo', 'author.photo', 'author.avatar', 'author.image', 'author.profileImage'])),
      date: first(b, ['date', 'publishedAt', 'published_at', 'approvedAt', 'approved_at', 'createdAt', 'created_at']) || '',
      cover: safeUrl(first(b, ['cover', 'coverUrl', 'cover_url', 'coverImage', 'cover_image', 'image', 'imageUrl', 'image_url', 'thumbnail', 'thumbnailUrl', 'thumbnail_url', 'banner'])),
      readMinutes: parseInt(first(b, ['readMinutes', 'read_minutes', 'readTime', 'read_time', 'readingTime', 'reading_time']), 10) || 0
    };
  }
  function listFrom(json) {
    if (Array.isArray(json)) return json;
    if (!json || typeof json !== 'object') return [];
    var l = json.data || json.blogs || json.posts || json.items || json.results || [];
    if (!Array.isArray(l) && l && typeof l === 'object') l = l.blogs || l.posts || l.items || l.data || [];
    return Array.isArray(l) ? l : [];
  }
  function oneFrom(json) {
    if (!json || typeof json !== 'object' || Array.isArray(json)) return null;
    var o = json.data || json.blog || json.post || json;
    return o && typeof o === 'object' && !Array.isArray(o) ? o : null;
  }
  function blogsFrom(raw) {
    return raw.filter(function (b) { return b && typeof b === 'object' && isApproved(b); })
      .map(toBlog).filter(function (b) { return b.title; })
      .sort(function (a, b) { return (Date.parse(b.date) || 0) - (Date.parse(a.date) || 0); });
  }
  function getJSON(url) {
    return new Promise(function (resolve, reject) {
      var done = false;
      var t = setTimeout(function () { if (!done) { done = true; reject(new Error('timeout')); } }, 10000);
      fetch(url, { headers: { Accept: 'application/json' } })
        .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
        .then(function (j) { if (!done) { done = true; clearTimeout(t); resolve(j); } })
        .catch(function (e) { if (!done) { done = true; clearTimeout(t); reject(e); } });
    });
  }
  function loadAll() {
    if (!API) return Promise.resolve(blogsFrom(SAMPLE));
    return getJSON(API).then(function (j) { return blogsFrom(listFrom(j)); });
  }

  /* ---------- Formatting ---------- */
  var dateFmt = window.Intl ? new Intl.DateTimeFormat(hi ? 'hi-IN' : 'en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' }) : null;
  var dateFmtLong = window.Intl ? new Intl.DateTimeFormat(hi ? 'hi-IN' : 'en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' }) : null;
  function fmtDate(d, long) {
    var t = Date.parse(d);
    if (!t) return '';
    var f = long ? dateFmtLong : dateFmt;
    return f ? f.format(new Date(t)) : String(d).slice(0, 10);
  }
  function isoDate(d) { var t = Date.parse(d); return t ? new Date(t).toISOString().slice(0, 10) : ''; }
  function textOf(content) {
    if (typeof content === 'string') return content.replace(/<[^>]*>/g, ' ');
    if (Array.isArray(content)) return content.map(function (b) { return Array.isArray(b) ? (Array.isArray(b[1]) ? b[1].join(' ') : b[1]) : (b && (b.text || b.content) || ''); }).join(' ');
    return '';
  }
  function readTime(b) {
    var m = b.readMinutes || Math.max(1, Math.round(textOf(b.content).split(/\s+/).filter(Boolean).length / 200));
    return m + L(' min read', ' मिनट में पढ़ें');
  }
  function postUrl(b) { return BASE + LANG + '/blogs/post/?p=' + encodeURIComponent(b.slug); }

  /* ---------- Small DOM helpers ---------- */
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  var ICON = BASE + '/assets/icons.svg#i-';
  function icon(name) {
    var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('aria-hidden', 'true');
    var u = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    u.setAttribute('href', ICON + name);
    s.appendChild(u);
    return s;
  }
  function cover(b, cls, eager) {
    var m = el('div', cls);
    if (b.cover) {
      var img = el('img');
      img.src = b.cover; img.alt = ''; img.decoding = 'async';
      if (!eager) img.loading = 'lazy';
      img.width = 640; img.height = 360;
      img.onerror = function () { img.remove(); m.classList.add('no-img'); };
      m.appendChild(img);
    } else m.classList.add('no-img');
    return m;
  }
  function metaLine(b, long) {
    var p = el('p', 'blog-meta');
    if (b.author) p.appendChild(el('span', 'blog-author', b.author));
    var d = fmtDate(b.date, long);
    if (d) { var t = el('time', null, d); t.dateTime = isoDate(b.date); p.appendChild(t); }
    p.appendChild(el('span', null, readTime(b)));
    return p;
  }
  function card(b, big) {
    var li = el('li', 'blog' + (big ? ' blog-big' : ''));
    if (b.category) li.setAttribute('data-cat', b.category);
    var a = el('a', 'blog-link');
    a.href = postUrl(b);
    a.appendChild(cover(b, 'blog-media'));
    var body = el('div', 'blog-body');
    if (b.category) body.appendChild(el('span', 'blog-cat', b.category));
    body.appendChild(el(big ? 'h2' : 'h3', 'blog-title', b.title));
    if (b.excerpt) body.appendChild(el('p', 'blog-excerpt', b.excerpt));
    body.appendChild(metaLine(b));
    var go = el('span', 'blog-go', L('Read blog', 'ब्लॉग पढ़ें'));
    go.appendChild(icon('arrow'));
    body.appendChild(go);
    a.appendChild(body);
    li.appendChild(a);
    return li;
  }
  function failBox(grid, msg) {
    grid.textContent = '';
    grid.removeAttribute('aria-busy');
    var li = el('li', 'course-empty');
    li.appendChild(el('p', null, msg));
    grid.appendChild(li);
  }
  function hideSampleNotes(scope) {
    [].forEach.call(scope.querySelectorAll('.blog-sample'), function (n) { n.hidden = true; });
  }
  if (API) hideSampleNotes(document);

  /* ---------- Home page: latest blogs ---------- */
  if (home) {
    var hGrid = home.querySelector('.blog-grid');
    var LIMIT = parseInt(home.getAttribute('data-limit'), 10) || 4;
    loadAll().then(function (all) {
      if (!all.length) { home.hidden = true; return; }
      hGrid.textContent = '';
      hGrid.removeAttribute('aria-busy');
      all.slice(0, LIMIT).forEach(function (b) { hGrid.appendChild(card(b)); });
    }).catch(function () {
      failBox(hGrid, L('Blogs could not load right now. Please try again later.', 'ब्लॉग अभी लोड नहीं हो पाए। थोड़ी देर बाद फिर से देखें।'));
    });
  }

  /* ---------- /blogs/: every blog, with topic filters ---------- */
  if (list) {
    var lGrid = list.querySelector('.blog-grid');
    var bar = list.querySelector('.blog-filters');
    loadAll().then(function (all) {
      lGrid.textContent = '';
      lGrid.removeAttribute('aria-busy');
      if (!all.length) {
        failBox(lGrid, L('No blogs yet. New blogs will appear here once they are approved.', 'अभी कोई ब्लॉग नहीं है। नए ब्लॉग मंज़ूरी के बाद यहाँ दिखेंगे।'));
        return;
      }
      all.forEach(function (b, i) { lGrid.appendChild(card(b, i === 0)); });
      // topic filters, only when there is more than one topic
      var cats = [];
      all.forEach(function (b) { if (b.category && cats.indexOf(b.category) < 0) cats.push(b.category); });
      if (!bar || cats.length < 2) return;
      function btn(label, cat) {
        var x = el('button', 'course-filter', label);
        x.type = 'button';
        x.setAttribute('aria-pressed', String(cat === ''));
        x.addEventListener('click', function () {
          [].forEach.call(bar.children, function (o) { o.setAttribute('aria-pressed', String(o === x)); });
          [].forEach.call(lGrid.children, function (li, i) {
            li.hidden = !!cat && li.getAttribute('data-cat') !== cat;
            li.classList.toggle('blog-big', !cat && i === 0);
          });
        });
        bar.appendChild(x);
      }
      btn(L('All', 'सभी'), '');
      cats.forEach(function (c) { btn(c, c); });
      bar.hidden = false;
    }).catch(function () {
      failBox(lGrid, L('Blogs could not load right now. Please try again later.', 'ब्लॉग अभी लोड नहीं हो पाए। थोड़ी देर बाद फिर से देखें।'));
    });
  }

  /* ---------- /blogs/post/?p=slug: one blog ---------- */
  if (post) {
    var slug = '';
    try { slug = new URLSearchParams(location.search).get('p') || ''; } catch (e) {}
    var titleEl = document.getElementById('page-title');
    var crumb = document.querySelector('[data-blog-crumb]');
    var leadEl = document.querySelector('.blog-post-lead');
    var metaEl = document.querySelector('.blog-post-meta');
    var coverEl = post.querySelector('.blog-post-cover');
    var bodyEl = post.querySelector('.blog-post-body');
    var authorEl = post.querySelector('.blog-post-author');
    var more = document.querySelector('[data-blog-more]');

    var findPost = !slug ? Promise.resolve({ post: null, all: [] })
      : (API && API_POST
        ? Promise.all([getJSON(API_POST.replace('{slug}', encodeURIComponent(slug))), loadAll().catch(function () { return []; })])
          .then(function (r) { var o = oneFrom(r[0]); return { post: o && isApproved(o) ? toBlog(o) : null, all: r[1] }; })
        : loadAll().then(function (all) {
          return { post: all.filter(function (b) { return b.slug === slug; })[0] || null, all: all };
        }));

    findPost.then(function (r) {
      if (!r.post) return notFound();
      showPost(r.post);
      showMore(r.all.filter(function (b) { return b.slug !== r.post.slug; }).slice(0, 3));
    }).catch(function () {
      notFound(L('This blog could not load right now. Please try again later.', 'यह ब्लॉग अभी लोड नहीं हो पाया। थोड़ी देर बाद फिर से देखें।'));
    });
  }

  function setMeta(sel, attr, val) { var m = document.querySelector(sel); if (m) m.setAttribute(attr, val); }
  function showPost(b) {
    var url = SITE + LANG + '/blogs/post/?p=' + encodeURIComponent(b.slug);
    var desc = b.excerpt || textOf(b.content).replace(/\s+/g, ' ').trim().slice(0, 155);
    document.title = b.title + ' | ' + L('Stra Blog', 'Stra ब्लॉग');
    setMeta('meta[name="description"]', 'content', desc);
    setMeta('meta[property="og:title"]', 'content', b.title);
    setMeta('meta[property="og:description"]', 'content', desc);
    setMeta('meta[property="og:url"]', 'content', url);
    if (b.cover) setMeta('meta[property="og:image"]', 'content', /^https?:/.test(b.cover) ? b.cover : SITE + b.cover.replace(BASE, ''));
    setMeta('link[rel="canonical"]', 'href', url);
    [].forEach.call(document.querySelectorAll('link[rel="alternate"][hreflang]'), function (l) {
      l.setAttribute('href', l.getAttribute('href').split('?')[0] + '?p=' + encodeURIComponent(b.slug));
    });
    var langBtn = document.querySelector('.lang-btn');
    if (langBtn) langBtn.setAttribute('href', langBtn.getAttribute('href').split('?')[0] + '?p=' + encodeURIComponent(b.slug));
    setMeta('meta[name="robots"]', 'content', 'index, follow');

    titleEl.textContent = b.title;
    if (crumb) crumb.textContent = b.title;
    if (b.excerpt) { leadEl.textContent = b.excerpt; leadEl.hidden = false; } else leadEl.hidden = true;
    metaEl.textContent = '';
    var ml = metaLine(b, true);
    while (ml.firstChild) metaEl.appendChild(ml.firstChild);
    if (b.category) metaEl.insertBefore(el('span', 'blog-cat', b.category), metaEl.firstChild);
    coverEl.textContent = '';
    if (b.cover) coverEl.appendChild(cover(b, 'blog-media', true)); else coverEl.hidden = true;
    renderContent(b.content, bodyEl);
    if (b.author && authorEl) {
      authorEl.textContent = '';
      if (b.authorPhoto) { var ph = el('img'); ph.src = b.authorPhoto; ph.alt = ''; ph.width = 56; ph.height = 56; ph.loading = 'lazy'; authorEl.appendChild(ph); }
      else authorEl.appendChild(el('span', 'blog-avatar', b.author.trim().charAt(0).toUpperCase()));
      var w = el('div');
      w.appendChild(el('small', null, L('Written by', 'लेखक')));
      w.appendChild(el('b', null, b.author));
      if (b.authorRole) w.appendChild(el('span', null, b.authorRole));
      authorEl.appendChild(w);
      authorEl.hidden = false;
    }
    post.removeAttribute('aria-busy');

    var ld = {
      '@context': 'https://schema.org', '@type': 'BlogPosting',
      headline: b.title, description: desc, inLanguage: hi ? 'hi' : 'en',
      mainEntityOfPage: url, url: url,
      publisher: { '@type': 'Organization', name: 'Stra', logo: { '@type': 'ImageObject', url: SITE + '/assets/img/logo-512.png' } }
    };
    if (isoDate(b.date)) ld.datePublished = isoDate(b.date);
    if (b.author) ld.author = { '@type': 'Person', name: b.author };
    if (b.cover) ld.image = /^https?:/.test(b.cover) ? b.cover : SITE + b.cover.replace(BASE, '');
    var s = document.createElement('script');
    s.type = 'application/ld+json';
    s.textContent = JSON.stringify(ld);
    document.head.appendChild(s);
  }
  function notFound(msg) {
    titleEl.textContent = L('Blog not found', 'ब्लॉग नहीं मिला');
    if (crumb) crumb.textContent = L('Blog not found', 'ब्लॉग नहीं मिला');
    document.title = L('Blog not found', 'ब्लॉग नहीं मिला') + ' | Stra';
    setMeta('meta[name="robots"]', 'content', 'noindex, follow');
    leadEl.textContent = msg || L('This blog may have moved or is not published yet.', 'हो सकता है यह ब्लॉग हटा दिया गया हो, या अभी पब्लिश न हुआ हो।');
    leadEl.hidden = false;
    metaEl.hidden = true; coverEl.hidden = true;
    bodyEl.textContent = '';
    var a = el('a', 'btn btn-primary', L('See all blogs', 'सारे ब्लॉग देखें'));
    a.href = BASE + LANG + '/blogs/';
    bodyEl.appendChild(a);
    post.removeAttribute('aria-busy');
    if (more) more.hidden = true;
  }
  function showMore(items) {
    if (!more) return;
    var g = more.querySelector('.blog-grid');
    if (!items.length || !g) { more.hidden = true; return; }
    g.textContent = '';
    g.removeAttribute('aria-busy');
    items.forEach(function (b) { g.appendChild(card(b)); });
    more.hidden = false;
  }

  /* ---------- Blog content: blocks, plain text or HTML ---------- */
  function renderContent(c, into) {
    into.textContent = '';
    if (Array.isArray(c)) {
      c.forEach(function (blk) {
        var type = Array.isArray(blk) ? blk[0] : blk && blk.type;
        var val = Array.isArray(blk) ? blk[1] : blk && (blk.items || blk.text || blk.content);
        if (type === 'h2' || type === 'h3' || type === 'heading') into.appendChild(el(type === 'h3' ? 'h3' : 'h2', null, String(val)));
        else if ((type === 'ul' || type === 'ol' || type === 'list') && Array.isArray(val)) {
          var l = el(type === 'ol' ? 'ol' : 'ul');
          val.forEach(function (it) { l.appendChild(el('li', null, String(it))); });
          into.appendChild(l);
        } else if (type === 'quote' || type === 'blockquote') into.appendChild(el('blockquote', null, String(val)));
        else if (val != null) into.appendChild(el('p', null, String(val)));
      });
      return;
    }
    var s = String(c || '');
    if (/<[a-z][\s\S]*>/i.test(s)) { into.appendChild(cleanHtml(s)); return; }
    // plain text: blank lines split paragraphs, "## " starts a heading, "- " a list item
    var ul = null;
    s.split(/\n/).forEach(function (line) {
      var t = line.trim();
      if (!t) { ul = null; if (into.lastChild && into.lastChild.removeAttribute) into.lastChild.removeAttribute('data-open'); return; }
      if (/^#{2,3}\s+/.test(t)) { ul = null; into.appendChild(el(/^###/.test(t) ? 'h3' : 'h2', null, t.replace(/^#+\s+/, ''))); }
      else if (/^[-*•]\s+/.test(t)) { if (!ul) { ul = el('ul'); into.appendChild(ul); } ul.appendChild(el('li', null, t.replace(/^[-*•]\s+/, ''))); }
      else { ul = null; var last = into.lastChild; if (last && last.tagName === 'P' && last.getAttribute('data-open')) last.textContent += ' ' + t; else { var p = el('p', null, t); p.setAttribute('data-open', '1'); into.appendChild(p); } }
    });
    // a new paragraph starts after each blank line
    [].forEach.call(into.querySelectorAll('[data-open]'), function (p) { p.removeAttribute('data-open'); });
  }
  // Blogs are written by people, so their HTML is never trusted:
  // only these tags are kept, every attribute is dropped except safe links and images.
  var ALLOWED = { P: 1, H2: 1, H3: 1, H4: 1, UL: 1, OL: 1, LI: 1, STRONG: 1, B: 1, EM: 1, I: 1, BLOCKQUOTE: 1, BR: 1, A: 1, IMG: 1, FIGURE: 1, FIGCAPTION: 1 };
  function cleanHtml(html) {
    var doc = new DOMParser().parseFromString(html, 'text/html');
    var frag = document.createDocumentFragment();
    function walk(node, out) {
      [].forEach.call(node.childNodes, function (n) {
        if (n.nodeType === 3) { out.appendChild(document.createTextNode(n.nodeValue)); return; }
        if (n.nodeType !== 1) return;
        var tag = n.tagName === 'H1' ? 'H2' : n.tagName;
        if (/^(SCRIPT|STYLE|IFRAME|OBJECT|EMBED|FORM|INPUT|BUTTON|TEMPLATE|SVG|MATH)$/.test(tag)) return;
        if (!ALLOWED[tag]) { walk(n, out); return; }
        var e = document.createElement(tag);
        if (tag === 'A') {
          var href = safeUrl(n.getAttribute('href') || '');
          if (!href) { walk(n, out); return; }
          e.href = href;
          if (/^https?:/i.test(href)) { e.rel = 'noopener nofollow'; e.target = '_blank'; }
        }
        if (tag === 'IMG') {
          var src = safeUrl(n.getAttribute('src') || '');
          if (!src) return;
          e.src = src; e.alt = n.getAttribute('alt') || ''; e.loading = 'lazy'; e.decoding = 'async';
        }
        walk(n, e);
        out.appendChild(e);
      });
    }
    walk(doc.body, frag);
    return frag;
  }

  /* ---------- /blogs/: write a blog ----------
     The blog is sent to data-submit-api (POST, JSON) and saved there as "pending".
     It is shown on the site only after an admin approves it. Until the API is set,
     the form checks the blog and keeps the draft, but does not send it. */
  var wrap = document.querySelector('[data-blog-form]');
  var form = wrap && wrap.querySelector('form');
  if (form) setupForm();

  function setupForm() {
    var SUBMIT = (wrap.getAttribute('data-submit-api') || window.STRA_BLOG_SUBMIT_API || '').trim();
    var KEY = 'stra-blog-draft';
    var status = form.querySelector('.bform-status');
    var count = form.querySelector('.bform-count');
    var btn = form.querySelector('button[type="submit"]');
    var f = {};
    ['name', 'email', 'category', 'language', 'title', 'excerpt', 'content', 'agree', 'website'].forEach(function (n) { f[n] = form.elements.namedItem(n); });
    var KEEP = ['name', 'email', 'category', 'language', 'title', 'excerpt', 'content'];
    var nf = window.Intl ? new Intl.NumberFormat('en-IN') : { format: String };

    // bring back a saved draft
    try {
      var saved = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (saved) KEEP.forEach(function (k) { if (saved[k] && f[k]) f[k].value = saved[k]; });
    } catch (e) {}
    if (!f.language.value || (!saved && hi)) f.language.value = hi ? 'hi' : 'en';
    updateCount();

    var t;
    form.addEventListener('input', function (e) {
      if (e.target.name === 'content') updateCount();
      if (e.target.getAttribute('aria-invalid') === 'true') check(e.target.name);
      clearTimeout(t);
      t = setTimeout(saveDraft, 400);
    });
    form.addEventListener('change', function (e) { if (e.target.getAttribute('aria-invalid') === 'true') check(e.target.name); saveDraft(); });

    function saveDraft() {
      var d = {};
      KEEP.forEach(function (k) { d[k] = f[k].value; });
      try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) {}
    }
    function updateCount() {
      var n = f.content.value.trim().length;
      count.textContent = nf.format(n) + ' / 20,000';
      count.classList.toggle('is-low', n > 0 && n < 300);
    }

    var EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    function message(name) {
      var v = (f[name].type === 'checkbox') ? f[name].checked : f[name].value.trim();
      switch (name) {
        case 'name': return v.length < 2 ? L('Please write your name.', 'कृपया अपना नाम लिखें।') : '';
        case 'email': return !v ? L('Please write your email.', 'कृपया अपना ईमेल लिखें।') : (!EMAIL.test(v) ? L('This email does not look right. Please check it.', 'यह ईमेल सही नहीं लग रहा। कृपया एक बार देख लें।') : '');
        case 'category': return !v ? L('Please choose a topic.', 'कृपया एक विषय चुनें।') : '';
        case 'title': return v.length < 10 ? L('Please write a title of at least 10 characters.', 'कृपया कम से कम 10 अक्षरों का टाइटल लिखें।') : '';
        case 'content': return v.length < 300 ? L('Your blog needs at least 300 characters. Now it has ', 'ब्लॉग में कम से कम 300 अक्षर होने चाहिए। अभी ') + v.length + L('.', ' हैं।') : '';
        case 'agree': return !v ? L('Please tick this box to send your blog.', 'ब्लॉग भेजने के लिए इस बॉक्स पर टिक करें।') : '';
      }
      return '';
    }
    function check(name) {
      var msg = message(name), input = f[name], err = document.getElementById(input.id + '-err');
      input.setAttribute('aria-invalid', msg ? 'true' : 'false');
      if (err) { err.textContent = msg; err.hidden = !msg; }
      return !msg;
    }
    function show(kind, text) {
      status.className = 'bform-status is-' + kind;
      status.textContent = text;
      status.hidden = false;
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var names = ['name', 'email', 'category', 'title', 'content', 'agree'];
      var bad = names.filter(function (n) { return !check(n); });
      if (bad.length) {
        f[bad[0]].focus();
        show('error', bad.length === 1 ? L('Please fix the field marked above.', 'ऊपर बताई गई जगह ठीक करें।') : L('Please fix the ' + bad.length + ' fields marked above.', 'ऊपर बताई गई ' + bad.length + ' जगहें ठीक करें।'));
        return;
      }
      // a bot filled the hidden field: act as if it was sent, send nothing
      if (f.website.value) { form.reset(); show('ok', L('Thank you! Your blog has been sent.', 'धन्यवाद! आपका ब्लॉग भेज दिया गया है।')); return; }
      if (!SUBMIT) {
        show('info', L('Sending blogs opens soon. Your draft is saved on this device, so you can send it then.', 'ब्लॉग भेजना जल्द शुरू होगा। आपका ड्राफ़्ट इसी डिवाइस पर सेव है, तब आप इसे भेज सकेंगे।'));
        return;
      }
      var body = {
        name: f.name.value.trim(), email: f.email.value.trim(), category: f.category.value,
        language: f.language.value, title: f.title.value.trim(), excerpt: f.excerpt.value.trim(),
        content: f.content.value.trim(), status: 'pending', source: 'website'
      };
      btn.disabled = true;
      btn.setAttribute('aria-busy', 'true');
      show('info', L('Sending your blog…', 'आपका ब्लॉग भेजा जा रहा है…'));
      var done = false;
      var timer = setTimeout(function () { if (!done) { done = true; failed(); } }, 15000);
      fetch(SUBMIT, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(body) })
        .then(function (r) { if (done) return; done = true; clearTimeout(timer); if (!r.ok) throw new Error('HTTP ' + r.status); sent(); })
        .catch(function () { if (!done) { done = true; clearTimeout(timer); } failed(); });
    });
    function sent() {
      btn.disabled = false; btn.removeAttribute('aria-busy');
      form.reset();
      f.language.value = hi ? 'hi' : 'en';
      try { localStorage.removeItem(KEY); } catch (e) {}
      updateCount();
      [].forEach.call(form.querySelectorAll('[aria-invalid]'), function (i) { i.removeAttribute('aria-invalid'); });
      show('ok', L('Thank you! Your blog has been sent. Once it is approved, it will appear on Stra.', 'धन्यवाद! आपका ब्लॉग भेज दिया गया है। मंज़ूरी मिलते ही यह Stra पर दिखेगा।'));
      status.setAttribute('tabindex', '-1');
      status.focus();
    }
    function failed() {
      btn.disabled = false; btn.removeAttribute('aria-busy');
      show('error', L('Your blog could not be sent right now. Your draft is saved. Please try again in a little while.', 'आपका ब्लॉग अभी नहीं भेजा जा सका। आपका ड्राफ़्ट सेव है। थोड़ी देर बाद फिर से कोशिश करें।'));
    }
  }
})();
