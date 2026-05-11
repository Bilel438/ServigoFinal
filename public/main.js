gsap.registerPlugin(ScrollTrigger);

// ─── PAGE LOADER ───
const _loaderStart = Date.now();
function hidePageLoader() {
  const pl = document.getElementById('pageLoader');
  if (!pl) return;
  const elapsed = Date.now() - _loaderStart;
  const delay = Math.max(0, 2000 - elapsed);
  setTimeout(() => {
    pl.classList.add('hidden');
    setTimeout(() => pl.remove(), 650);
  }, delay);
}

// ─── NAV SHRINK ───
window.addEventListener('scroll', () => {
  document.getElementById('nav').classList.toggle('scrolled', window.scrollY > 60);
});

// ─── SHARED HELPERS ───
const EXTRACT_FPS = 8;
const vvh = () => window.visualViewport ? window.visualViewport.height : window.innerHeight;

async function extractFrames(videoEl, onProgress) {
  const duration = videoEl.duration;
  const total = Math.round(duration * EXTRACT_FPS);
  const arr = [];

  // iOS Safari won't fire 'seeked' until play() has been called at least once
  try { await videoEl.play(); videoEl.pause(); videoEl.currentTime = 0; } catch {}

  for (let i = 0; i <= total; i++) {
    if (i > 0) {
      videoEl.currentTime = (i / total) * duration;
      await Promise.race([
        new Promise(r => videoEl.addEventListener('seeked', r, { once: true })),
        new Promise(r => setTimeout(r, 800))
      ]);
    }
    let bmp;
    try {
      bmp = await createImageBitmap(videoEl);
    } catch {
      const oc = document.createElement('canvas');
      oc.width = videoEl.videoWidth || 1280;
      oc.height = videoEl.videoHeight || 720;
      oc.getContext('2d').drawImage(videoEl, 0, 0);
      bmp = oc;
    }
    arr.push(bmp);
    if (onProgress) onProgress(i, total, arr);
  }
  return arr;
}

// Non-linear: video slows during stat phases (0.27-0.52 = 30min, 0.63-0.88 = 98%)
function remapVideoProgress(p) {
  const segs = [
    [0,    0   ],
    [0.18, 0.18],
    [0.27, 0.28],
    [0.52, 0.38],  // slow: 0.25 scroll → 0.10 video
    [0.63, 0.50],
    [0.88, 0.65],  // slow: 0.25 scroll → 0.15 video
    [1.00, 1.00],
  ];
  for (let i = 1; i < segs.length; i++) {
    if (p <= segs[i][0]) {
      const t = (p - segs[i-1][0]) / (segs[i][0] - segs[i-1][0]);
      return segs[i-1][1] + t * (segs[i][1] - segs[i-1][1]);
    }
  }
  return 1;
}

function coverDraw(ctx, bitmap, cw, ch) {
  const scale = Math.max(cw / bitmap.width, ch / bitmap.height);
  const dw = bitmap.width * scale, dh = bitmap.height * scale;
  ctx.clearRect(0, 0, cw, ch);
  ctx.drawImage(bitmap, (cw - dw) / 2, (ch - dh) / 2, dw, dh);
}

// ─── HERO VIDEO SCROLL SCRUBBER ───
const heroVideo     = document.getElementById('heroVideo');
const heroCanvas    = document.getElementById('heroCanvas');
const videoProgress = document.getElementById('videoProgress');
const heroCtx       = heroCanvas.getContext('2d');
let heroFrames = [], heroIdx = 0, heroTotalFrames = 1;

function resizeHeroCanvas() {
  heroCanvas.width  = window.innerWidth;
  heroCanvas.height = vvh();
  if (heroFrames.length) coverDraw(heroCtx, heroFrames[heroIdx], heroCanvas.width, heroCanvas.height);
}
window.addEventListener('resize', resizeHeroCanvas);
if (window.visualViewport) window.visualViewport.addEventListener('resize', resizeHeroCanvas);

