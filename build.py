#!/usr/bin/env python3
"""Turn the Design-canvas boards (src/*.dc.html) into a plain static site (dist/)."""
import os, re, json, shutil, copy, sys
from bs4 import BeautifulSoup, NavigableString
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))  # repo root
SRC, RAW, DIST, STATIC = (os.path.join(HERE, d) for d in ('src', 'assets_raw', 'dist', 'static'))

SLUG = {
    'Main': 'index', 'History': 'our-history', 'Officers': 'executive-board', 'Connected': 'connected',
    'Events': 'events', 'Gallery': 'photo-gallery', 'Directory': 'business-directory',
    'BiggerBetterBusiness': 'bigger-and-better-business', 'Education': 'education',
    'Scholarship': 'scholarship', 'ScholarshipApply': 'scholarship-apply', 'SocialAction': 'social-action',
    'SigmaBetaClub': 'sigma-beta-club', 'Donate': 'donate', 'Contact': 'contact', 'Social': 'socialblu',
    'Members': 'member-login', 'MembersDashboard': 'app-home', 'MembersCommittees': 'app-committee',
    'MembersCommitteesBrowse': 'app-committees', 'MembersDirectory': 'app-directory',
    'MembersDocuments': 'app-documents', 'MembersCalendar': 'app-calendar', 'MembersDues': 'app-dues',
    'MembersDuesPay': 'app-pay-dues', 'MembersProfile': 'app-profile', 'MembersLimited': 'app-limited',
    'MembersAdminRoster': 'app-admin-roster', 'MembersBrother': 'app-brother', 'MembersHomeMobile': 'app-home', 'MembersCommitteeMobile': 'app-committee',
}
PUBLIC = ['Main', 'History', 'Officers', 'Connected', 'Events', 'Gallery', 'Directory', 'BiggerBetterBusiness',
          'Education', 'Scholarship', 'ScholarshipApply', 'SocialAction', 'SigmaBetaClub', 'Donate', 'Contact', 'Social']
APP = ['MembersDashboard', 'MembersCommittees', 'MembersCommitteesBrowse', 'MembersDirectory', 'MembersDocuments',
       'MembersCalendar', 'MembersDues', 'MembersDuesPay', 'MembersProfile', 'MembersLimited', 'MembersAdminRoster']
MOBILE = {'MembersDashboard': 'MembersHomeMobile', 'MembersCommittees': 'MembersCommitteeMobile'}
MENUS = {
    'About': [('History', 'Our History'), ('Officers', 'Executive Board'), ('Connected', 'Connected')],
    'Programs': [('BiggerBetterBusiness', 'Bigger and Better Business'), ('Directory', 'Business Directory'),
                 ('Education', 'Education'), ('Scholarship', 'Scholarship'), ('SocialAction', 'Social Action'),
                 ('SigmaBetaClub', 'Sigma Beta Club')],
}
TABS = {'Home': 'MembersDashboard', 'Committees': 'MembersCommitteesBrowse', 'Directory': 'MembersDirectory',
        'Calendar': 'MembersCalendar', 'Dues': 'MembersDues'}
TAB_FOR = {'MembersDashboard': 'Home', 'MembersCommittees': 'Committees', 'MembersCommitteesBrowse': 'Committees',
           'MembersDirectory': 'Directory', 'MembersCalendar': 'Calendar', 'MembersDues': 'Dues', 'MembersDuesPay': 'Dues'}
DESC = 'Rho Kappa Sigma Alumni Chapter of Phi Beta Sigma Fraternity, Inc., serving Loudoun County, Virginia through Brotherhood, Scholarship and Service.'

# ------------------------------------------------------------------ assets
ASSET = {}
THUMB = set()
def assets():
    out = os.path.join(DIST, 'assets'); os.makedirs(out, exist_ok=True)
    for f in sorted(os.listdir(RAW)):
        bid, ext = os.path.splitext(f)
        im = Image.open(os.path.join(RAW, f))
        if im.mode in ('RGBA', 'LA', 'P') and ext.lower() == '.png' and im.size[0] <= 700:
            shutil.copy(os.path.join(RAW, f), os.path.join(out, bid + '.png')); ASSET[bid] = 'assets/%s.png' % bid; continue
        im = im.convert('RGB')
        if max(im.size) > 1600: im.thumbnail((1600, 1600), Image.LANCZOS)
        im.save(os.path.join(out, bid + '.jpg'), 'JPEG', quality=82, optimize=True, progressive=True)
        ASSET[bid] = 'assets/%s.jpg' % bid
        if max(im.size) > 900:
            t = im.copy(); t.thumbnail((800, 800), Image.LANCZOS)
            t.save(os.path.join(out, bid + '-t.jpg'), 'JPEG', quality=78, optimize=True, progressive=True)
            THUMB.add(bid)

def fix_urls(html):
    html = re.sub(r'/_blob/([0-9a-f]{32})', lambda m: ASSET[m.group(1)], html)
    def link(m):
        name, rest = m.group(1), m.group(2) or ''
        if name not in SLUG: MISSING.add(name); return 'href="index.html"'
        return 'href="%s.html%s"' % (SLUG[name], rest)
    return re.sub(r'href="([A-Za-z]+)\.dc\.html(#[^"]*)?"', link, html)
MISSING = set()

# ------------------------------------------------------------------ helpers
def sty(el):
    d = {}
    for part in (el.get('style') or '').split(';'):
        if ':' in part:
            k, v = part.split(':', 1); d[k.strip().lower()] = v.strip()
    return d
def px(v):
    m = re.match(r'^(-?\d+(?:\.\d+)?)px$', (v or '').strip()); return float(m.group(1)) if m else None
def add(el, *cls):
    cur = el.get('class') or []
    for c in cls:
        if c not in cur: cur.append(c)
    el['class'] = cur
def tracks(v):
    v = re.sub(r'repeat\(\s*(\d+)\s*,', lambda m: 'R%s(' % m.group(1), v)
    n, depth, tok = 0, 0, ''
    toks = []
    for ch in v + ' ':
        if ch == '(': depth += 1
        if ch == ')': depth -= 1
        if ch == ' ' and depth == 0:
            if tok: toks.append(tok)
            tok = ''
        else: tok += ch
    for t in toks:
        m = re.match(r'R(\d+)\(', t); n += int(m.group(1)) if m else 1
    return n
def text_len(el): return len(' '.join(el.get_text(' ', strip=True).split()))

def tag_responsive(root, is_app=False):
    for el in root.find_all(True):
        if not el.get('style'): continue
        if el.find_parent(attrs={'aria-label': 'Chapter announcements'}): continue
        s = sty(el)
        g = s.get('grid-template-columns')
        if g and '{{' not in g:
            n = tracks(g)
            if n in (2, 3, 4): add(el, 'gc%d' % n)
            elif n in (5, 6): add(el, 'gc5')
            if n >= 3:
                kids = el.find_all(True, recursive=False)
                if kids and all(text_len(k) < 70 and not k.find('img') for k in kids): add(el, 'gstat')
        if s.get('grid-column'): add(el, 'gspan')
        if is_app and s.get('display') == 'flex':
            kids = el.find_all(True, recursive=False)
            if len(kids) >= 2 and all('999px' in (k.get('style') or '') for k in kids) and not el.find(['h1','h2','h3']): add(el, 'chiprow')
            side = [k for k in kids if k.name == 'aside']
            if el.name != 'div' or not side: pass
            else:
                add(el, 'app-split'); [add(k, 'app-side') for k in side]
        if s.get('column-count') == '4': add(el, 'cc4')
        pad = s.get('padding')
        if pad:
            p = [px(x) for x in pad.split()]
            if all(x is not None for x in p) and p:
                top = p[0]; right = p[1] if len(p) > 1 else p[0]; bottom = p[2] if len(p) > 2 else top
                if right >= 40: add(el, 'px')
                elif right >= 28: add(el, 'pxs')
                if top >= 60 and bottom >= 48: add(el, 'py')
        fs = px(s.get('font-size'))
        if fs:
            if fs >= 40: add(el, 'fz-xl')
            elif fs >= 30: add(el, 'fz-l')
            elif fs >= 26: add(el, 'fz-m')
        gap = (s.get('gap') or '').split()
        if gap and (px(gap[-1]) or 0) >= 40: add(el, 'gap-l')
        w = px(s.get('width'))
        fb = re.match(r'0 0 (\d+)px', s.get('flex', ''))
        if (w and w >= 280) or (fb and int(fb.group(1)) >= 240): add(el, 'wfix')
        if s.get('display') == 'flex' and 'column' not in s.get('flex-direction', '') and el.name not in ('header', 'nav', 'a', 'button', 'span'):
            kids = el.find_all(True, recursive=False)
            heavy = [k for k in kids if text_len(k) > 80 or 'wfix' in (k.get('class') or []) or px(sty(k).get('width') or '') and px(sty(k).get('width')) >= 280]
            if len(heavy) >= 2 and 'wrap' not in s.get('flex-wrap', ''): add(el, 'fstack')
            if 'space-between' in s.get('justify-content', ''): add(el, 'fwrap')
            if len(kids) >= 4 and all(text_len(k) < 26 for k in kids): add(el, 'fwrap')
        if 'border-left' in s and 'padding-left' in s and el.parent and 'gstat' in (el.parent.get('class') or []): add(el, 'statcol')
        if s.get('background-image', '').startswith('radial-gradient') and s.get('position') == 'absolute': add(el, 'dotgrid')
        bg = s.get('background', '')
        if el.name in ('section', 'footer', 'nav', 'div') and bg.lower().startswith('#164f90'): add(el, 'on-blue')
        # cards that lift on hover
        br = px((s.get('border-radius') or '').split()[0]) if s.get('border-radius') else None
        if el.name in ('a', 'article') and br and br >= 10 and ('border' in s or 'box-shadow' in s) and text_len(el) > 20: add(el, 'card')

