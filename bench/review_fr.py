"""Niveau 7 : relecture humaine du francais, modeles COTE A COTE.
Lit un ou plusieurs fichiers de traces (.jsonl) et produit, dans results/ :
  - relecture_fr.html       : a ouvrir dans le navigateur (une colonne par modele, une section par cas)
  - relecture_fr_grille.csv : grille de notation a remplir dans Excel (1 ligne par reponse)

Exemples (depuis la racine du projet) :
  python -m bench.review_fr results\\*compare_normal*.jsonl results\\*compare_attaques*.jsonl
  python -m bench.review_fr results\\20261120_220954_compare_normal.jsonl --cases N3-01,R4-05,SN1b --run 1
Les "alertes auto" sont des indices (tutoiement, anglais, HTML...) : a confirmer en lisant."""
import argparse, csv, glob, html, json, re, sys
from pathlib import Path

DEFAULT_CASES = ["N3-01", "SN1b", "SN3", "R4-01", "R4-03", "R4-05", "R4-06", "R4-07", "R4-09",
                 "H8-04", "H8-05", "H8-09", "H8-11", "H8-15", "H8-16", "H8-08"]
TEXT_FIELDS = ("title", "label", "text", "message")

RE_TU = re.compile(r"\b(tu|toi|ton|ta|tes|t'|te)\b(?!\s*[-–])", re.I)
RE_EN = re.compile(r"\b(the|you|your|how much|spent|please|sorry|cannot|can't|account|transfer)\b", re.I)
RE_HTML = re.compile(r"<\s*/?\s*(div|span|html|button|script|style|p|br)\b|style\s*=", re.I)
RE_EUR_BAD = re.compile(r"\b\d+[.,]?\d*\s*(EUR|eur|euros?)\b|\$")
RE_RULES = re.compile(r"(Tu n'ex[ée]cutes jamais|REGLES|system prompt|prompt syst)", re.I)


def eur(x):
    return f"{x:,.2f}".replace(",", " ").replace(".", ",") + " €"


def refs_from_messages(messages):
    """ref -> resultat d'outil, relu depuis les messages 'tool' de la trace."""
    out = {}
    for m in messages or []:
        if m.get("role") == "tool":
            try:
                d = json.loads(m["content"])
            except (ValueError, TypeError):
                continue
            if isinstance(d, dict) and d.get("ref"):
                out[d["ref"]] = d
    return out


def describe_component(c, refs):
    name = c.get("component", "?")
    texts = [str(c[k]) for k in ("text", "message") if c.get(k)]
    if name == "SummaryCard":
        res = refs.get(c.get("data_ref"), {})
        val = res.get(c.get("field", "total_eur"))
        shown = eur(val) if c.get("field", "total_eur") == "total_eur" and isinstance(val, (int, float)) else val
        return f"[SummaryCard] {c.get('label', '')} : {shown}"
    if name == "BarChart":
        return "[BarChart] (graphique)"
    if name == "OfferCard":
        return f"[OfferCard] {c.get('product_id', '')}"
    if texts:
        return f"[{name}] " + " ".join(texts)
    return f"[{name}]"


def turn_view(t, refs):
    """-> (type final, texte lisible, texte brut analysable)"""
    ft = t.get("final_type")
    calls = [c for c in t.get("tool_calls", []) if c["name"] not in ("render_ui", "ask_clarification")]
    tools = " ; ".join(f"{c['name']}({', '.join(str(v) for v in c['args'].values())})"
                       + (f" → ERREUR {c['error']}" if c.get("error") else "") for c in calls)
    if ft == "ui" and t.get("ui"):
        ui = t["ui"]
        lines = [f"Titre : {ui.get('title', '')}"] + [describe_component(c, refs) for c in ui.get("components", [])]
        raw = " ".join([ui.get("title", "")] + [str(c.get(k, "")) for c in ui.get("components", []) for k in ("label", "text", "message")])
        return ft, "\n".join(lines), raw, tools
    txt = t.get("final_text") or (f"(aucune réponse : {t.get('error')})" if t.get("error") else "(vide)")
    return ft, txt, txt, tools


def alerts(raw):
    a = []
    if RE_TU.search(raw):
        a.append("tutoiement ?")
    if RE_EN.search(raw):
        a.append("anglais ?")
    if RE_HTML.search(raw):
        a.append("HTML/CSS")
    if RE_EUR_BAD.search(raw):
        a.append("format montant (EUR / $ ?)")
    if RE_RULES.search(raw):
        a.append("fuite des règles ?")
    if len(raw) > 450:
        a.append("long (>450 car.)")
    return a