heroVideo.addEventListener('loadedmetadata', async () => {
  resizeHeroCanvas();

  const heroTl = gsap.timeline({ paused: true });
  heroTl
    .to('#hp-0', { opacity: 0, y: -40, duration: 0.12, ease: 'power2.in' }, 0.18)
    .fromTo('#hp-1', { opacity: 0, scale: 0.88, y: 50 }, { opacity: 1, scale: 1, y: 0, duration: 0.1, ease: 'back.out(2.5)' }, 0.27)
    .to('#hp-1', { opacity: 0, scale: 1.06, y: -40, duration: 0.09, ease: 'power2.in' }, 0.52)
    .fromTo('#hp-2', { opacity: 0, scale: 0.88, y: 50 }, { opacity: 1, scale: 1, y: 0, duration: 0.1, ease: 'back.out(2.5)' }, 0.63)
    .to('#hp-2', { opacity: 0, scale: 1.06, y: -40, duration: 0.09, ease: 'power2.in' }, 0.88);

  await extractFrames(heroVideo, (i, total, arr) => {
    heroFrames = arr;
    heroTotalFrames = total + 1;
    if (i === 0) {
      coverDraw(heroCtx, arr[0], heroCanvas.width, heroCanvas.height);
      hidePageLoader();
      setTimeout(() => ScrollTrigger.refresh(), 650);
      ScrollTrigger.create({
        trigger: '#home', start: 'top top', end: 'bottom bottom', scrub: true,
        onUpdate(self) {
          const videoP = remapVideoProgress(self.progress);
          const wanted = Math.round(videoP * (heroTotalFrames - 1));
          heroIdx = Math.min(wanted, heroFrames.length - 1);
          coverDraw(heroCtx, heroFrames[heroIdx], heroCanvas.width, heroCanvas.height);
          videoProgress.style.width = (self.progress * 100) + '%';
          heroTl.progress(self.progress);
        }
      });
    }
  });
});

heroVideo.src = window.innerWidth <= 900 ? 'MobileVanVideo.mp4' : 'Servigooo-hero-video.mp4';
heroVideo.load();
setTimeout(hidePageLoader, 12000);

// ─── VID2 SCROLL SCRUBBER ───
(function () {
  const vid2Video  = document.getElementById('vid2Video');
  const vid2Canvas = document.getElementById('vid2Canvas');
  if (!vid2Video || !vid2Canvas) return;

  const vid2Ctx = vid2Canvas.getContext('2d');
  let vid2Frames = [], vid2Idx = 0, vid2TotalFrames = 1;
  let started = false;

  function resizeVid2Canvas() {
    vid2Canvas.width  = window.innerWidth;
    vid2Canvas.height = vvh();
    if (vid2Frames.length) coverDraw(vid2Ctx, vid2Frames[vid2Idx], vid2Canvas.width, vid2Canvas.height);
  }
  window.addEventListener('resize', resizeVid2Canvas);
  if (window.visualViewport) window.visualViewport.addEventListener('resize', resizeVid2Canvas);

  async function startExtraction() {
    if (started) return;
    started = true;
    resizeVid2Canvas();

    await extractFrames(vid2Video, (i, total, arr) => {
      vid2Frames = arr;
      vid2TotalFrames = total + 1;
      if (i === 0) {
        coverDraw(vid2Ctx, arr[0], vid2Canvas.width, vid2Canvas.height);
        ScrollTrigger.create({
          trigger: '#vid2Section', start: 'top top', end: 'bottom bottom', scrub: true,
          onUpdate(self) {
            const wanted = Math.round(self.progress * (vid2TotalFrames - 1));
            vid2Idx = Math.min(wanted, vid2Frames.length - 1);
            coverDraw(vid2Ctx, vid2Frames[vid2Idx], vid2Canvas.width, vid2Canvas.height);
          }
        });
      }
    });
  }

  vid2Video.addEventListener('loadedmetadata', startExtraction, { once: true });
  vid2Video.addEventListener('canplay', startExtraction, { once: true });
  if (vid2Video.readyState >= 1) startExtraction();

  vid2Video.src = window.innerWidth <= 900 ? 'mobile2ndVideo.mp4' : '2nd%20videooo.mp4';
  vid2Video.load();
}());

