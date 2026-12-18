"""Makes the five long test menus for the read-menu bench (scripts/bench-read).

Every restaurant, dish and price here is made up: these are test menus, not real places.
Three come out as PDFs and two as phone-style photos (one JPEG per page, slightly tilted,
about 1,568 px on the long side, like the app sends them).

    python3 scripts/bench-read/make-menus.py OUT_DIR

Needs reportlab and Pillow (pip install reportlab pillow) and pdftoppm (poppler).
"""
import io, os, random, subprocess, sys
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from PIL import Image, ImageFilter

FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
BOLD = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
pdfmetrics.registerFont(TTFont("Sans", FONT if os.path.exists(FONT) else "Helvetica"))
pdfmetrics.registerFont(TTFont("SansBold", BOLD if os.path.exists(BOLD) else "Helvetica-Bold"))
rnd = random.Random(7)

def price(lo, hi):
    return f"€ {rnd.randint(lo * 2, hi * 2) / 2:.2f}".replace(".", ",")

def combos(heads, tails, descs, n, lo, hi):
    out, seen = [], set()
    while len(out) < n:
        name = f"{rnd.choice(heads)} {rnd.choice(tails)}".strip()
        if name in seen:
            continue
        seen.add(name)
        out.append((name, rnd.choice(descs), price(lo, hi)))
    return out

# ---- content -------------------------------------------------------------------------------
BRASSERIE = [
    ("Lunch · Broodjes", combos(["Desem", "Volkoren", "Turks brood", "Bagel", "Focaccia", "Croissant"],
        ["met oude kaas", "met gerookte zalm", "met kroketten", "met hummus", "met carpaccio", "met geitenkaas", "met eiersalade", "met pulled jackfruit", "met tonijnsalade", "met kip-pesto"],
        ["rucola, tomaat, mosterdmayo", "kappertjes, rode ui, dille", "truffelmayo, Parmezaan, pijnboompitten", "honing, walnoot, tijm", "Amsterdamse uitjes, augurk"], 22, 8, 15)),
    ("Lunch · Soepen & salades", combos(["Tomatensoep", "Erwtensoep", "Pompoensoep", "Salade", "Bowl", "Linzensoep"],
        ["van de dag", "met rookworst", "met gember en kokos", "geitenkaas", "Caesar", "poke zalm", "falafel", "burrata"],
        ["met brood en boter", "met croutons", "sesam, edamame, sojadressing", "granaatappel, munt"], 14, 7, 18)),
    ("Borrel", combos(["Bitterballen", "Kaasstengels", "Vlammetjes", "Nachos", "Oesters", "Olijven", "Gefrituurde inktvis", "Edamame", "Bittergarnituur", "Charcuterie"],
        ["(8 st.)", "(12 st.)", "met mosterd", "met guacamole", "met aioli", "gemengd", "", "van het huis"],
        ["om te delen", "met citroen", "pittig", "met chilisaus"], 18, 5, 24)),
    ("Diner · Voorgerechten", combos(["Steak tartaar", "Carpaccio", "Gamba's", "Burrata", "Zalm", "Paddenstoelen", "Bieten", "Coquilles"],
        ["klassiek", "pil pil", "met perzik", "tataki", "op toast", "geroosterd", "ceviche", "met beurre blanc"],
        ["kappertjes, eidooier, frietjes", "knoflook, peterselie, brood", "basilicum, olijfolie", "zoetzuur, wasabi, sesam"], 16, 11, 19)),
    ("Diner · Hoofdgerechten", combos(["Biefstuk", "Kalfsschenkel", "Zeebaars", "Risotto", "Hoen", "Schnitzel", "Vegan curry", "Spareribs", "Kabeljauw", "Lamsrack"],
        ["van de grill", "gestoofd", "met beurre noisette", "met paddenstoelen", "à la Wenen", "Thaise groene", "met honing-knoflook", "met mosselsaus", "met ratatouille"],
        ["met frites en salade", "met gratin en groenten", "met jasmijnrijst", "met puree en jus"], 22, 19, 34)),
    ("Desserts", combos(["Crème brûlée", "Dame blanche", "Chocolademousse", "Appeltaart", "Kaasplank", "Tiramisu", "Sorbet", "Cheesecake"],
        ["klassiek", "met slagroom", "van het huis", "met vanille-ijs", "drie soorten", "met rood fruit"],
        ["", "met espresso", "met warme chocoladesaus"], 12, 7, 15)),
    ("Bier", combos(["Brand", "Jopen", "Brouwerij 't IJ", "La Chouffe", "Duvel", "Leffe", "Oedipus", "Gulpener"],
        ["pils", "IPA", "weizen", "tripel", "blond", "dubbel", "0.0", "stout"], ["tap 25cl", "fles 33cl", "tap 50cl"], 20, 4, 8)),
    ("Wijn", combos(["Huiswijn", "Sauvignon Blanc", "Chardonnay", "Pinot Noir", "Primitivo", "Rioja", "Riesling", "Cava", "Rosé"],
        ["Loire", "Bourgogne", "Puglia", "Crianza", "Mosel", "Brut", "Provence", "Chili", "Zuid-Afrika"], ["glas / fles"], 20, 5, 45)),
    ("Fris & warm", combos(["Cola", "Fritz-kola", "Thee", "Cappuccino", "Verse munt", "Jus d'orange", "Gemberbier", "Tonic", "Latte"],
        ["", "zero", "groot", "havermelk", "vers geperst"], [""], 16, 3, 6)),
]

