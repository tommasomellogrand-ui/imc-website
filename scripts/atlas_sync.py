"""Reconcile the published Milk Atlas catalogs before deployment. No deletes."""
import collections, html, json, re, unicodedata
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]
DIR = ROOT / 'milkatlas/negozi'
def read(path):
    return json.loads(path.read_text(encoding='utf-8'))

def clean(name):
    name = html.unescape(name).replace("DuÅ¡an","Dušan")
    return re.sub(r'\s*\(ESCLUSIVAMENTE IN STORE\)$','', ' '.join(name.split()), flags=re.I)

def key(name):
    text = unicodedata.normalize("NFKD",clean(name).casefold().replace('&','and'))
    return ''.join(ch for ch in text if ch.isalnum())

ALIASES = {key(a):b for a,b in read(ROOT/'scripts/atlas_alias.json').items()}

def source_ok(url, allowed):
    u = urlsplit(url)
    return (u.scheme == 'https' and (u.hostname or '').removeprefix('www.') in allowed
            and not u.username and len(url)<=1000)

def catalogs():
    state=read(DIR/'stati-boutique.json')
    channels=read(DIR/'canali-ufficiali.json')
    active={x['slug']:x for x in state['analizzate']+state['certificate']}
    analyzed={x['slug'] for x in state['analizzate']}-{x['slug'] for x in state['certificate']}
    records={}
    for slug,shop in active.items():
        if not re.fullmatch('[a-z0-9-]+', slug):
            raise ValueError(slug)
        allowed=channels.get(slug,[])
        rows=[]
        def add(name,urls,bid=None):
            url=next((v for v in urls if source_ok(v,allowed)),None)
            if not url or not clean(name) or len(name)>255:
                raise ValueError('Missing official catalog evidence: '+slug+' '+name[:80])
            rows.append((name,url,bid.upper() if bid else None))
        mapping=DIR/'histores'/f'{slug}.json'
        if slug=='suit-lecce': mapping=DIR/'suit-mapping.json'
        if slug=='archivio-5245542d303235383336': mapping=DIR/'vitale-mapping.json'
        camera=DIR/'camera-buyer'/f'{slug}.json'
        if shop.get('catalogo')=='prodotti':
            for name,url,_ in read(DIR/'cataloghi'/f'{slug}.json'): add(name,[url])
        elif camera.exists() and shop.get('rete')=='Camera Buyer':
            for name,url,_ in read(camera): add(name,[url])
        elif mapping.exists():
            for bid,entry in read(mapping).items():
                add(entry['nome'],[v['url'] for v in entry['tags'].values()],bid)
        elif slug=='archivio-5245542d303032393038':
            data=read(DIR/'le-follie-catalogo.json')
            for name,bid in data['labels'].items():
                add(name,[data['categories']['pages'][i]['url'] for i in data['categories']['byLabel'][name]],bid)
        elif slug=='franz-kraler-cortina-d-ampezzo':
            for entry in read(DIR/'franz-kraler.json'):
                for bid,name in entry['links'].items():
                    add(name,[entry['designer'] or '']+['https://franzkraler.com/products/'+h for h in entry['samples'].values()],bid if bid.startswith('brd-') else None)
        else:
            raise ValueError('Missing catalog for '+slug)
        if not rows: raise ValueError('Empty catalog for '+slug)
        records[slug]=rows
    return records,analyzed,channels

def resolve(db,records):
    exact=collections.defaultdict(set)
    normalized=collections.defaultdict(set)
    def register(bid,name):
        exact[clean(name).casefold()].add(bid)
        normalized[key(name)].add(bid)
    for bid,n in db.items(): register(bid,n)
    new={}
    pending=[]
    def find(n):
        matches=exact.get(n.casefold()) or normalized.get(key(n),set())
        if len(matches)>1: raise ValueError('Ambiguous name: '+n)
        return next(iter(matches),None)
    # A collaborator alone may be an artist, event or sponsor. Never create it
    # as a standalone brand merely because it appears after a collaboration X.
    standalone={key(n) for entries in records.values() for n,_,_ in entries if not re.search(r'\s+[Xx×]\s+',n)}
    def split(n):
        n=clean(n)
        if find(n): return [n]
        n=ALIASES.get(key(n),n)
        if find(n): return [n]
        parts=re.split(r'\s+[Xx×]\s+',n)
        targets=[s if find(s) else ALIASES.get(key(s),s) for s in parts]
        if len(targets)>1:
            known=[s for s in targets if find(s) or key(s) in standalone]
            return list(dict.fromkeys(known)) or [n]
        return targets
    result={}
    for slug,rows in records.items():
        out=result[slug]={}
        for name,url,bid in rows:
            if bid:
                if bid not in db: raise ValueError('Unknown brand code '+bid)
                out[name]=[(bid,url)]
                continue
            try:
                parts=split(name)
                targets=[(part,find(part)) for part in parts]
                if not all(key(part) and len(part)<=255 for part,_ in targets):raise ValueError('Invalid label')
            except ValueError:
                pending.append((slug,name))
                continue
            links=out.setdefault(name,[])
            for part,code in targets:
                if not code:
                    code='new:'+key(part)
                    new.setdefault(code,(part,url))
                if (code,url) not in links: links.append((code,url))
    return result,new,pending