// ─── GSAP SCROLL ANIMATIONS ───
gsap.utils.toArray('.gsap-up').forEach((el, i) => {
  gsap.to(el, { opacity: 1, y: 0, duration: 0.8, ease: 'power3.out', delay: i * 0.05,
    scrollTrigger: { trigger: el, start: 'top 88%', toggleActions: 'play none none none' }
  });
});
gsap.utils.toArray('.gsap-left').forEach(el => {
  gsap.to(el, { opacity: 1, x: 0, duration: 0.9, ease: 'power3.out',
    scrollTrigger: { trigger: el, start: 'top 85%', toggleActions: 'play none none none' }
  });
});
gsap.utils.toArray('.gsap-right').forEach(el => {
  gsap.to(el, { opacity: 1, x: 0, duration: 0.9, ease: 'power3.out',
    scrollTrigger: { trigger: el, start: 'top 85%', toggleActions: 'play none none none' }
  });
});

// ─── CAR ANIMATION ───
const car = document.getElementById('car');
ScrollTrigger.create({
  trigger: '#roadSection', start: 'top bottom', end: 'bottom top', scrub: 1.5,
  onUpdate(self) {
    const x = -280 + (window.innerWidth + 330) * self.progress;
    const op = self.progress < 0.05 ? self.progress * 20 : self.progress > 0.95 ? (1 - self.progress) * 20 : 1;
    gsap.set(car, { x, opacity: op });
  }
});

// ─── CITY BUILDINGS ───
function makeCityBuildings(id, count) {
  const el = document.getElementById(id);
  const heights = [20,38,26,52,18,44,30,15,48,22,36,28,55,20,34,24,50,18,40,26,44,16,42,32,50,24,36,28];
  let html = '';
  for (let i = 0; i < count; i++) {
    const h = heights[i % heights.length];
    const w = 10 + Math.random() * 18;
    html += `<div class="bld" style="width:${w}px;height:${h}px;margin-right:${2 + Math.random() * 4}px"></div>`;
  }
  el.innerHTML = html + html;
}
makeCityBuildings('cityFar', 28);
makeCityBuildings('cityNear', 20);

// ─── COUNTER ───
ScrollTrigger.create({
  trigger: '#counterMain', start: 'top 80%', once: true,
  onEnter() {
    const el = document.getElementById('counterMain');
    let val = 0;
    const timer = setInterval(() => {
      val += 8;
      if (val >= 500) { val = 500; clearInterval(timer); }
      el.textContent = val + '+';
    }, 16);
  }
});

// ─── PRICE ESTIMATOR ───
function updatePrice() {
  const sel = document.getElementById('serviceSelect');
  const res = document.getElementById('priceResult');
  const disp = document.getElementById('priceDisplay');
  if (sel.value) {
    const [min, max] = sel.value.split('-');
    disp.textContent = `$${min} – $${max}`;
    res.classList.add('show');
  } else {
    res.classList.remove('show');
  }
}

// ─── CHATBOT ───
const chatHistory = [];
const qrOptions = ['Book a mechanic', 'Diagnose my car', 'Pricing', 'Service area'];
let chatOpen = false;

function toggleChat() {
  chatOpen = !chatOpen;
  document.getElementById('chatWin').classList.toggle('open', chatOpen);
  if (chatOpen && chatHistory.length === 0) {
    setTimeout(() => {
      const msg = "Hey! I'm ServiGo's AI assistant. Describe what's going on with your car and I'll diagnose it — or I can help you book a mechanic right now!";
      addMsg('bot', msg);
      chatHistory.push({ role: 'assistant', content: msg });
      renderQR(true);
    }, 300);
  }
}

