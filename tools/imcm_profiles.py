import os, json, re, html, time, urllib.request, urllib.error, unicodedata, datetime
from pathlib import Path
clock=time.monotonic
def norm(s):
    return ' '.join(unicodedata.normalize('NFC',s).split())
def plain(s):
    return norm(html.unescape(re.sub(r'<[^>]*>','',s)))
def num(s,lo,hi):
    return int(s) if re.fullmatch('[0-9]{1,9}',s) and lo<=int(s)<=hi else None
def check(ok,reason):
    if not ok: raise ValueError(reason)
def parse(doc,src):
    pid,first,last,image=src
    heading=re.search(r'<h1\b[^>]*>(.*?)</h1>',doc,re.I|re.S)
    check(heading,'heading')
    title=plain(heading[1])
    def key(s): return norm(s).casefold().replace('i\u0307','i')
    check(key(title)==key(first+' '+last),'name')
    fields={}
    for m in re.finditer(r'<p\b[^>]*>\s*<span\b[^>]*>\s*([^<>:]+):\s*</span>(.*?)</p>',doc,re.I|re.S):
        fields.setdefault(norm(m[1]).lower(),m[2])
    def value(key):
        return plain(fields.get(key,''))
    def club(key):
        m=re.search(r'clubid=(\d+)\b',fields.get(key,''),re.I)
        return int(m[1]) if m else None
    retired=value('club').casefold()=='retired'
    owner=loan=None
    if not retired:
        owner=club('club')
        loan=club('on loan at')
        check(not loan or owner and owner!=loan,'loan')
        check(not value('on loan at') or loan or value('on loan at') in ['-','None','N/A'],'unclear loan')
        check(owner or value('club').lower() in ('free agent','no club','unattached','free transfer','without club'),'club')
    status='RETIRED' if retired else ('ACTIVE' if owner else 'FREE_AGENT')
    rating=num(value('rating'),1,100)
    check(retired or rating,'rating')
    pos=value('position').upper()
    check(len(pos)<90 and (retired or pos),'position')
    nation=re.search(r'countryId=([A-Z]{3})\b',fields.get('nation',''),re.I)
    check(retired or nation,'nation')
    d=re.search(r'\(([A-Za-z]+)\s+(\d{1,2}),\s*(\d{4})\)',value('age'))
    dob=None
    if d:
        try:
            candidate=datetime.datetime.strptime(d[1][:3]+' '+d[2]+' '+d[3],'%b %d %Y').date()
            if datetime.date(1900,1,1)<candidate<datetime.date.today(): dob=candidate.isoformat()
        except ValueError: pass
    check(retired or dob,'birth')
    foot=value('preferred foot').title()
    pattern=r'https://cdn\.soccerwiki\.org/images/player/'+str(pid)+r'(?:_[0-9]+)?\.(?:png|jpe?g|webp)'
    images=[url for url in re.findall(r"""(?:data-)?src=["']([^"']+)["']""",doc,re.I) if re.fullmatch(pattern,url,re.I)]
    photo=images[0] if images else (image if re.fullmatch(pattern,image,re.I) else None)
    check(first and last,'incomplete name')
    row=dict(soccerwiki_player_id=pid,forename=first,surname=last,short_name=value('shirt name'),
        status=status,nationality_code=nation[1].upper() if nation else None,date_of_birth=dob,positions=pos,
        preferred_foot=foot if foot in ('Left','Right','Both') else None,height_cm=num(value('height (cm)'),80,260),
        weight_kg=num(value('weight (kg)'),20,240),shirt_number=num(value('squad number'),0,999) if owner else None,
        rating=rating,image_url=photo,club_id=loan or owner,parent_club_id=owner if loan else None)
    return {k:v for k,v in row.items() if v is not None and v!=''}
class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,*args): return None
from concurrent.futures import ThreadPoolExecutor
from threading import Event, Lock, local
import statistics
halt=Event()
lock=Lock()
worker=local()
busy=peak=0
def read(src):
    global busy,peak
    pid=src[0]
    if getattr(worker,'used',False): halt.wait(.5)
    if halt.is_set(): return None
    worker.used=True
    opener=urllib.request.build_opener(NoRedirect)
    with lock:
        busy+=1
        peak=max(busy,peak)
    tick=clock()
    row=None
    error=None
    try:
        req=urllib.request.Request('https://en.soccerwiki.org/player.php?pid='+str(pid),headers={'Accept':'text/html','Accept-Language':'en','User-Agent':'IMC-Manager/1.0'})
        with opener.open(req,timeout=14) as r:
            check(r.status==200 and r.headers.get_content_type()=='text/html','invalid response')
            doc=r.read(3000001)
            check(len(doc)<=3000000,'size')
            doc=doc.decode('utf-8')
        if re.search(r'<title>[^<]*(?:captcha|just a moment|access denied|robot check)',doc,re.I):
            halt.set()
            raise ValueError('site challenge')
        row=parse(doc,src)
    except urllib.error.HTTPError as ex:
        error='HTTP '+str(ex.code)
        if ex.code in (401,403,429,503) or ex.headers.get('Retry-After'): halt.set()
    except ValueError as ex:
        error=str(ex)[:60]
    except Exception as ex:
        error=type(ex).__name__
    finally:
        with lock: busy-=1
    return pid,row,error,clock()-tick
