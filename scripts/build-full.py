"""Publish the full interactive scene with cacheable modules, imagery and offline support."""
import argparse
import base64
import hashlib
import json
import re
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
MODEL = ROOT / 'trzy-domy-3d'
ASSETS = MODEL / 'full-assets'
TILE = 512


def unpack(uri):
    return base64.b64decode(uri.partition(',')[2], validate=True)


def write(path, data):
    if not path.exists() or path.read_bytes() != data:
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)


def ortho_tiles(image, refresh):
    directory = ASSETS / 'ortho'
    path = directory / 'manifest.json'
    source_hash = hashlib.sha256(image).hexdigest()
    if refresh:
        # JPEG frame header gives the original dimensions, independent of EXIF.
        size = subprocess.check_output(['magick', 'identify', '-ping', '-format', '%w %h', 'jpeg:-'], input=image)
        width, height = map(int, size.split())
        directory.mkdir(parents=True, exist_ok=True)
        preview = subprocess.check_output(['magick', 'jpeg:-', '-resize', '1024x', '-quality', '83', 'jpeg:-'], input=image)
        write(directory/'preview.jpg', preview)
        files = ['preview.jpg']
        for y in range(0, height, TILE):
            for x in range(0, width, TILE):
                crop = f'{min(TILE,width-x)}x{min(TILE,height-y)}+{x}+{y}'
                data = subprocess.check_output(['jpegtran','-copy','none','-optimize','-crop',crop], input=image)
                name = f'{x//TILE}-{y//TILE}.jpg'
                write(directory/name, data)
                files.append(name)
        manifest = dict(source=source_hash, width=width, height=height, previewWidth=1024, size=TILE,
                        files={name: hashlib.sha256((directory/name).read_bytes()).hexdigest() for name in files})
        write(path,(json.dumps(manifest, indent=2)+'\n').encode())
    manifest = json.loads(path.read_text())
    if source_hash != manifest['source']:
        raise ValueError('Imagery changed: run python3 scripts/build-full.py --refresh-ortho')
    for name, digest in manifest['files'].items():
        if hashlib.sha256((directory/name).read_bytes()).hexdigest() != digest:
            raise ValueError(f'Corrupt orthophoto tile {name}')
    return {key: manifest[key] for key in ('width','height','previewWidth','size')} | {'prefix':'./full-assets/ortho/'}


def mobile_scans(refresh):
    sizes = {'toyota_rav4_2026.webp':2048, 'cobblestone_floor_13.webp':1024,
             'virgin_oak_click.webp':1024, 'entry_blue_veneer.webp':1024}
    directory = ASSETS/'mobile'
    path = directory/'manifest.json'
    if refresh:
        manifest = {}
        for name, size in sizes.items():
            source = ROOT/'src/model/surface-scans'/name
            pixels = subprocess.check_output(['magick',str(source),'-resize',f'{size}x{size}>','-quality','87','webp:-'])
            write(directory/name,pixels)
            manifest[name] = [hashlib.sha256(source.read_bytes()).hexdigest(),hashlib.sha256(pixels).hexdigest()]
        write(path,(json.dumps(manifest,indent=2)+'\n').encode())
    manifest = json.loads(path.read_text())
    for name in sizes:
        paths = (ROOT/'src/model/surface-scans'/name, directory/name)
        if [hashlib.sha256(p.read_bytes()).hexdigest() for p in paths] != manifest[name]:
            raise ValueError(f'Mobile texture {name} has changed; use --refresh-textures')
    return sizes


def online_assets(html, refresh, refresh_textures):
    mobile = mobile_scans(refresh_textures)
    match = re.search(r'^const mapData=(.*);$', html, re.M)
    data = json.loads(match[1])
    data['orthoTiles'] = ortho_tiles(unpack(data['assets']['ortho']), refresh)
    for name, uri in data['assets'].items():
        if name == 'ortho':
            data['assets'][name] = './full-assets/ortho/preview.jpg'
        else:
            extension = uri.split(';')[0].split('/')[1]
            path = ASSETS / f'{name}.{extension}'
            write(path, unpack(uri))
            data['assets'][name] = './'+str(path.relative_to(MODEL))
    html = html[:match.start(1)] + json.dumps(data,separators=(',',':')) + html[match.end(1):]
    scans = {hashlib.sha256(p.read_bytes()).digest(): p for p in (ROOT/'src/model/surface-scans').glob('*.webp')}
    def scan(match):
        source = scans[hashlib.sha256(unpack(match[1])).digest()]
        url = json.dumps('../'+str(source.relative_to(ROOT)))
        if source.name in mobile:
            return f'(mobileGraphics?"./full-assets/mobile/{source.name}":{url})'
        return url
    return re.sub(r'"(data:image/webp;base64,[a-zA-Z0-9+/=]+)"', scan, html)


