#!/usr/bin/env python3
"""Statischer Seitengenerator für kmu-welt.de – ohne externe Abhängigkeiten.

  python3 build.py            -> public/ mit sauberen URLs (/businessplan/)
  python3 build.py --preview  -> preview/ mit relativen Links (index.html), zum Ansehen ohne Server
"""
import json, re, sys, html, os, shutil, posixpath, datetime
from pathlib import Path

ROOT = Path(__file__).parent
PREVIEW = '--preview' in sys.argv
OUT = ROOT / ('preview' if PREVIEW else 'public')
SITE = 'https://kmu-welt.de'
BRAND = 'KMU-Welt'
TODAY = datetime.date.today().isoformat()

PROG = json.loads((ROOT/'data/programme.json').read_text(encoding='utf-8'))
LAND = json.loads((ROOT/'data/laender.json').read_text(encoding='utf-8'))
BRANCH = json.loads((ROOT/'data/branchen.json').read_text(encoding='utf-8'))

e = lambda s: html.escape(str(s), quote=True)

# ---------------------------------------------------------------- Links
ABS = False  # nur fuer 404.html: absolute Pfade, da sie unter beliebigen URLs ausgeliefert wird
def rel(target, cur):
    """target: '/a/b/' oder '/a/b/#x' ; cur: Pfad der aktuellen Seite '/x/'"""
    if target.startswith(('http', 'mailto:', 'tel:', '#')):
        return target
    frag = ''
    if '#' in target:
        target, frag = target.split('#', 1); frag = '#' + frag
    if ABS:
        return target + frag
    if not PREVIEW:
        # relative, saubere Links: funktionieren unter eigener Domain und unter Unterpfaden
        r = posixpath.relpath(target or '/', cur or '/')
        if target.endswith('/') or target == '':
            r = './' if r == '.' else r + '/'
        return r + frag
    if target.endswith('/') or target == '':
        t = (target or '/') + 'index.html'
    else:
        t = target
    r = posixpath.relpath(t, posixpath.dirname(cur + 'x'))
    return r + frag

# ---------------------------------------------------------------- Inhalte lesen
def parse(path):
    raw = path.read_text(encoding='utf-8')
    m = re.match(r'---\n(.*?)\n---\n(.*)', raw, re.S)
    meta, body = {'faq': [], 'src': []}, raw
    if m:
        body = m.group(2)
        for line in m.group(1).splitlines():
            if ':' not in line: continue
            k, val = line.split(':', 1); k, val = k.strip(), val.strip()
            if k in ('faq', 'src'):
                meta[k].append([x.strip() for x in val.split('|', 1)])
            else:
                meta[k] = val
    meta['body'] = body
    return meta

def inline(t, cur):
    t = e(t)
    t = re.sub(r'\*\*(.+?)\*\*', r'<strong>\1</strong>', t)
    t = re.sub(r'`([^`]+)`', r'<code>\1</code>', t)
    def lk(m):
        url = html.unescape(m.group(2))
        ext = ' rel="noopener"' if url.startswith('http') else ''
        return f'<a href="{e(rel(url, cur))}"{ext}>{m.group(1)}</a>'
    return re.sub(r'\[(.+?)\]\((.+?)\)', lk, t)

def md(text, cur):
    out = []
    for block in re.split(r'\n\s*\n', text.strip()):
        lines = block.strip().splitlines()
        if not lines: continue
        f = lines[0]
        if f.startswith('<'):
            out.append(block.strip()); continue
        if f.startswith('### '):
            out.append(f'<h3>{inline(f[4:], cur)}</h3>')
        elif f.startswith('## '):
            h = f[3:]; out.append(f'<h2 id="{slug(h)}">{inline(h, cur)}</h2>')
        elif f.startswith('- '):
            out.append('<ul>' + ''.join(f'<li>{inline(l[2:], cur)}</li>' for l in lines) + '</ul>')
        elif re.match(r'\d+\. ', f):
            out.append('<ol>' + ''.join(f'<li>{inline(re.sub(r"^\d+\. ", "", l), cur)}</li>' for l in lines) + '</ol>')
        elif f.startswith('|'):
            rows = [[c.strip() for c in l.strip().strip('|').split('|')] for l in lines if not re.match(r'^\|[\s:-|]+\|$', l.strip())]
            th = ''.join(f'<th>{inline(c, cur)}</th>' for c in rows[0])
            tb = ''.join('<tr>' + ''.join(f'<td>{inline(c, cur)}</td>' for c in r) + '</tr>' for r in rows[1:])
            out.append(f'<div class="tw"><table><thead><tr>{th}</tr></thead><tbody>{tb}</tbody></table></div>')
        elif f.startswith('> '):
            out.append('<blockquote><p>' + inline(' '.join(l[2:] for l in lines), cur) + '</p></blockquote>')
        else:
            # Zeile mit zwei Leerzeichen am Ende = Zeilenumbruch (z. B. Anschriften)
            parts = [inline(l.rstrip(), cur) + ('<br>' if l.endswith('  ') and i < len(lines) - 1 else ' ') for i, l in enumerate(lines)]
            out.append('<p>' + ''.join(parts).rstrip() + '</p>')
    # h2 direkt nach Absatz ohne Leerzeile? nicht vorgesehen
    return '\n'.join(out)