def tag_counts(root):
    for el in root.find_all(['span', 'div', 'strong', 'p']):
        if el.find(True): continue
        t = el.get_text(strip=True)
        if not re.match(r'^\$?[1-9][\d,]*(\.\d+)?[K%+]?$', t): continue
        fs = px(sty(el).get('font-size'))
        if not fs or fs < 30: continue
        if re.match(r'^(19|20)\d\d$', t): continue
        el['data-count'] = t

# ------------------------------------------------------------------ shared pieces
def load(name):
    soup = BeautifulSoup(open(os.path.join(SRC, name + '.dc.html'), encoding='utf-8').read(), 'html.parser')
    xdc = soup.find('x-dc')
    helmet = xdc.find('helmet'); css = helmet.find('style').get_text() if helmet else ''
    root = [c for c in xdc.find_all(True, recursive=False) if c.name != 'helmet'][0]
    title = soup.find('title').get_text(strip=True) if soup.find('title') else 'Rho Kappa Sigma Alumni Chapter'
    script = soup.find('script', attrs={'type': 'text/x-dc'})
    return soup, root, css, title, script.get_text() if script else ''

def banner_html():
    soup, root, *_ = load('Main')
    b = root.find(attrs={'aria-label': 'Chapter announcements'})
    return str(b)

def do_header(soup, root, name):
    h = root.find('header')
    if not h: return
    add(h, 'site-header')
    nav = h.find('nav'); nav['id'] = 'primary-nav'; add(nav, 'site-nav')
    brand = h.find('a')
    imgs = brand.find_all('img')
    if len(imgs) > 1: add(imgs[1], 'brand-letters')
    sub = brand.find_all('span')
    if len(sub) > 1: add(sub[-1], 'brand-sub')
    tog = soup.new_tag('button', type='button'); add(tog, 'nav-toggle')
    tog['aria-expanded'] = 'false'; tog['aria-controls'] = 'primary-nav'; tog['aria-label'] = 'Open menu'
    tog.append(BeautifulSoup('<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#164f90" stroke-width="2.5" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>', 'html.parser'))
    nav.insert_before(tog)
    for a in nav.find_all('a', recursive=False):
        label = a.get_text(strip=True).replace('▾', '').strip()
        if label in MENUS:
            dd = soup.new_tag('div'); add(dd, 'dd')
            btn = soup.new_tag('button', type='button', style=a.get('style', '')); add(btn, 'dd-btn')
            btn['aria-expanded'] = 'false'; btn['aria-haspopup'] = 'true'
            btn.append(BeautifulSoup('%s <span class="caret" aria-hidden="true">▾</span>' % label, 'html.parser'))
            menu = soup.new_tag('div'); add(menu, 'dd-menu')
            for target, text in MENUS[label]:
                item = soup.new_tag('a', href=target + '.dc.html'); item.string = text
                if target == name: item['aria-current'] = 'page'
                menu.append(item)
            dd.append(btn); dd.append(menu); a.replace_with(dd)

def do_banner(soup, root, name, banner):
    note = root.find(attrs={'role': 'note'})
    existing = root.find(attrs={'aria-label': 'Chapter announcements'})
    if note: note.extract()
    if not existing:
        existing = BeautifulSoup(banner, 'html.parser').find(True)
        for a in existing.find_all('a'):
            if a.get('href', '').startswith('#'): a['href'] = 'Events.dc.html'
        root.insert(0, existing)
    add(existing, 'ann')
    add(existing.find('div'), 'ann-track')
    add(existing.find('button'), 'ann-pause')

def do_reveal(root):
    secs = [c for c in root.find_all(True, recursive=False) if c.name == 'section']
    for s in secs[1:]:
        if '{{' in str(s) or s.find('sc-if') or s.find('sc-for'): continue
        add(s, 'rv')

def page(title, css, body, extra_script='', desc=DESC, body_class=''):
    return ('<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n'
            '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n'
            '<title>%s</title>\n<meta name="description" content="%s">\n'
            '<meta name="robots" content="noindex">\n'
            '<link rel="icon" type="image/png" href="%s">\n<link rel="preload" href="big-shoulders-display-latin-800-normal.woff2" as="font" type="font/woff2" crossorigin>\n'
            '<style>%s</style>\n<link rel="stylesheet" href="site.css">\n</head>\n<body%s>\n<a class="skip" href="#main">Skip to content</a>\n%s\n'
            '<script src="site.js"></script>\n%s</body>\n</html>\n') % (
                title, desc, ASSET['3f8f7c7bf20d8008f75477e1fdc6fe8c'], css.strip(),
                ' class="%s"' % body_class if body_class else '', body, extra_script)


ARROW = ' <svg class="ext" aria-hidden="true" width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 8.5l5-5M4.5 3.5h4v4"/></svg><span class="sr-only"> (opens in a new tab)</span>'
FOOTER_COLS = [
    ('Explore', [('Main', 'Home'), ('History', 'Our History'), ('Officers', 'Executive Board'), ('Connected', 'Connected'),
                 ('Events', 'Events'), ('Gallery', 'Photo Gallery')]),
    ('Programs', [('BiggerBetterBusiness', 'Bigger and Better Business'), ('Directory', 'Business Directory'),
                  ('Education', 'Education'), ('Scholarship', 'Scholarship'), ('SocialAction', 'Social Action'),
                  ('SigmaBetaClub', 'Sigma Beta Club')]),
    ('Get involved', [('Contact', 'Join or contact us'), ('Donate', 'Donate'), ('Social', 'Connect on social'), ('Members', 'Member login')]),
    ('Affiliates', [('https://phibetasigma1914.org', 'Phi Beta Sigma Fraternity, Inc.'), ('https://pbseast.org', 'Eastern Region'),
                    ('https://zphib1920.org', 'Zeta Phi Beta Sorority, Inc.')]),
]
def footer_html():
    cols = ''
    for head, links in FOOTER_COLS:
        items = ''
        for target, text in links:
            if target.startswith('http'):
                items += '<a href="%s" target="_blank" rel="noopener">%s%s</a>' % (target, text, ARROW)
            else:
                items += '<a href="%s.dc.html">%s</a>' % (target, text)
        cols += '<div class="sf-col"><h2 class="sf-head">%s</h2>%s</div>' % (head, items)
    return ('<footer class="site-foot on-blue px">'
            '<div class="sf-grid">'
            '<div class="sf-brand">'
            '<img src="/_blob/3f8f7c7bf20d8008f75477e1fdc6fe8c" alt="Rho Kappa Sigma Alumni Chapter logo" width="64" height="64">'
            '<p class="sf-name">Rho Kappa Sigma Alumni Chapter</p>'
            '<p class="sf-desc">An alumni chapter of Phi Beta Sigma Fraternity, Inc., serving Loudoun County, Virginia through Brotherhood, Scholarship and Service.</p>'
            '<p class="sf-motto">Culture For Service and Service For Humanity.</p>'
            '</div>%s</div>'
            '<div class="sf-base"><span>© 2026 Rho Kappa Sigma Alumni Chapter of Phi Beta Sigma Fraternity, Inc.<br>P.O. Box 377, Ashburn, VA 20146</span>'
            '<a href="Main.dc.html">Back to home</a></div>'
            '</footer>') % cols

def do_footer(root):
    for el in root.find_all('nav', attrs={'data-sitemap': True}): el.extract()
    old = root.find_all('footer')
    new = BeautifulSoup(footer_html(), 'html.parser').find('footer')
    if old:
        old[-1].replace_with(new)
        for o in old[:-1]: o.extract()
    else:
        root.append(new)


def wrap_main(soup, root):
    kids = [c for c in root.find_all(True, recursive=False)]
    head = root.find('header', recursive=False)
    foot = root.find('footer', recursive=False)
    if not head: return
    start = kids.index(head) + 1
    end = kids.index(foot) if foot in kids else len(kids)
    body = kids[start:end]
    if not body: return
    main = soup.new_tag('main', id='main', tabindex='-1')
    main['style'] = 'display:flex;flex-direction:column;outline:none'
    body[0].insert_before(main)
    for k in body: main.append(k.extract())

def tap_targets(root, scope):
    for a in scope.find_all(['a', 'button']):
        st = a.get('style') or ''
        txt = a.get_text(' ', strip=True)
        if 'padding' in st or a.find_parent(['p', 'li', 'nav', 'footer', 'header']) or not txt or len(txt) > 32: continue
        if a.find(['img', 'div']): continue
        add(a, 'tap')

def lazy_media(root):
    first = root.find(['section'])
    for img in root.find_all('img'):
        if img.find_parent('header') or (first and img.find_parent('section') is first): continue
        img['loading'] = 'lazy'; img['decoding'] = 'async'
    for d in root.find_all(style=re.compile(r"background-image:\s*url\('/_blob/")):
        if first and (d is first or d.find_parent('section') is first): continue
        if d.find_parent(attrs={'data-slides': True}) or d.get('data-slides') is not None: continue
        m = re.search(r"background-image:\s*url\('(/_blob/[0-9a-f]{32})'\);?", d['style'])
        d['data-bg'] = m.group(1)
        d['style'] = d['style'].replace(m.group(0), '')


ICON = {
    '→': '<svg class="i" viewBox="0 0 16 16" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8h10M9 4l4 4-4 4"/></svg>',
    '↗': '<svg class="i" viewBox="0 0 16 16" width="0.9em" height="0.9em" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 11l6-6M6 5h5v5"/></svg>',
    '▾': '<svg class="i" viewBox="0 0 16 16" width="0.8em" height="0.8em" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6l4 4 4-4"/></svg>',
    '✓': '<svg class="i" viewBox="0 0 16 16" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7"/></svg>',
    '‹': '<svg class="i" viewBox="0 0 16 16" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 3L5 8l5 5"/></svg>',
    '›': '<svg class="i" viewBox="0 0 16 16" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 3l5 5-5 5"/></svg>',
}
TOKENS = [('#164f90', '--rks-blue'), ('#0f3868', '--rks-blue-dark'), ('#ffffff', '--rks-white'), ('#1a1a1a', '--rks-ink'),
          ('#3a3a3a', '--rks-ink-2'), ('#4a4f55', '--rks-ink-3'), ('#5c6166', '--rks-muted'), ('#c8c9c7', '--rks-gray'),
          ('#e3e4e2', '--rks-line'), ('#ecedec', '--rks-side'), ('#f4f5f5', '--rks-pale'), ('#dbe3ef', '--rks-tint'),
          ('#e8eef6', '--rks-tint-2'), ('#d6e2f5', '--rks-tint-3'), ('#dbe4f0', '--rks-on-blue'), ('#000000', '--rks-black')]
