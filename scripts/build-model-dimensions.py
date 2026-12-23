"""Render a readable, static dimension page from the reviewed JSON registry."""
import hashlib
import json
import shutil
import sys
from html import escape
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / 'trzy-domy-3d/model-dimensions.json'
registry = json.loads(SOURCE.read_text())


def number(value):
    return f'{value:.6f}'.rstrip('0').rstrip('.').replace('.', ',')


driveway_area = number(round(next(d['values'][3] for d in registry['details'] if d['id'] == 'driveway-193'), 2))


def dimensions(values):
    return ' × '.join(number(value) for value in values)


def cm(metres):
    return number(metres * 100) + ' cm'


def table(headers, rows):
    head = ''.join(f'<th scope="col">{escape(text)}</th>' for text in headers)
    body = ''.join('<tr>' + ''.join(f'<td>{escape(str(cell))}</td>' for cell in row) + '</tr>' for row in rows)
    return f'<div class="table-scroll"><table><thead><tr>{head}</tr></thead><tbody>{body}</tbody></table></div>'


def section(title, content):
    return f'<section><h2>{escape(title)}</h2>{content}</section>'


def context_building_rows(buildings):
    rows=[]
    for b in buildings:
        rows.extend([
            ['Powierzchnia obrysu', number(b['footprintAreaM2'])+' m²', 'EGiB, osiem narożników'],
            ['Długości kolejnych odcinków ścian', '; '.join(number(v)+' m' for v in b['edgeLengthsM']), 'obliczone z współrzędnych EGiB'],
            ['Kondygnacje modelu', str(b['assumedStoreys'])+' × '+number(b['assumedStoreyHeightM'])+' m', 'uzgodnione założenie użytkownika'],
            ['Góra ścian / attyka / kominy', ' / '.join(number(v) for v in [b['wallHeightM'],b['roofEdgeHeightM'],b['chimneyTopM']])+' m', 'założenie modelu']])
    return rows


visible_houses = [h for h in registry['houses'] if h['parcel'] != '191']
visible_houses.extend(dict(h, parcel='191') for h in registry['parcel191Designs'])
content = section('Domy', table(['Działka / projekt', 'Gabaryt katalogowy W × D (m)', 'Najwyższy punkt modelu Z (m)'], [
    [f"/{h['parcel']} · {h['name']}", dimensions(h['catalogueEnvelopeM'].values()), number(h['modelMaxZM'])]
    for h in visible_houses]))
content += section('Kontekst z Geoportalu — budynek /41', '<p>Obrys z powiatowej EGiB; dokładność położenia nie została podana przez usługę. Źródło nie zawiera wysokości ani liczby kondygnacji. Elewacja, balkony i kominy są poglądowe według zdjęć.</p>' + table(
    ['Element', 'Wymiar / wartość', 'Podstawa'], context_building_rows(registry['contextBuildings'])))
content += section('Dodatkowe działki i droga /133', '<p>W stanie bazowym /192 jest niezabudowana. Warstwa „Przyszła zabudowa” pokazuje proponowaną stodołę przy /133. Droga ma pełny urzędowy obrys, bez buforowania i poszerzania; jest to działka drogowa, nie deklaracja szerokości jezdni.</p>' + table(
    ['Działka', 'Powierzchnia geometrii (m²)', 'Długości boków (m)'], [
        ['/'+p['parcel'], number(p['areaM2']), '; '.join(number(v) for v in p['edgeLengthsM'])]
        for p in [*registry['contextParcels'], registry['road']]]))
if 'woodyPlanting' in registry:
    rule = registry['woodyPlanting']
    planting = json.loads((SOURCE.parent / rule['dataFile']).read_text())
    icon_plot = next(p for p in planting['parcels'] if p['id'] == '193')
    shrub_area = icon_plot['rainGardenWoodyM2']
    bed_area = icon_plot['plantedAreaM2'] - shrub_area
    rows = []
    for parcel in planting['parcels']:
        area, planted = parcel['areaM2'], parcel['plantedAreaM2']
        required = area * rule['minimumPercent'] / 100
        rows.append(['/' + parcel['id'], number(round(area, 2)), number(round(required, 2)),
                     number(round(planted, 2)), number(round(planted / area * 100, 2)),
                     number(round(planted - required, 2))])
    content += section('Drzewa i krzewy na działkach budowlanych',
        '<p>MPZP wymaga obsadzenia drzewami i krzewami co najmniej 30% terenu każdej działki. '
        'Bilans koncepcji obejmuje grunt w granicach zaprojektowanych nasadzeń. '
        'Obrysy są wspólne dla rzutu i modelu 3D. Trawnik i powierzchnię wspólnego ogrodu pominięto.</p>'
        + table(['Działka', 'Powierzchnia (m²)', 'Wymagane 30% (m²)', 'Nasadzenia (m²)',
                 'Udział (%)', 'Zapas (m²)'], rows)
        + f'<p>Na /193 dwie grupy skrzynek deszczowych są pod trawnikiem. Przy garażu ogród deszczowy łączy się z rabatą. Bilans nasadzeń obejmuje {number(round(bed_area, 2))} m² rabat i {number(round(shrub_area, 2))} m² zajęte przez osiem krzewów w niecce. Stanowiska krzewów omijają urządzenia i dojścia do pokryw. '
        'Udział nasadzeń w tabeli uwzględnia te wyłączenia.</p>'
        + '<p><a href="plan-kontrolny.svg">Rzut nasadzeń</a> · <a href="woodland-plan.json">Obrysy i bilans (JSON)</a> · '
        '<a href="https://bip.zukowo.pl/api/files/108363#page=3">Uchwała XLV/781/2002, pkt 1.4 lit. a</a></p>')
content += section('Aktualny układ wspólnego ogrodu', '<p>Układ źródłowy edytora 2D pochodzi z pliku moj-ogrod (1).json. Wariant 3D na /191 przesuwa saunę z podestem o 2 m, zmienia obrys piasku i zastępuje część płotu żywopłotem.</p>' + table(
    ['Parametr', 'Wartość'], [
        ['Powierzchnia wspólna w 3D (m²)', number(registry['sharedGardenVariant191']['areaM2'])],
        ['Powierzchnia wspólna w układzie 2D (m²)', number(registry['sharedAreaM2'])],
        ['Rezerwa przejścia w układzie 2D (m²)', number(registry['sharedLayout']['sourceMetrics']['walkwayArea'])],
        ['Długość stałego płotu w układzie 2D (m)', number(registry['sharedLayout']['sourceMetrics']['fenceLength'])],
        ['Furtki w 3D', '2 × 1,2 m + przejście w żywopłocie /191'],
        ['Piasek — gabaryt przed zaokrągleniem (m)', '10 × 6,5']]))
content += section('Wyposażenie — rzut i pełny model', '<p>Rzut nie obejmuje wystających detali. Gabaryt 3D obejmuje np. parapet, uchwyty i siatkę; jest mierzony w osiach obiektu, po usunięciu jego obrotu na działce.</p>' + table(
    ['Obiekt / działka', 'Rzut W × D (m)', 'Pełny model W × D × H (m)', 'Podstawa wymiaru'], [
        [f"{o['name']} · {'trójstyk' if o['parcel'] == 'shared' else '/' + o['parcel']}", dimensions(o['planFootprintM']), dimensions(o['boundsLocalM']['size']), o['source']]
        for o in registry['objects']]))
content += section('Detale i przyjęte wymiary', table(['Element', 'Wymiary / parametry', 'Podstawa'], [
    [d['name'], '; '.join(f'{label}: {number(value)}' for label, value in zip(d['labels'], d['values'])), d['source']]
    for d in registry['details'] if d['id'] not in {'pergola-191', 'rooflights-191'}]))
