"""Private consultation intake service. Run behind HTTPS on a separate host."""
import json, os, re, sqlite3, time, uuid
from pathlib import Path
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

ORIGIN = os.environ['FORM_ORIGIN']
DB = os.environ['DATABASE_PATH']
OPTIONS = json.loads(Path(__file__).with_name('options.json').read_text())
ATTR = set('utm_source utm_medium utm_campaign utm_content utm_term placement campaign_id adset_id ad_id'.split())
os.umask(0o077)
with sqlite3.connect(DB) as conn:
    conn.execute('CREATE TABLE IF NOT EXISTS requests (id TEXT PRIMARY KEY, submitted INTEGER, data TEXT, attribution TEXT, consent_version TEXT)')

class Intake(BaseHTTPRequestHandler):
    def reply(self, status, body=None):
        self.send_response(status)
        self.send_header('Access-Control-Allow-Origin', ORIGIN)
        self.send_header('Vary', 'Origin')
        self.send_header('Access-Control-Allow-Methods', 'POST, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type')
        self.send_header('Cache-Control', 'no-store')
        self.send_header('Content-Type', 'application/json')
        self.end_headers()
        if body is not None:
            self.wfile.write(json.dumps(body).encode())

    def do_OPTIONS(self):
        self.reply(204)

    def do_POST(self):
        if self.path != '/consultation' or self.headers.get('Origin') != ORIGIN:
            return self.reply(403)
        try:
            size = int(self.headers.get('Content-Length', 0))
            if not 0 < size <= 8192 or self.headers.get_content_type() != 'application/json':
                return self.reply(400)
            data = json.loads(self.rfile.read(size))
            rid = str(uuid.UUID(data['requestId'], version=4))
            f, a = data['fields'], data['attribution']
            valid = (rid == data['requestId'] and isinstance(f, dict) and isinstance(a, dict)
                     and set(f) == set(OPTIONS) | {'first','last','email','phone','consent','city'}
                     and all(isinstance(v,str) for v in f.values())
                     and all(f[k] in vals for k, vals in OPTIONS.items())
                     and all(0 < len(f[k].strip()) <= 60 for k in ('first','last'))
                     and 0 < len(f['city'].strip()) <= 100
                     and len(f['email']) <= 180 and re.fullmatch(r'[^@\s]+@[^@\s]+\.[^@\s]+', f['email'])
                     and re.fullmatch(r'[0-9+ ().-]{7,25}', f['phone'])
                     and 7 <= len(re.sub(r'\D','',f['phone'])) <= 15 and f['consent'] == 'on'
                     and all(k in ATTR and isinstance(v,str) and re.fullmatch(r'[\w .|()/\-]{1,120}',v) for k,v in a.items()))
            if not valid:
                return self.reply(400)
        except (ValueError, KeyError, TypeError, AttributeError):
            return self.reply(400)
        try:
            with sqlite3.connect(DB) as conn:
                conn.execute('INSERT OR IGNORE INTO requests VALUES (?,?,?,?,?)',
                             (rid,int(time.time()),json.dumps(f),json.dumps(a),'consultation-contact-v1'))
        except sqlite3.Error:
            return self.reply(503)
        self.reply(200, {'saved':True,'requestId':rid})

if __name__ == '__main__':
    ThreadingHTTPServer(('127.0.0.1',int(os.environ.get('PORT','8081'))),Intake).serve_forever()