ITALIAN_COVER = ["Trattoria Sette", "Cucina di casa dal 1998", "", "Our story: Nonna Lucia came to Amsterdam with a suitcase of recipes. ",
                 "Everything is made fresh every morning. Open Tuesday to Sunday, 17:00 - 23:00.", "Ask us about allergens."]
ITALIAN = [
    ("Antipasti", combos(["Vitello", "Bruschetta", "Arancini", "Burrata", "Carpaccio", "Frittura", "Parmigiana", "Prosciutto", "Polpette"],
        ["tonnato", "al pomodoro", "al ragù", "con pesto", "di manzo", "di calamari", "di melanzane", "e melone", "della nonna"],
        ["", "capperi, rucola, Parmigiano", "con limone e aioli", "salsa di pomodoro, basilico"], 22, 8, 17)),
    ("Primi", combos(["Spaghetti", "Rigatoni", "Tagliatelle", "Pappardelle", "Gnocchi", "Linguine", "Ravioli", "Risotto", "Orecchiette", "Paccheri"],
        ["carbonara", "all'amatriciana", "al ragù di cinghiale", "cacio e pepe", "alle vongole", "al tartufo", "con 'nduja", "ai funghi porcini", "al nero di seppia", "con cime di rapa", "alla norma"],
        ["", "pasta fatta in casa", "piccante", "con pecorino romano"], 30, 14, 26)),
    ("Secondi", combos(["Saltimbocca", "Ossobuco", "Branzino", "Tagliata", "Pollo", "Costoletta", "Pesce spada", "Scaloppine"],
        ["alla romana", "alla milanese", "al forno", "di manzo", "alla cacciatora", "al limone", "alla griglia", "al marsala"],
        ["con patate al rosmarino", "con verdure di stagione", "con polenta", "con insalata"], 18, 21, 34)),
    ("Pizze", combos(["Margherita", "Diavola", "Quattro formaggi", "Capricciosa", "Napoletana", "Ortolana", "Tartufata", "Calzone", "Bianca", "Salsiccia"],
        ["", "con bufala", "speciale", "con burrata", "piccante", "e friarielli"],
        ["pomodoro, fior di latte, basilico", "salame piccante", "gorgonzola, taleggio, parmigiano", "funghi, prosciutto, carciofi"], 20, 11, 19)),
    ("Contorni & Dolci", combos(["Insalata", "Patate", "Tiramisù", "Panna cotta", "Cannoli", "Affogato", "Gelato", "Torta"],
        ["mista", "al forno", "della casa", "ai frutti di bosco", "siciliani", "al caffè", "tre gusti", "caprese"], [""], 18, 5, 11)),
    ("Vini bianchi", combos(["Vermentino", "Pinot Grigio", "Soave", "Falanghina", "Greco di Tufo", "Gavi", "Verdicchio", "Fiano"],
        ["di Sardegna", "delle Venezie", "Classico", "del Sannio", "di Gavi", "dei Castelli di Jesi", "di Avellino", "Riserva"], ["glas / fles"], 16, 6, 60)),
    ("Vini rossi", combos(["Chianti", "Barolo", "Montepulciano", "Nero d'Avola", "Primitivo", "Valpolicella", "Barbera", "Aglianico", "Amarone"],
        ["Classico", "DOCG", "d'Abruzzo", "Sicilia", "di Manduria", "Ripasso", "d'Asti", "del Vulture", "della Valpolicella"], ["glas / fles"], 20, 6, 95)),
    ("Bevande", combos(["Aperol", "Negroni", "Limoncello", "Grappa", "Peroni", "Moretti", "San Pellegrino", "Espresso", "Chinotto"],
        ["spritz", "classico", "della casa", "barricata", "0.0", "", "doppio", "aranciata"], [""], 20, 3, 13)),
]