content += '<div id="oczyszczalnia"></div>' + section('Instalacje /193', '''
<p>Model łączy rysunki instalacji S01–S05 i E-01–E-05 z wyposażeniem wybranym dla /193. Trasy przewodów i połączenia urządzeń są poglądowe.</p>
<p>Wybierz „Widoki i sterowanie” → „Instalacje”, a następnie układ i kondygnację. Zbiornik BioDisc i tunele zajmują zakątek przy garażu. Zbiornik w pasie między domem a działką /190 ma przelew do dwóch grup skrzynek pod trawnikiem. Dwa zachodnie spusty mają odrębny odbiornik w zagłębionej rabacie przy garażu. W zwykłym widoku można odnaleźć pokrywę zbiornika, studzienkę rozdzielczą i dwie niskie wywiewki. Włączenie „Opisów” pokazuje odcinki do najbliższej granicy. Kliknięcie opisu zbiornika prowadzi do podstawy pomiaru i przepisów. W widoku instalacji można prześledzić drogę wody i ścieków pod ziemią.</p>
<p><strong>Co się stanie, gdy powstanie kanalizacja?</strong> Jeżeli przed budową dostępnej sieci na działce działa już legalnie wykonana przydomowa oczyszczalnia spełniająca wymagania odrębnych przepisów, art. 5 ust. 1 pkt 2 zwalnia nieruchomość z obowiązku późniejszego przyłączenia. Przy szczelnym szambie zmiana planu 05029z przewiduje po wykonaniu sieci likwidację zbiornika i podłączenie budynku. <a href="https://eli.gov.pl/api/acts/DU/2025/733/text/U/D20250733Lj.pdf">Ustawa o utrzymaniu czystości i porządku w gminach</a> · <a href="https://bip.zukowo.pl/api/files/108360">Uchwała IV/52/2006, § 1 ust. 2</a>.</p>
<p><strong>Budowa nowej oczyszczalni na /193.</strong> Plan przewiduje docelową kanalizację komunalną i przejściowo dopuszcza szczelne szambo. Przed wyborem oczyszczalni trzeba ustalić z operatorem, czy działkę można już przyłączyć, i potwierdzić warunki gruntowo-wodne dla rozsączu. Oczyszczalnię pokazano warunkowo. <a href="https://orzeczenia.nsa.gov.pl/doc/183FB7753A">Wyrok NSA II OSK 628/25 dotyczący zakresu ustaleń MPZP w innej gminie</a>.</p>
''' + table(['Element', 'Wymiary i założenia modelu'], [
    ['Zbiornik Kingspan BioDisc BA', 'Złoże obrotowe, 6 RLM, do 1,2 m³/d. Wariant katalogowy z wlotem 0,75 m i nadstawką GRP 0,20 m. Średnica wynosi 1,995 m, wysokość łączna 2,66 m, a zagłębienie wlotu 0,95 m. Dno zbiornika leży 2,35 m pod terenem.'],
    ['Pole tuneli MPI DrainTunel 150', 'Dwa rzędy po pięć modułów długości 1,20 m. Przerwa 1,00 m między rzędami. Obrys z deklami około 6,09 × 2,00 m.'],
    ['Położenie oczyszczalni', 'BioDisc stoi w narożniku rabaty po stronie garażu. Od płaszcza do domu jest 5,77 m, do granicy 2,01 m, a do podjazdu 6,22 m. Dwa równoległe rzędy tuneli leżą 1,98 m od domu, 1,60 m od granicy i 0,70 m od podjazdu. Prześwit pomiędzy polem a korpusem zbiornika wynosi 1,06 m.'],
    ['Dostęp do zbiornika', 'Dojście serwisowe o szerokości 1,00 m prowadzi do klapy od najbliższego narożnika działki. Na ciemnej rabacie wokół pokrywy rosną 23 krzewy w pojemnikach, o wysokości od 1,02 do 1,63 m. Klapa i właz studzienki pozostają odkryte. Każda nitka tuneli ma osobny przewód napowietrzający poprowadzony pod podjazdem do rabaty przy ściętym narożniku. Od krawędzi daszków do najbliższej granicy jest odpowiednio 3,23 i 3,59 m. Spadek 1% w kierunku tuneli pozwala odprowadzić skropliny. Dobór rur i ich obsypki pod obciążenie samochodami wymaga potwierdzenia w projekcie wykonawczym. Pokrywa, studzienka rozdzielcza i dwie wywiewki są dostępne z powierzchni.'],
    ['Dopływ do tuneli', 'Z domu przy garażu ścieki płyną przewodem DN110 długości 11,26 m ze spadkiem 2%. Rzędne dna przewodu przy ścianie i zbiorniku wynoszą odpowiednio −0,725 i −0,950 m względem zera domu. Od zbiornika do studzienki przewód ma 2,77 m i spadek 1%. Za studzienką odcinek długości 0,18 m prowadzi do dwóch równych odnóg po 0,91 m. Odnogi mają spadek 2% i kończą się na rzędnej −1,130 m. Przykrycie i ochronę przed przemarzaniem należy ustalić względem docelowych rzędnych terenu.'],
]) + '''<p>Dobór dziesięciu tuneli zakłada pięć osób i dobrze przepuszczalny grunt. Góra tuneli ma rzędną −0,99 m względem zera domu. Przy zerze 156,398 m n.p.m. i terenie 156,432–156,514 m n.p.m. z archiwalnego NMT przykrycie wynosi około 1,02–1,11 m. Graniczna wartość przyjęta z instrukcji MPI wynosi 1,20 m. Przed budową potrzebna jest niwelacja i sprawdzenie przykrycia na obu końcach każdej nitki. Podstawy leżą na rzędnej −1,35 m względem zera domu, na warstwie kruszywa grubości 0,11 m. Przyjmując spód kruszywa za miejsce wprowadzania ścieków, założona separacja 1,50 m oznacza najwyższy użytkowy poziom wodonośny na rzędnej co najwyżej −2,96 m względem tego samego zera. Jego położenie i przepuszczalność gruntu wymagają badań.</p>
<p>Projektant powinien potwierdzić rzędne odpływu z domu oraz sprawdzić lokalizację studni także na sąsiednich działkach. Przy wymaganym biologicznym oczyszczeniu ścieków rozporządzenie przewiduje co najmniej 30 m od osi studni dostarczającej wodę przeznaczoną do spożycia do najbliższego przewodu rozsączającego. <a href="https://eli.gov.pl/api/acts/DU/2019/1311/text.html">Warunki wprowadzania ścieków do ziemi, § 11 ust. 4–5</a> · <a href="https://eli.gov.pl/api/acts/DU/2022/1225/text.html">Warunki techniczne, § 31 ust. 1 pkt 4</a>.</p>
<p id="odstepy-zbiornikow">W modelu od obręczy pokrywy BioDisc do obu granic tworzących narożnik jest 2,01 i 2,02 m. Od pokrywy studzienki rozdzielczej do najbliższej granicy jest 2,38 m. Dla tej koncepcji przyjęto co najmniej 2 m od krawędzi pokryw i wylotów wentylacji do granicy. § 36 ust. 1–2 warunków technicznych podaje ten odstęp dla zabudowy jednorodzinnej i urządzeń wskazanych w przepisie, do 10 m³. Zastosowanie do konkretnej oczyszczalni uzgadnia się w adaptacji. <a href="https://eli.gov.pl/api/acts/DU/2022/1225/text.html">Warunki techniczne, § 36–37</a>.</p>
<p>Od najbliższego narożnika korpusu zbiornika deszczówki do granicy z działką /190 jest 1,36 m. Dla deszczówki § 28–29 nie wyznaczają liczbowego odstępu zbiornika od granicy. Określają warunki odprowadzania opadu i ochronę nieruchomości sąsiednich. Odstęp od pokryw urządzeń sanitarnych opisuje osobno § 36. <a href="https://eli.gov.pl/api/acts/DU/2022/1225/text.html">Warunki techniczne, § 28, 29 i 36</a>.</p>
<p>BioDisc BA ma całkowitą średnicę 1995 mm i szeroką zdejmowaną pokrywę dającą dostęp do złoża obrotowego. Wysokość i profil pokrywy w modelu są poglądowe. Alternatywa dla pięciu mieszkańców z mniejszym dostępem serwisowym to GRAF one2clean 5 w technologii SBR. Wariant MINI ma otwór DN 600 i zewnętrzny wymiar zespołu pokrywy 780 mm. <a href="https://www.graf.info/fileadmin/media/GRAF-broszura-Przydomowa-oczyszczalnia-sciekow-one2clean-WEB.pdf">Broszura GRAF one2clean</a>.</p>
<p><a href="https://waterandsafestorage.kingspan.com/pl/p/biodisc-domowa-oczyszczalnia-sciekow/">Dane Kingspan BioDisc</a> · <a href="https://www.sklep-instalgrunt.pl/produkt/oczyszczalnia-biologiczna-biodisc-ba-ips-zintegrowana-pompownia-kingspan?attachment_id=77762&amp;download_file=1cvntiqdbspb9">Lokalizacja sterownika, instrukcja Kingspan, pkt 2.7 i 3.8</a> · <a href="https://www.klar-environment.com/pdf/PD0094-24BA-BB_Installation_Guidelines.pdf">Instrukcja montażu Kingspan, pkt 1.3.6 i 1.3.9</a> · <a href="https://mpi.com.pl/wp-content/uploads/2023/03/Instrukcja-montazu-tunele-rozsaczajace-Draintunel-150-l.pdf#page=4">Wytyczne doboru tuneli MPI</a></p>''')
content += table(['Układ', 'Rozwiązanie koncepcyjne'], [
    ['Ethernet', 'Dziesięć przewodów kat. 6 schodzi do szafy sieciowej nad rozdzielnicą w pomieszczeniu technicznym 0.3. Porty 1–6 obsługują salon przy RTV, bawialnię, gabinet i trzy sypialnie. Port 7 prowadzi do puszki dla anteny PoE. Kabel i pierwsza z trzech wywiewek DN110 mają wspólny otwór i obróbkę dachową. Kabel ma własną szczelną dławnicę odsuniętą osiowo o 15,5 cm od wywiewki. Port 8 obsługuje gniazdo garażowe 1,05 m nad posadzką. Porty PoE 9 i 10 zasilają stację wideodomofonu przy furtce i monitor w wiatrołapie. Przycisk przy furtce włącza obraz, a monitor pozwala samodzielnie sprawdzić wejście. Port 16 łączy switch z routerem. Dekarz powinien dobrać uszczelnienie do pokrycia, a projektant instalacji skoordynować PoE z ochroną przepięciową i odgromową.'],
    ['Rozdzielnica i ładowanie auta', 'Rozdzielnica w 0.3 na ścianie od garażu, przy wiatrołapie, mieści wyłącznik główny, ogranicznik przepięć i zabezpieczenia obwodów. Wallbox na prawej ścianie przy bramie ma osobny obwód trójfazowy. Przewód prowadzi bezpośrednio do przedniego błotnika Toyoty. Założenie modelu to 11 kW przy 400 V. Dobór aparatury, mocy przyłączeniowej i zabezpieczenia ładowania zależy od wybranego urządzenia i projektu elektrycznego.'],
    ['Punkty elektryczne i obwody', 'Na rzutach E-01 i E-02 oparto rozmieszczenie gniazd, oświetlenia i sterowania osłonami. W modelu są m.in. dwa gniazda podłogowe i cztery zewnętrzne. Warstwa elektryczna pokazuje osobne zasilanie m.in. piekarnika, płyty, pralki, centrali wentylacyjnej i napędu bramy garażowej.'],
    ['Instalacja odgromowa', 'Na dachu widać przewody i trzy zwody pionowe wysokości 50 cm. W widoku instalacji można prześledzić sześć przewodów odprowadzających do złączy kontrolnych oraz obrys uziomu fundamentowego według E-01 i E-03.'],
    ['Obwody zewnętrzne', 'Warstwa „Instalacje → Instalacja elektryczna” pokazuje zasilanie napędu bramy wjazdowej, sterownika i napędu BioDisc, monobloku pompy ciepła, pompy do podlewania oraz oświetlenia. Sterownik BioDisc w obudowie 28 × 34 × 15 cm wisi wewnątrz kotłowni przy drzwiach do garażu. Pod wyświetlaczem ma tabliczkę „BioDisc · Sterownik oczyszczalni”. Przewód w osłonie prowadzi od sterownika do napędu zbiornika. Siedem opraw przy elewacji i dwie lampy wiszące nad stołem na tarasie włączają się po zmroku. Kliknięcie dowolnej z nich przełącza całą grupę.'],
    ['Fotowoltaika i magazyn energii', 'Na dachu jest 20 modułów po 500 Wp, łącznie 10 kWp. W pomieszczeniu 0.3 pod falownikiem stoi magazyn MUST LP16-48410. Gabaryty 600 × 1093 × 264 mm (szerokość × wysokość × głębokość), masa 170 kg, energia nominalna 20,992 kWh, napięcie 51,2 V. Połączenie DC pokazuje założoną współpracę z kompatybilnym falownikiem hybrydowym. Przed doborem trzeba potwierdzić obsługę BMS konkretnego modelu.'],
    ['Zmywarka do zabudowy', 'Moduł 60 cm pod ekspresem do kawy, po stronie przejścia do spiżarni. Kliknięcie frontu odsłania kosze. Dopływ zimnej wody z zaworem, wąż odpływowy z wysoką pętlą i przyłączem do syfonu oraz gniazdo 230 V w sąsiedniej szafce są pokazane w odpowiednich warstwach.'],
    ['Stacja robota', 'W szafce przy spiżarni przewidziano zimną wodę z zaworem odcinającym oraz zaślepione podejście kanalizacyjne z syfonem. To rezerwa dla stacji przystosowanej do stałego dopływu i odpływu. Obecny Qrevo Curv 2 Pro korzysta z wyjmowanych zbiorników.'],
    ['Wentylacja mechaniczna', 'W pomieszczeniu 0.3 znajdują się centrala i dwa tłumiki. W spacerze widać anemostaty, a w widoku instalacji także kanały oraz osobną rezerwę dla okapu. Kanały omijają otwartą przestrzeń nad pokojem 1.3. Przebieg jest schematyczny. Poziomy czerpni, wyrzutni i kolektora przecinają płytę stropową i wymagają uzgodnienia z konstruktorem. Suma punktów z S03–S05 wynosi 365 m³/h nawiewu i 370 m³/h wywiewu. Opis centrali podaje 365 m³/h dla obu strumieni.'],
    ['Bilans powietrza', 'Według oznaczeń na rysunkach S03–S05 osiem nawiewników daje łącznie 365 m³/h, a jedenaście wywiewników 370 m³/h. Przy centrali podano po 365 m³/h dla obu strumieni. Model zachowuje tę różnicę 5 m³/h do wyjaśnienia przy adaptacji.'],
    ['Ogrzewanie podłogowe', 'Rysunki S01 i S02 opisują 10 pól grzewczych na parterze i 11 na poddaszu. Model dzieli powierzchnię na 15 pętli z rozdzielacza R0.1 w pomieszczeniu technicznym 0.3 i 12 z R0.2 w pralni 1.5. W spacerze można otworzyć drzwiczki obu szafek. Każda pętla ma własny kolor w widoku podłogówki.'],
    ['Zasięg i długość pętli', 'Pętle obejmują też garaż, powierzchnię pod zabudową i posadzkę pod schodami. W trzech łazienkach rozstaw wynosi do 12 cm. Razem z dojściami modelowe pętle mają 999,44 m na parterze i 846,85 m na poddaszu. Same dojścia liczą 395,03 m. Najdłuższa pętla ma 85,65 m, a osobny obieg spiżarni 47,91 m. Są to długości z modelu przed obliczeniami hydraulicznymi.'],
    ['Grzejniki', 'Na S01 garaż ma grzejnik płytowy 120 × 60 cm i temperaturę projektową 10°C. W adaptacji /193 garaż ogrzewają wyłącznie dwie pętle podłogówki. W łazience 1.2 na poddaszu widać grzejnik drabinkowy 50 × 145 cm z grzałką.'],
    ['Pompa ciepła', 'W adaptacji /193 monoblok Thermatec PREMIUM R290 pozostaje przy zewnętrznej ścianie garażu. Zasilanie i powrót biegną nisko do modułu w 0.3. Obok stoją osobny bufor ogrzewania 200 l i zasobnik ciepłej wody użytkowej.'],
    ['Instalacja wodna', 'Od wodomierza w garażu woda trafia do zmiękczacza w pomieszczeniu 0.3. Warstwa wodna pokazuje zimną i ciepłą wodę oraz powrót cyrkulacji z obu kondygnacji do zasobnika. Dwa czarne zawory zewnętrzne przy garażu i bawialni (ZPW na A03, doprowadzenia na S01) są niezależne od kranu zasilanego deszczówką.'],
    ['Kanalizacja wewnętrzna', 'Model uwzględnia wpusty w garażu i pralni, osobne odpływy pralki i suszarki oraz zawór napowietrzający w kuchni. Trzy wywiewki DN110 wystają 62 cm ponad połać. Kolektor DN160 ze spadkiem 1,5% łączy się przy ścianie od strony garażu z poglądową trasą DN110 do BioDisc. Średnicę i rzędne tego połączenia trzeba uzgodnić przy adaptacji.'],
    ['Rynny i dostęp do rewizji', 'Otwarte koryta zagłębione w krawędzi dachu mają spadek 3 mm/m do sześciu wpustów według A05. Piony o przekroju 8 × 8 cm biegną za elewacją. Drzwiczki rewizyjne są około 20 cm nad poziomem odniesienia domu.'],
    ['Podjazd i dojście do wejścia', f'Podjazd ({driveway_area} m²) i dojście pod drzwiami domu (6,74 m²) są wyłożone szarym kamieniem polnym. Furtka od ulicy ma 1,20 m szerokości. Przy furtce granitowy chodnik o wymiarach 1,45 × 1,20 m łączy się z podjazdem, którym można dojść do drzwi wejściowych. Obok furtki stoi czerwona skrzynka na listy. Przy krawędziach ogrodowych biegną granitowe krawężniki szerokości 10 cm i wysokości 3,5 cm ponad nawierzchnią.'],
    ['Zbiornik i podlewanie', 'Zbiornik 6 m³ leży po stronie działki /190, przy ogrodowym końcu tarasu. Korpus 1,50 × 3,50 m jest oddalony o 2,59 m od domu, 0,31 m od krawędzi tarasu i 1,36 m od granicy z /190. Pompa zanurzeniowa 230 V z ochroną przed suchobiegiem zasila kran na wąż. Dopływ i przelew działają grawitacyjnie. Rynna rozsuwanej pergoli przyjmuje wodę wzdłuż niskiego brzegu tkaniny. Spust przy słupie łączy się pod tarasem ze wschodnim kolektorem przed filtrem zbiornika. Bilans opadu 30 mm uwzględnia dodatkowo 0,83 m³ z całego obrysu rozwiniętej osłony.'],
    ['Podział odpływu z dachu', 'Cztery spusty i pergola zasilają zbiornik 6 m³. Każdy z dwóch zachodnich spustów ma własną rurę zakończoną kamiennym wylotem w niecce. Woda wsiąka pod rabatą. Po przekroczeniu progu między zagłębieniami rozlewa się do płytszej części, a przy dalszym wzroście poziomu popłynie trawiastym obniżeniem w głąb /193.'],
    ['Wielkość ogrodu deszczowego', 'Powierzchnia niecki to 14,20 m², a dna filtrującego 6,81 m². Najgłębsze miejsce leży 43 cm poniżej jej brzegu. Przy opadzie 30 mm z 77,05 m² zachodniej połaci i współczynniku odpływu 0,90 dopływa 2,08 m³. Deszcz na nieckę i trawiasty przelew dodaje 0,48 m³. Łączne 2,56 m³ mieści się w retencji 2,94 m³ obliczonej dla 38 cm piętrzenia, z rezerwą 10% na rośliny i kamienie. Zwilżana powierzchnia ogrodu leży co najmniej 5,03 m od budynku.'],
    ['Dwa pola rozsączające', 'Dwa równoległe pola o wymiarach 3,20 × 1,60 m każde leżą pod trawnikiem, z odstępem 2,20 m między polami. Odbierają przelew zbiornika zasilanego przez cztery spusty z dachu i spust pergoli. W każdym polu jest osiem skrzynek GRAF EcoBloc. Łącznie mają 6,48 m³ katalogowej pojemności netto i 10,24 m² dna. W obecnym układzie do poziomu najniższego odpowietrzenia dostępne jest około 4,80 m³ według konserwatywnego bilansu. Czas opróżnienia zależy od chłonności gruntu i poziomu wód gruntowych.'],
    ['Rewizja deszczówki', 'Studzienka o średnicy 60 cm jest w rabacie po stronie działki /190. Od brzegu pokrywy do najbliższej płyty ścieżki jest 1,00 m. Przez studzienkę można wprowadzić kamerę do dolnych przyłączy DN160. Trasy do obu pól mają 5,60 m i 7,39 m długości, ze spadkiem 1,2%. Należy dobrać łuki i głowicę do inspekcji oraz czyszczenia tych odcinków. Osobne przewody DN110 łączą górne przyłącza z odpowietrzeniem.'],
    ['Przewody i wykopy', 'Najdłuższa trasa od spustu przy wejściu przez filtr do zbiornika ma 19,24 m. Przelew do studzienki rozdzielczej ma 3,66 m długości i spadek 1,5%. Według NMT przy założonym zerze 156,398 m PL-EVRF2007-NH i podsypce 10 cm wykop pod korpus zbiornika wynosi około 2,32–2,41 m, pod skrzynki 1,79–1,86 m, a pod przewody maksymalnie 1,77 m.'],
    ['Do potwierdzenia na działce', 'Przed wykonaniem potrzebne są niwelacja, badania chłonności gruntu i poziomu wód gruntowych. Dla opróżnienia niecki w ciągu 48 godzin przyjęty bilans wymaga efektywnego wsiąkania około 7,8 mm/h przez dno. Do uzgodnienia pozostają kolejność robót i zabezpieczenie krawędzi tarasu przy wykopie pod zbiornik oraz podjazdu przy tunelach, obciążenia i ochrona płytkich przyłączy zachodnich oraz rzędne przelewu na własny ogród.'],
]) + '<p>Dla rur 16 × 2 mm KAN-therm podaje orientacyjną granicę 100 m, a Prandelli dla swojego systemu 120 m. O doborze decydują także wymagany przepływ oraz strata ciśnienia w pętli i jej armaturze. <a href="https://res.kan-therm.com/kan/upload/poradnik-OP-EN-01-2015.pdf">Poradnik KAN-therm</a> · <a href="https://prandelli.pl/wp-content/uploads/2020/12/poradnik_ogrzewanie_podlogowe_09_2018-1.pdf">Prandelli, rozdz. 4.2</a>.</p><p><a href="https://schlosser.com.pl/jak-dobrac-rozdzielacz-do-instalacji-ogrzewania-podlogowego/">Dobór i lokalizacja rozdzielaczy, Schlösser</a> · <a href="https://res.kan-therm.com/kan/upload/poradnik-ogrzewanie-podlogowe.pdf">Obliczenia hydrauliczne obwodów, KAN-therm, rozdz. 6.2</a></p><p><a href="https://akmel.eu/produkty/1093-magazyn-energii-must-20-kwh-lp16-48410">Dane magazynu MUST LP16-48410</a> · <a href="https://galeco.pl/produkty/systemy-rynnowe/system-rynnowy-galeco-bezokapowy/">System bezokapowy Galeco</a> · <a href="https://www.graf.info/fileadmin/Files_All_General/Documents/Dimension_drawing/EBA_Ecobloc_Inspect_420.pdf#page=24">Instrukcja GRAF EcoBloc Inspect 420, pkt 5–7</a> · <a href="https://www.graf.info/fileadmin/Files_All_General/Documents/Dimension_drawing/Massskizze_EcoBloc_420.pdf">Wymiary przyłączy GRAF 402000</a> · <a href="https://klimada2.ios.gov.pl/zaloz-ogrod-deszczowy/">Ogród deszczowy w gruncie, IOŚ-PIB</a> · <a href="https://www.dabpumps.com/en/products/submersible-pumps-and-motors/submersible-pumps/Divertron">Przykład pompy ciśnieniowej do deszczówki</a></p>'
content += section('Samochody w skali', table(['Pojazd / miejsce', 'Długość × szerokość × wysokość (m)'], [
    [c['id']+' · '+c['location'].replace('driveway-','podjazd /').replace('road-133','droga /133'),
     dimensions([c['measuredLength'],c['measuredWidth'],c['measuredHeight']])] for c in registry['cars'] if c['location'] != 'driveway-191'] + [
    [c['name'], dimensions(c['dimensionsM'])] for c in registry['parcel191Vehicles']]))
