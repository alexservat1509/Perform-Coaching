/* ==========================================================================
   Perform Coaching — scripts du site
   1. Header : état « défilé »
   2. Menu mobile
   3. Apparitions discrètes au scroll
   4. Sommaire des pages légales (lien actif)
   5. Formulaire de contact (vérification + envoi)
   6. Galerie photo : visionneuse plein écran
   7. Vidéo d'accueil : lecture automatique et continue
   8. Prestations : flèches de défilement horizontal
   9. Carte cadeau : choix du montant et paiement Stripe
   ========================================================================== */

(function () {
  "use strict";

  var reduitMouvement = window.matchMedia("(prefers-reduced-motion: reduce)");

  /* 1. HEADER ------------------------------------------------------------ */
  var header = document.querySelector("[data-header]");

  function majHeader() {
    if (!header) return;
    header.classList.toggle("est-defile", window.scrollY > 12);
  }

  var enAttente = false;
  window.addEventListener(
    "scroll",
    function () {
      if (enAttente) return;
      enAttente = true;
      window.requestAnimationFrame(function () {
        majHeader();
        enAttente = false;
      });
    },
    { passive: true }
  );
  majHeader();

  /* 2. MENU MOBILE ------------------------------------------------------- */
  var burger = document.querySelector("[data-burger]");
  var menu = document.getElementById("menu-mobile");
  var zonesInertes = document.querySelectorAll("main, footer");

  function ouvrirMenu() {
    menu.classList.add("est-ouvert");
    menu.removeAttribute("inert");
    menu.setAttribute("aria-hidden", "false");
    burger.setAttribute("aria-expanded", "true");
    burger.setAttribute("aria-label", "Fermer le menu");
    document.body.classList.add("menu-ouvert");
    zonesInertes.forEach(function (z) { z.setAttribute("inert", ""); });
    var premierLien = menu.querySelector("a");
    if (premierLien) premierLien.focus({ preventScroll: true });
  }

  function fermerMenu(rendreFocus) {
    menu.classList.remove("est-ouvert");
    menu.setAttribute("inert", "");
    menu.setAttribute("aria-hidden", "true");
    burger.setAttribute("aria-expanded", "false");
    burger.setAttribute("aria-label", "Ouvrir le menu");
    document.body.classList.remove("menu-ouvert");
    zonesInertes.forEach(function (z) { z.removeAttribute("inert"); });
    if (rendreFocus) burger.focus();
  }

  if (burger && menu) {
    burger.addEventListener("click", function () {
      if (menu.classList.contains("est-ouvert")) {
        fermerMenu(true);
      } else {
        ouvrirMenu();
      }
    });

    menu.addEventListener("click", function (e) {
      if (e.target.closest("a")) fermerMenu(false);
    });

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && menu.classList.contains("est-ouvert")) {
        fermerMenu(true);
      }
    });

    // Repasse en desktop : on referme proprement
    window.matchMedia("(min-width: 1261px)").addEventListener("change", function (mq) {
      if (mq.matches && menu.classList.contains("est-ouvert")) fermerMenu(false);
    });
  }

  /* 3. APPARITIONS AU SCROLL -------------------------------------------- */
  var elementsApparition = document.querySelectorAll("[data-apparition]");

  // Délai échelonné : data-apparition="2" => 2 x 80 ms
  elementsApparition.forEach(function (el) {
    var rang = parseInt(el.getAttribute("data-apparition"), 10);
    if (rang > 0) el.style.setProperty("--delai", rang * 80 + "ms");
  });

  if (!("IntersectionObserver" in window) || reduitMouvement.matches) {
    elementsApparition.forEach(function (el) { el.classList.add("est-visible"); });
  } else {
    var observateur = new IntersectionObserver(
      function (entrees) {
        entrees.forEach(function (entree) {
          if (entree.isIntersecting) {
            entree.target.classList.add("est-visible");
            observateur.unobserve(entree.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -8% 0px" }
    );
    elementsApparition.forEach(function (el) { observateur.observe(el); });
  }

  /* 4. SOMMAIRE DES PAGES LÉGALES --------------------------------------- */
  var liensSommaire = document.querySelectorAll(".legal__sommaire a[href^='#']");

  if (liensSommaire.length && "IntersectionObserver" in window) {
    var parId = {};
    liensSommaire.forEach(function (lien) {
      parId[lien.getAttribute("href").slice(1)] = lien;
    });

    var observateurSommaire = new IntersectionObserver(
      function (entrees) {
        entrees.forEach(function (entree) {
          if (!entree.isIntersecting) return;
          liensSommaire.forEach(function (l) { l.classList.remove("est-actif"); });
          var actif = parId[entree.target.id];
          if (actif) actif.classList.add("est-actif");
        });
      },
      { rootMargin: "-30% 0px -60% 0px" }
    );

    Object.keys(parId).forEach(function (id) {
      var cible = document.getElementById(id);
      if (cible) observateurSommaire.observe(cible);
    });
  }

  /* 5. FORMULAIRES (contact, rétractation) ------------------------------ */
  var formulaire = document.querySelector("[data-formulaire]");

  if (formulaire) {
    var champs = formulaire.querySelectorAll(
      "input:not([type='radio']):not([tabindex='-1']), textarea"
    );
    var statut = formulaire.querySelector(".formulaire__statut");
    var bouton = formulaire.querySelector("button[type='submit']");
    var texteBouton = bouton.innerHTML;
    var piege = formulaire.querySelector("#site_web");
    var succes = document.querySelector("[data-formulaire-succes]");
    var dejaTente = false;
    var adresse = formulaire.getAttribute("data-envoi");

    /* Rétractation : l'adresse du script Google est dans liens-stripe.js.
       L'identifiant évite un double enregistrement si l'envoi est relancé. */
    var retractation = formulaire.hasAttribute("data-retractation");
    if (retractation) {
      var lienScript = window.RETRACTATION_CARTE_CADEAU || "";
      adresse = lienScript.indexOf("https://script.google.com/") === 0 ? lienScript : "";
      formulaire.elements.identifiant.value =
        Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 12);
    }

    var motifEmail = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    var motifTel = /^(?:(?:\+|00)33[\s.-]?|0)[1-9](?:[\s.-]?\d{2}){4}$/;

    function erreurDe(champ) {
      var valeur = champ.value.trim();
      if (champ.required && !valeur) return "Ce champ est obligatoire.";
      if (!valeur) return "";
      if (champ.type === "email" && !motifEmail.test(valeur)) {
        return "Adresse e-mail invalide (ex. nom@exemple.fr).";
      }
      if (champ.type === "tel" && !motifTel.test(valeur)) {
        return "Numéro invalide (ex. 06 12 34 56 78).";
      }
      if (champ.minLength > 0 && valeur.length < champ.minLength) {
        return "Votre message est un peu court (" + champ.minLength + " caractères minimum).";
      }
      return "";
    }

    function verifier(champ) {
      var message = erreurDe(champ);
      var bloc = champ.closest(".champ");
      var zone = bloc ? bloc.querySelector(".champ__erreur") : null;
      champ.setAttribute("aria-invalid", message ? "true" : "false");
      if (bloc) bloc.classList.toggle("est-invalide", !!message);
      if (zone) zone.textContent = message;
      return !message;
    }

    function afficherStatut(type, message) {
      statut.className = "formulaire__statut" + (type ? " est-" + type : "");
      statut.textContent = message || "";
    }

    champs.forEach(function (champ) {
      champ.addEventListener("blur", function () {
        if (dejaTente || champ.value.trim()) verifier(champ);
      });
      champ.addEventListener("input", function () {
        var bloc = champ.closest(".champ");
        if (bloc && bloc.classList.contains("est-invalide")) verifier(champ);
      });
    });

    formulaire.addEventListener("submit", function (e) {
      e.preventDefault();
      dejaTente = true;

      var premierInvalide = null;
      champs.forEach(function (champ) {
        if (!verifier(champ) && !premierInvalide) premierInvalide = champ;
      });
      if (premierInvalide) {
        afficherStatut("", "");
        premierInvalide.focus();
        return;
      }

      // Un robot a rempli le champ invisible : on ignore sans rien dire
      if (piege && piege.value) return;

      if (!adresse) {
        afficherStatut("info", formulaire.getAttribute("data-message-non-relie"));
        return;
      }

      bouton.disabled = true;
      bouton.textContent = "Envoi en cours…";
      afficherStatut("", "");

      fetch(adresse, {
        method: "POST",
        body: new FormData(formulaire),
        headers: { Accept: "application/json" }
      })
        .then(function (reponse) {
          if (!reponse.ok) throw new Error("Envoi refusé : " + reponse.status);
          return retractation ? reponse.json() : null;
        })
        .then(function (retour) {
          if (retractation) {
            /* Le script Google répond toujours 200 : seul « ok » prouve l'enregistrement */
            if (!retour || !retour.ok) throw new Error("Rétractation non enregistrée");
            succes.querySelector("[data-retractation-date]").textContent = retour.date;
            succes.querySelector("[data-retractation-email]").textContent = formulaire.elements.email.value.trim();
          }
          formulaire.hidden = true;
          if (succes) {
            succes.hidden = false;
            succes.focus();
          }
        })
        .catch(function () {
          afficherStatut("erreur", formulaire.getAttribute("data-message-erreur"));
        })
        .then(function () {
          bouton.disabled = false;
          bouton.innerHTML = texteBouton;
        });
    });
  }

  /* 6. GALERIE PHOTO : VISIONNEUSE -------------------------------------- */
  var galeries = document.querySelectorAll("[data-galerie]");

  if (galeries.length && typeof HTMLDialogElement === "function") {
    var fleche = function (sens) {
      var d = sens === "gauche" ? "M15 5l-7 7 7 7" : "M9 5l7 7-7 7";
      return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + d + '"/></svg>';
    };

    var visionneuse = document.createElement("dialog");
    visionneuse.className = "visionneuse";
    visionneuse.setAttribute("aria-label", "Galerie photo");
    visionneuse.innerHTML =
      '<p class="visionneuse__compteur" aria-live="polite"></p>' +
      '<button class="visionneuse__bouton visionneuse__fermer" type="button" aria-label="Fermer la galerie">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>' +
      '<button class="visionneuse__bouton visionneuse__precedent" type="button" aria-label="Photo précédente">' + fleche("gauche") + "</button>" +
      '<figure class="visionneuse__figure"><img alt=""><figcaption></figcaption></figure>' +
      '<button class="visionneuse__bouton visionneuse__suivant" type="button" aria-label="Photo suivante">' + fleche("droite") + "</button>";
    document.body.appendChild(visionneuse);

    var image = visionneuse.querySelector("img");
    var legende = visionneuse.querySelector("figcaption");
    var compteur = visionneuse.querySelector(".visionneuse__compteur");
    var photos = [];
    var position = 0;
    var declencheur = null;

    function afficher(index) {
      position = (index + photos.length) % photos.length;
      var photo = photos[position];
      image.src = photo.src;
      image.alt = photo.alt;
      legende.textContent = photo.alt;
      compteur.textContent = position + 1 + " / " + photos.length;
    }

    function fermer() {
      if (visionneuse.open) visionneuse.close();
    }

    visionneuse.addEventListener("close", function () {
      document.body.classList.remove("visionneuse-ouverte");
      if (declencheur) declencheur.focus();
    });
    visionneuse.querySelector(".visionneuse__fermer").addEventListener("click", fermer);
    visionneuse.querySelector(".visionneuse__precedent").addEventListener("click", function () { afficher(position - 1); });
    visionneuse.querySelector(".visionneuse__suivant").addEventListener("click", function () { afficher(position + 1); });
    visionneuse.addEventListener("click", function (e) {
      if (e.target === visionneuse) fermer(); // clic sur le fond
    });
    visionneuse.addEventListener("keydown", function (e) {
      if (e.key === "ArrowLeft") afficher(position - 1);
      if (e.key === "ArrowRight") afficher(position + 1);
    });

    galeries.forEach(function (galerie) {
      var liens = Array.prototype.slice.call(galerie.querySelectorAll("[data-galerie-item]"));
      var liste = liens.map(function (lien) {
        var img = lien.querySelector("img");
        return { src: lien.getAttribute("href"), alt: lien.getAttribute("data-alt") || (img ? img.alt : "") };
      });
      liens.forEach(function (lien, i) {
        lien.addEventListener("click", function (e) {
          e.preventDefault();
          photos = liste;
          declencheur = lien;
          // La case « +4 photos » ouvre sur la première photo cachée
          var depart = lien.classList.contains("galerie__case--plus") ? i + 1 : i;
          afficher(depart < liste.length ? depart : i);
          document.body.classList.add("visionneuse-ouverte");
          visionneuse.showModal();
        });
      });
    });
  }

  /* 7. VIDÉO D'ACCUEIL --------------------------------------------------- */
  // Lecture automatique et continue, sans bouton pause.
  var videoFond = document.querySelector("[data-video-fond]");

  if (videoFond) {
    var lancerVideo = function () {
      if (document.hidden || !videoFond.paused) return;
      videoFond.muted = true; // indispensable pour la lecture automatique
      var promesse = videoFond.play();
      if (promesse && promesse.catch) promesse.catch(function () {});
    };

    lancerVideo();
    videoFond.addEventListener("canplay", lancerVideo);

    // Le navigateur l'a mise en pause (onglet quitté, économie d'énergie…) : on relance
    videoFond.addEventListener("pause", function () {
      window.setTimeout(lancerVideo, 150);
    });
    document.addEventListener("visibilitychange", lancerVideo);
    window.addEventListener("pageshow", lancerVideo);

    // Lecture automatique bloquée (ex. iPhone en mode économie d'énergie) :
    // elle démarre au premier geste du visiteur sur la page
    ["pointerdown", "touchstart", "keydown", "scroll"].forEach(function (evenement) {
      window.addEventListener(evenement, lancerVideo, { passive: true });
    });
  }

  /* 8. PRESTATIONS : DÉFILEMENT HORIZONTAL ------------------------------- */
  document.querySelectorAll("[data-defile]").forEach(function (bloc) {
    var liste = bloc.querySelector("[data-defile-liste]");
    var precedent = bloc.querySelector("[data-defile-precedent]");
    var suivant = bloc.querySelector("[data-defile-suivant]");
    if (!liste || !precedent || !suivant || liste.children.length < 2) return;

    // Un clic avance d'une carte. La carte visée est mémorisée pendant l'animation :
    // plusieurs clics rapides avancent d'autant de cartes
    var cible = null;
    var finDefilement;
    var pas = function () {
      return liste.children[1].offsetLeft - liste.children[0].offsetLeft;
    };
    var defiler = function (sens) {
      var depart = cible === null ? Math.round(liste.scrollLeft / pas()) : cible;
      var derniere = Math.round((liste.scrollWidth - liste.clientWidth) / pas());
      cible = Math.max(0, Math.min(derniere, depart + sens));
      liste.scrollTo({ left: cible * pas(), behavior: reduitMouvement.matches ? "auto" : "smooth" });
    };
    // aria-disabled plutôt que disabled : le bouton garde le focus clavier en bout de liste
    var majFleches = function () {
      var fin = liste.scrollWidth - liste.clientWidth;
      precedent.setAttribute("aria-disabled", String(liste.scrollLeft <= 2));
      suivant.setAttribute("aria-disabled", String(liste.scrollLeft >= fin - 2));
    };

    precedent.addEventListener("click", function () { defiler(-1); });
    suivant.addEventListener("click", function () { defiler(1); });
    liste.addEventListener("scroll", function () {
      majFleches();
      window.clearTimeout(finDefilement);
      finDefilement = window.setTimeout(function () { cible = null; }, 250);
    }, { passive: true });
    window.addEventListener("resize", majFleches);
    majFleches();
  });
  /* 9. CARTE CADEAU : CHOIX DU MONTANT ----------------------------------- */
  /* Un lien de paiement Stripe par montant (assets/js/liens-stripe.js).
     Si le lien manque, le bouton n'ouvre rien et invite à contacter Romain. */
  var achat = document.querySelector("[data-achat-carte]");

  if (achat) {
    var liensCarte = window.LIENS_CARTE_CADEAU || {};
    var curseur = achat.querySelector('input[type="range"]');
    var boutonAchat = achat.querySelector("[data-acheter]");
    var messageAchat = achat.querySelector("[data-achat-message]");
    var boutonsPas = achat.querySelectorAll("[data-pas]");

    var lienDuMontant = function () {
      var lien = liensCarte[curseur.value] || "";
      return lien.indexOf("https://buy.stripe.com/") === 0 ? lien : "";
    };

    var majMontant = function () {
      var montant = Number(curseur.value);
      var min = Number(curseur.min);
      var max = Number(curseur.max);
      achat.querySelector("[data-montant]").textContent = montant;
      achat.querySelector("[data-acheter-texte]").textContent = "Acheter la carte de " + montant + "\u00a0€";
      curseur.setAttribute("aria-valuetext", montant + " euros");
      curseur.style.setProperty("--rempli", ((montant - min) / (max - min)) * 100 + "%");
      boutonsPas.forEach(function (b) {
        b.disabled = b.getAttribute("data-pas") === "-1" ? montant <= min : montant >= max;
      });
      boutonAchat.href = lienDuMontant() || "contact.html";
      messageAchat.textContent = "";
    };

    curseur.addEventListener("input", majMontant);
    boutonsPas.forEach(function (b) {
      b.addEventListener("click", function () {
        if (b.getAttribute("data-pas") === "-1") curseur.stepDown();
        else curseur.stepUp();
        majMontant();
      });
    });
    boutonAchat.addEventListener("click", function (e) {
      if (lienDuMontant()) return;
      e.preventDefault();
      messageAchat.textContent =
        "Le paiement en ligne n'est pas encore ouvert. Pour offrir une carte cadeau, appelez Romain au 06\u00a080\u00a077\u00a053\u00a042.";
    });
    achat.addEventListener("submit", function (e) { e.preventDefault(); });
    /* Retour depuis Stripe : le navigateur peut avoir gardé l'ancien montant */
    window.addEventListener("pageshow", majMontant);
    majMontant();
  }

})();
