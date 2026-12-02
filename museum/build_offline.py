"""Build the exhibit galleries, the illustrated field guide, and the offline hall."""

import base64
from html import escape
import json
from pathlib import Path
import re
from xml.etree import ElementTree

ROOT = Path(__file__).resolve().parent
COLLECTION = ROOT / "collection"
WINGS = (
    ("contest", "Obfuscated C", "westley"),
    ("sound", "Sound and small machines", "bytebeat"),
    ("human", "Human traces", "fontemon"),
    ("substrates", "Unlikely computers", "jacquard-portrait"),
)
NS = "{http://www.w3.org/2000/svg}"
TEXTILE_VIEWS = (
    ("Full textile", "silk.webp", "Woven portrait of Jacquard sitting beside a curtained window."),
    ("Window", "silk-window.webp", "Detail of the translucent curtain and the panes visible through it."),
    ("Face", "silk-face.webp", "Detail of Jacquard’s face, with highlights and shadows woven in silk."),
)


def replace_region(text, label, contents, js=False):
    start, end = ("/* ", " */") if js else ("<!-- ", " -->")
    before = start + label + ":start" + end
    after = start + label + ":end" + end
    head, marker, tail = text.partition(before)
    _, closing, rest = tail.partition(after)
    if not marker or not closing:
        raise ValueError(f"Missing {label} boundary")
    return head + marker + "\n" + contents + "\n" + closing + rest


def image_data(path):
    mime = {".webp": "image/webp", ".svg": "image/svg+xml"}[path.suffix]
    data = base64.b64encode(path.read_bytes()).decode("ascii")
    return f"data:{mime};base64,{data}"


def image_tag(filename, alt, hidden=False):
    attrs = ' hidden' if hidden else ''
    return f'<img loading="lazy" src="collection/plates/{filename}" alt="{escape(alt)}"{attrs}>'


def sources(record):
    links = [f'<a class="wing-source" href="{escape(record["source"])}">{escape(record["sourceLabel"])} ↗</a>']
    if record.get("source2"):
        label = escape(record["source2Label"])
        links.append(f'<a class="wing-source" href="{escape(record["source2"])}">{label} ↗</a>')
    return " &nbsp; ".join(links)


def textile_viewer():
    pictures = "".join(image_tag(file, alt, i != 0) for i, (_, file, alt) in enumerate(TEXTILE_VIEWS))
    buttons = "".join(
        f'<button type="button" aria-pressed="{str(i == 0).lower()}">{label}</button>'
        for i, (label, _, _) in enumerate(TEXTILE_VIEWS)
    )
    return (f'<figure class="textile-study"><div class="textile-frame">{pictures}</div>'
            f'<div class="textile-controls" role="group" aria-label="Textile detail" hidden>{buttons}</div>'
            '<figcaption class="textile-credit">The Metropolitan Museum of Art · 31.124 · Public domain</figcaption></figure>')


def make_case(record, featured):
    key = record["id"]
    text = {field: escape(str(value)) for field, value in record.items()}
    info = f'<p class="wing-metadata">{text["year"]} · {text["maker"]}</p><h3>{text["title"]}</h3>'
    image = image_tag(record["plate"], record["alt"])
    if featured:
        instrument = textile_viewer() if key == "jacquard-portrait" else (
            f'<div id="study-{key}"><div class="static-plate">{image}</div><div class="live-study"></div></div>'
        )
        if key == "perlin-marble":
            instrument += '<p class="model-credit">Museum study · Original vase and material</p>'
        return (f'<article class="feature-case" id="case-{key}"><div>{info}'
                f'<p class="wall-prose">{text["history"]}</p><p class="wall-prose">{text["mechanism"]}</p>'
                f'{sources(record)}</div><div class="feature-instrument">{instrument}</div></article>')
    return (f'<article class="cabinet-object" id="case-{key}">{image}<div class="cabinet-copy">{info}'
            f'<p>{text["history"]}</p><details><summary>How it works</summary><p>{text["mechanism"]}</p>'
            f'{sources(record)}</details></div></article>')


def make_card(record, floor):
    plate = COLLECTION / "plates" / record["plate"]
    return {
        "id": record["id"], "floor": floor, "title": record["title"],
        "original": f'{record["maker"]} · {record["year"]}',
        "media": "Woven silk" if plate.suffix == ".webp" else "Illustrated study",
        "stage": "On view", "label": record["history"], "citation": escape(record["citation"]),
        "img": image_data(plate), "alt": record["alt"],
        "body": f'<p><strong>How it works.</strong> {escape(record["mechanism"])}</p>'
                f'<p>{escape(record["rights"])}</p>{sources(record)}',
        "snippetNote": record["interaction"],
        "caption": "The Metropolitan Museum of Art · 31.124 · Public domain" if plate.suffix == ".webp" else None,
    }