solar = registry['solarSimulation']
content += section('Symulacja słońca i mapy', '<p>Pozycja słońca dla wybranej daty i godziny lokalnej. Cienie zależą od geometrii modelu; ogród deszczowy i jego przelew mają odrębnie wymodelowane obniżenia. Ortofotomapa zawiera własne, utrwalone cienie. Warstwa NMT pokazuje wysokości barwami i nie zmienia poziomu budynków.</p>' + table(
    ['Parametr', 'Wartość'], [
        ['Szerokość / długość geograficzna (°)', number(solar['latitude'])+' / '+number(solar['longitude'])],
        ['Strefa czasowa', solar['timeZone']+' — automatyczny czas letni i zimowy'],
        ['Zbieżność południków EPSG:2177', number(solar['gridConvergenceDeg'])+'°'],
        ['Algorytm', solar['algorithm']],
        ['Początkowa data i godzina', solar['defaultLocalDateTime']],
        ['Tempo odtwarzania', '1 godzina / 3 sekundy, regulacja 1–15 sekund na godzinę'],
        ['Sterowanie', 'Suwaki dnia roku i godziny; play/pause w panelu i przy dolnym zegarze; aktywacja wyłącza podkład'],
        ['Widoczne słońce', 'Tarcza wizualnie powiększona 2× do 1,06°; kierunek astronomiczny bez zmian; ciepłe barwy przy horyzoncie'],
        ['Kolory nieba i światła', 'Poglądowy model czystego nieba i zmierzchu, bez prognozy pogody'],
        ['Promień mapy wody i prądu', '150 m od rzeczywistego wspólnego wierzchołka działek'],
        ['Siatka NMT / układ wysokości', '1 m / PL-EVRF2007-NH'],
        ['Ortofotomapa', '680 × 512 m. Zdjęcia GUGiK z 8 września 2024 r., na zachodzie uzupełnione zdjęciami z 23 kwietnia 2023 r.'],
        ['Okolica trójstyku', '111 działek ewidencyjnych. Dachy opracowano na podstawie LiDAR i ortofotomapy. Otwory elewacji oraz wykończenie budynków i płotów są przybliżone. Dom na 775/41 zachowuje wcześniejszy model.'],
        ['Rozbieżność na 775/195', 'Na miejscu obiektu 2077_BUD z ewidencji na zdjęciu z 2024 r. widać przejazd i zieleń. Pomiary z 2022 i 2024 r. nie wykazały tu dachu.']]) + '<p><a href="map-sources.json">Pełne źródła map, współrzędne i parametry eksportu</a></p>')
