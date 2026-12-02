"""Karate-Fibel (HTML) -> public/data/fibel.json für den Karate-Do Trainer.

Aufruf: python3 -I fibel_convert.py <karate_fibel.html> <katas.json> <fibel.json>
"""
import json
import re
import sys

from bs4 import BeautifulSoup, Comment

src, katas_path, out_path = sys.argv[1:4]
soup = BeautifulSoup(open(src, encoding='utf-8').read(), 'html.parser')
katas = json.load(open(katas_path, encoding='utf-8'))
kata_by_name = {k['name'].lower(): k for k in katas}
corrections = []


def clean(node):
    """Inline-Styles, Event-Handler und Kommentare entfernen; Bilder separat behandeln."""
    for c in node.find_all(string=lambda s: isinstance(s, Comment)):
        c.extract()
    for el in node.find_all(True):
        for attr in list(el.attrs):
            if attr == 'style' or attr.startswith('on'):
                del el[attr]
    return node


def inner_html(node):
    return ''.join(str(c) for c in node.contents).strip()


def text_of(node):
    return re.sub(r'\s+', ' ', node.get_text(' ')).strip()


chapters = []
current = None
container = soup.select_one('.container')
for el in container.find_all(['h2', 'div'], recursive=False):
    classes = el.get('class', [])
    if el.name == 'h2' and 'chapter-title' in classes:
        kanji = el.select_one('.kanji-large')
        kanji_text = kanji.get_text(strip=True) if kanji else ''
        if kanji:
            kanji.extract()
        title = el.get_text(' ', strip=True)
        m = re.match(r'(\d+)\.\s*(.*)', title)
        current = {
            'id': el['id'],
            'number': int(m.group(1)),
            'title': m.group(2).strip(),
            'kanji': kanji_text,
            'entries': [],
        }
        chapters.append(current)
        continue
    if current is None or not el.get('id'):
        continue
    # Zuordnung nach Position im Dokument (data-chapter war bei der Happo-Grafik falsch: kapitel-10)
    if el.get('data-chapter') and el['data-chapter'] != current['id']:
        corrections.append(f"„{el['id']}“ stand per data-chapter in {el['data-chapter']}, gehört aber zu {current['id']}")

    clean(el)
    image = None
    img = el.find('img')
    if img:
        image = img['src'].split('/')[-1]
        img_container = img.find_parent(class_='entry-image-container') or img
        img_container.extract()

    if 'entry-card' in classes:
        if el['id'].startswith('kata-'):
            continue  # Kata-Kapitel wird aus den App-Daten erzeugt (siehe unten)
        variant = next((c for c in classes if c != 'entry-card'), '')
        body = el.select_one('.entry-body')
        entry = {
            'id': el['id'],
            'kind': 'entry',
            'variant': variant,
            'title': el.select_one('.entry-title-group h3').get_text(strip=True),
            'subtitle': (el.select_one('.entry-subtitle') or soup.new_tag('x')).get_text(strip=True),
            'kanji': (el.select_one('.entry-kanji') or soup.new_tag('x')).get_text(strip=True),
            'html': inner_html(body),
        }
    elif 'fibel-box' in classes:
        variant = next((c for c in classes if c != 'fibel-box'), '')
        title_el = el.select_one('.fibel-box-title')
        title = title_el.get_text(strip=True)
        title_el.extract()
        # Führendes Emoji als Icon abtrennen
        m = re.match(r'^(\W+?)\s+(.*)$', title)
        icon, title = (m.group(1), m.group(2)) if m and not m.group(1).isalnum() else ('', title)
        entry = {'id': el['id'], 'kind': 'box', 'variant': variant, 'icon': icon, 'title': title,
                 'subtitle': '', 'kanji': '', 'html': inner_html(el)}
    else:
        continue
    if image:
        entry['image'] = image
    entry['text'] = text_of(BeautifulSoup(entry['html'], 'html.parser'))
    current['entries'].append(entry)