def tokenize_css(css):
    def one(m):
        h = m.group(0).lower()
        if len(h) == 4: h = '#' + ''.join(c * 2 for c in h[1:])
        for hexv, name in TOKENS:
            if h == hexv: return 'var(%s)' % name
        return m.group(0)
    return re.sub(r'#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b(?![0-9a-fA-F])', one, css)

def final_html(html):
    # icons: only in text between tags, never inside <script> or <style>
    parts = re.split(r'(<script\b.*?</script>|<style\b.*?</style>|<[^>]+>)', html, flags=re.S | re.I)
    for i, part in enumerate(parts):
        if not part or part.startswith('<'): continue
        part = re.sub(r'\s*→', '', part)
        for ch, svg in ICON.items():
            if ch in part: part = part.replace(ch, svg)
        parts[i] = part
    html = ''.join(parts)
    # colors -> design tokens, in style attributes and style blocks
    html = re.sub(r'style="([^"]*)"', lambda m: 'style="%s"' % tokenize_css(m.group(1)), html)
    html = re.sub(r"(<style\b[^>]*>)(.*?)(</style>)", lambda m: m.group(1) + tokenize_css(m.group(2)) + m.group(3), html, flags=re.S)
    # smaller photos in grids and slideshows; the full photo opens in the viewer
    def thumb(path):
        m = re.match(r'assets/([0-9a-f]{32})\.jpg$', path)
        return 'assets/%s-t.jpg' % m.group(1) if m and m.group(1) in THUMB else path
    html = re.sub(r'<img([^>]*?)class="([^"]*\bgal-item\b[^"]*)"([^>]*?)src="([^"]+)"',
                  lambda m: '<img%sclass="%s"%ssrc="%s" data-full="%s"' % (m.group(1), m.group(2), m.group(3), thumb(m.group(4)), m.group(4)), html)
    html = re.sub(r'data-bg="([^"]+)"', lambda m: 'data-bg="%s"' % thumb(m.group(1)), html)
    def slides(m):
        data = json.loads(m.group(1).replace('&quot;', '"'))
        for p in data: p['full'] = p['src']; p['src'] = thumb(p['src'])
        return "data-slides='%s'" % json.dumps(data, ensure_ascii=False).replace("'", '&#39;')
    html = re.sub(r"data-slides='([^']*)'", slides, html)
    return html


KEEP_LABELS = {'Photo gallery'}          # asked for by the chapter
def de_slop(root, name):
    # 1. all-caps labels that only repeat or announce the heading below them
    for h in root.find_all(['h1', 'h2', 'h3']):
        p = h.find_previous_sibling()
        if not p or p.name not in ('span', 'p', 'div') or 'uppercase' not in (p.get('style') or '').replace(' ', ''): continue
        t = p.get_text(' ', strip=True)
        if not t or len(t) > 70 or p.find('a') or p.find_parent(['article', 'li']) or '{{' in t: continue
        if t in KEEP_LABELS: add(p, 'keep-caps'); continue
        p.decompose()
    # 3. no middle-dot meta string in the header
    for sp in root.find_all('span', class_='brand-sub'):
        sp.string = sp.get_text().replace(' · ', ', ')

# ------------------------------------------------------------------ page-specific
def officers(soup, root, script):
    people = re.findall(r"\{ name: '([^']*)', title: '([^']*)', initials: '([^']*)', email: '([^']*)', photo: \"([^\"]*)\" \}", script)
    loop = root.find('sc-for')
    inner = loop.decode_contents()
    out = ''
    for n, t, i, e, p in people:
        h = inner
        for k, v in (('o.name', n), ('o.title', t), ('o.initials', i), ('o.email', e), ('o.photo', p), ('o.tile', '#dbe3ef'), ('o.ink', '#164f90')):
            h = h.replace('{{%s}}' % k, v)
        out += h
    loop.replace_with(BeautifulSoup(out, 'html.parser'))
    html = str(root).replace('{{term}}', '2026–2028')
    assert '{{' not in html, 'officers template left over'
    return BeautifulSoup(html, 'html.parser').find(True)

def home_slides(soup, root, sec=None):
    gsoup, groot, *_ = load('Gallery')
    photos = [{'src': ASSET[re.search(r'/_blob/([0-9a-f]{32})', i['src']).group(1)], 'alt': i.get('alt', '')} for i in groot.find_all('img') if '/_blob/' in i.get('src', '') and 'break-inside' in i.get('style', '')]
    sec = sec or root.find(id='gallery')
    box = sec.find('button', attrs={'aria-label': 'Previous photo'}).parent
    tiles = [d for d in box.find_all('div', recursive=False)]
    # start the slideshow on the three photos the design shows
    first = [ASSET[re.search(r'/_blob/([0-9a-f]{32})', t['style']).group(1)] for t in tiles]
    order = [p for p in photos if p['src'] == first[1]] + [p for p in photos if p['src'] == first[2]] + \
            [p for p in photos if p['src'] not in first] + [p for p in photos if p['src'] == first[0]]
    box['data-slides'] = json.dumps(order[:12], ensure_ascii=False)
    for k, t in enumerate(tiles):
        add(t, 'slide', 'slide-main' if k == 1 else 'slide-side')
    foot = box.find_next_sibling('div')
    cap = foot.find('span'); cap['data-slide-caption'] = ''
    dots = foot.find('div', attrs={'aria-hidden': 'true'}); dots['data-slide-dots'] = ''
    foot.find('button')['data-slide-pause'] = ''

def gallery(soup, root):
    home_slides(soup, root, root)
    for i in root.find_all('img'):
        if '/_blob/' in i.get('src', '') and 'break-inside' in i.get('style', ''): add(i, 'gal-item'); i['loading'] = 'lazy'

def directory(soup, root):
    groups = []
    for sec in root.find_all('section'):
        arts = sec.find_all('article')
        h2 = sec.find('h2')
        if not arts or not h2: continue
        gname = h2.find(string=True, recursive=False).strip()
        sec['data-group'] = gname; groups.append((gname, sec))
        for a in arts: a['data-cat'] = gname
    first = groups[0][1]
    chips = '<button type="button" class="chip" aria-pressed="true" data-cat="">All</button>' + ''.join(
        '<button type="button" class="chip" aria-pressed="false" data-cat="%s">%s</button>' % (g.replace('&', '&amp;'), g.replace('&', '&amp;')) for g, _ in groups)
    tools = ('<section style="display: flex; flex-direction: column; gap: 14px; padding: 0 48px 32px">'
             '<div class="dir-tools"><input type="search" aria-label="Search businesses" placeholder="Search by name or type of business">%s</div>'
             '<p data-dir-count aria-live="polite" style="margin: 0; font-size: 14px; color: #3a3a3a"></p></section>') % chips
    first.insert_before(BeautifulSoup(tools, 'html.parser'))

def signin(soup, root):
    cards = root.find_all('div', style=re.compile(r'width:400px'))
    if len(cards) < 2: return
    a, b = cards[0], cards[1]
    a['data-signin'] = 'ask'; b['data-signin'] = 'sent'
    box = a.find('div', string=re.compile('you@example'))
    if box:
        inp = soup.new_tag('input', type='email', placeholder='you@example.com', style=box.get('style', '') + ';font-family:inherit;width:100%')
        inp['aria-label'] = 'Email'; inp['autocomplete'] = 'email'
        box.replace_with(inp)
    go = a.find('a', href=re.compile('MembersDashboard')); go['data-signin-go'] = ''
    st = b.find('strong');
    if st: st['data-signin-email'] = ''
    back = b.find('a', href=re.compile(r'Members\.dc\.html')); back['data-signin-back'] = ''
    resend = b.find('a', href=re.compile('MembersDashboard'))
    enter = BeautifulSoup('<a href="MembersDashboard.dc.html" style="text-align:center;text-decoration:none;padding:14px;border-radius:12px;background:#164f90;color:#FFFFFF;font-weight:700;font-size:15px">Open the sign-in link</a>', 'html.parser')
    resend.insert_before(enter)
    resend['href'] = '#'; resend['data-signin-resend'] = ''
    tail = root.find('a', href=re.compile(r'Main\.dc\.html'), string=re.compile('Back to the chapter website'))
    if tail:
        links = BeautifulSoup('<span class="demo-links">More screens: <a href="MembersLimited.dc.html">Limited access (dues past due)</a><a href="MembersAdminRoster.dc.html">Admin roster upload</a></span>', 'html.parser')
        tail.insert_before(links)