def slug(s):
    s = s.lower()
    for a, b in (('ä','ae'),('ö','oe'),('ü','ue'),('ß','ss')): s = s.replace(a, b)
    return re.sub(r'[^a-z0-9]+', '-', s).strip('-')

# ---------------------------------------------------------------- Seiten sammeln
pages = {}   # path -> meta
for p in sorted((ROOT/'content/seiten').glob('*.md')):
    m = parse(p); pages[m['path']] = m
mag = []
for p in sorted((ROOT/'content/magazin').glob('*.md'), reverse=True):
    m = parse(p); m['path'] = '/magazin/' + p.stem.split('_', 1)[1] + '/'; m['section'] = 'magazin'; mag.append(m); pages[m['path']] = m
mag.sort(key=lambda m: m.get('date', ''), reverse=True)

SECTIONS = [  # (pfad, menütitel)
    ('/existenzgruendung/', 'Existenzgründung'),
    ('/businessplan/', 'Businessplan'),
    ('/finanzierung/', 'Finanzierung'),
    ('/foerdermittel/', 'Fördermittel'),
    ('/unternehmertum/', 'Unternehmertum'),
    ('/nachfolge/', 'Nachfolge'),
    ('/franchise/', 'Franchise'),
    ('/magazin/', 'Magazin'),
]
def children(sec):
    kids = [m for path, m in pages.items() if m.get('section') == sec.strip('/') and path != sec and not path.startswith('/magazin/')]
    kids.sort(key=lambda m: int(m.get('order', 50)))
    return kids

# Programmatische Seiten registrieren (für Menü und Sitemap)
for b in BRANCH:
    pages[f"/businessplan/branchen/{b['slug']}/"] = {'title': f"Businessplan {b['n']}", 'section': 'businessplan-branchen', 'gen': 'branche', 'b': b}
for l in LAND:
    pages[f"/foerdermittel/{l['slug']}/"] = {'title': f"Fördermittel {l['n']}", 'section': 'foerdermittel-laender', 'gen': 'land', 'l': l}

# ---------------------------------------------------------------- Bausteine
def logo_svg():
    return ('<svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="14.5" fill="#2c1c36" stroke="#ff8fa3" stroke-width="2"/>'
            '<ellipse cx="16" cy="16" rx="6" ry="14.5" fill="none" stroke="#8f7aa8" stroke-width="1.6"/>'
            '<path d="M2.5 12h27M2.5 20h27" stroke="#8f7aa8" stroke-width="1.6"/>'
            '<path d="M9 22l5-5 3 3 7-8" fill="none" stroke="#ff8fa3" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>')

def header(cur):
    L = lambda t: e(rel(t, cur))
    items = []
    for sp, name in SECTIONS:
        if sp == '/magazin/':
            sub = [(m['path'], m['title'], m.get('date_de', '')) for m in mag[:5]]
        else:
            sub = [(k['path'], k.get('menu', k['title']), k.get('teaser', '')) for k in children(sp)]
            if sp == '/businessplan/': sub.insert(0, ('/businessplan/branchen/', 'Businessplan nach Branche', f'{len(BRANCH)} Branchen mit Vorlage'))
            if sp == '/foerdermittel/': sub.insert(0, ('/foerdermittel/bundeslaender/', 'Förderung nach Bundesland', 'Alle 16 Länder'))
        drop = ''.join(f'<a href="{L(p)}">{e(t)}' + (f'<span>{e(s)}</span>' if s else '') + '</a>' for p, t, s in sub)
        items.append(f'<li><a href="{L(sp)}">{e(name)}</a><div class="drop">{drop}<a href="{L(sp)}"><b>Alles zu {e(name)}</b></a></div></li>')
    return f'''<header class="top"><div class="bar">
<a class="logo" href="{L('/')}">{logo_svg()}{BRAND}</a>
<button id="mtog" type="button" aria-expanded="false" aria-controls="menu">Menü</button>
<ul class="menu" id="menu">{''.join(items)}</ul>
<a class="btn cta-top" href="{L('/#businessplan')}">Businessplan erstellen</a>
</div></header>'''

def footer(cur):
    L = lambda t: e(rel(t, cur))
    cols = []
    for sp, name in SECTIONS[:6]:
        ks = children(sp)[:6]
        cols.append(f'<div><h3><a href="{L(sp)}" style="padding:0;color:var(--ink)">{e(name)}</a></h3>' + ''.join(f'<a href="{L(k["path"])}">{e(k.get("menu", k["title"]))}</a>' for k in ks) + '</div>')
    return f'''<footer class="foot band"><div class="in">
<div class="cols"><div><a class="logo" href="{L('/')}">{logo_svg()}{BRAND}</a><p class="small" style="margin-top:12px">Das unabhängige Portal für Gründung, Businessplan, Fördermittel und Wachstum kleiner und mittlerer Unternehmen in Deutschland. Alle Ratgeber werden regelmäßig gegen die Primärquellen der Förderträger geprüft.</p>
<p class="small" style="margin-top:8px">E-Mail: <a href="mailto:info@kmu-welt.de" style="display:inline;padding:0;color:var(--accent)">info@kmu-welt.de</a></p>
<p class="small"><a href="{L('/ueber-uns/')}" style="display:inline;color:var(--mut)">Über uns</a> · <a href="{L('/kontakt/')}" style="display:inline;color:var(--mut)">Kontakt</a> · <a href="{L('/impressum/')}" style="display:inline;color:var(--mut)">Impressum</a> · <a href="{L('/datenschutz/')}" style="display:inline;color:var(--mut)">Datenschutz</a> · <a href="#" data-consent style="display:inline;color:var(--mut)">Cookie-Einstellungen</a></p></div>
{''.join(cols[:5])}</div></div></footer>'''