def submit(rows,dry_run):
    # Sign only the already validated rows. Never follow redirects with the signed payload.
    import hashlib,hmac,secrets
    secret=os.environ.get('IMCM_IMPORT_KEY','').encode()
    check(len(secret)==64,'IMCM_IMPORT_KEY is not configured')
    opener=urllib.request.build_opener(NoRedirect)
    for offset in range(0,len(rows),1000):
        batch=rows[offset:offset+1000]
        body=dict(action='players',rows=batch,dry_run=dry_run)
        raw=json.dumps(dict(ts=int(time.time()),nonce=secrets.token_hex(16),body=body),separators=(',',':'))
        signature=hmac.new(secret,raw.encode(),hashlib.sha256).hexdigest()
        payload=json.dumps(dict(payload=raw,signature=signature)).encode()
        req=urllib.request.Request('https://www.italianmastersclub.it/imcmanager/import.php',data=payload,headers={'Content-Type':'application/json','User-Agent':'IMC-Manager/1.0'})
        with opener.open(req,timeout=60) as response:
            result=json.load(response)
        check(result.get('ok') and result.get('storage')=='SQLite' and bool(result.get('rollback'))==dry_run,'import failed')
        stats=result['players']
        check(sum(stats[k] for k in ('added','updated','unchanged'))==len(batch),'inconsistent write count')
        print('IMCM_CHECK',json.dumps(dict(offset=offset,dry_run=dry_run,**stats)),flush=True)

if __name__ == '__main__':
    import argparse
    parser=argparse.ArgumentParser(description="Read one SoccerWiki batch (up to 5000 players), including retired players.")
    parser.add_argument('input',nargs='?',default='bench-input.json',help="JSON PlayerData or list of [id, first, surname, image_url]")
    parser.add_argument('--output',default='bench-data.json')
    parser.add_argument('--retired-only',action='store_true',help="Refuse to save any non-retired player in a recovery batch")
    parser.add_argument('--submit',choices=('dry-run','commit'),help="Send all validated statuses to IMC Manager using IMCM_IMPORT_KEY. Default: local output only.")
    args=parser.parse_args()
    batch=json.loads(Path(args.input).read_text())
    if isinstance(batch,dict):
        batch=[[p['ID'],p['Forename'],p['Surname'],p.get('ImageURL')] for p in batch['PlayerData']]
    check(0<len(batch)<=5000 and len(batch)==len(set(p[0] for p in batch)),'invalid batch size or duplicate ID')
    for entry in batch:
        check(len(entry)==4 and type(entry[0]) is int and entry[0]>0,'invalid player')
        entry[3]=entry[3] or ''
        if entry[3].startswith(('.','_')): entry[3]='https://cdn.soccerwiki.org/images/player/'+str(entry[0])+entry[3]
    start_ms=round(time.time()*1000)
    start=clock()
    with ThreadPoolExecutor(max_workers=25) as pool:
        results=[]
        for x in pool.map(read,batch):
            if not x: continue
            results.append(x)
            if len(results)%100==0: print('IMCM_PROGRESS',len(results),round(clock()-start,2),flush=True)
    elapsed=clock()-start
    rows=[r[1] for r in results if r[1]]
    skipped={r[0]:r[2] for r in results if r[2]}
    durations=[r[3] for r in results]
    summary=dict(start_ms=start_ms,attempts=len(durations),peak=peak,valid=len(rows),errors=skipped,halt=halt.is_set(),fetch_s=round(elapsed,3),request_s=round(sum(durations),3),median_s=round(statistics.median(durations),3),max_s=round(max(durations),3))
    from collections import Counter
    counts=Counter(skipped.values())
    print('IMCM_FETCH',json.dumps(dict(summary,errors=dict(counts))),flush=True)
    for reason in counts:
        print('IMCM_EXCLUDED',json.dumps(dict(reason=reason,ids=[i for i in skipped if skipped[i]==reason])),flush=True)
    print('IMCM_PROFILES',json.dumps(dict(status=Counter(r['status'] for r in rows),missing={k:sum(k not in r for r in rows) for k in ('rating','positions','date_of_birth','nationality_code','image_url')})))
    if args.retired_only: check(all(r['status']=='RETIRED' for r in rows),'non-retired profile found')
    if halt.is_set(): raise SystemExit('Source requested a stop')
    Path(args.output).write_text(json.dumps(dict(metrics=summary,rows=rows)))
    if not rows: raise SystemExit('No validated profiles')

    if args.submit:
        submit(rows,True)
        if args.submit=='commit': submit(rows,False)