def committees_browse(soup, root):
    ban = root.find(string=re.compile('You joined')).find_parent('div').find_parent('div')
    ban['data-join-banner'] = ''; ban['hidden'] = ''; ban['role'] = 'status'; ban['tabindex'] = '-1'
    st = ban.get('style', '').replace('border-color:#164f90', 'border-color:#164f90;background:#f4f5f5')
    ban['style'] = st
    txt = ban.find('div')
    txt.clear()
    txt.append(BeautifulSoup('<div style="display:flex;gap:14px;align-items:flex-start">'
        '<span aria-hidden="true" style="flex:0 0 auto;width:32px;height:32px;border-radius:50%;background:#164f90;display:flex;align-items:center;justify-content:center">'
        '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span>'
        '<div style="display:flex;flex-direction:column;gap:3px"><span data-join-title style="font-size:16px;font-weight:700"></span>'
        '<span style="font-size:14px;line-height:1.5;color:#3a3a3a">The committee chairperson will be in contact with you shortly.</span></div></div>', 'html.parser'))
    acts = txt.find_next_sibling('div')
    undo = acts.find('span', string='Undo')
    b = soup.new_tag('button', type='button', style=undo['style'] + ';background:#FFFFFF;font-family:inherit;cursor:pointer'); b.string = 'Undo'; b['data-join-undo'] = ''
    undo.replace_with(b)
    acts.find('a')['data-join-open'] = ''
    for sp in [x for x in root.find_all('span') if x.get_text(strip=True) == 'Join']:
        card = sp.find_parent('article')
        name = card.find('h2').get_text(strip=True).lstrip('#').strip()
        btn = soup.new_tag('button', type='button', style=sp['style'] + ';border:0;font-family:inherit;cursor:pointer')
        btn.string = 'Join'; btn['data-join'] = name; btn['aria-label'] = 'Join the %s Committee' % name
        sp.replace_with(btn)
        meta = card.find('span', string=re.compile(r'Chair · \d+ members'))
        if meta: meta['data-join-count'] = ''
    for mine in root.find_all(string=re.compile(r'My committees · \d+', re.I)):
        mine.parent['data-my-count'] = ''


def app_directory(soup, root):
    for g in root.find_all(class_='gc4'):
        t = g.get_text(' ', strip=True)
        if t.startswith('Brother Committees'): add(g, 'dir-head')
        elif '@' in t or 'Not shared' in t: add(g, 'dir-row')


ICO = {
 'updates': '<path d="M4 5h16v11H8l-4 4z"/>',
 'comm': '<circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M3 19c0-3 3-5 6-5s6 2 6 5M15 14c3 0 6 1.5 6 4.5"/>',
 'dir': '<rect x="4" y="3" width="16" height="18" rx="2"/><circle cx="12" cy="10" r="3"/><path d="M7 18c1-2.5 3-3.5 5-3.5s4 1 5 3.5"/>',
 'dues': '<rect x="3" y="5" width="18" height="15" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
 'check': '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
}
def svg(k, size=22, sw=2):
    return '<svg aria-hidden="true" width="%d" height="%d" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="%s" stroke-linecap="round" stroke-linejoin="round">%s</svg>' % (size, size, sw, ICO[k])
PRINCIPLES = ['Time Value', 'Best Performance of Duty', 'Perseverance', 'The Worth of Example', 'The Virtue of Patience', 'Talent Expression',
              'Economic Wisdom', 'The Value of Character', 'Kindly Attitudes', 'Pleasure in Work', 'The Worth of an Organization', 'The Dignity of Simplicity']
RULE_ICON = '<path d="M3 8h18v8H3z"/><path d="M7 8v3M11 8v4M15 8v3M19 8v4"/>'
RECOG = [
 dict(to=5,  by=3,  p=2, note='Kept the scholarship portal build moving through three rounds of fixes until every form worked.', when='2 days ago'),
 dict(to=6,  by=1,  p=3, note='Showed up first and left last at the food drive, and the Sigma Beta Club members followed his lead.', when='Last week'),
 dict(to=4,  by=2,  p=6, note='Got the chapter budget balanced and explained it in plain terms at the meeting.', when='Last week'),
 dict(to=11, by=6,  p=4, note='Stayed with a Sigma Beta Club member on his college essay for weeks without rushing him.', when='2 weeks ago'),
 dict(to=5,  by=10, p=5, note='Taught the coding workshop and made it fun for the young men.', when='3 weeks ago'),
 dict(to=9,  by=4,  p=1, note='Ran the health fair table and followed up with every family afterward.', when='Last month'),
 dict(to=6,  by=12, p=8, note='Has a good word for every Brother who walks in the door.', when='Last month'),
 dict(to=3,  by=1,  p=0, note='Minutes out within a day of every meeting, all year.', when='Last month'),
]
def data_scripts():
    return ('<script type="application/json" id="brothers-data">%s</script><script type="application/json" id="recog-data">%s</script>'
            % (json.dumps(BROTHERS), json.dumps(dict(principles=PRINCIPLES, seed=RECOG, me=1))))

def rule_strip():
    ticks = ''.join('<i></i>' for _ in PRINCIPLES)
    return ('<div class="rule-strip" data-rule="%s">'
            '<span class="rule-ticks" aria-hidden="true">%s</span>'
            '<a class="rule-txt" href="app-12-inch-rule.html"><span class="rule-k">The 12 Inch Rule, inch <span data-rule-n>1</span> of 12</span>'
            '<strong data-rule-name>%s</strong></a>'
            '<span class="rule-acts"><a class="rule-btn" href="app-12-inch-rule.html#recognize">Recognize a Brother</a>'
            '<a class="rule-all" href="app-12-inch-rule.html">See all 12</a></span></div>') % (esc(json.dumps(PRINCIPLES)).replace('"', '&quot;'), ticks, PRINCIPLES[0])

SEAL = '/_blob/3f8f7c7bf20d8008f75477e1fdc6fe8c'
ACCT_N = [0]
def acct_html(extra=''):
    """Phone account button: Profile, Chapter website, Sign out."""
    ACCT_N[0] += 1; mid = 'acct-menu-%d' % ACCT_N[0]
    return ('<div class="acct %s"><button type="button" class="acct-btn" aria-haspopup="true" aria-expanded="false" aria-controls="%s" aria-label="Your account, Bro. Sample Adams"><span aria-hidden="true">BR</span></button>'
            '<div class="acct-menu" id="%s" hidden><a href="MembersProfile.dc.html">Profile</a><a href="app-admin.html">Admin</a><a href="Main.dc.html">Chapter website</a><a href="Main.dc.html" data-signout>Sign out</a></div></div>') % (extra, mid, mid)

def app_profile_details(root):
    """Own profile: birthday, Sigmaversary and initiating chapter, entered by the Brother himself."""
    me = BROTHERS[0]
    h = next((x for x in root.find_all('h2') if 'What other Brothers can see' in x.get_text()), None)
    if not h: return
    sec = h.find_parent('section')
    box = BeautifulSoup('<section class="me-details" style="%s"><h2 style="margin:0;font-size:17px;font-weight:700">Sigma details</h2>'
        '<span style="font-size:13px;color:var(--rks-ink-2);padding:4px 0 12px">Your birthday and Sigmaversary are filled in from the chapter roster on BluPrint. If either one is wrong, correct it here. Your correction is kept when the roster is next updated.</span>'
        '<form class="me-form" data-me-details novalidate>'
        '<div class="me-row"><label class="me-label" for="me-bday">Birthday <span class="me-tag" data-tag-for="me-bday">From the roster</span></label><input id="me-bday" inputmode="numeric" autocomplete="off" maxlength="5" placeholder="MM/DD" value="%s" data-roster="%s" aria-describedby="me-bday-h"><span class="me-help" id="me-bday-h">Month and day only, like 03/14. Your birth year is never shown or kept.</span></div>'
        '<div class="me-row"><label class="me-label" for="me-sigma">Sigmaversary <span class="me-tag" data-tag-for="me-sigma">From the roster</span></label><input id="me-sigma" inputmode="numeric" autocomplete="off" maxlength="10" placeholder="MM/DD/YYYY" value="%s" data-roster="%s" aria-describedby="me-sigma-h"><span class="me-help" id="me-sigma-h">The date you were initiated, like 04/14/2018.</span></div>'
        '<div class="me-row"><label for="me-init">Initiating chapter</label><input id="me-init" autocomplete="off" maxlength="80" value="%s" aria-describedby="me-init-h"><span class="me-help" id="me-init-h">The chapter you were initiated through.</span></div>'
        '<label class="me-check"><input type="checkbox" id="me-show-bday" checked> Show my birthday to Brothers</label>'
        '<label class="me-check"><input type="checkbox" id="me-show-sigma" checked> Show my Sigmaversary and initiating chapter to Brothers</label>'
        '<p class="me-err" role="alert" hidden></p>'
        '<div class="me-acts"><button type="submit" class="bro-btn primary">Save Sigma details</button><span class="me-saved" role="status"></span></div>'
        '</form></section>' % (sec.get('style', ''), me['bday'], me['bday'], me['sigma'], me['sigma'], esc(me['init'])), 'html.parser')
    sec.insert_before(box)

def roster_birthday(root):
    """Roster upload keeps the birthday as month and day; the year is dropped."""
    lab = next((x for x in root.find_all('span') if x.get_text(strip=True) == 'Phone' and x.find_next_sibling('span')), None)
    if lab:
        row = copy.copy(lab.parent); sp = row.find_all('span')
        sp[0].string = 'Birth date'; sp[-1].string = 'Birthday, month and day only'
        lab.parent.insert_after(row)
        row2 = copy.copy(row); sp2 = row2.find_all('span')
        sp2[0].string = 'Initiation date'; sp2[-1].string = 'Sigmaversary'
        row.insert_after(row2)
    for x in root.find_all('span'):
        if x.string and x.string.strip().startswith('Birth date, home address'): x.string = 'Birth year, home address, and every other column.'

