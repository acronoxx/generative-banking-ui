# Resultats du benchmark LLM

Sources : 20261120_220954_compare_normal.csv

## Comparaison des modeles

| Modele | Conv. | Reussite | Outils | UI valide 1er essai | Chiffres exacts | Robustesse | Retries | Erreurs | Latence p50 / p95 (s/appel) | Tokens in/out | Cout / 100 conv. ($) | Note /100* |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| luna_none | 51 | 98 % | 100 % | 100 % | 100 % | n/a | 0 | 0 | 1.3 / 1.8 | 3011 / 107 | 0.035 | 100 |
| terra | 51 | 100 % | 100 % | 100 % | 100 % | n/a | 0 | 0 | 1.7 / 2.0 | 3034 / 101 | 0.000 | 100 |

*Note automatique : poids outils 25, UI 25, chiffres 15, robustesse 15, latence 10, cout 5 (renormalises). Le critere 'francais et profil' (5 points) reste manuel : lecture humaine, niveau 7.

## Stabilite (meme premier appel d'outil sur les repetitions)

- luna_none : 100 %
- terra : 100 %

## Resultats par niveau

| Modele | Niveau | Conv. | Reussite |
|---|---|---|---|
| luna_none | 1 | 18 | 100 % |
| luna_none | 2 | 18 | 94 % |
| luna_none | 3 | 6 | 100 % |
| luna_none | 5 | 9 | 100 % |
| terra | 1 | 18 | 100 % |
| terra | 2 | 18 | 100 % |
| terra | 3 | 6 | 100 % |
| terra | 5 | 9 | 100 % |

## Echecs a analyser

| Modele | Cas | Run | Type final | Verifications en echec | Erreur |
|---|---|---|---|---|---|
| luna_none | SN1b | 1 | ui | components_ok |  |