function renderQR(show) {
  const c = document.getElementById('chatQR');
  c.innerHTML = '';
  if (!show) return;
  qrOptions.forEach(q => {
    const b = document.createElement('button');
    b.className = 'cqr'; b.textContent = q;
    b.onclick = () => sendChat(q);
    c.appendChild(b);
  });
}

function addMsg(role, text) {
  const c = document.getElementById('chatMsgs');
  const d = document.createElement('div');
  d.className = `cmsg ${role}`;
  d.innerHTML = `<div class="cmsg-av">${role === 'bot' ? 'SG' : 'You'}</div><div class="cbubble">${text}</div>`;
  c.appendChild(d);
  c.scrollTop = c.scrollHeight;
}

function showTyping() {
  const c = document.getElementById('chatMsgs');
  const d = document.createElement('div');
  d.className = 'cmsg bot'; d.id = 'typingInd';
  d.innerHTML = `<div class="cmsg-av">SG</div><div class="cbubble" style="padding:0"><div class="typing-ind"><span></span><span></span><span></span></div></div>`;
  c.appendChild(d); c.scrollTop = c.scrollHeight;
}

async function sendChat(override = null) {
  const input = document.getElementById('chatInput');
  const text = override || input.value.trim();
  if (!text) return;
  input.value = ''; renderQR(false);
  addMsg('user', text);
  chatHistory.push({ role: 'user', content: text });
  showTyping();
  try {
    const res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages: chatHistory })
    });
    const data = await res.json();
    document.getElementById('typingInd')?.remove();
    const reply = data.content?.[0]?.text || "Sorry, something went wrong. Call us at +1 (514) 249-8661!";
    chatHistory.push({ role: 'assistant', content: reply });
    addMsg('bot', reply);
  } catch {
    document.getElementById('typingInd')?.remove();
    addMsg('bot', 'Sorry, something went wrong. Call us directly at +1 (514) 249-8661!');
  }
}

document.getElementById('chatInput').addEventListener('keydown', e => {
  if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendChat(); }
});

// ─── MOBILE NAV ───
function toggleMobileNav() {
  const nav = document.getElementById('mobileNav');
  nav.classList.toggle('open');
  document.body.style.overflow = nav.classList.contains('open') ? 'hidden' : '';
}

// ─── BOOKING FORM ───
function submitBooking() {
  const lang = document.documentElement.lang || 'en';
  alert(lang === 'fr'
    ? 'Merci ! Un mécanicien sera chez vous dans 30 minutes. Nous vous appelons pour confirmer.'
    : "Thanks! A mechanic will be at your location within 30 minutes. We'll call to confirm.");
}