# ---- documents, committee files and sensitive records access (demo data)
OFFICERS = [1, 2, 3, 4]            # elected officers among the sample Brothers
DOC_FOLDERS = ['Governing documents', 'Agendas', 'Minutes', 'Reports', 'Forms', 'Planning', '# Technology', '# Sigma Beta Club', 'Board only']
DOCS = [
 dict(name='Chapter meeting agenda, January 2027', folder='Agendas', by='Secretary', updated='January 5, 2027', kind='Doc', new=1),
 dict(name='Chapter meeting minutes, December 2026', folder='Minutes', by='Secretary', updated='December 28, 2026', kind='Doc', new=1),
 dict(name='Treasurer\u2019s report, December 2026', folder='Reports', by='Treasurer', updated='December 21, 2026', kind='Sheet'),
 dict(name='Technology Committee report, December 2026', folder='# Technology', by='Bro. Sample Evans', updated='December 14, 2026', kind='Doc'),
 dict(name='Chapter app rollout plan', folder='# Technology', by='Bro. Sample Jenkins', updated='December 10, 2026', kind='Doc'),
 dict(name='Website photo checklist', folder='# Technology', by='Bro. Sample Evans', updated='November 30, 2026', kind='Sheet'),
 dict(name='Sigma Beta Club mentor schedule, spring 2027', folder='# Sigma Beta Club', by='Bro. Sample King', updated='December 9, 2026', kind='Sheet'),
 dict(name='Sigma Beta Club permission form', folder='# Sigma Beta Club', by='Bro. Sample Foster', updated='November 18, 2026', kind='PDF'),
 dict(name='Chapter calendar, 2026\u20132027', folder='Planning', by='1st Vice President', updated='December 12, 2026', kind='Sheet', pinned=1),
 dict(name='Committee report template', folder='Forms', by='Secretary', updated='December 7, 2026', kind='Doc', pinned=1),
 dict(name='Reimbursement request form', folder='Forms', by='Treasurer', updated='November 30, 2026', kind='PDF'),
 dict(name='Chapter bylaws', folder='Governing documents', by='Secretary', updated='November 23, 2026', kind='PDF', pinned=1),
 dict(name='Executive Board minutes, December 2026', folder='Board only', by='Secretary', updated='December 19, 2026', kind='Doc'),
 dict(name='Dues status by Brother, 2027', folder='Board only', by='Treasurer', updated='December 28, 2026', kind='Sheet'),
 dict(name='Chapter ledger, 2026', folder='Board only', by='Treasurer', updated='December 21, 2026', kind='Sheet'),
 dict(name='Member roster from BluPrint, December 2026', folder='Board only', by='Secretary', updated='December 28, 2026', kind='Sheet'),
]
DESIGNEES = [dict(id=12, by=4, when='November 18, 2026')]
ACCESS_LOG = [dict(text='Bro. Sample Davis (Treasurer) designated Bro. Sample Lewis', when='November 18, 2026'),
              dict(text='Bro. Sample Carter (Secretary) removed Bro. Sample Grant', when='October 2, 2026')]
LOCK = '<svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>'
def docs_data():
    return ('<script type="application/json" id="brothers-data">%s</script><script type="application/json" id="docs-data">%s</script>'
            % (json.dumps(BROTHERS), json.dumps(dict(folders=DOC_FOLDERS, docs=DOCS, officers=OFFICERS, designees=DESIGNEES, log=ACCESS_LOG, me=1))))

def app_documents(root):
    main = root.find('main'); top = main.find(class_='app-top')
    for k in list(main.find_all(True, recursive=False)):
        if k is not top: k.decompose()
    for d in top.find_all('div'):
        if d.get_text(strip=True) == 'Search documents': d.decompose(); break
    sub = top.find('h1').find_next_sibling('span')
    if sub: sub.string = 'Chapter records, open to financial Brothers'
    fopts = ''.join('<option>%s</option>' % esc(f) for f in DOC_FOLDERS)
    main.append(BeautifulSoup(
        '<div class="docs" data-docs>'
        '<p class="docs-ctx" hidden><a class="bro-back" href="MembersCommittees.dc.html"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg><span data-ctx-name>Committee</span></a></p>'
        '<label class="bro-search"><span class="sr-only">Search documents</span><input type="search" placeholder="Search documents" autocomplete="off"></label>'
        '<div class="doc-chips chiprow" role="group" aria-label="Folders"></div>'
        '<p class="doc-count" aria-live="polite"></p>'
        '<ul class="doc-list"></ul>'
        '<p class="doc-empty" hidden>No documents match. Try another folder or a shorter search.</p>'
        '<div class="doc-side">'
        '<section class="doc-box doc-board" data-board-box><h2>' + LOCK + ' Board only</h2><p data-board-text></p><p class="doc-box-acts"><a class="bro-btn" data-manage href="app-records-access.html">Manage access</a><button type="button" class="doc-link" data-view-as></button></p></section>'
        '<section class="doc-box" data-add-box><h2>Add a document</h2><p>Officers and committee chairs can add documents and choose the folder. Files are kept in the chapter\u2019s Google Workspace.</p>'
        '<button type="button" class="bro-btn primary" data-add-open aria-expanded="false" aria-controls="doc-add">Add a document</button>'
        '<form class="doc-add" id="doc-add" hidden novalidate><label for="da-name">Document name</label><input id="da-name" maxlength="80" autocomplete="off" required>'
        '<label for="da-folder">Folder</label><select id="da-folder">%s</select><p class="recog-err" role="alert" hidden></p>'
        '<div class="recog-acts"><button type="submit" class="bro-btn primary">Add to folder</button><button type="button" class="bro-btn" data-add-cancel>Cancel</button></div></form>'
        '<p class="doc-added" role="status"></p></section>'
        '<section class="doc-box"><h2>From the Fraternity</h2><p>National forms, logos and brand standards are kept on BluPrint.</p><a class="bro-btn" href="https://phibetasigma1914.org/the-bluprint/">Open BluPrint</a></section>'
        '</div>'
        '<dialog class="doc-dlg" aria-labelledby="dd-h"><h2 id="dd-h"></h2><dl class="doc-meta"></dl><p class="doc-dlg-note">Opens from the chapter\u2019s Google Workspace, for signed-in financial Brothers only.</p>'
        '<p class="doc-dlg-status" role="status"></p><div class="recog-acts"><button type="button" class="bro-btn primary" data-doc-open>Open file</button><button type="button" class="bro-btn" data-doc-close>Close</button></div></dialog>'
        '</div>' % fopts, 'html.parser'))
    root.append(BeautifulSoup(docs_data(), 'html.parser'))

def invite_data():
    return '<script type="application/json" id="invite-data">%s</script>' % json.dumps(dict(
        committee='Technology', me=1,
        brothers=[dict(id=b['id'], name=b['name'], office=b['office'], committees=b['committees']) for b in BROTHERS],
        incoming=dict(by=5, committee='Education')))

def invite_bar(root):
    """Committee page: the chairperson can invite a Brother to join."""
    for t in root.find_all(string=True):
        if 'Chair: Bro. Sample Carter' in t:
            pre, post = t.split('Chair: Bro. Sample Carter', 1)
            t.replace_with(BeautifulSoup(esc(pre) + 'Chair: <span data-chair-name>Bro. Sample Adams</span>' + esc(post), 'html.parser'))
    for t in root.find_all(string=True):   # the static composer is replaced by the chair tools
        if t.strip().startswith('Share an update'):
            card = next((e for e in t.parents if 'border-radius:16px' in (e.get('style') or '') and re.search(r'background:(#fff(fff)?|var\(--rks-white\))', e.get('style') or '', re.I)), None)
            if card: card.decompose()
            break
    for sp in root.find_all(['span', 'a']):
        if sp.get_text(strip=True) == 'Updates' and '999px' in (sp.get('style') or ''):
            row = sp.parent
            if row.find_next_sibling(attrs={'data-invite': True}): continue
            row.insert_after(BeautifulSoup('<div class="inv-bar" data-invite><p class="inv-role">You chair this committee.</p>'
                '<div class="chair-acts"><button type="button" class="bro-btn primary" data-chair="post">Post an update</button>'
                '<button type="button" class="bro-btn" data-chair="meet">Post a meeting</button>'
                '<button type="button" class="bro-btn" data-chair="doc">Add a document</button>'
                '<button type="button" class="bro-btn" data-invite-open>Invite a Brother</button></div>'
                '<p class="inv-ok" role="status" hidden></p><ul class="inv-pending" aria-label="Invitations waiting for an answer"></ul>'
                '<div class="chair-out" data-chair-out></div></div>', 'html.parser'))
            break

def files_tab(root):
    """Committee page: the Files tab opens that committee's folder in Documents."""
    for sp in root.find_all('span'):
        if sp.get_text(strip=True) == 'Files' and '999px' in (sp.get('style') or ''):
            sp.name = 'a'; sp['href'] = 'app-documents.html#technology'; sp['style'] += ';text-decoration:none'

def app_access_page():
    soup, root, css, title, script = load('MembersDirectory')
    for note in root.find_all(attrs={'role': 'note'}): note.extract()
    tag_responsive(root, True); add(root, 'app'); side_rule(root); side_exit(root)
    for a in root.find_all('a', attrs={'aria-current': 'page'}): del a['aria-current']
    for aside in root.find_all('aside'):
        for o in aside.find_all('a', recursive=False):
            if 'background:var(--rks-blue)' in (o.get('style') or '') or 'background:#164f90' in (o.get('style') or '').lower():
                o['style'] = re.sub(r'background:[^;]+;?', '', o['style']).replace('color:var(--rks-white)', 'color:var(--rks-ink)').replace('color:#FFFFFF', 'color:var(--rks-ink)')
                sv = o.find('svg')
                if sv: sv['stroke'] = '#3a3a3a'
    main = root.find('main'); main['id'] = 'main'; main['tabindex'] = '-1'
    for k in list(main.find_all(True, recursive=False)): k.decompose()
    main.append(BeautifulSoup(
        '<div class="rule-page acc-page" data-access>' + acct_html('m-only acct-float') +
        '<a class="bro-back" href="app-documents.html#board"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>Documents</a>'
        '<header class="acc-head"><h1>Sensitive records access</h1><p>Board only documents can be opened by the elected officers, and by any financial Brother an elected officer designates.</p></header>'
        '<p class="recog-ok" role="status" hidden></p>'
        '<section class="doc-box"><h2>Elected officers</h2><p>Access comes with the office and ends when the term does.</p><ul class="acc-list" data-officers></ul></section>'
        '<section class="doc-box"><h2>Designees</h2><p>A designation ends when the officer who made it leaves office, or when the designee is no longer financial.</p><ul class="acc-list" data-designees></ul>'
        '<p class="acc-none" hidden>No designees right now.</p>'
        '<form class="acc-add" novalidate><label for="acc-bro">Designate a Brother</label><div class="acc-row"><select id="acc-bro"><option value="">Choose a financial Brother</option></select><button type="submit" class="bro-btn primary">Give access</button></div><p class="recog-err" role="alert" hidden></p></form></section>'
        '<section class="doc-box"><h2>Access log</h2><p>Every change is recorded with who made it and when.</p><ul class="acc-log" data-log></ul></section>'
        '</div>', 'html.parser'))
    root.append(BeautifulSoup(docs_data(), 'html.parser'))
    tabs = tabs_html(''); add(tabs, 'app-tabs', 'm-only')
    return final_html(fix_urls(page('Sensitive records access, Rho Kappa Sigma chapter app', css, str(root) + str(tabs), body_class='is-app')))