LEAD = (ROOT/'content/partials/lead.html').read_text(encoding='utf-8')

def head(title, desc, cur, extra_ld=None, canonical=None, noindex=False):
    L = lambda t: e(rel(t, cur))
    can = SITE + (canonical or cur)
    ld = [{"@context": "https://schema.org", "@type": "Organization", "name": BRAND, "url": SITE + "/", "logo": SITE + "/assets/logo.svg"}]
    if extra_ld: ld += extra_ld
    search = ''
    if PREVIEW:
        search = '<meta name="claude:search" content="Website-Vorschau von KMU-Welt: Gründerportal mit Businessplan-Generator, Fördermittel-Check, Lead-Formular und Ratgeberseiten zu Gründung, Finanzierung, Fördermitteln, Nachfolge und Franchise. Helles Design in Papierweiß und Pflaume mit Altrosa-Akzenten.">'
    return f'''<!DOCTYPE html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{e(title)}</title>
{search}
<meta name="description" content="{e(desc)}">
<link rel="canonical" href="{e(can)}">
{'<meta name="robots" content="noindex">' if noindex else ''}
<meta property="og:type" content="website"><meta property="og:locale" content="de_DE"><meta property="og:site_name" content="{BRAND}">
<meta property="og:title" content="{e(title)}"><meta property="og:description" content="{e(desc)}"><meta property="og:url" content="{e(can)}">
<meta name="theme-color" content="#faf7fb">
<link rel="icon" href="{L('/assets/logo.svg')}" type="image/svg+xml">
<link href="{L('/assets/fonts.css')}" rel="stylesheet">
<link rel="stylesheet" href="{L('/assets/site.css')}">
<script type="application/ld+json">{json.dumps(ld if len(ld) > 1 else ld[0], ensure_ascii=False)}</script>
</head>
<body>'''

def tail(cur, tools=False):
    L = lambda t: e(rel(t, cur))
    data = ''
    if tools:
        slim = [{k: p[k] for k in p} for p in PROG]
        data = f'<script>window.KMU_PROGRAMME={json.dumps(slim, ensure_ascii=False)};window.KMU_LAENDER={json.dumps([{k: l[k] for k in ("id","n","inst","url","slug")} for l in LAND], ensure_ascii=False)};</script>'
    linkfn = ''
    if not PREVIEW and not ABS:
        base = rel('/', cur)
        linkfn = f"<script>window.KMU_LINK=function(p){{return '{base}'+p.replace(/^\\//,'')}}</script>"
    if PREVIEW:
        linkfn = f"<script>window.KMU_LINK=function(p){{return '{rel('/', cur)[:-10]}'+p.replace(/^\\//,'')+'index.html'}}</script>"
    return f'''{LEAD.replace('href="/datenschutz/"', 'href="' + L('/datenschutz/') + '"')}
<div id="toast" role="status"></div>
{data}{linkfn}
<script src="{L('/assets/config.js')}"></script>
<script src="{L('/assets/consent.js')}"></script>
<script src="{L('/assets/app.js')}"></script>
</body></html>'''

def crumbs(trail, cur):
    L = lambda t: e(rel(t, cur))
    html_ = '<nav class="crumbs" aria-label="Brotkrumen"><a href="' + L('/') + '">Start</a>' + ''.join(f' / <a href="{L(p)}">{e(t)}</a>' for p, t in trail[:-1]) + f' / <span>{e(trail[-1][1])}</span></nav>'
    ld = {"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement":
          [{"@type": "ListItem", "position": i + 1, "name": t, "item": SITE + p} for i, (p, t) in enumerate([('/', 'Start')] + trail)]}
    return html_, ld

def side(cur, sec):
    L = lambda t: e(rel(t, cur))
    ks = children(sec) if sec else []
    lst = ''.join(f'<li><a href="{L(k["path"])}">{e(k.get("menu", k["title"]))}</a></li>' for k in ks if k['path'] != cur)
    box = f'<div class="panel"><h3>Weitere Themen</h3><ul>{lst}</ul></div>' if lst else ''
    return f'''<aside class="side">
<div class="panel"><h3>Businessplan in 10 Minuten</h3><p class="small">Mit Finanzplan über 36 Monate und passenden Förderprogrammen. Kostenlos als PDF.</p><a class="btn" href="{L('/#businessplan')}">Jetzt erstellen</a></div>
<div class="panel"><h3>Welche Förderung passt?</h3><p class="small">Vier Fragen, sofort ein Ergebnis für dein Bundesland.</p><a class="btn g" href="{L('/foerdermittel/check/')}">Fördermittel-Check</a></div>
{box}</aside>'''

