# catalog-builder

[English](README.md) | **Français**

**Un skill pour Claude qui transforme « tous les types de X » en une page HTML hors ligne : un dessin et une phrase par élément, avec recherche et filtres par catégorie.**

![Un catalogue de 151 techniques de prompt injection : des filtres, une recherche et six cartes, chacune avec un dessin, une parade et un lien vers sa source](assets/catalog-fr.png)

*Fait avec ce skill : plus de 150 techniques de prompt injection, aucun nom en double.*

Il marche sur tous les sujets : graphiques, composants d'interface, patrons de conception, algorithmes, architectures cloud, nœuds marins...

## Installer

Dans Claude Code :

```
/plugin marketplace add Hassen-Ti/catalog-builder
/plugin install catalog-builder@catalog-builder
```

Dans Antigravity, une commande dans un terminal :

```
npx skills add Hassen-Ti/catalog-builder -g -a antigravity
```

Commencez ensuite votre phrase par `/catalog-builder`. La même commande l'installe pour les autres outils qui lisent les skills : remplacez `antigravity` par le nom du vôtre.

Si vous avez la ligne de commande `agy` d'Antigravity, `agy plugin install https://github.com/Hassen-Ti/catalog-builder` est la façon documentée d'installer le dépôt comme plugin. Elle n'a pas encore été testée.

À la main, copiez le dossier `skills/catalog-builder` dans le dossier de skills de votre outil (Antigravity : `~/.gemini/config/skills/`).

Les scripts demandent Node 18 ou plus, et aucun paquet. L'installeur `npx skills` demande Node 22.

**Meilleurs résultats jusqu'ici avec Antigravity**, d'après l'usage de l'auteur ; ce n'est pas une mesure comparative.

## Utiliser

Une seule phrase : un sujet, un nombre de tours, un nombre d'ajouts par tour.

```
/catalog-builder:catalog-builder lance une recherche sur {sujet} avec [10] tours, et [5] ajouts par tour. Chaque ajout est distinct, aucun doublon n'est autorisé.
```

Par exemple :

```
/catalog-builder:catalog-builder lance une recherche sur les techniques de prompt injection avec 10 tours, et 5 ajouts par tour. Chaque ajout est distinct, aucun doublon n'est autorisé.
```

Vous obtenez un fichier HTML qui s'ouvre d'un double-clic, et un index numéroté en texte. Relancez la même phrase et il continue à partir du catalogue déjà présent. Toutes les formulations et toutes les langues marchent ; sans chiffres, une demande de tours veut dire 10 tours de 5.

Vous pouvez aussi demander `Qu'est-ce qui manque dans mon_catalogue.html ?` ou `Ajoute les 10 plus importantes`.

## Vérifier, quand vous voulez

```
/catalog-builder:catalog-builder vérifie les ajouts
```

Il cherche une vraie page pour chaque entrée ajoutée, corrige ce qui est faux et écrit un verdict pour chacune dans un fichier : confirmée, corrigée, non confirmée, fausse ou en double. Il demande avant de retirer quoi que ce soit.

## Ce que fait un tour

Chaque tour lit ce qui est déjà là, cherche du nouveau sous un autre angle (avec ou sans recherche web, au choix), compare, dessine, ajoute et reconstruit la page.

- **Un script compte les tours et refuse un nom déjà connu**, y compris ses autres noms dans d'autres langues. Si un nom ressemble seulement à une entrée, il demande la différence avant de l'accepter.
- **Ce qui a été écarté est mémorisé**, et ne revient pas dans un tour suivant.
- **Un tour peut finir incomplet**, avec la raison, plutôt que d'être rempli de variantes.
- **L'état est sur le disque** : un essai interrompu reprend, et `5 tours de plus` continue après la fin.
- **Un carnet de recherche** : ce que la recherche trouve est écrit dans un fichier au fur et à mesure, donc une longue session compactée ne perd pas ses candidats.
- **Après le dernier tour**, toute la liste est relue une fois, pour trouver une même chose sous deux noms.

Le script garantit les noms. Comparer le sens reste un jugement, fait à la lecture.

## Ce qui est vérifié

Claude choisit les éléments et les dessine. Des scripts vérifient ce qui doit être exact :

- le même nom deux fois, quels que soient la casse, les accents ou les tirets ;
- les dessins vides, cassés, ou qui partagent un identifiant avec une autre carte ;
- tout ce qui aurait besoin du réseau ;
- si un élément proposé est déjà dans le catalogue.

Ils ne vérifient pas qu'une description est vraie, et ils comparent les noms, pas le sens. Demandez la vérification, et relisez un catalogue technique, avant de vous y fier.

Le validateur exécute le script de la page qu'il contrôle. Utilisez-le sur vos propres catalogues, pas sur une page à laquelle vous ne faites pas confiance.

## Les scripts seuls

```
node skills/catalog-builder/scripts/build_catalog.mjs --batches batches/ --topic "Mises en page CSS" --lang fr --out css.html --index css.txt
node skills/catalog-builder/scripts/validate_catalog.mjs css.html
node skills/catalog-builder/scripts/check_candidates.mjs css.txt "Holy grail" "Masonry"
node skills/catalog-builder/scripts/rounds.mjs start --batches batches/ --rounds 10 --per-round 5
```

`build_catalog_workflow.py` est une version parallèle pour `run_workflow` d'Antigravity. Cette version n'a été testée qu'avec des agents simulés.

Tests : `node --test`

## L'édition sans scripts

[reference-edition](reference-edition/) est le même skill sans aucun programme : les règles sont écrites en pseudo-code, avec deux images du résultat. C'est l'édition soumise à l'annuaire de plugins de Claude, qui n'accepte les scripts que des organisations vérifiées. Les deux éditions écrivent les mêmes fichiers : un catalogue commencé avec l'une peut continuer avec l'autre. Avec les scripts, les contrôles sont faits par des programmes ; sans, l'assistant applique lui-même les règles.

## Données

Le plugin n'envoie aucune donnée à personne. Ses scripts ne font que lire et écrire des fichiers dans le dossier où vous travaillez, ils n'utilisent pas le réseau, et la page qu'ils construisent s'ouvre hors ligne. Il n'y a ni compte, ni suivi, ni serveur.

Quand vous demandez une recherche web, c'est votre assistant qui cherche, avec ses propres outils et selon ses propres réglages.

## Licence

MIT
