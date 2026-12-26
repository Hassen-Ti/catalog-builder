# catalog-builder

[English](README.md) | **Français**

**Un skill pour Claude qui transforme « tous les types de X » en une page HTML hors ligne : un dessin et une phrase par élément, avec recherche et filtres par catégorie.**

![Un catalogue de 151 techniques de prompt injection : des filtres, une recherche et six cartes, chacune avec un dessin, une parade et un lien vers sa source](assets/catalog-fr.png)

*Un essai réel : un catalogue de 102 techniques de prompt injection est passé à 151 en 10 tours de recherche. Voici les premières cartes ajoutées. La plupart des nouvelles descriptions viennent de résumés de recherche : vérifiez la source avant de vous y fier.*

Il marche sur tous les sujets : graphiques, composants d'interface, patrons de conception, algorithmes, architectures cloud, nœuds marins...

## Installer

Dans Claude Code :

```
/plugin marketplace add Hassen-Ti/catalog-builder
/plugin install catalog-builder@catalog-builder
```

Pour un autre outil qui lit les skills, copiez le dossier `skills/catalog-builder` dans son dossier de skills. Les scripts demandent Node 18 ou plus, et aucun paquet.

## Utiliser

Demandez dans la langue de votre choix :

| Vous voulez | Écrivez |
|---|---|
| créer | `Un catalogue visuel de 40 mises en page CSS` |
| savoir ce qui manque | `Qu'est-ce qui manque dans css_layouts.html ?` |
| compléter | `Ajoute les 10 plus importantes` |
| chercher par tours | `Fais 10 tours de 5 sur css_layouts.html, sans doublon` |

Vous obtenez un fichier HTML qui s'ouvre d'un double-clic, et un index numéroté en texte.

## Chercher par tours

Demandez 10 tours de 5 : il refait 10 fois la même boucle. Il lit ce qui est déjà là, cherche sous un nouvel angle, compare, dessine, ajoute et reconstruit la page.

- **Un script compte les tours et refuse un nom déjà connu**, y compris ses autres noms dans d'autres langues. Si un nom ressemble seulement à une entrée, il demande la différence avant de l'accepter.
- **Ce qui a été écarté est mémorisé**, et ne revient pas dans un tour suivant.
- **Un tour peut finir incomplet**, avec la raison, plutôt que d'être rempli de variantes.
- **L'état est sur le disque** : un essai interrompu reprend, et `5 tours de plus` continue après la fin.
- **Après le dernier tour**, toute la liste est relue une fois, pour trouver une même chose sous deux noms.

Mesuré sur l'essai ci-dessus, 10 tours de 5 : 50 ajouts, 1 retiré à la dernière relecture, une source sur chaque nouvelle carte, 13 minutes, environ 185 000 tokens. Tous les vrais quasi-doublons ont été trouvés à la lecture, pas par le script : le script garantit les noms, la comparaison du sens reste un jugement.

## Ce qui est vérifié

Claude choisit les éléments et les dessine. Des scripts vérifient ce qui doit être exact :

- le même nom deux fois, quels que soient la casse, les accents ou les tirets ;
- les dessins vides, cassés, ou qui partagent un identifiant avec une autre carte ;
- tout ce qui aurait besoin du réseau ;
- si un élément proposé est déjà dans le catalogue.

Ils ne vérifient pas qu'une description est vraie, et ils comparent les noms, pas le sens. Relisez un catalogue technique avant de vous y fier.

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

## Licence

MIT
