# Site JBN CONSEILS — modifier les informations

Les informations qui changent souvent ne sont pas dans les pages : elles sont rangées dans le dossier **`data/`**, dans de petits fichiers texte qu'on peut ouvrir avec n'importe quel éditeur (Bloc-notes, TextEdit, VS Code…).

| Fichier | Contenu |
|---|---|
| `data/cabinet.json` | Nom, adresse, téléphone, courriel, langues, informations des mentions légales (SIRET, assureur, hébergeur…) |
| `data/expertises.json` | Les expertises (numérotées automatiquement) |
| `data/parcours.json` | Les étapes du parcours |
| `data/publications.json` | Les publications et la ligne « Conférence » |
| `data/faq.json` | Les questions fréquentes |

Les grands paragraphes de présentation (héro, cabinet, biographie) sont directement dans `index.html`.

## Les 4 règles à respecter

1. Ne modifier **que le texte entre guillemets à droite** des deux-points :
   `"telephone": "05 61 12 09 10",` → on change `05 61 12 09 10`, rien d'autre.
2. Garder les **guillemets droits** `"` autour du texte. Pour mettre des guillemets dans un texte, utiliser « » ou ’.
3. Séparer les éléments par une **virgule**, sauf après le dernier d'une liste.
4. Pour **masquer** une information, la laisser vide : `"linkedin": "",`

Un texte entre crochets, comme `"[assureur]"`, s'affiche **surligné** sur le site : il signale une information qui reste à compléter.

Pour **ajouter** une expertise, une question, une publication… : copier un bloc complet `{ … }`, le coller à la suite, et mettre une virgule entre les deux blocs.

En cas de doute, coller le contenu du fichier sur https://jsonlint.com : le site indique la ligne qui pose problème.

## Le formulaire de contact

### Pourquoi un fichier `contact.php` ?

Une page web seule ne peut pas envoyer de courriel : le HTML et le JavaScript s'exécutent dans le navigateur du visiteur, qui n'a pas accès à un serveur de messagerie. Il faut donc un petit programme **côté serveur** : c'est le rôle de `contact.php`.

Ce choix évite de faire transiter les demandes des clients par un service tiers, ce qui compte pour un cabinet d'avocat (secret professionnel, RGPD).

### Fonctionnement

1. Le visiteur remplit le formulaire et clique sur « Envoyer ».
2. Le navigateur transmet les champs à `contact.php`, sur l'hébergement.
3. `contact.php` vérifie les champs (nom, courriel valide, message, case RGPD cochée) et filtre les robots (champ piège invisible, envoi trop rapide).
4. Il envoie le message par courriel, avec l'adresse du visiteur en « Répondre à » : il suffit de cliquer sur « Répondre ».
5. Le site affiche « Merci, votre message a bien été envoyé » ou un message d'erreur qui rappelle le numéro de téléphone.

### Réglage

Aucun réglage dans le code. L'adresse de réception est lue dans `data/cabinet.json` :
- `"email_formulaire"` si elle est remplie (utile pour recevoir les demandes sur une autre boîte que celle affichée sur le site),
- sinon `"email"`.

Tant qu'aucune adresse valide n'est renseignée (une valeur entre crochets ne compte pas), le formulaire répond « Le formulaire n'est pas encore configuré ».

### Conditions et limites

- **L'hébergement doit proposer PHP (7.4 ou plus) et l'envoi de courriels** (fonction `mail()`). C'est le cas des offres OVH payantes (Perso, Pro…). Ce n'est **pas garanti sur l'hébergement gratuit** offert avec le nom de domaine : à vérifier (voir ci-dessous).
- Le formulaire ne fonctionne **qu'une fois le site en ligne** : en local (`python3 -m http.server`), il n'y a pas de PHP.
- Si les messages arrivent en indésirables, il faut configurer SPF/DKIM pour le domaine dans l'espace client de l'hébergeur, ou passer à un envoi par la boîte mail du cabinet (SMTP).

### Vérifier qu'un hébergement accepte PHP

Déposer sur l'hébergement un fichier `test.php` contenant `<?php echo 'PHP OK ', PHP_VERSION;`, puis ouvrir `https://votre-domaine/test.php` :
- la page affiche « PHP OK 8.x » → PHP fonctionne ;
- la page affiche le code source ou propose de le télécharger → pas de PHP.

Supprimer ensuite le fichier.

### Sans PHP

Si l'hébergement choisi n'accepte pas PHP (hébergement gratuit, GitHub Pages, Netlify…), on remplace `contact.php` par un service de formulaire externe (Formspree, Web3Forms…). Dans `index.html`, seul l'attribut `action="contact.php"` du formulaire change. Les demandes transitent alors par ce service : il faut le mentionner dans la rubrique « Protection des données » des mentions légales.

## Le logo

Tout est dans `assets/logo/` :

- `logo.svg` : le monogramme JBN, en bleu. Le pied de page l'affiche en blanc grâce au CSS, il n'y a donc qu'un seul fichier à remplacer pour changer de logo ;
- `favicon*` et `apple-touch-icon.png` : icônes d'onglet et d'écran d'accueil.

`logo.jpeg`, à la racine, est le logo d'origine. Il n'est pas utilisé par le site.

## Voir le site sur son ordinateur

Les navigateurs refusent de lire les fichiers `data/` quand on ouvre `index.html` par un double-clic. Il faut lancer un petit serveur depuis le dossier du site :

```
python3 -m http.server 8000
```

puis ouvrir http://localhost:8000 (le formulaire ne fonctionne qu'une fois le site en ligne).

## Mise en ligne

**GitHub Pages** : le workflow `.github/workflows/pages.yml` publie le site à chaque envoi (push) sur la branche `main`. Il ne publie que les fichiers du site (`index.html`, `mentions-legales.html`, `css/`, `js/`, `data/`, `assets/`). Sur GitHub Pages, PHP ne fonctionne pas : le formulaire de contact y renverra un message d'erreur.

**OVH ou autre hébergement** : envoyer par FTP les fichiers du site ci-dessus, plus `contact.php` et `.htaccess`. Ne pas envoyer `base.html`, le PDF, `README.md`, `logo.jpeg` ni le dossier `.github`. Le site pèse environ 1,1 Mo. À compléter au moment de la mise en ligne :
- l'adresse définitive du site dans `index.html` (lignes `canonical` et `og:image`, en tête de fichier) ;
- l'hébergeur dans `data/cabinet.json` → `informations_legales`.