content += section('Spacer i widoczność', table(['Parametr', 'Wartość'], [
    ['Wysokość oczu', number(registry['navigation']['walkEyeHeightM'])+' m'],
    ['Promień kolizji', number(registry['navigation']['walkCollisionRadiusM'])+' m'],
    ['Prędkość chodu / sprintu', number(registry['navigation']['walkSpeedMPerSecond'])+' / '+number(registry['navigation']['sprintSpeedMPerSecond'])+' m/s'],
    ['Skok — maksymalne podniesienie oczu', number(registry['navigation']['jumpApexM'])+' m ponad poziom 1,70 m'],
    ['Przeszkody', 'Bryły sąsiednich budynków, dom /41 i ściany wnętrz na /190, /191 i /193. Drzwi i schody pozwalają zwiedzić każdą z trzech działek. Przez płoty można przechodzić'],
    ['Cienie płotu', 'Ciągły panel odpowiadający przebiegowi płotu, bez cieni pojedynczych desek'],
    ['Regulacja cieni', '0–100%; daty przesileń i równonocy dla wybranego roku, przybliżone']]))
if 'interior' in registry:
    interior = registry['interior']
    vestibule = interior['entranceWardrobe']
    office = interior['officeStorage']
    glazing = interior['gardenGlazing']['lowerOpening']
    model = json.loads((SOURCE.parent / 'interior-data.json').read_text())
    finishes = model['metadata']['finishSchedule']
    furniture = {item['id']: item for item in model['furniture']}
    desks = [item for item in furniture.values() if item['room'] == '0.9' and item['type'] == 'table']
    desk_sizes = [dimensions([d['box'][2] - d['box'][0], d['box'][3] - d['box'][1]]) + ' m na wysokości ' + number(d['worktopHeightM'] * 100) + ' cm' for d in desks]
    bed = furniture['guest-sofa-bed']
    unfolded = bed['unfoldedBox']
    card = model['metadata']['productCard']
    content += section('Stodoła Icon /193 · wymiary budynku', table(['Element', 'Według karty produktu'], [
        ['Szerokość elewacji frontowej', number(card['frontWithoutCorniceM']) + ' m + ' + number(card['corniceProjectionM'] * 100) + ' cm gzymsu'],
        ['Długość elewacji bocznej', number(card['sideLengthM']) + ' m'],
        ['Wysokość kalenicy nad poziomem parteru', number(model['levels']['ridge']) + ' m'],
        ['Wysokość okapu nad poziomem parteru', '4,07 m'],
        ['Wysokość przy ściance kolankowej od posadzki poddasza', '0,78 m'],
        ['Linie wysokości pod skosem 45°', '1,40 m i 2,20 m odpowiednio w odległości 1,12 m i 1,92 m od zewnętrznego lica ściany okapowej'],
        ['Powierzchnia zabudowy', number(card['buildingFootprintM2']) + ' m²'],
        ['Powierzchnia użytkowa z garażem', number(card['totalUsableAreaM2']) + ' m²'],
    ]) + '<p>Karta produktu wersji podstawowej podaje 236,57 m². Suma powierzchni z A03 i A04 w poniższych tabelach wynosi 236,29 m². Powierzchnia połaci skośnych w karcie wynosi 274,45 m². Suma powierzchni trójkątów dachu w wizualizacji wynosi 291,06 m². Do przedmiaru pokrycia potrzebny jest rzut wykonawczy dachu.</p>')
    for level, title in [('0.', 'Parter'), ('1.', 'Poddasze')]:
        rows = []
        for room in model['rooms']:
            if room['id'].startswith(level):
                x0, y0, x1, y1 = room['box']
                span = dimensions([x1-x0, y1-y0])
                if room.get('cardDimensionNote'):
                    span += ' · ' + room['cardDimensionNote']
                rows.append([room['id'], room['name'], span, number(room['area'])])
        content += section(title + ' /193 · wymiary pomieszczeń', table(
            ['Nr', 'Pomieszczenie', 'Rozpiętość w modelu [m]', 'Pow. użytkowa wg A03/A04 [m²]'], rows) +
            '<p>Rozpiętość podano między skrajnymi licami w dwóch osiach rzutu. W pomieszczeniach z wnęką lub załamaniem ściany obejmuje cały obrys. Powierzchnie użytkowe pochodzą z tabeli na rysunkach A03 i A04, która na poddaszu uwzględnia skosy.</p>')
    content += section('Wnętrze Stodoła Icon /193', '<p>Geometria odnosi się do wersji podstawowej pokazanej na działce w odbiciu lustrzanym. Wysokości odczytano z przekrojów A06 i A07. Pod skosami przyjęto wykończenie płytą G-K. Wyposażenie odzwierciedla indywidualną aranżację.</p>' + table(['Element', 'Wartość'], [
        ['Podłoga poddasza', '3,20 m'], ['Pokój dziecięcy 1.3', 'Otwarty do kalenicy. Górna krawędź siatki leży na poziomie wierzchu jętek (+6,06 m), czyli 2,86 m nad podłogą. W tym poziomie siatka dochodzi do trzech ścian i do wewnętrznej powierzchni skosu. Do otworu wejściowego prowadzi pionowa drabinka na ścianie północno-zachodniej, wspólnej z łazienką. Wysokość jętek pochodzi z przekroju projektu. Cztery jętki rozmieszczono po obu stronach kosza według K04. Siatka omija rdzeń RŻ7. Mocowania są poglądowe.'], ['Poziomy sufit poddasza', '2,66 m nad posadzką w łazienkach 1.2 i 1.6, pralni 1.5 i garderobie 1.7. Nad wąskim odcinkiem korytarza 1.4 (1,25 × 4,22 m) sufit ma wysokość 2,62 m. Nad balustradą antresoli widać skosy dachu.'], ['Sufit parteru', '2,80 m'], ['Schody', '18 podniesień po 3,20/18 m; szerokość biegu 0,90 m; stopnica 0,26 m'],
        ['Skosy /193', 'Widoki i sterowanie → Skosy /193. Wysokości od posadzki piętra do wykończonego sufitu lub skosu.'],
        ['Deszczownice w łazienkach 1.2 i 1.6', ' / '.join(cm(furniture[key]['sprayHeightAboveTrayM']) for key in ('upper-shower', 'private-shower')) + ' nad brodzikiem'],
        ['Wiatrołap z garderobą', f"{number(vestibule['catalogueAreaM2'])} m² według rzutu, obrys L w prostokącie {dimensions(vestibule['outerSizeM'])} m"],
        ['Zabudowa od strony gabinetu', f"{office['numberOfModules']} moduły, długość {number(office['cabinetRunM'])} m, głębokość {number(office['cabinetDepthM'])} m"],
        ['Biurka w gabinecie', finishes['officeDeskFinish'] + ' ' + ' oraz '.join(desk_sizes)],
        ['Wykończenia fornirowane', finishes['veneerDescription']],
        ['Wyspa kuchenna', furniture['kitchen-island']['finish']],
        ['Sofa w bawialni po rozłożeniu', dimensions([unfolded[3] - unfolded[1], unfolded[2] - unfolded[0]]) + ' m wraz z ramą. Powierzchnia spania ' + dimensions(bed['sleepingSurface']) + ' m (założenie modelu)'],
        ['Żaluzje fasadowe', 'Widoki i sterowanie → Żaluzje fasadowe /193. Kliknięcie szyby lub lameli opuszcza żaluzję z otwartymi lamelami, kolejne ją podnosi. W gabinecie użyj stałej szyby. Okna szczytowe O7–O9 pozostają odsłonięte.'],
        ['Refleksole dachowe', 'Kliknij szybę jednego z ośmiu okien dachowych, żeby rozwinąć lub zwinąć zewnętrzną siatkę. Listwa i materiał rolety wewnętrznej sterują nią osobno.'],
        ['Gabinet O3', 'Między gabinetem a pokojem zabaw jest nieprzezroczysta blenda 20 cm wg A08. Skrzydło 80 cm otwiera się przy słupku. Kolejność pól 80 i 134 cm odwrócono względem A08 dla zachowania pełnego otwarcia.'],
        ['Łazienka 0.7', 'Prysznic 85 × 143 cm od strony pokoju zabaw.'],
        ['Dolne okno salonu od ogrodu', f"Pola 217 + 216 + 217 cm, otwór {dimensions([glazing['widthM'], glazing['heightM']])} m"],
        ['Krzesła przy stole', '6 sztuk, po 3 przy długich bokach; odstęp siedziska od blatu 0,06 m'], ['Dane i źródła', 'interior-data.json']]) + '<p><a href="interior-data.json">Pobierz współrzędne, wymiary i założenia wnętrza</a></p>')
    points = model['electrical']['points']
    content += section('Detale wnętrza /193', table(['Element', 'Wymiar w modelu'], [
        [label, dimensions([furniture[key]['box'][2] - furniture[key]['box'][0],
                            furniture[key]['box'][3] - furniture[key]['box'][1], furniture[key]['height']]) + ' m']
        for key, label in [('bedroom-two-wardrobe-rear', 'Niska szafa w pokoju 1.3'),
                           ('entry-console', 'Konsola w wiatrołapie'), ('entry-pouf', 'Puf w wiatrołapie'),
                           ('office-bookcase', 'Zabudowa w gabinecie'),
                           ('office-pug-bed', 'Legowisko w gabinecie'), ('master-pug-bed', 'Legowisko w sypialni')]
    ] + [['Osprzęt JLM Loft', f"{sum(p['type'] == 'switch' for p in points)} łączników i {sum(p['type'] != 'switch' for p in points)} gniazd. Okrągła ramka o średnicy {number(model['electrical']['frameDiameterM'] * 1000)} mm."],
         ['Położenie osprzętu', 'Wysokości i pozycje w modelu są propozycją aranżacyjną. Zestawienie punktów znajduje się w danych wnętrza.']]))
    if 'projection' in interior:
        screen, bays = interior['projection'], interior['garageBays']
        fitout = model['garageFitout']
        bench = fitout['workbench']
        bx, by, ex, ey = bench['footprint']
        overhead = fitout['overheadStorage']
        bench_size_cm = dimensions([(ex-bx)*100, (ey-by)*100])
        by_bikes, by_side = sorted((car for car in fitout['vehicles'] if car['location'] == 'garaż'),
                                    key=lambda car: car['center'][0])
        outside = next(car for car in fitout['vehicles'] if car['location'] == 'podjazd')
        bench_gap = by - by_bikes['center'][1] - by_bikes['length'] / 2
        garage_box = next(room['box'] for room in model['rooms'] if room['id'] == '0.1')
        side_gap = garage_box[2] - by_side['center'][0] - by_side['mirrorWidth'] / 2
        shelf = furniture['pantry-fitted-extension']['box']
        bikes = fitout['bikes']
        charger = furniture['garage-wallbox']['box']
        mirror_gap = by_side['center'][0] - by_bikes['center'][0] - (by_side['mirrorWidth'] + by_bikes['mirrorWidth']) / 2
        closed_door_face, closed_gate_face = .552, -5.177
        bumper_front = outside['center'][1] + outside['length'] / 2
        bumper_rear = outside['center'][1] - outside['length'] / 2
        content += section('Wyposażenie domu /193', table(['Element', 'Wymiar w modelu'], [
            ['Obraz na białej ścianie malowanej farbą projekcyjną', dimensions([screen['widthM'], screen['heightM']]) + ' m (' + number(screen['diagonalInches']) + '″)'],
            ['Zabudowa warsztatowa', f"W rogu przy ścianie spiżarni. Blat ma {bench_size_cm} cm na wysokości {cm(bench['topHeight'])}. Od blatu do zderzaka RAV4 zostaje {cm(bench_gap)}. Przy bocznej ścianie zostały szafki wiszące. Od rozłożonego lusterka do tej ściany jest około {cm(side_gap)}."],
            ['Spiżarnia', f"W miejscu dawnego przejścia do garażu jest sześć dodatkowych półek w regale o szerokości {cm(shelf[2]-shelf[0])} i głębokości {cm(shelf[3]-shelf[1])}."],
            ['Narzędzia i szafki wiszące', f"Ściana wspólna ze spiżarnią i kotłownią. Szafki mają łącznie {number(overhead['spanX'][1]-overhead['spanX'][0])} m szerokości i {number(overhead['depth']*100)} cm głębokości. Dolna krawędź jest {number(overhead['bottom'])} m nad podłogą. Pod szafkami wiszą podkaszarka, szpadel, łopata i dwa rodzaje grabi."],
            ['Rowery', f"Dwa rowery obok siebie na ścianie przy warsztacie. Dolne krawędzie opon obu rowerów są {cm(bikes[0]['center'][2])} nad posadzką."],
            ['Drzwi Toyoty', f"Klikaj osobno każde skrzydło, aby otworzyć je na ⅓, ⅔, do końca i zamknąć. Przyjęty pełny kąt z przodu to {fitout['doorAnglesDeg']['front']}°, z tyłu {fitout['doorAnglesDeg']['rear']}°. To szacunek na podstawie pomiaru RiDC przednich drzwi RAV4 z 2024 r. Brak potwierdzenia dla VI generacji. Model pokazuje pełny zakres ruchu także wtedy, gdy brakuje miejsca."],
            ['Klapa bagażnika', 'Klikaj klapę lub tylną szybę, aby kolejno otworzyć bagażnik na ⅓, ⅔, do końca i zamknąć. Przy pełnym otwarciu wysokość zewnętrzna wynosi ok. 202,5 cm, a pod klapą jest ok. 183,5 cm. Wymiary według Toyota Japan dla RAV4 PHEV (FAQ 8746). Kąt i tor ruchu są przybliżone.'],
            ['Wallbox', f"Oś ładowarki znajduje się {cm((charger[1]+charger[3])/2-garage_box[1])} od wewnętrznego lica ściany z bramą, przed lusterkiem samochodu."],
            ['Stanowiska w garażu', f"{bays['count']} stanowiska po {dimensions([bays['widthM'], bays['lengthM']])} m. Na każdym stoi Toyota RAV4. Między rozłożonymi lusterkami zostaje około {cm(mirror_gap)}."],
            ['Parkowanie na wprost prawego stanowiska', f"Między zamkniętymi bramami jest {cm(closed_door_face - closed_gate_face)}. Toyota RAV4 ma {cm(outside['length'])} długości i stoi przodem do garażu. Od przedniego zderzaka do bramy garażowej jest {cm(closed_door_face - bumper_front)}, a od tylnego zderzaka do bramy wjazdowej {cm(bumper_rear - closed_gate_face)}. Przy rozłożonych lusterkach odległość do krawężnika wynosi około 54,5 cm po stronie dojścia do domu i 304,5 cm po stronie furtki ulicznej."],
            *[[car['model'] + ' · ' + car['location'] + ', ' + car['paint'], dimensions([car['length'], car['bodyWidth'], car['height']]) + ' m według karty Toyoty. Szerokość z rozłożonymi lusterkami około ' + number(car['mirrorWidth']) + ' m. Do modelu europejskiego przyjęto wymiar Toyoty dla wersji japońskiej.'] for car in fitout['vehicles']],
            ['Drzwi przechodnie w spacerze', 'Szklane skrzydło wiatrołapu otwiera się przy podejściu. Drzwi z kotłowni otwierają się na garaż. Do spiżarni wchodzi się wyłącznie z kuchni. Ukryte drzwi między spiżarnią a kuchnią otwierają się na kuchnię.']]))
    content += section('Brama garażowa /193 · WIŚNIOWSKI UniTherm', """
<p>Wybrana brama ma pełny płaszcz z paneli INNOVO 60 mm, prowadzenie Sj (SSj) ze sprężynami przy nadprożu oraz napęd sufitowy MOTO. W modelu skrzydło jest grafitowe. Kliknięcie segmentu lub przycisku na ścianie otwiera i zamyka bramę.</p>
<p>Montaż za otworem 500 × 235 cm. Katalogowe światło wjazdu dla Sj z napędem MOTO wynosi 496 × 235 cm. Producent wymaga 40 cm nadproża, po 11 cm przestrzeni bocznej i 380 cm wolnej głębokości pod szynę z napędem. W modelu od gotowego otworu do sufitu pozostaje około 44 cm, a po bokach 39 i 56 cm. Osprzęt przedstawiono poglądowo. <a href="https://www.wisniowski.pl/api/download/2149#page=101">WIŚNIOWSKI, przekrój i tabela prowadzenia Sj</a>.</p>
<p>Projekt montażowy powinien uwzględnić ciągłość ocieplenia obu ościeży i nadproża, oddzielenie termiczne ościeżnicy od muru oraz połączenie posadzki z podjazdem. <a href="https://www.wisniowski.pl/api/download/2173#page=13">Wyposażenie termiczne UniTherm</a>.</p>""")
    content += section('Porównanie ocieplanych bram do otworu 5000 × 2350 mm', table(
        ['Model i wyposażenie', 'Panel', 'U całej bramy [W/(m²·K)]', 'Rozmiar referencyjny [mm]'], [
            ['WIŚNIOWSKI UniTherm, bez dodatkowych uszczelnień obwodowych', '60 mm', '0,92', '5000 × 2375'],
            ['Hörmann LPU 67 Thermo z ThermoFrame', '67 mm', '0,91', '5000 × 2125'],
            ['KRISHOME VENTE K2 RFS 60 z ciepłym montażem', '60 mm', '0,98', '5000 × 2250'],
            ['Hörmann LPU 42 z ThermoFrame', '42 mm', '1,20', '5000 × 2125'],
        ]) + """
<p>Im mniejszy współczynnik U, tym mniejsza strata ciepła przez zamkniętą bramę. Dane producentów dotyczą różnych wysokości. W ofertach warto porównać U dla zamawianego wymiaru, światło przejazdu po wykonaniu posadzki oraz cenę brutto z napędem, izolacją ościeżnicy i montażem.</p>
<p><a href="https://www.wisniowski.pl/api/download/2173#page=6">WIŚNIOWSKI, wartości U i prowadzenia, s. 6–9</a> · <a href="https://cdn.hoermann-cloud.de/fileadmin/_country/kataloge/pdf/85184_GST_100326_eco.pdf#page=57">Hörmann, LPU i ThermoFrame, s. 57–59</a> · <a href="https://krishome.pl/bramy-garazowe/">KRISHOME, ciepły montaż</a>.</p>""")
if 'florydaInterior' in registry:
    content += section('Wnętrze Willa Floryda 6 /190', '<p>Ściany, otwory i wyposażenie odtworzono z rzutów MG Projekt. Wysokości pochodzą z przekroju; położenia ścian i mebli odczytane z rastra są przybliżone. Dom, wnętrze i przeszklenia odbito lewo–prawo względem wersji 2026-11-19.18. Środek rezerwy pozostał na miejscu.</p>' + table(['Element', 'Wartość'], [
        ['Podłoga piętra', '3,35 m'], ['Wysokość parteru / piętra', '3,00 / 2,70 m'],
        ['Schody', '12 + 6 podniesień; spocznik +2,23 m; stopnica 0,27 m'], ['Sterowanie', 'Widoki i sterowanie → Wnętrze /190']]) + '<p><a href="floryda-interior-data.json">Współrzędne, wymiary, meble i źródła /190</a></p>')