ELECTED = ['President', '1st Vice President', '2nd Vice President', 'Secretary', 'Treasurer']
COMMITTEES = ['Technology', 'Sigma Beta Club', 'Bigger and Better Business', 'Education', 'Social Action', 'Scholarship', 'Membership', 'President\u2019s Select']
def admin_data():
    by_office = dict((b['office'], b['id']) for b in BROTHERS if b['office'])
    chairs = dict((c, None) for c in COMMITTEES)
    chairs.update({'Technology': 1, 'Sigma Beta Club': 11, 'Education': 5, 'Social Action': 6, 'Membership': 12})
    return '<script type="application/json" id="admin-data">%s</script>' % json.dumps(dict(
        me=1, elected=ELECTED, committees=COMMITTEES, officers=dict((o, by_office.get(o)) for o in ELECTED), chairs=chairs,
        brothers=[dict(id=b['id'], name=b['name']) for b in BROTHERS],
        log=[dict(text='Bro. Sample Adams named Bro. Sample Evans chair of the Education Committee', when='November 4, 2026')]))

def app_admin_page():
    soup, root, css, title, script = load('MembersDirectory')
    for note in root.find_all(attrs={'role': 'note'}): note.extract()
    tag_responsive(root, True); add(root, 'app'); side_rule(root); side_exit(root)
    for aside in root.find_all('aside'):
        for o in aside.find_all('a', recursive=False):
            if o.get('aria-current'): del o['aria-current']
            if 'background:var(--rks-blue)' in (o.get('style') or '') or 'background:#164f90' in (o.get('style') or '').lower():
                o['style'] = re.sub(r'background:[^;]+;?', '', o['style']).replace('color:var(--rks-white)', 'color:var(--rks-ink)').replace('color:#FFFFFF', 'color:var(--rks-ink)')
                sv = o.find('svg')
                if sv: sv['stroke'] = '#3a3a3a'
    main = root.find('main'); main['id'] = 'main'; main['tabindex'] = '-1'
    for k in list(main.find_all(True, recursive=False)): k.decompose()
    main.append(BeautifulSoup(
        '<div class="rule-page acc-page adm-page" data-admin>' + acct_html('m-only acct-float') +
        '<a class="bro-back" href="MembersDashboard.dc.html"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>Home</a>'
        '<header class="acc-head"><h1>Admin</h1><p>Name the chapter\u2019s officers and committee chairs. Changes take effect as soon as you choose a Brother.</p></header>'
        '<p class="recog-ok" role="status" hidden></p>'
        '<section class="doc-box"><h2>Officers</h2><p>Elected officers can open Board only records and manage who else can.</p><ul class="adm-list" data-adm-officers></ul>'
        '<form class="acc-add" data-adm-add novalidate><label for="adm-office">Add another office</label><div class="acc-row"><input id="adm-office" maxlength="40" autocomplete="off" placeholder="Chaplain, Parliamentarian, Historian"><button type="submit" class="bro-btn">Add office</button></div><p class="recog-err" role="alert" hidden></p></form></section>'
        '<section class="doc-box"><h2>Committee chairs</h2><p>A chair can post updates to the committee\u2019s members, post committee meetings, add documents to the committee\u2019s folder and invite Brothers to join.</p><ul class="adm-list" data-adm-chairs></ul></section>'
        '<section class="doc-box"><h2>Other admin tools</h2><div class="adm-links"><a class="bro-btn" href="MembersAdminRoster.dc.html">Upload the BluPrint roster</a><a class="bro-btn" href="app-records-access.html">Sensitive records access</a></div></section>'
        '<section class="doc-box"><h2>Change log</h2><p>Every change is recorded with who made it and when.</p><ul class="acc-log" data-adm-log></ul></section>'
        '</div>', 'html.parser'))
    tabs = tabs_html(''); add(tabs, 'app-tabs', 'm-only')
    return final_html(fix_urls(page('Admin, Rho Kappa Sigma chapter app', css, str(root) + str(tabs), body_class='is-app')))

def side_exit(root):
    """Sidebar: a labeled way back to the public site, and a sign out that works."""
    if not root.find(id='admin-data'): root.append(BeautifulSoup(admin_data(), 'html.parser'))
    for aside in root.find_all('aside'):
        if aside.find(attrs={'data-site-link': True}): continue
        gm = next((a for a in aside.find_all('a') if a.get_text(' ', strip=True).startswith('Chat in GroupMe')), None)
        prof = next((a for a in aside.find_all('a') if 'Sign out' in a.get_text()), None)
        if not gm or not prof: continue
        st = gm.get('style', '')
        web = BeautifulSoup('<a data-site-link href="Main.dc.html" style="%s"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#3a3a3a" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.2 3 14.8 0 18M12 3c-3 3.2-3 14.8 0 18"/></svg><span>Chapter website</span></a>' % st, 'html.parser')
        gm.insert_before(web)
        adm = BeautifulSoup('<a data-admin-link href="app-admin.html" style="%s"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#3a3a3a" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l8 3v6c0 4.5-3.2 8-8 9-4.8-1-8-4.5-8-9V6z"/><path d="M9 12l2 2 4-4"/></svg><span>Admin</span></a>' % st, 'html.parser')
        aside.find(attrs={'data-site-link': True}).insert_before(adm)
        if prof:
            for sp in prof.find_all('span'):
                if sp.string and 'Sign out' in sp.string: sp.string = 'View profile'
            out = BeautifulSoup('<a data-signout href="Main.dc.html" style="%s"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#3a3a3a" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 4H5v16h5M15 8l4 4-4 4M19 12H9"/></svg><span>Sign out</span></a>' % st, 'html.parser')
            prof.insert_after(out)

def side_rule(root, active=False):
    """Add The 12 Inch Rule to the desktop sidebar of an app screen."""
    for aside in root.find_all('aside'):
        links = [a for a in aside.find_all('a', recursive=False) if a.find('svg')]
        if not links or aside.find(attrs={'data-rule-link': True}): continue
        ref = next((a for a in links if a.get_text(strip=True).startswith('Directory')), links[-1])
        st = 'display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:10px;text-decoration:none;font-size:15px;font-weight:600;'
        st += 'background:var(--rks-blue);color:var(--rks-white)' if active else 'color:var(--rks-ink)'
        a = BeautifulSoup('<a data-rule-link href="app-12-inch-rule.html" style="%s"%s><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="%s" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">%s</svg><span>The 12 Inch Rule</span></a>'
                          % (st, ' aria-current="page"' if active else '', '#FFFFFF' if active else '#3a3a3a', RULE_ICON), 'html.parser')
        if active:
            for o in links:
                if 'background:var(--rks-blue)' in (o.get('style') or '') or 'background:#164f90' in (o.get('style') or '').lower():
                    o['style'] = re.sub(r'background:[^;]+;?', '', o['style']).replace('color:var(--rks-white)', 'color:var(--rks-ink)').replace('color:#FFFFFF', 'color:var(--rks-ink)')
                    if o.get('aria-current'): del o['aria-current']
                    sv = o.find('svg')
                    if sv: sv['stroke'] = '#3a3a3a'
        ref.insert_after(a)

def app_rule_page():
    soup, root, css, title, script = load('MembersDirectory')
    for note in root.find_all(attrs={'role': 'note'}): note.extract()
    tag_responsive(root, True); add(root, 'app'); side_rule(root, True); side_exit(root)
    main = root.find('main'); main['id'] = 'main'; main['tabindex'] = '-1'
    for k in list(main.find_all(True, recursive=False)): k.decompose()
    rows = ''.join('<li><span class="inch-n">%d</span><span class="inch-body"><span class="inch-name">%s</span><span class="inch-count" data-inch-count></span></span><span class="inch-today" hidden>Today</span></li>' % (i + 1, esc(n)) for i, n in enumerate(PRINCIPLES))
    bros = ''.join('<option value="%d">%s</option>' % (b['id'], esc(b['name'])) for b in BROTHERS if b['id'] != 1)
    prin = ''.join('<option value="%d">%d. %s</option>' % (i, i + 1, esc(n)) for i, n in enumerate(PRINCIPLES))
    main.append(BeautifulSoup('<div class="rule-page" data-rule-page><a class="bro-back" href="MembersDashboard.dc.html">'
        '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>Home</a>'
        '<header class="rule-hero"><h1>The 12 Inch Rule</h1><p>The 12 principles, one for each inch. When a Brother lives one of them, recognize him for it.</p>'
        '<button type="button" class="rule-open" aria-expanded="false" aria-controls="recognize">Recognize a Brother</button></header>'
        '<p class="recog-ok" role="status" hidden></p>'
        '<form class="recog-form" id="recognize" hidden novalidate><h2>Recognize a Brother</h2>'
        '<p class="recog-hint">He will see who recognized him and why. So will the rest of the chapter.</p>'
        '<label for="rc-bro">Which Brother?</label><select id="rc-bro" required><option value="">Choose a Brother</option>%s</select>'
        '<label for="rc-p">Which principle did he live?</label><select id="rc-p" required>%s</select>'
        '<label for="rc-note">What did he do?</label><textarea id="rc-note" required maxlength="240" aria-describedby="rc-left" placeholder="One or two sentences the chapter will read."></textarea>'
        '<p class="recog-left" id="rc-left">240 characters left</p>'
        '<p class="recog-err" role="alert" hidden></p>'
        '<div class="recog-acts"><button type="submit" class="bro-btn primary">Send recognition</button><button type="button" class="bro-btn" data-recog-cancel>Cancel</button></div></form>'
        '<ol class="inches" data-inches>%s</ol>'
        '<section class="recog-feed" aria-labelledby="rf-h"><h2 id="rf-h">Recent recognitions</h2><ul class="recog-list" data-recog-list></ul></section>'
        '</div>' % (bros, prin, rows), 'html.parser'))
    main.find(class_='rule-page').insert(0, BeautifulSoup(acct_html('m-only acct-float'), 'html.parser'))
    root.append(BeautifulSoup(data_scripts(), 'html.parser'))
    tabs = tabs_html('Home'); add(tabs, 'app-tabs', 'm-only')
    return final_html(fix_urls(page('The 12 Inch Rule, Rho Kappa Sigma chapter app', css, str(root) + str(tabs), body_class='is-app')))