# ---------- Kata-Kapitel: Fibel-Texte je Kata, Stammdaten kommen aus katas.json ----------
kata_texts = {}
for card in soup.select('.entry-card[id^="kata-"]'):
    if card['id'] == 'kata-uebersicht':
        continue
    name = re.sub(r'^\d+\.\s*', '', card.select_one('h3').get_text(strip=True))
    k = kata_by_name.get(name.lower())
    if not k:
        raise SystemExit(f'Kata „{name}“ nicht in katas.json gefunden')
    # Fibel-Kopfdaten mit App-Daten vergleichen (App gilt als richtig)
    meta = card.select_one('.entry-body p').get_text(' ', strip=True)
    moves = re.search(r'Moves:\s*(\d+)', meta)
    if moves and int(moves.group(1)) != k['movements']:
        corrections.append(f"{k['name']}: Moves {moves.group(1)} (Fibel) → {k['movements']} (App)")
    fkanji = card.select_one('.entry-kanji').get_text(strip=True)
    if fkanji != k['kanji']:
        corrections.append(f"{k['name']}: Kanji {fkanji} (Fibel) → {k['kanji']} (App)")
    paras = card.select('.entry-body > p')
    kata_texts[k['id']] = {
        'subtitle': card.select_one('.entry-subtitle').get_text(strip=True),
        'description': paras[-1].get_text(' ', strip=True) if len(paras) > 1 else '',
    }
missing = [k['name'] for k in katas if k['id'] not in kata_texts]
if missing:
    raise SystemExit(f'Fibel-Text fehlt für: {missing}')

ch10 = next(c for c in chapters if c['number'] == 10)
ch10['kata'] = True
ch10['entries'] = []  # Übersicht und Kata-Einträge erzeugt die App aus katas.json + kata-Texten

# ---------- Inhaltliche Korrekturen ----------
def fix(entry_id, old, new, note):
    for c in chapters:
        for e in c['entries']:
            if e['id'] == entry_id and old in e['html']:
                e['html'] = e['html'].replace(old, new)
                e['text'] = text_of(BeautifulSoup(e['html'], 'html.parser'))
                corrections.append(note)
                return
    raise SystemExit(f'Korrektur nicht anwendbar: {note}')

fix('shoto-niju-kun',
    '19. 線の伸縮、体の軽重、技の緩急を忘れるな (Chikara no shinshoku, karada no keiju, waza no kankyu wo wasuruna)',
    '19. 力の強弱、体の伸縮、技の緩急を忘るな (Chikara no kyōjaku, karada no shinshuku, waza no kankyū wo wasuruna)',
    'Shoto Niju Kun Nr. 19: Kanji passten nicht zur Lesung (線/軽重) → 力の強弱、体の伸縮、技の緩急を忘るな')
fix('shoto-niju-kun',
    'Vergiss nie das Anspannen und Entspannen der Kraft, das Leicht- und Schwer-Machen des Körpers sowie die Langsamkeit und Schnelligkeit der Technik.',
    'Vergiss nie die Stärke und Schwäche der Kraft, das Strecken und Zusammenziehen des Körpers sowie die Langsamkeit und Schnelligkeit der Technik.',
    'Shoto Niju Kun Nr. 19: Übersetzung an die korrigierte Fassung angepasst')
fix('shoto-niju-kun',
    'Fülle (Kyo) und Leere (Jitsu)',
    'Leere (Kyo) und Fülle (Jitsu)',
    'Shoto Niju Kun Nr. 14: Kyo (虚) ist die Leere/Schwäche, Jitsu (実) die Fülle – waren vertauscht')

header = soup.select_one('header')
result = {
    'title': 'Karate-Fibel',
    'kanji': '空手道',
    'subtitle': header.select_one('.subtitle').get_text(strip=True),
    'cover': 'deckblatt.png',
    'chapters': chapters,
    'kata': kata_texts,
}
json.dump(result, open(out_path, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print(f"{len(chapters)} Kapitel, {sum(len(c['entries']) for c in chapters)} Einträge, {len(kata_texts)} Kata-Texte")
print('Korrekturen/Abweichungen:')
for c in corrections:
    print(' -', c)