def faq_html(faq, cur):
    if not faq: return '', None
    h = '<h2 id="haeufige-fragen">Häufige Fragen</h2>' + ''.join(f'<details class="faq"><summary>{e(q)}</summary><p>{inline(a, cur)}</p></details>' for q, a in faq)
    ld = {"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": re.sub(r'\[(.+?)\]\(.+?\)', r'\1', a)}} for q, a in faq]}
    return h, ld

def src_html(src, cur):
    if not src: return ''
    return '<h2 id="quellen">Quellen</h2><ul class="src">' + ''.join(f'<li><a href="{e(u)}" rel="noopener">{e(t)}</a></li>' for t, u in src) + '</ul>'

def write(path, content):
    f = OUT / path.strip('/') / 'index.html' if path != '/' else OUT / 'index.html'
    f.parent.mkdir(parents=True, exist_ok=True)
    f.write_text(content, encoding='utf-8')

def date_de(iso):
    try: return datetime.date.fromisoformat(iso).strftime('%d.%m.%Y')
    except Exception: return iso

# ---------------------------------------------------------------- Seitentypen
def article(m):
    cur = m['path']; sec = m.get('section', '')
    trail = []
    if sec and sec != 'root':
        sp = '/' + sec + '/'
        if sp != cur and sp in pages: trail.append((sp, pages[sp].get('menu', pages[sp]['title'])))
    trail.append((cur, m.get('menu', m['title'])))
    cr, crld = crumbs(trail, cur)
    fq, fqld = faq_html(m['faq'], cur)
    upd = m.get('updated', TODAY)
    art = {"@context": "https://schema.org", "@type": "Article", "headline": m.get('h1', m['title']), "description": m.get('description', ''),
           "dateModified": upd, "datePublished": m.get('date', upd), "author": {"@type": "Organization", "name": BRAND + " Redaktion"}, "publisher": {"@type": "Organization", "name": BRAND}, "inLanguage": "de-DE", "mainEntityOfPage": SITE + cur}
    lds = [crld, art] + ([fqld] if fqld else [])
    body = md(m['body'], cur)
    kids = ''
    if sec and cur == '/' + sec + '/':
        ks = children(cur)
        if cur == '/businessplan/': ks = [{'path': '/businessplan/branchen/', 'title': 'Businessplan nach Branche', 'teaser': f'{len(BRANCH)} Branchen mit Genehmigungen, Kennzahlen und Vorlage'}] + ks
        if cur == '/foerdermittel/': ks = [{'path': '/foerdermittel/bundeslaender/', 'title': 'Fördermittel nach Bundesland', 'teaser': 'Landesförderbank und Bürgschaftsbank in allen 16 Ländern'}] + ks
        kids = '<h2 id="alle-themen">Alle Themen in diesem Bereich</h2><div class="news">' + ''.join(f'<a class="card" href="{e(rel(k["path"], cur))}"><h3>{e(k.get("menu", k["title"]))}</h3><p>{e(k.get("teaser", k.get("description", "")))}</p></a>' for k in ks) + '</div>'
    cta = f'''<div class="magnet" style="margin-top:32px"><div><h3>Dein Businessplan als PDF – kostenlos</h3><p>Eckdaten eintragen, Finanzplan und Förderübersicht entstehen automatisch.</p></div><a class="btn big" href="{e(rel('/#businessplan', cur))}">Businessplan erstellen</a></div>'''
    page = f'''{head(m['title'] + ' | ' + BRAND, m.get('description', ''), cur, lds)}
{header(cur)}
<main class="band"><div class="in">
{cr}
<div class="page"><article class="prose">
<h1>{e(m.get('h1', m['title']))}</h1>
<div class="meta"><span><b>Geprüft</b> am {date_de(upd)}</span><span>{e(BRAND)} Redaktion</span>{'<span>Lesezeit ' + str(max(2, len(m['body'].split()) // 200)) + ' Min.</span>'}</div>
{body}
{kids}
{cta}
{fq}
{src_html(m['src'], cur)}
</article>
{side(cur, sec if cur != '/' + sec + '/' else '')}
</div></div></main>
{footer(cur)}
{tail(cur)}'''
    write(cur, page)