IZAKAYA = [
    ("Small plates to share", combos(["Edamame", "Karaage", "Gyoza", "Takoyaki", "Agedashi tofu", "Tataki", "Korokke", "Nasu dengaku", "Ebi tempura", "Tsukune"],
        ["with yuzu salt", "spicy", "pork", "vegetable", "beef", "salmon", "with miso", "with ponzu", "with kewpie"],
        ["", "6 pieces", "to share", "chef's favourite"], 30, 5, 16)),
    ("Robata grill", combos(["Yakitori", "Wagyu", "Black cod", "Shiitake", "Pork belly", "Corn", "Chicken skin", "Octopus", "Asparagus"],
        ["skewer", "with tare", "saikyo miso", "with shichimi", "with butter soy", "yakiniku"], ["2 skewers", "per piece"], 22, 4, 24)),
    ("Sushi & sashimi", combos(["Salmon", "Tuna", "Yellowtail", "Eel", "Scallop", "Avocado", "Prawn", "Mackerel"],
        ["nigiri", "sashimi", "maki", "uramaki", "temaki", "aburi"], ["2 pieces", "5 pieces", "8 pieces"], 26, 5, 22)),
    ("Rice & noodles", combos(["Ramen", "Udon", "Donburi", "Fried rice", "Soba", "Onigiri"],
        ["tonkotsu", "shoyu", "miso", "katsu", "kimchi", "cold", "teriyaki chicken", "vegan"], [""], 14, 4, 19)),
    ("Sake, beer & highballs", combos(["Junmai", "Daiginjo", "Asahi", "Kirin", "Suntory highball", "Umeshu", "Yuzu sour", "Calpico", "Matcha"],
        ["sake 120ml", "bottle", "draft", "on the rocks", "soda", "latte", "lemonade"], [""], 22, 4, 15)),
]

GRANDCAFE = [
    ("Ontbijt", combos(["Uitsmijter", "Pannenkoek", "Yoghurt", "Croissant", "Eggs Benedict", "Omelet", "Avocado toast", "Wentelteefjes"],
        ["ham-kaas", "naturel", "met granola", "met jam", "met zalm", "met spinazie", "met spek", "met fruit"], [""], 18, 6, 15)),
    ("Lunch", BRASSERIE[0][1][:20] + BRASSERIE[1][1][:12]),
    ("Hapjes", BRASSERIE[2][1]),
    ("Diner", BRASSERIE[3][1][:12] + BRASSERIE[4][1]),
    ("Kindermenu", combos(["Frietjes", "Pannenkoek", "Kipnuggets", "Pasta", "Poffertjes", "Tosti"],
        ["met appelmoes", "met suiker", "met friet", "tomatensaus", "met boter", "kaas"], [""], 10, 5, 10)),
    ("Desserts & gebak", BRASSERIE[5][1] + combos(["Appeltaart", "Worteltaart", "Brownie", "Tompouce", "Bananenbrood"], ["", "met slagroom", "warm", "vegan"], [""], 10, 4, 7)),
    ("Dranken", BRASSERIE[6][1] + BRASSERIE[8][1]),
    ("Wijn & cocktails", BRASSERIE[7][1] + combos(["Espresso martini", "Mojito", "Gin tonic", "Pornstar martini", "Margarita", "Old fashioned"], ["", "virgin", "huis", "spicy"], [""], 12, 9, 14)),
]