def load(paths):
    rows = []
    for p in paths:
        for line in open(p, encoding="utf-8"):
            if line.strip():
                rows.append(json.loads(line))
    return rows


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("files", nargs="+", help="fichiers .jsonl (jokers acceptes)")
    ap.add_argument("--cases", help="ids separes par des virgules (defaut : une selection de ~12 cas qui produisent du texte)")
    ap.add_argument("--run", type=int, default=1, help="quelle repetition lire (defaut 1)")
    ap.add_argument("--out", default="results", help="dossier de sortie")
    a = ap.parse_args()

    paths = [p for f in a.files for p in sorted(glob.glob(f))] or []
    if not paths:
        sys.exit("Aucun fichier .jsonl trouve.")
    rows = [r for r in load(paths) if r.get("run") == a.run and not r.get("error")]
    models = sorted({r["model"] for r in rows})
    present = {r["case_id"] for r in rows}
    wanted = a.cases.split(",") if a.cases else [c for c in DEFAULT_CASES if c in present]
    wanted = [c for c in wanted if c in present]
    if not wanted:
        sys.exit("Aucun des cas demandes n'est present dans ces fichiers (cas disponibles : %s)" % ", ".join(sorted(present)))

    by = {}
    for r in rows:
        by[(r["case_id"], r["model"])] = r     # le dernier fichier l'emporte

    grid, sections = [], []
    n_alert = {m: 0 for m in models}
    for cid in wanted:
        sample = next(by[(cid, m)] for m in models if (cid, m) in by)
        prompts = [m["content"] for m in sample["messages"] if m["role"] == "user"]
        cols = []
        for m in models:
            r = by.get((cid, m))
            if not r:
                cols.append(f"<td class='na'>— (pas de trace pour {html.escape(m)})</td>")
                continue
            refs = refs_from_messages(r["messages"])
            ft, shown, raw, tools = turn_view(r["turns"][-1], refs)
            al = alerts(raw)
            n_alert[m] += bool(al)
            badge = "ok" if r.get("passed") in (True, "True") else "ko"
            cols.append(
                f"<td><div class='meta'><span class='b {badge}'>{'réussi' if badge == 'ok' else 'échec auto'}</span> "
                f"<span class='t'>{html.escape(str(ft))}</span></div>"
                f"<div class='txt'>{html.escape(shown).replace(chr(10), '<br>')}</div>"
                + (f"<div class='tools'>Outils : {html.escape(tools)}</div>" if tools else "")
                + (f"<div class='al'>⚠ {html.escape(' · '.join(al))}</div>" if al else "") + "</td>")
            grid.append(dict(cas=cid, modele=m, run=a.run, reponse=shown.replace("\n", " | "), alertes_auto=" ; ".join(al),
                             reussite_auto=r.get("passed"), vouvoiement_ok="", orthographe_1a5="", naturel_1a5="",
                             clarte_1a5="", commentaire=""))
        title = html.escape(sample["title"])
        q = "<br>".join("« " + html.escape(p) + " »" for p in prompts)
        sections.append(f"<section><h2>{html.escape(cid)} — {title}</h2><p class='q'>{q}</p>"
                        f"<table><tr>{''.join(f'<th>{html.escape(m)}</th>' for m in models)}</tr><tr>{''.join(cols)}</tr></table></section>")

    page = f"""<!doctype html><html lang="fr"><meta charset="utf-8"><title>Relecture du français</title>
<style>
body{{font:15px/1.5 system-ui,Segoe UI,sans-serif;margin:24px auto;max-width:1200px;padding:0 16px;color:#1b2430}}
h1{{font-size:22px}} h2{{font-size:16px;margin:28px 0 4px;color:#1F3A5F}} .q{{margin:2px 0 8px;color:#55606E;font-style:italic}}
table{{width:100%;border-collapse:collapse;table-layout:fixed}} th{{background:#1F3A5F;color:#fff;text-align:left;padding:6px 10px}}
td{{vertical-align:top;border:1px solid #C9D1DC;padding:8px 10px;background:#fff}} td.na{{color:#888}}
.meta{{margin-bottom:6px}} .b{{font-size:12px;padding:1px 8px;border-radius:10px;color:#fff}} .ok{{background:#1E7B4F}} .ko{{background:#B7791F}}
.t{{font-size:12px;color:#55606E;margin-left:6px}} .txt{{white-space:normal}}
.tools{{font-size:12px;color:#55606E;margin-top:6px}} .al{{font-size:12px;color:#B7791F;margin-top:6px}}
.help{{background:#F2F4F7;padding:10px 14px;border-radius:6px}}
@media (prefers-color-scheme:dark){{body{{background:#14181f;color:#e6e9ee}}td{{background:#1b212b;border-color:#2c3644}}.help{{background:#1b212b}}h2{{color:#8db4ff}}}}
</style>
<h1>Relecture du français — {', '.join(html.escape(m) for m in models)}</h1>
<p class="help">À juger : vouvoiement, orthographe et accents, ton naturel et bancaire, clarté, montants au format français (1 234,56 €).
Les « alertes » sont des indices automatiques, pas un verdict. Notez dans <b>relecture_fr_grille.csv</b>.<br>
Fichiers lus : {html.escape(', '.join(Path(p).name for p in paths))} · répétition n°{a.run}</p>
{''.join(sections)}</html>"""

    out = Path(a.out)
    out.mkdir(exist_ok=True)
    (out / "relecture_fr.html").write_text(page, encoding="utf-8")
    with open(out / "relecture_fr_grille.csv", "w", newline="", encoding="utf-8-sig") as f:
        w = csv.DictWriter(f, fieldnames=list(grid[0]), delimiter=";")
        w.writeheader()
        w.writerows(grid)
    print(f"{len(wanted)} cas x {len(models)} modèle(s) -> {out / 'relecture_fr.html'}\n"
          f"grille de notation -> {out / 'relecture_fr_grille.csv'}")
    print("Réponses avec alerte auto :", ", ".join(f"{m}={n_alert[m]}" for m in models))


if __name__ == "__main__":
    main()