def pack_hall(page):
    page = re.sub(
        r'<link rel="stylesheet" href="([^"]+)">',
        lambda tag: "<style>" + (ROOT / tag[1]).read_text() + "</style>", page,
    )
    page = re.sub(
        r'<script src="([^"]+)"></script>',
        lambda tag: "<script>" + (ROOT / tag[1]).read_text() + "</script>", page,
    )
    page = re.sub(r'src="(collection/plates/[^"]+)"', lambda tag: f'src="{image_data(ROOT / tag[1])}"', page)
    (ROOT / "sculpture-hall.html").write_text(page)


def build():
    guide_path = COLLECTION / "field-guide.html"
    guide = guide_path.read_text()
    founding = json.loads(re.search(r"^const cards=(.*);$", guide, re.MULTILINE)[1])
    old_floors = 1 + max(card["floor"] for card in founding)
    known = {card["id"] for card in founding}
    new_cards, rooms, sections, directory = [], {}, [], []
    notes = ["## Four new galleries", "", "All objects below are on view in the scrolling museum. "
             "Each label links to the object’s creator, contest archive, publisher or holding institution."]
    for index, (key, title, featured_id) in enumerate(WINGS):
        records = json.loads((COLLECTION / "accessions" / f"{key}.json").read_text())
        notes.extend(["", f"### {title}"])
        examples, feature, extra_feature = [], None, ""
        for record in records:
            accession = record["id"]
            if accession in known or not re.fullmatch(r"[a-z0-9-]+", accession):
                raise ValueError(f"Invalid or duplicate accession: {accession}")
            known.add(accession)
            if accession == "jacquard-portrait":
                _, record["plate"], record["alt"] = TEXTILE_VIEWS[0]
            else:
                record["plate"] = accession + ".svg"
                svg = ElementTree.parse(COLLECTION / "plates" / record["plate"])
                record["alt"] = svg.findtext(NS + "desc") or record["mark"]
            if accession == featured_id:
                feature = make_case(record, True)
            elif accession == "perlin-marble":
                extra_feature = make_case(record, True)
            else:
                examples.append(make_case(record, False))
            new_cards.append(make_card(record, old_floors + index))
            rooms[accession] = "case-" + accession
            notes.extend(["", f'#### {record["title"]}', "", f'{record["maker"]} · {record["year"]}', "",
                          record["history"] + " " + record["mechanism"], "",
                          record["interaction"] + " " + record["rights"], "",
                          f'[Visit the exhibit](../index.html#case-{accession}) · '
                          f'[{record["citation"]}]({record["source"]})'])
            if record.get("source2"):
                notes[-1] += f' · [{record["source2Label"]}]({record["source2"]})'
        if not feature:
            raise ValueError(f"Feature absent from {key}")
        directory.append(f'<a href="#wing-{key}">{title} ↘</a>')
        credit = "Collection photograph and museum diagrams" if key == "substrates" else "Museum studies"
        sections.append(f'<section class="new-wing wing-{key}" id="wing-{key}" aria-labelledby="wing-title-{key}">'
                        f'<div class="col-wrap"><div class="wing-top"><span class="wing-label">{len(records)} objects · {credit}</span>'
                        f'<a href="#collection">Directory ↑</a></div><h2 id="wing-title-{key}">{title}</h2>'
                        f'{feature}<div class="cabinet-grid">\n' + "\n".join(examples) + f'\n</div>{extra_feature}</div></section>')

    index_path = ROOT / "index.html"
    page = replace_region(index_path.read_text(), "new-wings", "\n".join(sections))
    page = replace_region(page, "wing-directory", '<nav class="wing-directory" aria-label="More galleries">'
                          + "".join(directory) + "</nav>")
    page = re.sub(r"All \d+ catalogue records", f"All {len(known)} catalogue records", page)
    index_path.write_text(page)
    pack_hall(page)

    def js(data):
        return json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("<", r"\u003c")
    additions = (f'floors.push(...{js([title for _, title, _ in WINGS])});\n'
                 f'cards.push(...{js(new_cards)});\nObject.assign(installedRooms,{js(rooms)});')
    guide = replace_region(guide, "accessions", additions, js=True)
    guide = re.sub(r'(<script data-embedded-source="([^"]+)">).*?(</script>)',
                   lambda tag: tag[1] + (COLLECTION / tag[2]).read_text() + tag[3], guide, flags=re.DOTALL)
    guide_path.write_text(guide)
    catalogue = COLLECTION / "catalogue.md"
    catalogue.write_text(replace_region(catalogue.read_text(), "new-wings", "\n".join(notes)))


if __name__ == "__main__":
    build()