BURGERBAR = [
    ("Burgers", combos(["Classic", "Cheese", "Bacon", "Smokey BBQ", "Truffle", "Chicken", "Beyond", "Double", "Jalapeño", "Blue cheese", "Mushroom swiss", "Fish"],
        ["burger", "smash", "deluxe", "stack"], ["brioche, pickles, house sauce", "cheddar, crispy onion", "with fries +3"], 30, 12, 21)),
    ("Sides & loaded fries", combos(["Fries", "Sweet potato fries", "Onion rings", "Mac & cheese", "Coleslaw", "Wings", "Corn ribs", "Loaded fries"],
        ["", "truffle-parmesan", "chili cheese", "buffalo", "bbq", "with pulled pork", "vegan"], [""], 22, 4, 12)),
    ("Salads & bowls", combos(["Caesar", "Poke", "Buddha", "Cobb", "Greek"], ["salad", "bowl", "with chicken", "with tofu"], [""], 10, 12, 16)),
    ("Shakes & desserts", combos(["Milkshake", "Brownie", "Sundae", "Churros", "Cookie dough"], ["vanilla", "chocolate", "salted caramel", "Oreo", "strawberry", "peanut butter"], [""], 16, 5, 9)),
    ("Bier van de tap", combos(["Maallust", "Uiltje", "Oersoep", "Kompaan", "Two Chefs", "Vandestreek", "De Kromme Haring", "Eem"],
        ["Pils", "IPA", "NEIPA", "Saison", "Weizen", "Pale ale", "Stout", "Sour", "Tripel"], ["25cl", "40cl", "pint"], 36, 4, 9)),
    ("Bier op fles", combos(["Westmalle", "Chimay", "Rochefort", "Orval", "La Trappe", "Tripel Karmeliet", "Brewdog", "Lagunitas", "Mikkeller"],
        ["Dubbel", "Tripel", "8", "10", "Quadrupel", "Blauw", "Punk IPA", "IPA", "Hazy"], ["33cl"], 36, 5, 11)),
    ("Fris & cocktails", BRASSERIE[8][1] + combos(["Aperol", "Moscow", "Paloma", "Whiskey"], ["spritz", "mule", "sour", "lemonade"], [""], 8, 9, 13)),
]

