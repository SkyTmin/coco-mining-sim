"""Run in an isolated browser. Inputs: experiment 01 src directory and report destination."""
import argparse
import hashlib
import json
import tempfile
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('source', type=Path)
parser.add_argument('output', type=Path)
parser.add_argument('--chromium', default='/usr/bin/chromium')
args = parser.parse_args()
world_js = (args.source / 'world.mjs').read_bytes()
rule = json.loads((args.source / 'rule.json').read_text())
rule['frame'] = 111
document = b'''<!doctype html><script type="module">
import {initial,restore,act} from '/world.mjs';
window.start = rule => {
  const r=act(rule,initial(rule,1),{instance:13,rule:rule.id},{anim:rule.clip,frame:111});
  if (r.status!=='applied') throw Error(r.status);
  const str=JSON.stringify(r.world);
  window.memory=str; sessionStorage.setItem('test',str); localStorage.setItem('test',str);
  return r.world;
};
window.read = rule => [window.memory,sessionStorage.getItem('test'),localStorage.getItem('test')]
  .map(s=>s===undefined||s===null?null:restore(s,rule));
</script>'''
class HTTP(BaseHTTPRequestHandler):
    def do_GET(self):
        body, mime = (world_js, 'text/javascript') if self.path == '/world.mjs' else (document, 'text/html')
        self.send_response(200)
        self.send_header('Content-Type', mime)
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)
    def log_message(self, *_):
        pass

server = ThreadingHTTPServer(('127.0.0.1', 0), HTTP)
Thread(target=server.serve_forever, daemon=True).start()
url = 'http://127.0.0.1:' + str(server.server_port)
def visit(context):
    page = context.new_page()
    page.goto(url)
    page.wait_for_function('typeof window.read==="function"')
    return page

def probe(page):
    return page.evaluate('r=>window.read(r)', rule)

results = []
with sync_playwright() as browser, tempfile.TemporaryDirectory() as temp:
    def launch(path):
        return browser.chromium.launch_persistent_context(str(path), executable_path=args.chromium,
            headless=True, args=['--no-sandbox'], locale='en-US')
    for i in range(5):
        profile = Path(temp) / str(i)
        ctx = launch(profile)
        page = visit(ctx)
        initial = probe(page)
        after = page.evaluate('r=>window.start(r)', rule)
        immediate = probe(page)
        page.reload()
        page.wait_for_function('typeof window.read==="function"')
        reload = probe(page)
        page.close()
        page = visit(ctx)
        tab = probe(page)
        ctx.close()
        ctx = launch(profile)
        page = visit(ctx)
        restart = probe(page)
        page.set_content('<iframe sandbox="allow-scripts" srcdoc="<p>Opaque origin</p>"></iframe>')
        frame = page.locator('iframe').element_handle().content_frame()
        blocked = frame.evaluate("""() => ['sessionStorage','localStorage'].map(k=>{
           try{return {api:k,value:window[k].getItem('test')}}catch(e){return {api:k,error:e.name}}
        })""")
        version = page.evaluate('navigator.userAgent')
        ctx.close()
        separate = launch(Path(temp) / ('new-' + str(i)))
        other = probe(visit(separate))
        separate.close()
        assert after['charge'] == 0 and after['applied'] == [13] and after['changed'] == [rule['landmark']]
        assert immediate == [after, after, after]
        assert initial == other == [None, None, None] and reload == [None, after, after]
        assert tab == restart == [None, None, after]
        assert all(x.get('error') == 'SecurityError' for x in blocked)
        results.append({'initial':initial,'insidePage':immediate,'reload':reload,'newTab':tab,
                        'sameProfileRestart':restart,'newProfile':other,'opaqueFrame':blocked})
server.shutdown()
server.server_close()
report={'userAgent':version,'sha256World':hashlib.sha256(world_js).hexdigest(),'scopeOrder':['page','sessionStorage','localStorage'],'runs':results}
args.output.write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