def branch_page(b):
    cur = f"/businessplan/branchen/{b['slug']}/"
    cr, crld = crumbs([('/businessplan/', 'Businessplan'), ('/businessplan/branchen/', 'Branchen'), (cur, b['n'])], cur)
    pre = json.dumps({'name': 'Mein ' + b['n'].split(' ')[0], 'idee': b['kurz'], **{k: str(v) for k, v in b['p'].items()}}, ensure_ascii=False)
    li = lambda xs: '<ul>' + ''.join(f'<li>{e(x)}</li>' for x in xs) + '</ul>'
    p = b['p']
    faq = [[f"Wie viel Kapital brauche ich für die Gründung ({b['n']})?", f"Das hängt vor allem von Standort, Größe und Ausstattung ab. Unser Beispielmodell rechnet mit {p['inv']:,} € Investitionen plus Anlaufverlusten und einer Liquiditätsreserve von drei Monaten. Trag deine eigenen Werte im Businessplan-Generator ein, um deinen tatsächlichen Kapitalbedarf zu sehen.".replace(',', '.')],
           [f"Welche Förderung gibt es für {b['n']}?", "Für Gründungen und Übernahmen kommen vor allem das KfW-StartGeld (bis 200.000 €), Programme der Landesförderbank, Bürgschaften und – bei Arbeitslosigkeit – Gründungszuschuss oder Einstiegsgeld in Frage. Der Fördermittel-Check zeigt die passenden Programme für dein Bundesland."]]
    fq, fqld = faq_html(faq, cur)
    others = ''.join(f'<li><a href="{e(rel("/businessplan/branchen/" + x["slug"] + "/", cur))}">{e(x["n"])}</a></li>' for x in BRANCH if x['slug'] != b['slug'])
    art = {"@context": "https://schema.org", "@type": "Article", "headline": f"Businessplan {b['n']}", "dateModified": TODAY, "author": {"@type": "Organization", "name": BRAND + " Redaktion"}, "inLanguage": "de-DE"}
    page = f'''{head(f"Businessplan {b['n']}: Vorlage, Genehmigungen, Finanzplan | {BRAND}", f"Businessplan für {b['n']}: Genehmigungen, typische Kosten, Kennzahlen und Risiken. Mit kostenloser Vorlage und Finanzplan über 36 Monate.", cur, [crld, art, fqld])}
{header(cur)}
<main class="band"><div class="in">{cr}
<div class="page"><article class="prose">
<h1>Businessplan {e(b['n'])}</h1>
<div class="meta"><span><b>Geprüft</b> am {date_de(TODAY)}</span><span>{BRAND} Redaktion</span></div>
<p class="lead">{e(b['kurz'])} Hier findest du, was Banken, Förderinstitute und die Agentur für Arbeit in einem Businessplan für diese Branche sehen wollen – und eine Vorlage, die du direkt mit deinen Zahlen füllst.</p>
<div class="magnet"><div><h3>Vorlage mit Branchenwerten öffnen</h3><p>Der Generator startet mit typischen Beispielwerten für diese Branche. Du passt sie an und erhältst Kapitalbedarf, Break-even und den fertigen Entwurf als PDF.</p></div><button class="btn big" type="button" data-preset='{e(pre)}' data-href="{e(rel('/#businessplan', cur))}">Vorlage öffnen</button></div>
<h2 id="genehmigungen">Genehmigungen und Voraussetzungen</h2>
<p>Diese Punkte gehören in das Kapitel „Organisation und Recht“. Fehlt eine Genehmigung, kann das die ganze Finanzierung blockieren.</p>
{li(b['gen'])}
<h2 id="kosten">Typische Investitions- und Kostenblöcke</h2>
<p>Für den Kapitalbedarfsplan solltest du zu jedem Block mindestens ein Angebot einholen und als Anlage beifügen.</p>
{li(b['kost'])}
<h2 id="kennzahlen">Kennzahlen, auf die Banken achten</h2>
{li(b['kz'])}
<h2 id="risiken">Die häufigsten Risiken – und wie du sie im Plan adressierst</h2>
<p>Ein guter Businessplan verschweigt Risiken nicht, sondern zeigt für jedes eine Gegenmaßnahme.</p>
{li(b['ris'])}
<h2 id="finanzierung">Finanzierung und Förderung</h2>
<p>Typischer Finanzierungsmix: Eigenkapital, ein Förderkredit wie das <a href="{e(rel('/finanzierung/kfw-startgeld/', cur))}">KfW-StartGeld</a> über die Hausbank, bei fehlenden Sicherheiten eine <a href="{e(rel('/finanzierung/buergschaft/', cur))}">Bürgschaft</a> und – wenn du aus der Arbeitslosigkeit gründest – der <a href="{e(rel('/existenzgruendung/gruendungszuschuss/', cur))}">Gründungszuschuss</a> oder das <a href="{e(rel('/existenzgruendung/einstiegsgeld/', cur))}">Einstiegsgeld</a>. Welche Landesprogramme dazukommen, zeigt der <a href="{e(rel('/foerdermittel/check/', cur))}">Fördermittel-Check</a>.</p>
<p class="small">Beispielwerte der Vorlage: {p['inv']:,} € Investitionen, {p['fix']:,} € Fixkosten im Monat, {p['vk']} % Material- bzw. Wareneinsatz. Sie dienen nur als Startpunkt und ersetzen keine eigene Kalkulation.</p>
{fq}
<h2 id="weitere-branchen">Businesspläne für weitere Branchen</h2><ul>{others}</ul>
</article>{side(cur, 'businessplan')}</div></div></main>
{footer(cur)}{tail(cur)}'''.replace(f"{p['inv']:,}", f"{p['inv']:,}".replace(',', '.')).replace(f"{p['fix']:,}", f"{p['fix']:,}".replace(',', '.'))
    write(cur, page)

