/* ==========================================================================
   JBN CONSEILS — script du site
   --------------------------------------------------------------------------
   Les données modifiables sont dans le dossier data/ (fichiers .json).
   Le HTML y fait référence avec quelques attributs :

   data-info="fichier.cle"        → le texte de l'élément est remplacé par la valeur
                                    (si la valeur est vide, l'élément est masqué,
                                    ou affiche data-vide="…" s'il est précisé)
   data-si="fichier.cle"          → l'élément n'est affiché que si la valeur existe
   data-href="tel:{fichier.cle|tel}" → construit un lien à partir des valeurs
   data-liste="fichier.cle"       → répète le <template> intérieur pour chaque élément
       data-champ="cle"           →   texte d'un élément de la liste ("numero" = 01, 02…)
       data-champ-href="cle"      →   lien d'un élément de la liste (retiré si vide)

   « fichier » = nom du fichier dans data/ sans .json (ex. cabinet → data/cabinet.json)
   ========================================================================== */
(function () {
  'use strict';

  var racine = document.documentElement;
  racine.classList.add('js');
  var animationsReduites = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var donnees = {};

  /* ---------- Outils ---------- */
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); }

  function lire(chemin, source) {
    return chemin.split('.').reduce(function (obj, cle) {
      return obj == null ? undefined : obj[cle];
    }, source || donnees);
  }

  function estVide(v) { return v == null || (typeof v === 'string' && v.trim() === ''); }
  // Texte entre crochets = information à compléter (ex. "[Courriel professionnel]")
  function estAFaire(v) { return typeof v === 'string' && /^\s*\[.*\]\s*$/.test(v); }

  var filtres = {
    // "05 61 12 09 10" → "+33561120910"
    tel: function (v) {
      var n = String(v).replace(/[^\d+]/g, '');
      return n.charAt(0) === '0' ? '+33' + n.slice(1) : n;
    }
  };

  // Remplace {fichier.cle} ou {fichier.cle|filtre} dans un modèle
  function remplir(modele, source) {
    var manque = false;
    var res = modele.replace(/\{([^}|]+)(?:\|(\w+))?\}/g, function (_, chemin, filtre) {
      var v = lire(chemin.trim(), source);
      if (estVide(v) || estAFaire(v)) { manque = true; return ''; }
      return filtre && filtres[filtre] ? filtres[filtre](v) : v;
    });
    return manque ? null : res;
  }

  /* ---------- 1. Chargement des fichiers JSON ---------- */
  function fichiersUtiles() {
    var noms = { cabinet: true };
    $$('[data-info],[data-si],[data-liste],[data-href]').forEach(function (el) {
      ['info', 'si', 'liste'].forEach(function (k) {
        if (el.dataset[k]) noms[el.dataset[k].split('.')[0]] = true;
      });
      (el.dataset.href || '').replace(/\{([^.}]+)\./g, function (_, f) { noms[f] = true; });
    });
    return Object.keys(noms);
  }

  function charger() {
    var noms = fichiersUtiles();
    return Promise.all(noms.map(function (nom) {
      return fetch('data/' + nom + '.json', { cache: 'no-cache' })
        .then(function (r) {
          if (!r.ok) throw new Error('data/' + nom + '.json : ' + r.status);
          return r.json();
        })
        .then(function (json) { donnees[nom] = json; })
        .catch(function (err) {
          console.error('[JBN] Impossible de lire', 'data/' + nom + '.json', err);
          donnees[nom] = {};
          var alerte = document.querySelector('.alerte-donnees');
          if (alerte) alerte.hidden = false;
        });
    }));
  }

  /* ---------- 2. Application des données à la page ---------- */
  function appliquer() {
    $$('[data-info]').forEach(function (el) {
      var v = lire(el.dataset.info);
      if (!estVide(v)) { el.textContent = v; el.hidden = false; el.classList.toggle('a-completer', estAFaire(v)); }
      else if (el.dataset.vide) { el.textContent = el.dataset.vide; el.classList.add('a-completer'); }
      else if (donnees[el.dataset.info.split('.')[0]] && Object.keys(donnees[el.dataset.info.split('.')[0]]).length) { el.hidden = true; }
    });

    $$('[data-si]').forEach(function (el) {
      el.hidden = estVide(lire(el.dataset.si));
    });

    $$('[data-href]').forEach(function (el) {
      var url = remplir(el.dataset.href);
      if (url) el.setAttribute('href', url);
    });

    $$('[data-liste]').forEach(function (conteneur) {
      var modele = conteneur.querySelector('template');
      var liste = lire(conteneur.dataset.liste);
      if (!modele || !Array.isArray(liste)) return;
      liste.forEach(function (item, i) {
        var frag = modele.content.cloneNode(true);
        $$('[data-champ]', frag).forEach(function (el) {
          var cle = el.dataset.champ;
          var v = cle === 'numero' ? String(i + 1).padStart(2, '0') : item[cle];
          if (estVide(v)) el.remove(); else el.textContent = v;
        });
        $$('[data-champ-href]', frag).forEach(function (el) {
          var v = item[el.dataset.champHref];
          if (estVide(v)) { el.removeAttribute('target'); el.removeAttribute('rel'); }
          else el.setAttribute('href', v);
        });
        // léger décalage entre les éléments d'une même liste
        var anime = frag.firstElementChild;
        if (anime && anime.classList.contains('reveal')) anime.style.setProperty('--delai', Math.min(i, 6) * 0.06 + 's');
        conteneur.appendChild(frag);
      });
    });


    // Année du copyright
    $$('[data-annee]').forEach(function (el) { el.textContent = new Date().getFullYear(); });

    donneesStructurees();
  }

  // Données structurées schema.org (référencement local Google)
  function donneesStructurees() {
    var c = donnees.cabinet || {};
    if (!c.nom_cabinet) return;
    var ld = {
      '@context': 'https://schema.org',
      '@type': 'LegalService',
      name: c.nom_cabinet,
      description: c.activite + ' — ' + c.avocat,
      telephone: c.telephone ? filtres.tel(c.telephone) : undefined,
      email: c.email && !estAFaire(c.email) ? c.email : undefined,
      image: new URL('assets/img/og-image.jpg', location.href).href,
      url: location.origin + location.pathname,
      address: {
        '@type': 'PostalAddress',
        streetAddress: c.adresse,
        postalCode: c.code_postal,
        addressLocality: c.ville,
        addressCountry: 'FR'
      },
      areaServed: ['Toulouse', 'Haute-Garonne', 'Occitanie', 'France'],
      founder: { '@type': 'Person', name: c.avocat, jobTitle: 'Avocat' },
      knowsLanguage: (c.langues || '').split(',').map(function (s) { return s.trim(); }).filter(Boolean)
    };
    var s = document.createElement('script');
    s.type = 'application/ld+json';
    s.textContent = JSON.stringify(ld);
    document.head.appendChild(s);
  }

  /* ---------- 3. En-tête : état « défilé » + lien actif ---------- */
  function initEntete() {
    var entete = document.getElementById('entete');
    if (!entete) return;
    var maj = function () { entete.classList.toggle('est-defile', window.scrollY > 24); };
    maj();
    window.addEventListener('scroll', maj, { passive: true });

    var liens = $$('.nav__liste a[href^="#"]');
    var sections = liens.map(function (a) { return document.querySelector(a.getAttribute('href')); }).filter(Boolean);
    if (!('IntersectionObserver' in window) || !sections.length) return;
    var obs = new IntersectionObserver(function (entrees) {
      entrees.forEach(function (e) {
        if (!e.isIntersecting) return;
        liens.forEach(function (a) { a.classList.toggle('est-actif', a.getAttribute('href') === '#' + e.target.id); });
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    sections.forEach(function (s) { obs.observe(s); });
  }

  /* ---------- 4. Menu mobile ---------- */
  function initMenu() {
    var bouton = document.querySelector('.burger');
    var menu = document.getElementById('menu-mobile');
    if (!bouton || !menu) return;

    function ouvrir(etat) {
      bouton.setAttribute('aria-expanded', String(etat));
      bouton.setAttribute('aria-label', etat ? 'Fermer le menu' : 'Ouvrir le menu');
      menu.hidden = !etat;
      menu.classList.toggle('est-ouvert', etat);
      document.body.classList.toggle('menu-ouvert', etat);
      if (etat) { var premier = menu.querySelector('a'); if (premier) premier.focus({ preventScroll: true }); }
    }
    bouton.addEventListener('click', function () { ouvrir(bouton.getAttribute('aria-expanded') !== 'true'); });
    menu.addEventListener('click', function (e) { if (e.target.closest('a')) ouvrir(false); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !menu.hidden) { ouvrir(false); bouton.focus(); }
    });
    window.matchMedia('(min-width: 1181px)').addEventListener('change', function (m) { if (m.matches) ouvrir(false); });
  }

  /* ---------- 5. FAQ : ouverture fluide ---------- */
  function initFaq() {
    $$('.faq__item').forEach(function (details) {
      var resume = details.querySelector('summary');
      var contenu = details.querySelector('.faq__reponse');
      if (!resume || !contenu || animationsReduites || !contenu.animate) return;
      var enCours = null;
      resume.addEventListener('click', function (e) {
        e.preventDefault();
        if (enCours) enCours.cancel();
        if (!details.open) {
          details.open = true;
          var h = contenu.scrollHeight;
          enCours = contenu.animate([{ height: '0px', opacity: 0 }, { height: h + 'px', opacity: 1 }], { duration: 450, easing: 'cubic-bezier(.2,.7,.2,1)' });
          enCours.onfinish = function () { enCours = null; };
        } else {
          var h2 = contenu.offsetHeight;
          enCours = contenu.animate([{ height: h2 + 'px', opacity: 1 }, { height: '0px', opacity: 0 }], { duration: 350, easing: 'cubic-bezier(.65,0,.35,1)' });
          enCours.onfinish = function () { details.open = false; enCours = null; };
        }
      });
    });
  }

  /* ---------- 6. Apparitions au défilement ---------- */
  function initApparitions() {
    var elements = $$('.reveal, .intitule');
    if (animationsReduites || !('IntersectionObserver' in window)) {
      elements.forEach(function (el) { el.classList.add('est-visible'); });
      return;
    }
    var obs = new IntersectionObserver(function (entrees) {
      entrees.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('est-visible'); obs.unobserve(e.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
    elements.forEach(function (el) { obs.observe(el); });
  }

  /* ---------- 7. Formulaire de contact ---------- */
  function initFormulaire() {
    var form = document.getElementById('formulaire-contact');
    if (!form) return;
    var statut = form.querySelector('.formulaire__statut');
    var bouton = form.querySelector('button[type="submit"]');
    var horodatage = form.querySelector('input[name="t"]');
    if (horodatage) horodatage.value = String(Date.now());

    function afficher(message, type) {
      statut.textContent = message;
      statut.className = 'formulaire__statut' + (type ? ' est-' + type : '');
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      form.classList.add('a-ete-soumis');
      if (!form.checkValidity()) { form.reportValidity(); return; }

      bouton.disabled = true;
      afficher('Envoi en cours…');
      fetch(form.action, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' } })
        .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok, j: j }; }); })
        .then(function (res) {
          if (res.ok && res.j.ok) {
            afficher(res.j.message || 'Merci, votre message a bien été envoyé. Le cabinet vous répondra rapidement.', 'ok');
            form.reset();
            form.classList.remove('a-ete-soumis');
            if (horodatage) horodatage.value = String(Date.now());
          } else {
            throw new Error(res.j.message || 'Erreur');
          }
        })
        .catch(function (err) {
          var tel = lire('cabinet.telephone');
          var detail = err && err.message && err.message !== 'Erreur' && err.message.indexOf('fetch') === -1 ? err.message + ' ' : '';
          afficher(detail + 'Le message n’a pas pu être envoyé' + (tel ? ' : vous pouvez joindre le cabinet au ' + tel + '.' : '.'), 'erreur');
        })
        .then(function () { bouton.disabled = false; });
    });
  }

  /* ---------- 8. Sommaire des mentions légales ---------- */
  function initSommaire() {
    var liens = $$('.sommaire a[href^="#"]');
    if (!liens.length || !('IntersectionObserver' in window)) return;
    var obs = new IntersectionObserver(function (entrees) {
      entrees.forEach(function (e) {
        if (!e.isIntersecting) return;
        liens.forEach(function (a) { a.classList.toggle('est-actif', a.getAttribute('href') === '#' + e.target.id); });
      });
    }, { rootMargin: '-30% 0px -60% 0px' });
    liens.forEach(function (a) { var s = document.querySelector(a.getAttribute('href')); if (s) obs.observe(s); });
  }

  /* ---------- Démarrage ---------- */
  function demarrer() {
    initEntete();
    initMenu();
    initFormulaire();
    initSommaire();
    charger().then(function () {
      appliquer();
      initFaq();
      initApparitions();
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', demarrer);
  else demarrer();
})();