if 'roofWindows' in registry:
    content += section('Przeszklenie salonu i okna dachowe', '<p>Górne przeszklenie /193 cofnięto o 1,10 m do dolnych szyb, z zachowaniem obrysu szczytu. O9 ma 650 × 396 cm. Okna O13 i O14 mają 78 × 160 cm według A09, środki oszacowano z A05. Pas między szybami jest płaski: lico na wspólnej płaszczyźnie szyb, grubość 0,12 m za nią, wysokość 2,35–3,20 m. Krawędź stropu jest schowana 0,18 m wewnątrz ściany, aby nie pokrywała się z elewacją. Wycięcia przechodzą przez pokrycie dachu i wewnętrzną okładzinę /193; szyby przepuszczają bezpośrednie światło, ramy rzucają cień.</p>' + table(['Okno', 'Działka', 'Szerokość × długość po połaci (m)'], [[w['id'], '/'+w['parcel'], number(w['widthM'])+' × '+number(w['heightM'])] for w in registry['roofWindows']['openings'] if w['parcel'] == '193']) + '<p>Na /193 numery okien odpowiadają pomieszczeniom na rzucie poddasza. W pokoju 1.3 są trzy okna w rzędzie. Połać nad salonem jest pełna. Wymiary szyb i ich środki to przybliżenia modelowe.</p>')