def scene_data(module):
    originals = {'woodyPlantings':'woodland-plan.json', 'neighborhoodData':'neighborhood.json',
                 'florydaData':'floryda-interior-data.json', 'interiorData':'interior-data.json'}
    extra = {}
    files = {'siteData':'full-assets/site-data.json', **originals}
    def extract(match):
        name, value = match.groups()
        data = json.loads(value)
        if name in originals:
            if json.loads((MODEL/originals[name]).read_bytes()) != data:
                raise ValueError(f'Embedded {name} differs from {originals[name]}')
            expression = 'fullInputs.' + name
        else:
            field = 'site' if name.startswith('[') else name
            extra[field] = data
            expression = 'fullInputs.siteData.' + field
        return f'const {name}={expression};'
    names = list(originals) + ['[source,garden,house,neighbors]','rainTerrainCuts','futureInputs','terrainData','roadData','vegetationData']
    pattern = r'^const (' + '|'.join(map(re.escape,names)) + r')=(.*);$'
    module, count = re.subn(pattern,extract,module,flags=re.M)
    if count!=len(names):
        raise ValueError('Missing model data declaration')
    write(ASSETS/'site-data.json',(json.dumps(extra,separators=(',',':'),ensure_ascii=False)+'\n').encode())
    bootstrap = """const fullInputs = Object.fromEntries(await Promise.all(
  Object.entries(FILES).map(async ([name,path])=>{
    const response=await fetch('./'+path);
    if (!response.ok) throw Error('Nie można wczytać danych modelu: '+path);
    return [name,await response.json()];
  })
));
""".replace('FILES',json.dumps(files))
    return bootstrap+module, list(files.values())


def verify_offline_modules(html):
    match = re.search(r"map\.textContent=JSON\.stringify\(\{imports:(\{[^}]*\})\}\)", html)
    if not match:
        raise ValueError('Missing offline module import map')
    offline = json.loads(match[1])
    modules = set(re.findall(r"""^import .*? from ['"](\./[^'"]+\.js)['"];""", html, re.M))
    if not modules or offline.keys() != modules:
        raise ValueError('Offline import map must cover all local scene module imports')
    for name in modules:
        if unpack(offline[name]) != (MODEL/name).read_bytes():
            raise ValueError(f'Offline module differs from {name} in standalone.html')


def build(source, target, refresh, refresh_textures):
    html = source.read_text()
    verify_offline_modules(html)
    m = re.search(r'<script type="importmap">(.*?)</script>', html)
    imports = json.loads(m[1])['imports']
    for name, uri in imports.items():
        path = ASSETS / (name.replace('/','-')+'.js')
        write(path,unpack(uri))
        imports[name] = './'+str(path.relative_to(MODEL))
    html = html[:m.start(1)] + json.dumps({'imports':imports}) + html[m.end(1):]
    html = re.sub(r"<script>if\(location.protocol==='file:'.*?</script>", '', html, count=1)
    html = re.sub(r'<script type="application/json" id="offline-plans-191">.*?</script>', '', html, count=1)
    html = online_assets(html,refresh,refresh_textures)
    # The scene module stays beside its relative imports (the four /191 variants).
    start = html.index('<script type="module">')
    end = html.index('</script>', start)
    module, data_paths = scene_data(html[start+len('<script type="module">'):end])
    module_bytes = module.encode()
    write(MODEL/'full-scene.js', module_bytes)
    revision = hashlib.sha256(module_bytes).hexdigest()[:12]
    tag = f'<script type="module" src="./full-scene.js?v={revision}"></script>'
    html = html[:start] + tag + html[end+len('</script>'):]
    fallback = "<script>if(location.protocol==='file:')location.replace('./standalone.html'+location.search+location.hash)</script>"
    # These plans and previews are used by every visit, after geometry construction.
    data_paths.extend(['stodola-191-data.json', 'stodola2-191-data.json'])
    preloads = [f'<link rel="preload" as="fetch" href="./{path}" crossorigin>' for path in data_paths]
    preloads += [f'<link rel="preload" as="image" href="./full-assets/{path}" crossorigin>'
                 for path in ('ortho/preview.jpg', 'neighborRoofs.webp')]
    preloads += [f'<link rel="modulepreload" href="{path}">' for path in imports.values()]
    html = html.replace('</head>', '\n'.join(preloads)+'\n</head>', 1)
    html = html.replace('<title>', fallback+'\n<title>', 1)
    write(target, html.encode())
    if target.resolve() == MODEL / "full.html":
        write(MODEL / "index.html", html.encode())


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--refresh-ortho', action='store_true', help='Regenerate JPEG tiles with jpegtran and ImageMagick')
    parser.add_argument('--source', type=Path, default=MODEL/'standalone.html')
    parser.add_argument('--target', type=Path, default=MODEL/'full.html')
    parser.add_argument('--refresh-textures',action='store_true',help='Regenerate mobile texture sizes with ImageMagick')
    args=parser.parse_args()
    build(args.source,args.target,args.refresh_ortho,args.refresh_textures)