def flatten(out):
    pairs={}
    for slug,entries in out.items():
        for label,links in entries.items():
            for bid,url in links:
                pairs.setdefault((slug,bid),(label,url))
    return pairs

def compact(out):
    return {slug:{name:[bid.lower() for bid,url in links] for name,links in entries.items()}
            for slug,entries in out.items()}

def counts(out,active):
    n=collections.Counter(bid for slug,bid in flatten(out) if slug in active)
    return dict(boutique=len(active),brand=len(n),almeno_cinque=sum(v>=5 for v in n.values()),
                esattamente_cinque=sum(v==5 for v in n.values()),herno=n['BRD-001129'],
                fasce=[sum(lo<=v<hi for v in n.values()) for lo,hi in [(5,10),(10,15),(15,20),(20,30),(30,10**9)]])

def quoted(value):
    # Text values are always UTF-8 data, never SQL syntax.
    return 'CONVERT(0x'+str(value).encode('utf-8').hex()+' USING utf8mb4)'

def batches(seq,size):
    for i in range(0,len(seq),size):
        yield seq[i:i+size]

def chunks(rows,prefix,suffix=''):
    batch=[]
    size=len(prefix)+len(suffix)
    for row in rows:
        if size+len(row)+1>105000:
            yield prefix+','.join(batch)+suffix
            batch=[]
            size=len(prefix)+len(suffix)
        batch.append(row)
        size+=len(row)+1
    if batch:yield prefix+','.join(batch)+suffix

def sync(db):
    records,analyzed,channels=catalogs()
    profiles=db.profiles()
    if not records.keys()<=profiles.keys():
        raise ValueError('Missing retailer profile: '+str(records.keys()-profiles.keys()))
    if len({profiles[s] for s in records})!=len(records): raise ValueError('Duplicate retailer')
    names=db.names()
    out,new,pending=resolve(names,records)
    if pending: print('Unresolved ambiguous labels:',pending)
    # First allocate new names in a deterministic order, never reassign existing codes.
    highest=max(int(b[4:]) for b in names)
    additions={}
    for k,(name,url) in sorted(new.items()):
        highest+=1
        if highest>999999: raise ValueError('No BRD codes left')
        additions[f'BRD-{highest:06d}']=(name,url)
    if additions:
        db.insert_names(additions)
        names=db.names()
        if any(names.get(i)!=v[0] for i,v in additions.items()):
            raise ValueError('Catalog changed during allocation')
        final,extra,review=resolve(names,records)
        if extra or review!=pending: raise ValueError('Unstable brand resolution')
        out=final
    pairs=flatten(out)
    existing=db.links(profiles,records)
    def valid(pair,entry):
        return entry and entry[0]!='guida_settore' and source_ok(entry[1],channels[pair[0]])
    missing={k:v for k,v in pairs.items() if not valid(k,existing.get(k))}
    if missing:
        db.write_links(missing,profiles)
        actual=db.links(profiles,records)
        if any(not valid(k,actual.get(k)) for k in pairs):
            raise ValueError('Incomplete DB synchronization')
    stats=counts(out,analyzed)
    print('Milk Atlas',stats,'new brands',len(additions),'new links',len(missing.keys()-existing.keys()),
          'refreshed',len(missing.keys() & existing.keys()),'pending',len(pending))
    return out,stats