content += section('Ludzie i psy w skali', table(['Osoba', 'Wzrost (m)'], [
    [p['id'], number(p['heightM'])] for p in registry['people']]) + table(
    ['Pies / działka', 'Wysokość w kłębie (m)', 'Długość samego tułowia (m)'], [
        [f"{d['breed']} · /{d['parcel']}", number(d['shoulderHeightM']), number(d['torsoLengthM'])] for d in registry['dogs']]))
content += section('Nasadzenia — wartości nominalne koncepcji', table(['Drzewo', 'Wysokość nominalna (m)', 'Promień korony (m)'], [
    [t['id'], number(t['height']), number(t['crownRadius'])] for t in registry['trees']]))
content += section('Odsunięcia projektowanych domów /190, /191 i /193', table(['Granica', 'Odległość (m)'], [
    ['Droga', number(registry['clearances']['roadM'])],
    ['Pozostałe granice — przyjęte założenie', number(registry['clearances']['otherBoundariesAssumedM'])],
    ['/190 od drogi po stronie północno-wschodniej — rezerwa', number(registry['placementPins']['190']['northeastPlacement']['activeSetbacks'][0]['actualM'])],
    ['/190 od ukośnej krawędzi drogi — rezerwa', number(registry['placementPins']['190']['northeastPlacement']['activeSetbacks'][1]['actualM'])],
    ['/190 — maksymalne dalsze przesunięcie środka ku NE', number(registry['placementPins']['190']['northeastPlacement']['maximumTranslationM'])],
    ['/191 od SE — wymagane minimum', number(registry['clearances']['parcel191SoutheastM'])],
]) + table(['Dom /191', 'Ściana od SE (m)', 'Ściana od NW (m)', 'Ściana od drogi (m)'], [
    [h['name'], *[number(h['wallSetbacksM'][edge]) for edge in ('southeast', 'northwest', 'road')]]
    for h in registry['parcel191Designs']]))