def branch_index():
    cur = '/businessplan/branchen/'
    cr, crld = crumbs([('/businessplan/', 'Businessplan'), (cur, 'Branchen')], cur)
    cards = ''.join(f'<a class="card" href="{e(rel("/businessplan/branchen/" + b["slug"] + "/", cur))}"><h3>{e(b["n"])}</h3><p>{e(b["kurz"])}</p></a>' for b in BRANCH)
    page = f'''{head(f"Businessplan nach Branche: Vorlagen und Muster | {BRAND}", "Businessplan-Vorlagen für über 20 Branchen: Gastronomie, Handwerk, Einzelhandel, Pflege, IT und mehr – mit Genehmigungen, Kennzahlen und Finanzplan.", cur, [crld])}
{header(cur)}<main class="band"><div class="in">{cr}
<h1>Businessplan-Vorlagen nach Branche</h1>
<p class="lead">Jede Branche hat eigene Genehmigungen, Kostenblöcke und Kennzahlen. Wähle deine Branche: Du bekommst die Checkliste für den Plan und startest den Generator mit passenden Beispielwerten.</p>
<div class="news">{cards}</div></div></main>{footer(cur)}{tail(cur)}'''
    write(cur, page)

def land_page(l):
    cur = f"/foerdermittel/{l['slug']}/"
    cr, crld = crumbs([('/foerdermittel/', 'Fördermittel'), ('/foerdermittel/bundeslaender/', 'Bundesländer'), (cur, l['n'])], cur)
    bund = [p for p in PROG if p['id'] in ('067', 'bob', 'gz', 'eg', 'avgs', 'bafa', 'quali', '7g')]
    rows = ''.join(f'<tr><td><a href="{e(rel(p["p"], cur))}">{e(p["n"])}</a></td><td>{e(p["a"])}</td><td>{e(p["t"])}</td></tr>' for p in bund)
    faq = [[f"Welche Förderbank ist in {l['n']} zuständig?", f"Das Landesförderinstitut in {l['n']} ist die {l['inst']}. Die meisten Förderkredite werden über die Hausbank beantragt; Zuschussprogramme direkt beim Institut."],
           [f"Gibt es in {l['n']} Bürgschaften für Gründer?", f"Ja. Die {l['bb']} verbürgt Kredite, wenn Sicherheiten fehlen – auch vor dem Bankgespräch über das Modell „Bürgschaft ohne Bank“."]]
    fq, fqld = faq_html(faq, cur)
    others = ''.join(f'<li><a href="{e(rel("/foerdermittel/" + x["slug"] + "/", cur))}">{e(x["n"])}</a></li>' for x in LAND if x['id'] != l['id'])
    page = f'''{head(f"Fördermittel {l['n']} 2027: Zuschüsse, Kredite, Bürgschaften | {BRAND}", f"Förderung für Gründer und KMU in {l['n']}: {l['inst']}, {l['bb']}, Bundesprogramme und wie du sie kombinierst. Geprüft {date_de(TODAY)}.", cur, [crld, fqld])}
{header(cur)}<main class="band"><div class="in">{cr}
<div class="page"><article class="prose">
<h1>Fördermittel in {e(l['n'])}</h1>
<div class="meta"><span><b>Geprüft</b> am {date_de(TODAY)}</span><span>{BRAND} Redaktion</span></div>
<p class="lead">{e(l['text'])}</p>
<h2 id="landesfoerderung">Die Förderung des Landes</h2>
<p>Landesförderinstitut: <a href="{e(l['url'])}" rel="noopener">{e(l['inst'])}</a> (Sitz der Landesregierung: {e(l['hs'])}). Typische Programmfamilien sind Mikrodarlehen für kleine Gründungen, Gründungs- und Wachstumskredite, Zuschüsse für Beratung, Digitalisierung und Innovation sowie Beteiligungskapital. Viele Landeskredite werden – wie die KfW-Programme – über die Hausbank beantragt.</p>
<p>Bürgschaften: Die <strong>{e(l['bb'])}</strong> übernimmt Ausfallbürgschaften für Kredite von Gründern und Mittelständlern, wenn Sicherheiten fehlen. Über alle Bürgschaftsbanken informiert der <a href="https://www.vdb-info.de" rel="noopener">Verband Deutscher Bürgschaftsbanken</a>.</p>
<h2 id="bund">Bundesprogramme, die in {e(l['n'])} gelten</h2>
<div class="tw"><table><thead><tr><th>Programm</th><th>Art</th><th>Träger</th></tr></thead><tbody>{rows}</tbody></table></div>
<h2 id="reihenfolge">In dieser Reihenfolge vorgehen</h2>
<ol><li>Vorhaben und Kapitalbedarf im <a href="{e(rel('/#businessplan', cur))}">Businessplan</a> festhalten.</li><li>Zuschüsse der Agentur für Arbeit oder des Jobcenters vor dem Start beantragen.</li><li>Mit dem Plan zur Hausbank; Förderkredit von KfW oder {e(l['inst'])} beantragen lassen.</li><li>Fehlen Sicherheiten: Bürgschaft der {e(l['bb'])} einbeziehen.</li><li>Erst nach der Zusage Verträge unterschreiben.</li></ol>
<div class="magnet"><div><h3>Welche Programme passen zu dir?</h3><p>Der Fördermittel-Check filtert nach Situation, Vorhaben und Kapitalbedarf.</p></div><a class="btn big" href="{e(rel('/foerdermittel/check/', cur))}">Check starten</a></div>
{fq}
<h2 id="weitere-laender">Fördermittel in anderen Bundesländern</h2><ul>{others}</ul>
</article>{side(cur, 'foerdermittel')}</div></div></main>{footer(cur)}{tail(cur)}'''
    write(cur, page)