class Manager:
    """Use the existing IMC database manager, scoped to Milk Atlas on the IMC target."""
    def __init__(self):
        cfg=(ROOT/'__imc-sm-master/admin/database-manager/connector-key.php').read_text()
        self.token=re.search(r"""return\s+['"]([^'"]+)['"]""",cfg)[1]

    def call(self,action,**kw):
        import urllib.request
        req=urllib.request.Request('https://www.italianmastersclub.it/__imc-sm-master/admin/database-manager/',
              data=json.dumps(dict(target='imc',action=action,**kw),separators=(',',':')).encode(),
              headers={'Content-Type':'application/json','X-IMC-Token':self.token,'Cache-Control':'no-store'})
        with urllib.request.urlopen(req,timeout=100) as response:
            result=json.load(response)
        if not result.get('ok'): raise RuntimeError('Milk Atlas '+action+' failed')
        return result

    def query(self,sql):
        result=self.call('query',sql=sql,limit=500)['result']
        if result['truncated']: raise ValueError('Incomplete query')
        return result['rows']

    def migrate(self,sql):
        import uuid
        if not sql.startswith(('INSERT INTO milk_atlas_brand (','INSERT INTO milk_atlas_retailer_brand (')):
            raise ValueError('Only brand and mapping inserts are supported')
        payload=dict(migration_id='milk_atlas_sync_'+uuid.uuid4().hex,data_migration=True,statements=[sql])
        plan=self.call('plan_migration',**payload)
        if plan['plan']['target']!='imc' or plan['plan']['statements']!=[sql] or plan['plan']['allow_destructive']:
            raise ValueError('Unexpected migration plan')
        self.call('execute_migration',confirmation_token=plan['confirmation_token'],**payload)

    def profiles(self):
        slugs=list(catalogs()[0])
        return {r['slug']:r['retailer_id'] for part in batches(slugs,300) for r in self.query(
            'SELECT slug,retailer_id FROM milk_atlas_retailer_profili WHERE slug IN ('+','.join(map(quoted,part))+')')}

    def names(self):
        result={}
        while True:
            rows=self.query("SELECT brand_id,nome FROM milk_atlas_brand WHERE brand_id>'"+max(result,default='')+"' ORDER BY brand_id LIMIT 500")
            for r in rows:
                if not re.fullmatch('BRD-[0-9]{6}',r['brand_id']):raise ValueError('Invalid brand id')
                result[r['brand_id']]=r['nome']
            if len(rows)<500:return result

    def links(self,profiles,records):
        reverse={profiles[s]:s for s in records}
        out={}
        for part in batches(list(reverse),120):
            sql="SELECT retailer_id, JSON_ARRAYAGG(JSON_ARRAY(brand_id,tipo_fonte,fonte_url)) v FROM milk_atlas_retailer_brand WHERE retailer_id IN ("+','.join(map(quoted,part))+") GROUP BY retailer_id"
            for row in self.query(sql):
                for code,kind,url in json.loads(row['v']):
                    out[reverse[row['retailer_id']],code]=(kind,url)
        return out

    def insert_names(self,changes):
        def row(code,n,u):
            return f"('{code}',{quoted(n)},'Catalogo ufficiale boutique',JSON_ARRAY({quoted(u)}),CURRENT_DATE)"
        prefix='INSERT INTO milk_atlas_brand (brand_id,nome,fonte,fonti_url,verificato_il) VALUES '
        for sql in chunks((row(b,*v) for b,v in changes.items()),prefix):
            self.migrate(sql)

    def write_links(self,changes,profiles):
        def row(s,b,n,u):
            if not re.fullmatch('BRD-[0-9]{6}',b):raise ValueError('Invalid brand id')
            return f"({quoted(profiles[s])},'{b}',{quoted(n)},{quoted(u)},'indice_negozio',CURRENT_DATE)"
        prefix='INSERT INTO milk_atlas_retailer_brand (retailer_id,brand_id,nome_catalogo,fonte_url,tipo_fonte,verificato_il) VALUES '
        suffix=' ON DUPLICATE KEY UPDATE nome_catalogo=VALUES(nome_catalogo),fonte_url=VALUES(fonte_url),tipo_fonte=VALUES(tipo_fonte),verificato_il=VALUES(verificato_il)'
        for sql in chunks((row(*k,*v) for k,v in changes.items()),prefix,suffix):
            self.migrate(sql)

if __name__=='__main__':
    out,stats=sync(Manager())
    (DIR/'brand-collegati.json').write_text(json.dumps(compact(out),ensure_ascii=False,separators=(',',':'))+'\n')
