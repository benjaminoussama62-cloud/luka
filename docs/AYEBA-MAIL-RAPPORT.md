# Rapport de projet — Ayeba Mail (iOS / Android / Web)

**Date :** 5 décembre 2026
**Produit :** Ayeba Mail — messagerie chiffrée @ayeba.app
**État :** ✅ Disponible sur l'App Store et Google Play

---

## 1. Résumé exécutif

Ayeba Mail est une messagerie chiffrée de bout en bout attachée au domaine
@ayeba.app. Le produit est une application hybride (Capacitor) qui embarque
l'interface web `ayeba.app/mail` dans un shell natif iOS et Android.

**Résultat :** application publiée sur les deux stores, parité fonctionnelle
Android/iPhone atteinte.

## 2. Fonctionnalités livrées

- Adresse mail personnelle `@ayeba.app` (inscription vérifiée par SMS)
- Chiffrement bout en bout **hybride post-quantique** :
  ECDH P-256 + ML-KEM-768, AES-256-GCM — le serveur ne voit que du chiffré
- Coffre (vault) local déverrouillé par phrase secrète
- Boîte de réception, dossiers (Suivis, En attente, Envoyés, Brouillons,
  Archives, Spam, Corbeille)
- Composition/réponse/transfert, pièces jointes, recherche instantanée
- Traduction intégrée des messages déchiffrés
- Mode hors ligne (brouillons + cache)
- Notifications push (FCM / APNs)
- Suppression de compte in-app (Guideline Apple 5.1.1) —
  Paramètres → Compte → « Supprimer mon compte »
- Compte de démonstration Apple (OTP fixe, canal `reviewOtpFor`)

## 3. Corrections iPhone livrées (cycle de revue)

| Problème | Cause | Correctif |
|---|---|---|
| Scroll horizontal, contenu « zoomé » | WKWebView zoome sur les inputs `<16px` (`maximumScale: 5`) | `maximumScale=1` + `userScalable=no` sur les routes `/mail` |
| UI décalée vers le haut / bas | `contentInset: automatic` + safe-area ignorées | `contentInset: false` + `env(safe-area-inset-*)` |
| Drawer sous la status bar | Pas de `padding-top` safe-area | `padding-top: calc(14px + env(safe-area-inset-top))` |
| Barre d'actions lecteur collée en haut | `top: 58px` fixe | `top: calc(58px + env(safe-area-inset-top))` |
| Compose/settings/toast sous les bords | Overlays fixed sans insets | Padding safe-area ajouté |
| Rejets upload (doublon build) | `CURRENT_PROJECT_VERSION` statique | Build number = `github.run_number` (unique, croissant) |
| Train 1.0 fermé | Version déjà publiée | `MARKETING_VERSION` → 1.0.1 |

## 4. Dette technique et risques

- **Keystores/certificats commités** dans `mobile/` (à sortir du repo + rotation)
- App hybride = vigilance Guideline 4.2 Apple (fonctionnalité minimale) —
  maintenir les fonctionnalités natives (Face ID, push, Spotlight)
- Builds Vercel cassés plusieurs fois par fichiers non commités —
  exiger `git status` propre avant push
- Binaires AAB/IPA commités dans le repo (poids) — préférer les artifacts CI

## 5. Qualité par plateforme

| Plateforme | Score | Note |
|---|---|---|
| Android | 10/10 | Rendu conforme, aucun problème connu |
| iPhone | 9/10 | Tous les écarts corrigés (safe-area, zoom) — validation visuelle à confirmer |

## 6. Prochaines étapes

1. Vérification visuelle iPhone après déploiement Vercel (~5 min)
2. Nouveau binaire `1.0.1` via workflow `ios-ipa-mail.yml` (build auto-incrémenté)
3. Sortie des secrets du repo + rotation
4. Nettoyage des commits WIP non liés dans `main`