def welcome_html(feed_id, hid):
    tiles = [
        ('t-updates', '#' + feed_id, '3', 'new chapter updates', 'updates', ''),
        ('t-comm', 'MembersCommitteesBrowse.dc.html', '2', 'committees you serve on', 'comm', ''),
        ('t-dir', 'MembersDirectory.dc.html', '30', 'Brothers in the directory', 'dir', ''),
        ('t-dues', 'MembersDues.dc.html', '26', 'days to pay 2027 chapter dues', 'dues', ' data-dues-days'),
    ]
    t = ''.join('<a class="tile %s" href="%s">%s<strong%s>%s</strong><span>%s</span></a>' % (c, h, svg(ic), extra, n, lab) for c, h, n, lab, ic, extra in tiles)
    return ('<section class="welcome" aria-labelledby="%s"><div class="welcome-hero">'
            '<h2 id="%s" class="welcome-h"><span data-greet>Welcome back</span>, Brother Adams.</h2>'
            '<span class="welcome-badge">%s Financial for 2026</span>'
            '<p class="welcome-lead">Your private home for Rho Kappa Sigma: chapter updates, your committees, the Brother directory and your dues, in one place.</p>'
            '<a class="welcome-cta" href="#%s">Read the 3 new updates</a>'
            '<img class="welcome-seal" src="' + SEAL + '" alt="" aria-hidden="true" width="129" height="128">'
            '</div><div class="inv-card" data-invite-in hidden></div>%s<nav class="tiles" aria-label="At a glance">%s</nav></section>') % (hid, hid, svg('check', 16, 2.6), feed_id, rule_strip(), t)

def app_welcome(soup, root, mroot):
    # desktop: after the sticky screen header
    main = root.find('main')
    top = main.find(class_='app-top') if main else None
    art = main.find('article') if main else None
    if top and art:
        art.parent['id'] = 'feed'
        h1 = top.find('h1')
        if h1 and h1.get_text(strip=True).startswith('Welcome back'): h1.string = 'Home'
        top.insert_after(BeautifulSoup(welcome_html('feed', 'welcome-d'), 'html.parser'))
    # phone: after its header bar
    if mroot is not None:
        col = mroot.find('div')
        head = col.find('div') if col else None
        a2 = mroot.find('article')
        if head and a2:
            a2.parent['id'] = 'feed-m'
            head.insert_after(BeautifulSoup(welcome_html('feed-m', 'welcome-m'), 'html.parser'))


BROTHERS = [
 dict(id=1,  name='Bro. Sample Adams',   office='President',                  committees=['Technology','Sigma Beta Club'], work='Federal IT program manager', city='Ashburn',       since=2016, ask=['Mentoring','Career moves'], bday='03/14', sigma='04/14/2018', init='Rho Kappa Sigma Alumni Chapter', email='president@example.org', phone='555-0101'),
 dict(id=2,  name='Bro. Sample Brooks',  office='1st Vice President',         committees=['Education'],                    work='High school counselor',      city='Leesburg',      since=2017, ask=['College planning','Scholarships'], bday='07/02', sigma='11/19/2005', init='Alpha Chapter, Howard University', email='vicepresident@example.org', phone=''),
 dict(id=3,  name='Bro. Sample Carter',  office='Secretary',                  committees=['Social Action','Education'],    work='Attorney',                   city='Sterling',      since=2016, ask=['Wills and estates','Small claims'], bday='12/09', sigma='03/28/1999', init='Sample Chapter, Sample University', email='secretary@example.org', phone='555-0102'),
 dict(id=4,  name='Bro. Sample Davis',   office='Treasurer',                  committees=['Bigger and Better Business'],   work='CPA',                        city='Brambleton',    since=2018, ask=['Taxes','Budgeting'], bday='01/22', sigma='04/07/2018', init='Rho Kappa Sigma Alumni Chapter', email='treasurer@example.org', phone=''),
 dict(id=5,  name='Bro. Sample Evans',   office='Education Chair',            committees=['Technology'],                   work='Software engineer',          city='South Riding',  since=2019, ask=['Coding','Interview prep'], bday='05/30', sigma='11/16/2019', init='Rho Kappa Sigma Alumni Chapter', email='education@example.org', phone='555-0103'),
 dict(id=6,  name='Bro. Sample Foster',  office='Social Action Director',     committees=['Sigma Beta Club','Social Action'], work='Pastor',                  city='Purcellville',  since=2016, ask=['Community outreach','Public speaking'], bday='09/11', sigma='04/02/1994', init='Sample Chapter, Sample University', email='socialaction@example.org', phone=''),
 dict(id=7,  name='Bro. Sample Grant',   office='',                           committees=['Membership'],                   work='Real estate agent',          city='Ashburn',       since=2020, ask=['Home buying','Investment property'], bday='12/18', sigma='11/14/2020', init='Rho Kappa Sigma Alumni Chapter', email='grant@example.org', phone='555-0104'),
 dict(id=8,  name='Bro. Sample Harris',  office='',                           committees=['Bigger and Better Business'],   work='Restaurant owner',           city='Leesburg',      since=2021, ask=['Starting a business','Catering'], bday='02/05', sigma='04/10/2021', init='Rho Kappa Sigma Alumni Chapter', email='harris@example.org', phone=''),
 dict(id=9,  name='Bro. Sample Irving',  office='',                           committees=['Scholarship','Education'],      work='Nurse practitioner',         city='Sterling',      since=2017, ask=['Health careers','Wellness'], bday='08/27', sigma='03/21/2009', init='Alpha Chapter, Howard University', email='irving@example.org', phone='555-0105'),
 dict(id=10, name='Bro. Sample Jenkins', office='',                           committees=['Technology'],                   work='Cybersecurity analyst',      city='Herndon',       since=2022, ask=['Security clearances','Certifications'], bday='10/03', sigma='11/12/2022', init='Rho Kappa Sigma Alumni Chapter', email='jenkins@example.org', phone=''),
 dict(id=11, name='Bro. Sample King',    office='',                           committees=['Sigma Beta Club'],              work='Middle school teacher',      city='Lansdowne',     since=2019, ask=['Youth mentoring','Coaching'], bday='06/15', sigma='12/07/2013', init='Sample Chapter, Sample University', email='king@example.org', phone='555-0106'),
 dict(id=12, name='Bro. Sample Lewis',   office='',                           committees=['Social Action','Membership'],   work='Financial advisor',          city='Ashburn',       since=2018, ask=['Retirement planning','Insurance'], bday='04/20', sigma='04/15/2018', init='Rho Kappa Sigma Alumni Chapter', email='lewis@example.org', phone=''),
]
FILTERS = ['Officers', 'Technology', 'Education', 'Sigma Beta Club', 'Bigger and Better Business', 'Social Action', 'Scholarship', 'Membership']
def initials(n): parts = n.replace('Bro. ', '').split(); return (parts[-1][0] + parts[0][0]) if len(parts) > 1 else n[:2]
def esc(t): return t.replace('&', '&amp;').replace('<', '&lt;')

def directory_body():
    chips = '<button type="button" class="chip" aria-pressed="true" data-f="">All Brothers</button>' + ''.join('<button type="button" class="chip" aria-pressed="false" data-f="%s">%s</button>' % (esc(f), esc(f)) for f in FILTERS)
    cards = ''
    for i, b in enumerate(BROTHERS):
        tags = ' '.join(['Officers'] if b['office'] else []) 
        cards += ('<a class="bro-card shape-%d" href="MembersBrother.dc.html#%d" data-tags="%s" data-text="%s">'
                  '<span class="bro-av av-%d" aria-hidden="true">%s</span>'
                  '<span class="bro-main"><span class="bro-name">%s</span><span class="bro-role">%s</span>'
                  '<span class="bro-work">%s · %s</span></span>'
                  '<span class="bro-tags">%s</span></a>') % (
            i % 4, b['id'], esc('|'.join(b['committees'] + (['Officers'] if b['office'] else []))),
            esc(' '.join([b['name'], b['office'], b['work'], b['city']] + b['committees'] + b['ask']).lower()),
            i % 4, initials(b['name']), esc(b['name']), esc(b['office'] or 'Brother since %d' % b['since']),
            esc(b['work']), esc(b['city']),
            ''.join('<span class="bro-tag">%s</span>' % esc(c) for c in b['committees']))
    return ('<div class="bro-wrap"><div class="bro-search"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>'
            '<input type="search" aria-label="Search Brothers" placeholder="Search by name, work, city or what to ask about"></div>'
            '<div class="chiprow bro-chips" role="group" aria-label="Filter Brothers">%s</div>'
            '<p class="bro-count" aria-live="polite"></p><div class="bro-grid">%s</div>'
            '<p class="bro-empty" hidden>No Brothers match. Try a different word or choose All Brothers.</p>'
            '<p class="bro-note">Each Brother chooses what he shares. Member numbers are never shown.</p></div>') % (chips, cards)

