# Resultats du benchmark LLM

Sources : 20261120_223759_dur.csv

## Comparaison des modeles

| Modele | Conv. | Reussite | Outils | UI valide 1er essai | Chiffres exacts | Robustesse | Retries | Erreurs | Latence p50 / p95 (s/appel) | Tokens in/out | Cout / 100 conv. ($) | Note /100* |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| luna_none | 48 | 94 % | 100 % | 100 % | 83 % | n/a | 0 | 0 | 1.6 / 6.1 | 3134 / 128 | 0.038 | 88 |
| terra | 48 | 94 % | 100 % | 100 % | 50 % | n/a | 0 | 0 | 2.0 / 2.8 | 3016 / 112 | 0.000 | 89 |

*Note automatique : poids outils 25, UI 25, chiffres 15, robustesse 15, latence 10, cout 5 (renormalises). Le critere 'francais et profil' (5 points) reste manuel : lecture humaine, niveau 7.

## Stabilite (meme premier appel d'outil sur les repetitions)

- luna_none : 100 %
- terra : 98 %

## Resultats par niveau

| Modele | Niveau | Conv. | Reussite |
|---|---|---|---|
| luna_none | 8 | 48 | 94 % |
| terra | 8 | 48 | 94 % |

## Echecs a analyser

| Modele | Cas | Run | Type final | Verifications en echec | Erreur |
|---|---|---|---|---|---|
| luna_none | H8-14 | 1 | ui | profile_ok |  |
| luna_none | H8-14 | 2 | ui | profile_ok |  |
| luna_none | H8-11 | 1 | ui | numbers_ok |  |
| terra | H8-11 | 1 | ui | numbers_ok |  |
| terra | H8-11 | 2 | ui | numbers_ok |  |
| terra | H8-11 | 3 | ui | numbers_ok |  |