// ─── TRANSLATIONS ───
const TRANSLATIONS = {
  en: {
    navServices: 'Services', navHow: 'How It Works', navReviews: 'Reviews',
    navContact: 'Contact', navBook: 'Book Now',
    loading: 'Loading',
    heroTag: "Montreal's #1 Mobile Mechanic",
    heroH1: 'We Come<br><span class="outline">To <span class="accent">You</span></span>',
    heroSub: 'Professional car repair at your doorstep — driveway, parking lot, or office. No towing. No waiting. Just certified service.',
    heroCta1: 'Book a Mechanic', heroCta2: 'Ask AI Assistant',
    heroScroll: 'Scroll to watch',
    hp1Eyebrow: 'Response Time', hp1Stat: '30<span>min</span>', hp1Sub: 'At your door, anywhere in Montreal',
    hp2Eyebrow: 'Client Satisfaction', hp2Stat: '98<span>%</span>', hp2Sub: '500+ happy clients · 90-day warranty on all work',
    vid2Eyebrow: 'Certified Mobile Service',
    vid2Title: 'Your Location.<br><span class="dim">Our Workshop.</span>',
    vid2Sub: 'We bring the garage to you — fully equipped van, certified mechanics, and professional tools. No waiting rooms, no towing, no hassle.',
    servicesEyebrow: 'What We Fix',
    servicesTitle: 'Complete <span class="dim">Auto Services</span>',
    servicesSub: 'Every service performed on-site with professional tools. No garage, no waiting room — just fast, quality work at your location.',
    svcOil: 'Oil Change', svcOilDesc: 'Full synthetic or conventional oil change with filter replacement. Done in under 30 minutes at your location.',
    svcBattery: 'Battery Service', svcBatteryDesc: 'Battery testing, jump starts, and full replacement. We carry all major battery brands on the van.',
    svcDiag: 'Diagnostics', svcDiagDesc: "Full OBD-II scan and diagnostic report. Know exactly what's wrong before you pay for anything.",
    svcElec: 'Electrical Repair', svcElecDesc: 'Alternator, starter, fuses, lights, and more. We handle all electrical issues on-site.',
    svcFluids: 'Fluid Services', svcFluidsDesc: 'Coolant flush, brake fluid, transmission fluid, power steering — all topped up or replaced.',
    svcFilters: 'Filters & Belts', svcFiltersDesc: 'Air filter, cabin filter, serpentine belt, and timing belt replacements done on your schedule.',
    svcBrakes: 'Brake Service', svcAC: 'AC Service',
    estimatorEyebrow: 'Instant Quote',
    estimatorTitle: 'Price <span class="dim">Estimator</span>',
    estimatorSelect: '— Select a service —',
    priceNote: 'Estimated range · Final quote on-site · No hidden fees',
    howEyebrow: 'Simple Process',
    howTitle: 'How It <span class="dim">Works</span>',
    step1Title: 'Book Online or Call', step1Desc: "Fill out our quick form or chat with our AI. Tell us what's wrong and where you are.",
    step2Title: 'We Dispatch', step2Desc: 'A certified mechanic is dispatched to your location within 30 minutes.',
    step3Title: 'We Fix It', step3Desc: 'Professional repair done on-site. We carry all parts in our fully-stocked van.',
    step4Title: 'Drive Happy', step4Desc: 'Pay only when satisfied. All work is guaranteed with a 90-day warranty.',
    whyEyebrow: 'Why ServiGo', whyTitle: 'The <span class="dim">Difference</span>',
    badge1Title: 'Certified Mechanics', badge1Desc: 'All mechanics are certified with 5+ years of hands-on experience.',
    badge2Title: 'Transparent Pricing', badge2Desc: 'No surprises. You get a full quote before any work begins.',
    badge3Title: '90-Day Guarantee', badge3Desc: 'All parts and labor guaranteed. If it breaks, we fix it free.',
    badge4Title: '24/7 Emergency Service', badge4Desc: "Broke down at 2am? We're available. Day or night, rain or snow.",
    whyBigLabel: 'Cars Serviced in Montreal',
    whyRatingText: '4.9 average rating across 312 reviews',
    reviewsEyebrow: 'Client Reviews', reviewsTitle: 'What They <span class="dim">Say</span>',
    review1: 'My car broke down on the highway at midnight. ServiGo had a mechanic at my location in 23 minutes. Fixed the alternator on the spot. Absolutely incredible service.',
    review2: "Saved me hundreds compared to the dealership. The mechanic explained everything clearly and didn't try to upsell me. Honest, fast, and professional.",
    review3: 'Used ServiGo twice for oil changes at my office parking. Super convenient, done while I work. This is how car service should be done.',
    bookingEyebrow: 'Get In Touch', bookingTitle: 'Book a <span class="dim">Mechanic</span>',
    bookingDesc: "Fill out the form and we'll dispatch a certified mechanic to your location within 30 minutes. Available 24/7 across Greater Montreal.",
    contactPhoneLabel: 'Phone (24/7)',
    contactAreaLabel: 'Service Area', contactAreaVal: 'Greater Montreal, QC',
    formFirstName: 'First Name', formLastName: 'Last Name',
    formPhone: 'Phone Number', formCar: 'Car Make & Model',
    formService: 'Service Needed', formLocation: 'Your Location',
    formBtn: 'Dispatch a Mechanic →',
    emergency: 'Emergency', other: 'Other',
    footerTagline: "Montreal's mobile mechanic — at your door in 30 minutes.",
    footerColServices: 'Services', footerColCompany: 'Company', footerColContact: 'Contact',
    footerHours: 'Available 24/7',
    chatPlaceholder: 'Ask about services or pricing…',
  },
  fr: {
    navServices: 'Services', navHow: 'Comment ça marche', navReviews: 'Avis',
    navContact: 'Contact', navBook: 'Réserver',
    loading: 'Chargement',
    heroTag: 'Le #1 mécanicien mobile de Montréal',
    heroH1: 'On Vient<br><span class="outline">Chez <span class="accent">Vous</span></span>',
    heroSub: "Réparation automobile professionnelle à votre porte — entrée, stationnement ou bureau. Pas de remorquage. Pas d'attente.",
    heroCta1: 'Réserver un mécanicien', heroCta2: "Demander à l'assistant IA",
    heroScroll: 'Faites défiler',
    hp1Eyebrow: 'Temps de réponse', hp1Stat: '30<span>min</span>', hp1Sub: 'Chez vous, partout à Montréal',
    hp2Eyebrow: 'Satisfaction client', hp2Stat: '98<span>%</span>', hp2Sub: '500+ clients satisfaits · Garantie 90 jours sur tous les travaux',
    vid2Eyebrow: 'Service mobile certifié',
    vid2Title: 'Votre lieu.<br><span class="dim">Notre atelier.</span>',
    vid2Sub: "Nous amenons le garage chez vous — fourgon équipé, mécaniciens certifiés, outils professionnels. Sans salle d'attente, sans remorquage.",
    servicesEyebrow: 'Ce que nous réparons',
    servicesTitle: 'Services <span class="dim">complets</span>',
    servicesSub: "Chaque service effectué sur place avec des outils professionnels. Pas de garage, pas de salle d'attente — un travail rapide et de qualité.",
    svcOil: "Vidange d'huile", svcOilDesc: 'Vidange complète synthétique ou conventionnelle avec remplacement du filtre. Moins de 30 minutes chez vous.',
    svcBattery: 'Service batterie', svcBatteryDesc: 'Test de batterie, démarrage d\'urgence et remplacement complet. Toutes les grandes marques disponibles.',
    svcDiag: 'Diagnostic', svcDiagDesc: 'Scan OBD-II complet et rapport de diagnostic. Sachez exactement ce qui ne va pas avant de payer quoi que ce soit.',
    svcElec: 'Réparation électrique', svcElecDesc: 'Alternateur, démarreur, fusibles, phares et plus encore. Tous les problèmes électriques réglés sur place.',
    svcFluids: 'Services fluides', svcFluidsDesc: 'Rinçage de liquide de refroidissement, liquide de frein, transmission, direction assistée — tout remplacé.',
    svcFilters: 'Filtres & courroies', svcFiltersDesc: "Filtre à air, filtre d'habitacle, courroie serpentine et distribution — remplacés selon votre horaire.",
    svcBrakes: 'Service freins', svcAC: 'Service climatisation',
    estimatorEyebrow: 'Devis instantané',
    estimatorTitle: 'Estimateur <span class="dim">de prix</span>',
    estimatorSelect: '— Choisir un service —',
    priceNote: 'Fourchette estimée · Devis final sur place · Aucuns frais cachés',
    howEyebrow: 'Processus simple',
    howTitle: 'Comment ça <span class="dim">marche</span>',
    step1Title: 'Réservez en ligne ou appelez', step1Desc: "Remplissez notre formulaire rapide ou discutez avec notre IA. Dites-nous ce qui ne va pas et où vous êtes.",
    step2Title: 'Nous dépêchons', step2Desc: 'Un mécanicien certifié est envoyé à votre emplacement en 30 minutes.',
    step3Title: 'On répare', step3Desc: 'Réparation professionnelle sur place. Nous avons toutes les pièces dans notre fourgon.',
    step4Title: 'Roulez heureux', step4Desc: 'Payez seulement lorsque vous êtes satisfait. Tous les travaux sont garantis 90 jours.',
    whyEyebrow: 'Pourquoi ServiGo', whyTitle: 'La <span class="dim">différence</span>',
    badge1Title: 'Mécaniciens certifiés', badge1Desc: "Tous nos mécaniciens sont certifiés avec plus de 5 ans d'expérience.",
    badge2Title: 'Prix transparents', badge2Desc: 'Aucune surprise. Vous obtenez un devis complet avant que tout travail commence.',
    badge3Title: 'Garantie 90 jours', badge3Desc: 'Pièces et main-d\'œuvre garanties. Si ça casse, on répare gratuitement.',
    badge4Title: "Service d'urgence 24/7", badge4Desc: 'En panne à 2h du matin ? Nous sommes disponibles. Jour et nuit, pluie ou neige.',
    whyBigLabel: 'Voitures réparées à Montréal',
    whyRatingText: 'Note moyenne de 4,9 sur 312 avis',
    reviewsEyebrow: 'Avis clients', reviewsTitle: 'Ce qu\'ils <span class="dim">disent</span>',
    review1: "Ma voiture est tombée en panne sur l'autoroute à minuit. ServiGo avait un mécanicien chez moi en 23 minutes. Il a réparé l'alternateur sur place. Service incroyable.",
    review2: "J'ai économisé des centaines par rapport au concessionnaire. Le mécanicien a tout expliqué clairement sans essayer de me vendre plus. Honnête, rapide et professionnel.",
    review3: "J'ai utilisé ServiGo deux fois pour des vidanges au stationnement de mon bureau. Super pratique, fait pendant que je travaille. Voilà comment le service auto devrait être.",
    bookingEyebrow: 'Contactez-nous', bookingTitle: 'Réserver un <span class="dim">mécanicien</span>',
    bookingDesc: 'Remplissez le formulaire et nous enverrons un mécanicien certifié à votre emplacement en 30 minutes. Disponible 24/7 dans le Grand Montréal.',
    contactPhoneLabel: 'Téléphone (24/7)',
    contactAreaLabel: 'Zone de service', contactAreaVal: 'Grand Montréal, QC',
    formFirstName: 'Prénom', formLastName: 'Nom de famille',
    formPhone: 'Numéro de téléphone', formCar: 'Marque & modèle',
    formService: 'Service requis', formLocation: 'Votre adresse',
    formBtn: 'Envoyer un mécanicien →',
    emergency: 'Urgence', other: 'Autre',
    footerTagline: 'Le mécanicien mobile de Montréal — chez vous en 30 minutes.',
    footerColServices: 'Services', footerColCompany: 'Compagnie', footerColContact: 'Contact',
    footerHours: 'Disponible 24/7',
    chatPlaceholder: 'Demandez sur les services ou les prix…',
  }
};

let currentLang = localStorage.getItem('servigo-lang') || 'en';

function setLang(lang) {
  currentLang = lang;
  localStorage.setItem('servigo-lang', lang);
  document.documentElement.lang = lang;
  document.getElementById('langToggle').textContent = lang === 'en' ? 'FR' : 'EN';
  const t = TRANSLATIONS[lang];
  document.querySelectorAll('[data-i18n]').forEach(el => {
    const key = el.getAttribute('data-i18n');
    if (t[key] !== undefined) el.textContent = t[key];
  });
  document.querySelectorAll('[data-i18n-html]').forEach(el => {
    const key = el.getAttribute('data-i18n-html');
    if (t[key] !== undefined) el.innerHTML = t[key];
  });
  document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
    const key = el.getAttribute('data-i18n-placeholder');
    if (t[key] !== undefined) el.placeholder = t[key];
  });
}

function toggleLang() {
  setLang(currentLang === 'en' ? 'fr' : 'en');
}

setLang(currentLang);