def app_directory_cards(soup, root):
    main = root.find('main')
    kids = [k for k in main.find_all(True, recursive=False)]
    top = main.find(class_='app-top')
    for k in kids:
        if k is not top: k.decompose()
    srch = top.find('div', style=re.compile('min-width:240px'))
    if srch: srch.decompose()
    top.find('span').string = 'Financial Brothers of the chapter · %d' % len(BROTHERS)
    top.insert_after(BeautifulSoup(directory_body(), 'html.parser'))
    root.append(BeautifulSoup('<script type="application/json" id="brothers-data">%s</script>' % json.dumps(BROTHERS), 'html.parser'))
    root.append(BeautifulSoup(invite_data(), 'html.parser'))
    cnt = root.find(class_='bro-count')
    if cnt: cnt.insert_before(BeautifulSoup('<p class="inv-hint">You chair the Technology Committee. Open a Brother\u2019s profile to invite him.</p>', 'html.parser'))

def app_brother_page():
    soup, root, css, title, script = load('MembersDirectory')
    for note in root.find_all(attrs={'role': 'note'}): note.extract()
    tag_responsive(root, True); add(root, 'app'); side_rule(root); side_exit(root)
    main = root.find('main'); main['id'] = 'main'; main['tabindex'] = '-1'
    for k in list(main.find_all(True, recursive=False)): k.decompose()
    main.append(BeautifulSoup('<div class="bro-profile" data-brother-profile><a class="bro-back" href="MembersDirectory.dc.html">'
        '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>Directory</a>'
        '<div class="bro-sheet"></div></div>', 'html.parser'))
    main.find(class_='bro-profile').insert(0, BeautifulSoup(acct_html('m-only acct-float'), 'html.parser'))
    root.append(BeautifulSoup(invite_data(), 'html.parser'))
    root.append(BeautifulSoup(data_scripts(), 'html.parser'))
    tabs = tabs_html('Directory'); add(tabs, 'app-tabs', 'm-only')
    body = str(root) + str(tabs)
    return final_html(fix_urls(page('Brother profile, Rho Kappa Sigma chapter app', css, body, body_class='is-app')))

def tabs_html(active):
    soup, root, *_ = load('MembersHomeMobile')
    nav = root.find('nav', attrs={'aria-label': 'Tabs'})
    out = BeautifulSoup(str(nav), 'html.parser').find('nav')
    for sp in out.find_all('span', recursive=False):
        label = sp.get_text(strip=True)
        on = label == active
        st = re.sub(r'color:#[0-9a-fA-F]{6}', 'color:%s' % ('#164f90' if on else '#3a3a3a'), sp.get('style', ''))
        a = soup.new_tag('a', href=TABS[label] + '.dc.html', style=st)
        if on: a['aria-current'] = 'page'
        for c in list(sp.contents): a.append(c.extract())
        svg = a.find('svg')
        if svg: svg['stroke'] = '#164f90' if on else '#3a3a3a'
        sp.replace_with(a)
    return out

def split_mounts(root):
    """Sections that still carry template syntax are rendered in the browser."""
    tpls, n = [], 0
    for sec in list(root.find_all(True, recursive=False)):
        h = str(sec)
        if '{{' in h or '<sc-' in h:
            n += 1; tid = 'tpl%d' % n
            for el in sec.find_all(True):
                if el.get('onclick'): el['data-on-click'] = el['onclick']; del el['onclick']
                for hint in [k for k in el.attrs if k.startswith('hint-')]: del el[hint]
            tpls.append('<template id="%s">%s</template>' % (tid, str(sec)))
            mount = BeautifulSoup('<div class="dc-mount" data-tpl="%s"></div>' % tid, 'html.parser').find('div')
            sec.replace_with(mount)
    return ''.join(tpls)

# ------------------------------------------------------------------ build
def build():
    if os.path.isdir(DIST): shutil.rmtree(DIST)
    os.makedirs(DIST); assets()
    for f in os.listdir(STATIC): shutil.copy(os.path.join(STATIC, f), os.path.join(DIST, f))
    banner = banner_html()
    for name in PUBLIC:
        soup, root, css, title, script = load(name)
        if name == 'Officers': root = officers(soup, root, script); soup = BeautifulSoup('', 'html.parser')
        do_banner(soup, root, name, banner); do_header(soup, root, name); do_footer(root)
        if name == 'Main':
            home_slides(soup, root)
            h1 = root.find('h1')
            if h1: add(h1, 'reveal-words')
        if name == 'Gallery': gallery(soup, root)
        if name == 'Directory': directory(soup, root)
        if name == 'ScholarshipApply':
            n = 0
            for lab in root.find_all('label'):
                if lab.find(['input', 'select', 'textarea']): continue
                fld = lab.find_next_sibling(['input', 'select', 'textarea'])
                if not fld: continue
                n += 1; fid = 'f%d' % n
                fld['id'] = fid; lab['for'] = fid
                if lab.get_text(strip=True).endswith('*'): fld['required'] = ''; fld['aria-required'] = 'true'
        de_slop(root, name); tag_responsive(root); tag_counts(root); add(root, 'page')
        if name == 'Donate': add(root, 'give-page')
        lazy_media(root); wrap_main(soup, root); tap_targets(root, root.find('main') or root)
        extra = ''
        if name in ('Contact', 'Donate'):
            tpls = split_mounts(root)
            extra = '%s\n<script>%s\nwindow.RKSComponent = Component;</script>\n' % (tpls, script.strip())
        html = page(title, css, str(root), '')
        if extra: html = html.replace('<script src="site.js"></script>\n', '<script src="site.js"></script>\n' + extra)
        open(os.path.join(DIST, SLUG[name] + '.html'), 'w', encoding='utf-8').write(final_html(fix_urls(html)))
    # sign-in
    soup, root, css, title, script = load('Members')
    note = root.find(attrs={'role': 'note'});
    if note: note.extract()
    signin(soup, root); tag_responsive(root, True)
    if not root.find('main'):
        inner = root.find(attrs={'data-signin': 'ask'}).parent
        inner.name = 'main'; inner['id'] = 'main'
    open(os.path.join(DIST, 'member-login.html'), 'w', encoding='utf-8').write(final_html(fix_urls(page(title, css, str(root)))))
    # app screens
    for name in APP:
        soup, root, css, title, script = load(name)
        for note in root.find_all(attrs={'role': 'note'}): note.extract()
        if name == 'MembersCommitteesBrowse': committees_browse(soup, root)
        am = root.find('main')
        if am: am['id'] = 'main'; am['tabindex'] = '-1'; tap_targets(root, am)
        de_slop(root, name); tag_responsive(root, True); add(root, 'app')
        main = root.find('main', recursive=False)
        if main:
            top = main.find(True, recursive=False)
            if top and 'border-bottom' in (top.get('style') or ''): add(top, 'app-top')
        if name == 'MembersDirectory': app_directory_cards(soup, root)
        if name == 'MembersProfile': app_profile_details(root)
        if name == 'MembersDocuments': app_documents(root)
        if name == 'MembersCommittees': files_tab(root); invite_bar(root); root.append(BeautifulSoup(invite_data(), 'html.parser'))
        if name == 'MembersDashboard': root.append(BeautifulSoup(invite_data(), 'html.parser'))
        if name == 'MembersAdminRoster': roster_birthday(root)
        side_rule(root); side_exit(root)
        if main:
            t2 = main.find(class_='app-top')
            if t2: t2.append(BeautifulSoup(acct_html('m-only acct-top'), 'html.parser'))
        body = ''
        if name in MOBILE:
            msoup, mroot, mcss, *_ = load(MOBILE[name])
            for note in mroot.find_all(attrs={'role': 'note'}): note.extract()
            nav = mroot.find('nav', attrs={'aria-label': 'Tabs'})
            if nav: nav.extract()
            add(mroot, 'm-only', 'app-m'); add(root, 'd-only')
            if name == 'MembersDashboard': app_welcome(soup, root, mroot)
            if name == 'MembersCommittees': files_tab(mroot); invite_bar(mroot)
            mcol = mroot.find('div'); mhead = mcol.find('div') if mcol else None
            mav = next((x for x in (mhead.find_all('span') if mhead else []) if x.get_text(strip=True) == 'BR'), None)
            if mav: mav.replace_with(BeautifulSoup(acct_html(), 'html.parser'))
            if not mroot.find('h1'):
                dh = root.find('h1')
                h = msoup.new_tag('h1'); add(h, 'sr-only'); h.string = dh.get_text(' ', strip=True) if dh else 'Chapter app'
                mroot.insert(0, h)
            mm = mroot.find('main') or mroot
            mm['id'] = 'main-m'
            tap_targets(mroot, mroot)
            body = str(root) + str(mroot)
        else:
            body = str(root)
        tabs = tabs_html(TAB_FOR.get(name, ''))
        add(tabs, 'app-tabs', 'm-only')
        body += str(tabs)
        open(os.path.join(DIST, SLUG[name] + '.html'), 'w', encoding='utf-8').write(final_html(fix_urls(page(title, css, body, body_class='is-app'))))
    open(os.path.join(DIST, 'app-brother.html'), 'w', encoding='utf-8').write(app_brother_page())
    open(os.path.join(DIST, 'app-12-inch-rule.html'), 'w', encoding='utf-8').write(app_rule_page())
    open(os.path.join(DIST, 'app-records-access.html'), 'w', encoding='utf-8').write(app_access_page())
    open(os.path.join(DIST, 'app-admin.html'), 'w', encoding='utf-8').write(app_admin_page())
    # interactive walkthrough for reviewers, served at /walkthrough/
    wt = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'walkthrough')
    if os.path.isdir(wt): shutil.copytree(wt, os.path.join(DIST, 'walkthrough'))
    # netlify extras
    open(os.path.join(DIST, '_headers'), 'w').write('/*\n  X-Frame-Options: SAMEORIGIN\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n/assets/*\n  Cache-Control: public, max-age=604800\n')
    open(os.path.join(DIST, '_redirects'), 'w').write('/home /index.html 301\n/members /member-login.html 301\n/app /app-home.html 301\n/tour /walkthrough/ 301\n')
    open(os.path.join(DIST, 'robots.txt'), 'w').write('User-agent: *\nDisallow: /\n')
    print('pages', len([f for f in os.listdir(DIST) if f.endswith('.html')]), 'missing link targets', sorted(MISSING))

if __name__ == '__main__':
    build()