# ---- typesetting -------------------------------------------------------------------------------
def draw_pdf(path, title, sections, per_page, columns=1, cover=None):
    w, h = A4
    c = canvas.Canvas(path, pagesize=A4)
    c.setTitle(title)
    if cover:
        c.setFont("SansBold", 30); c.drawCentredString(w / 2, h - 250, cover[0])
        c.setFont("Sans", 13)
        for i, line in enumerate(cover[1:]):
            c.drawCentredString(w / 2, h - 290 - i * 20, line)
        c.showPage()
    lines = []
    for head, items in sections:
        lines.append(("head", head, "", ""))
        lines += [("item", n, d, p) for n, d, p in items]
    pages = [lines[i:i + per_page] for i in range(0, len(lines), per_page)]
    truth = ([{"food": 0, "drinks": 0}] if cover else []) + [
        {"food": sum(1 for k, *_ in pg if k == "item" and not is_drink(sec)), "drinks": sum(1 for k, *_ in pg if k == "item" and is_drink(sec))}
        for pg, sec in zip(pages, page_sections(lines, per_page))]
    for pno, page in enumerate(pages):
        c.setFont("SansBold", 11); c.drawString(40, h - 30, title)
        c.setFont("Sans", 8); c.drawRightString(w - 40, h - 30, f"{pno + 1}")
        col_w = (w - 80) / columns
        rows = -(-len(page) // columns)
        step = min(34, (h - 90) / max(rows, 1))
        for i, (kind, name, desc, pr) in enumerate(page):
            col, row = divmod(i, rows)
            x, y = 40 + col * col_w, h - 60 - row * step
            if kind == "head":
                c.setFont("SansBold", 13); c.drawString(x, y, name.upper())
            else:
                c.setFont("SansBold", 9.5); c.drawString(x, y, name)
                c.setFont("Sans", 9.5); c.drawRightString(x + col_w - 12, y, pr)
                if desc:
                    c.setFont("Sans", 8); c.drawString(x + 6, y - 11, desc)
        c.showPage()
    c.save()
    return truth

DRINK_WORDS = ("bier", "wijn", "fris", "dranken", "vini", "bevande", "sake", "shakes", "cocktails")
def is_drink(section):
    return any(w in section.lower() for w in DRINK_WORDS) and "dessert" not in section.lower()

def page_sections(lines, per_page):
    """The section each page starts in (good enough for counting food against drinks)."""
    out, current = [], ""
    for i in range(0, len(lines), per_page):
        for k, name, *_ in lines[i:i + per_page]:
            if k == "head":
                current = name
                break
        out.append(current)
    return out

def photos(pdf_path, out_prefix):
    subprocess.run(["pdftoppm", "-r", "190", "-jpeg", pdf_path, out_prefix], check=True)
    d = os.path.dirname(out_prefix)
    files = sorted(f for f in os.listdir(d) if f.startswith(os.path.basename(out_prefix)) and f.endswith(".jpg"))
    for f in files:
        p = os.path.join(d, f)
        im = Image.open(p).convert("RGB")
        im = im.rotate(rnd.uniform(-2.5, 2.5), expand=True, fillcolor=(205, 198, 185))
        im.thumbnail((1568, 1568))
        im = im.filter(ImageFilter.GaussianBlur(0.6))
        im.save(p, "JPEG", quality=78)
    os.remove(pdf_path)
    return files

if __name__ == "__main__":
    out = sys.argv[1] if len(sys.argv) > 1 else "bench-menus"
    os.makedirs(out, exist_ok=True)
    truth = {}
    truth["1-brasserie-oostkant.pdf"] = draw_pdf(f"{out}/1-brasserie-oostkant.pdf", "Café De Oostkant", BRASSERIE, 22)
    truth["2-trattoria-sette.pdf"] = draw_pdf(f"{out}/2-trattoria-sette.pdf", "Trattoria Sette", ITALIAN, 16, cover=ITALIAN_COVER)
    truth["3-izakaya-kumo.pdf"] = draw_pdf(f"{out}/3-izakaya-kumo.pdf", "Izakaya Kumo", IZAKAYA, 22, columns=2)
    for name, title, secs, per in [("4-grandcafe-lindeboom", "Grand Café Lindeboom", GRANDCAFE, 24), ("5-burgerbar-utrecht", "Burger & Bier Utrecht", BURGERBAR, 22)]:
        os.makedirs(f"{out}/{name}", exist_ok=True)
        truth[name] = draw_pdf(f"{out}/{name}/all.pdf", title, secs, per)
        photos(f"{out}/{name}/all.pdf", f"{out}/{name}/page")
    # What is on each page, so the bench can check how much the reader found (and simulate without a key).
    import json
    with open(f"{out}/truth.json", "w") as f:
        json.dump(truth, f, indent=1)
    for s, secs in [("brasserie", BRASSERIE), ("trattoria", ITALIAN), ("izakaya", IZAKAYA), ("grandcafe", GRANDCAFE), ("burgerbar", BURGERBAR)]:
        print(s, sum(len(i) for _, i in secs), "dishes and drinks")