def land_index():
    cur = '/foerdermittel/bundeslaender/'
    cr, crld = crumbs([('/foerdermittel/', 'Fördermittel'), (cur, 'Bundesländer')], cur)
    rows = ''.join(f'<tr><td><a href="{e(rel("/foerdermittel/" + l["slug"] + "/", cur))}">{e(l["n"])}</a></td><td>{e(l["inst"])}</td><td>{e(l["bb"])}</td></tr>' for l in LAND)
    page = f'''{head(f"Fördermittel nach Bundesland: alle Förderbanken | {BRAND}", "Landesförderbanken und Bürgschaftsbanken aller 16 Bundesländer im Überblick – mit den Bundesprogrammen, die zusätzlich gelten.", cur, [crld])}
{header(cur)}<main class="band"><div class="in">{cr}<div class="prose">
<h1>Fördermittel nach Bundesland</h1>
<p class="lead">Neben den Bundesprogrammen hat jedes Land eine eigene Förderbank und eine Bürgschaftsbank. Wähle dein Bundesland für die Details.</p>
<div class="tw"><table><thead><tr><th>Bundesland</th><th>Landesförderinstitut</th><th>Bürgschaftsbank</th></tr></thead><tbody>{rows}</tbody></table></div></div></div></main>{footer(cur)}{tail(cur)}'''
    write(cur, page)

def magazin_index():
    cur = '/magazin/'
    cr, crld = crumbs([(cur, 'Magazin')], cur)
    cards = ''.join(f'<a class="card" href="{e(rel(m["path"], cur))}"><span class="d">{date_de(m.get("date", ""))}</span><h3>{e(m["title"])}</h3><p>{e(m.get("description", ""))}</p></a>' for m in mag)
    page = f'''{head(f"Magazin: Neuigkeiten für Gründer und KMU | {BRAND}", "Aktuelle Änderungen zu Förderung, Steuern und Recht für Gründer und kleine Unternehmen – verständlich erklärt und mit Quellen.", cur, [crld])}
{header(cur)}<main class="band"><div class="in">{cr}<h1>Magazin</h1><p class="lead">Was sich für Gründer und kleine Unternehmen ändert – geprüft gegen die Primärquellen.</p><div class="news">{cards}</div></div></main>{footer(cur)}{tail(cur)}'''
    write(cur, page)

def tool_page(m):
    """Seite mit eingebettetem Werkzeug (Fördermittel-Check)."""
    cur = m['path']
    cr, crld = crumbs([('/foerdermittel/', 'Fördermittel'), (cur, m.get('menu', m['title']))], cur)
    tool = render_tpl((ROOT/'content/partials/foerdercheck.html').read_text(encoding='utf-8'), cur)
    fq, fqld = faq_html(m['faq'], cur)
    page = f'''{head(m['title'] + ' | ' + BRAND, m.get('description', ''), cur, [crld] + ([fqld] if fqld else []))}
{header(cur)}<main class="band"><div class="in">{cr}
<div class="split"><div class="prose"><h1>{e(m.get('h1', m['title']))}</h1>{md(m['body'], cur)}</div>{tool}</div>
<div class="prose" style="max-width:820px">{fq}{src_html(m['src'], cur)}</div>
</div></main>{footer(cur)}{tail(cur, tools=True)}'''
    write(cur, page)

def render_tpl(t, cur):
    t = re.sub(r'\{\{link:(.+?)\}\}', lambda m_: e(rel(m_.group(1), cur)), t)
    t = t.replace('{{n_programme}}', str(len(PROG))).replace('{{n_branchen}}', str(len(BRANCH)))
    return t