surroundings = registry['surroundingVegetation']
content += section('Otaczające pola i drzewa przy /41', '<p>Pozycje drzew i granice pól oszacowano z ortofotomapy. Trzy drzewa przy domu /41 tworzą ciaśniejszą grupę; pnie ukryte pod połączonymi koronami nie są widoczne, więc ich położenie pozostaje założeniem. Wysokości drzew przyjęto według wskazania użytkownika; nie są pomiarem. Zboże jest scenariuszem wizualnym.</p>' + table(
    ['Drzewo', 'Wysokość (m)', 'Promień korony (m)', 'Środek X / Y modelu (m)'], [
        [t['id'], number(t['height']), number(t['crownRadius']), ' / '.join(number(v) for v in t['center'])]
        for t in surroundings['trees']]) + '<p>Zboże: wysokość 0,8–1 m; rośliny instancjonowane w kępach. Drogi, zabudowa i zaprojektowane ogrody wyłączone z pól.</p>')
notes = ''.join(f'<li>{escape(text)}</li>' for text in registry['conventions'])
sources = ''.join(f'<li><b>{escape(name)}</b>: ' + (f'<a href="{escape(value, quote=True)}" rel="noopener">źródło</a>' if value.startswith('https://') else escape(value)) + '</li>' for name, value in registry['sources'].items())
content += section('Pochodzenie i zasady zmian', f'<ul>{notes}</ul><ul>{sources}</ul>')
fingerprint = hashlib.sha256(SOURCE.read_bytes()).hexdigest()
html = f'''<!doctype html><html lang="pl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="model-dimensions-sha256" content="{fingerprint}"><title>Wymiary · trzy domy i trójstyk</title>
<style>*{{box-sizing:border-box}}body{{margin:0;background:#f3f1eb;color:#243c32;font:15px/1.6 system-ui,sans-serif}}main{{max-width:1180px;margin:auto;padding:32px 24px 60px}}h1,h2{{font-family:Georgia,serif;font-weight:400}}h1{{font-size:38px;line-height:1.15}}h2{{font-size:26px}}section{{margin-top:28px;padding:24px;background:#fcfbf7;border:1px solid #d3dace;border-radius:12px}}a{{color:#275e4b}}nav{{display:flex;gap:18px;flex-wrap:wrap}}.eyebrow{{font-size:12px;letter-spacing:2px}}.table-scroll{{overflow:auto}}table{{border-collapse:collapse;width:100%;font-size:13px;margin-top:18px}}th,td{{padding:12px 10px;text-align:left;vertical-align:top;border-bottom:1px solid #d3dace;overflow-wrap:anywhere}}th{{color:#426c58;background:#edf1e7}}td:first-child{{font-weight:600}}li{{margin:8px 0}}.version{{color:#65746a}}@media(max-width:640px){{main{{padding:20px 14px}}section{{padding:16px 12px}}h1{{font-size:30px}}table{{min-width:620px}}}}</style></head>
<body><main><nav><a href="./">← Model 3D</a><a href="../">Konfigurator trójstyku</a><a href="model-dimensions.json" download>Pobierz rejestr JSON</a></nav>
<p class="eyebrow">775/190 · /191 · /193</p><h1>Wymiary modelu</h1><p class="version">Zamrożona wersja {escape(registry['modelVersion'])} · metry · jednakowa skala X / Y / Z</p>
<p>To stały punkt odniesienia do dalszych zmian. Dane katalogowe, wymiary schematu i założenia modelu są opisane osobno. Liczby po przecinku służą kontroli modelu i nie oznaczają dokładności projektu budowlanego.</p>{content}</main></body></html>'''
destination = Path(sys.argv[1]) if len(sys.argv) > 1 else SOURCE.parent
destination.mkdir(parents=True, exist_ok=True)
(destination / 'wymiary.html').write_text(html)
if destination.resolve() != SOURCE.parent.resolve():
    shutil.copyfile(SOURCE, destination / SOURCE.name)
print(f'Dimension page written: {destination / "wymiary.html"}')