def home():
    cur = '/'
    t = (ROOT/'content/start.html').read_text(encoding='utf-8')
    t = t.replace('{{foerdercheck}}', (ROOT/'content/partials/foerdercheck.html').read_text(encoding='utf-8'))
    # Themenwelten
    topics = ''
    for sp, name in SECTIONS[:7]:
        ks = children(sp)[:4]
        topics += f'<div class="topic"><h3><a href="{{{{link:{sp}}}}}">{e(name)}</a></h3><ul>' + ''.join(f'<li><a href="{{{{link:{k["path"]}}}}}">{e(k.get("menu", k["title"]))}<span>{e(k.get("teaser", ""))}</span></a></li>' for k in ks) + '</ul></div>'
    topics += f'<div class="topic"><h3><a href="{{{{link:/businessplan/branchen/}}}}">Businesspläne nach Branche</a></h3><ul>' + ''.join(f'<li><a href="{{{{link:/businessplan/branchen/{b["slug"]}/}}}}">{e(b["n"])}</a></li>' for b in BRANCH[:5]) + '</ul></div>'
    topics += f'<div class="topic"><h3><a href="{{{{link:/foerdermittel/bundeslaender/}}}}">Förderung nach Bundesland</a></h3><ul>' + ''.join(f'<li><a href="{{{{link:/foerdermittel/{l["slug"]}/}}}}">{e(l["n"])}</a></li>' for l in LAND[:5]) + '</ul></div>'
    t = t.replace('{{themen}}', topics)
    news = ''.join(f'<a class="card" href="{{{{link:{m["path"]}}}}}"><span class="d">{date_de(m.get("date", ""))}</span><h3>{e(m["title"])}</h3><p>{e(m.get("description", ""))}</p></a>' for m in mag[:3])
    t = t.replace('{{news}}', news)
    faq = parse(ROOT/'content/start-faq.md')['faq']
    fq, fqld = faq_html(faq, cur)
    t = t.replace('{{faq}}', fq)
    t = render_tpl(t, cur)
    web = {"@context": "https://schema.org", "@type": "WebSite", "name": BRAND, "url": SITE + "/", "inLanguage": "de-DE"}
    tool = {"@context": "https://schema.org", "@type": "WebApplication", "name": "Businessplan-Generator", "applicationCategory": "BusinessApplication", "operatingSystem": "Web", "offers": {"@type": "Offer", "price": "0", "priceCurrency": "EUR"}}
    page = f'''{head('Businessplan und Fördermittel für Gründer und KMU | ' + BRAND, 'Businessplan kostenlos erstellen – mit Finanzplan über 36 Monate und Fördermittel-Check für alle 16 Bundesländer. Aktuell geprüfte Ratgeber zu Gründung, Finanzierung, Nachfolge und Wachstum.', cur, [web, tool, fqld])}
{header(cur)}
{t}
{footer(cur)}
{tail(cur, tools=True)}'''
    write(cur, page)

# ---------------------------------------------------------------- Bauen
if OUT.exists(): shutil.rmtree(OUT)
OUT.mkdir()
shutil.copytree(ROOT/'assets', OUT/'assets')
for m in mag: m['date_de'] = date_de(m.get('date', ''))
home()
for path, m in list(pages.items()):
    if m.get('gen'): continue
    (tool_page if m.get('layout') == 'tool' else article)(m)
for b in BRANCH: branch_page(b)
for l in LAND: land_page(l)
branch_index(); land_index(); magazin_index()

urls = ['/'] + sorted(set(list(pages) + ['/businessplan/branchen/', '/foerdermittel/bundeslaender/', '/magazin/']))
urls = [u for u in urls if not pages.get(u, {}).get('noindex')]
(OUT/'sitemap.xml').write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + ''.join(f'<url><loc>{SITE}{u}</loc><lastmod>{pages.get(u, {}).get("updated", TODAY)}</lastmod></url>\n' for u in urls) + '</urlset>\n', encoding='utf-8')
(OUT/'robots.txt').write_text(f'User-agent: *\nAllow: /\n\nSitemap: {SITE}/sitemap.xml\n', encoding='utf-8')
llms = [f'# {BRAND}', '', '> Unabhängiges Portal für Gründer und kleine und mittlere Unternehmen in Deutschland: Businessplan-Generator mit 36-Monats-Finanzplan, Fördermittel-Check und geprüfte Ratgeber zu Gründung, Finanzierung, Fördermitteln, Nachfolge, Franchise und Unternehmensführung.', '']
for sp, name in SECTIONS:
    llms.append(f'## {name}')
    for k in ([pages[sp]] if sp in pages else []) + (children(sp) if sp != '/magazin/' else mag):
        llms.append(f"- [{k.get('h1', k['title'])}]({SITE}{k['path']}): {k.get('description', '')}")
    llms.append('')
llms.append('## Programmatische Seiten'); llms.append(f'- [Businessplan nach Branche]({SITE}/businessplan/branchen/): {len(BRANCH)} Branchen'); llms.append(f'- [Fördermittel nach Bundesland]({SITE}/foerdermittel/bundeslaender/): alle 16 Länder')
(OUT/'llms.txt').write_text('\n'.join(llms) + '\n', encoding='utf-8')
if not PREVIEW: ABS = True
(OUT/'404.html').write_text(head('Seite nicht gefunden | ' + BRAND, 'Diese Seite gibt es nicht.', '/404/', noindex=True) + header('/404/') + f'<main class="band"><div class="in"><h1>Diese Seite gibt es nicht (mehr)</h1><p class="lead">Vielleicht hilft dir einer dieser Einstiege weiter.</p><p><a class="btn" href="/">Zur Startseite</a> <a class="btn g" href="/foerdermittel/check/">Fördermittel-Check</a></p></div></main>' + footer('/404/') + tail('/404/'), encoding='utf-8')
if not PREVIEW: (OUT/'CNAME').write_text('kmu-welt.de\n', encoding='utf-8')
n = len(list(OUT.rglob('index.html')))
print(f'{n} Seiten nach {OUT.relative_to(ROOT)}/ geschrieben')
