"""Sends the built site to Hostinger over FTP with TLS.

It never deletes anything on the server:
- files that are not part of this site are not touched (the old site, /admin, ...)
- a file that was there before and has the same name as one of ours is first
  copied to .stra-backup/ on the server (visitors cannot open that folder)
- .htaccess: only the part between the "Stra website" marker lines is written,
  everything else in it stays
- a course or blog that is gone keeps its file; the file then shows "not found"

Only new and changed files are sent. The server keeps the list in .stra-deploy.json.

Usage:  python tools/hostinger/deploy.py <built site> [--check]
        --check only shows what would happen and changes nothing

Settings come from the environment:
  FTP_HOST, FTP_USER, FTP_PASSWORD
  FTP_DIR        the site's folder as the FTP account sees it (empty: where the login starts)
  FTP_PORT       default 21
  FTP_ANY_CERT   "1" accepts a certificate with another name (the connection stays encrypted)
  SITE_URL       opened after .htaccess changes; if the site is broken, the old .htaccess goes back
"""
import ftplib
import hashlib
import io
import json
import os
import pathlib
import posixpath
import re
import ssl
import sys
import time
import urllib.error
import urllib.request

STATE = '.stra-deploy.json'
BACKUP = '.stra-backup'
TEMP = '.stra-new'
# Hostinger's servers are reached by IP address and show a certificate for *.hstgr.io
CERT_NAME = 'ftp.hstgr.io'
BEGIN, END = '# BEGIN Stra website', '# END Stra website'


class Stop(Exception):
    pass


class FTPS(ftplib.FTP_TLS):
    """Some servers only accept a data connection that continues the login's TLS session."""

    def ntransfercmd(self, cmd, rest=None):
        conn, size = ftplib.FTP.ntransfercmd(self, cmd, rest)
        if self._prot_p:
            conn = self.context.wrap_socket(conn, server_hostname=self.host, session=self.sock.session)
        return conn, size


class Server:
    def __init__(self):
        self.ftp = None
        self.made = set()
        self.lists = {}

    def connect(self):
        env = os.environ
        host = env.get('FTP_HOST', '').strip()
        if not host or not env.get('FTP_USER') or not env.get('FTP_PASSWORD'):
            raise Stop('FTP_HOST, FTP_USER and FTP_PASSWORD are not all set')
        host = re.sub(r'^ftps?://', '', host).strip('/')
        ctx = ssl.create_default_context()
        if env.get('FTP_ANY_CERT') == '1':
            ctx.check_hostname = False
            ctx.verify_mode = ssl.CERT_NONE
        tries = 1 if self.ftp else 4      # later on, again() does the trying
        for n in range(1, tries + 1):
            ftp = FTPS(context=ctx, timeout=30, encoding='utf-8')
            step = 'connecting'
            try:
                ftp.connect(host, int(env.get('FTP_PORT') or 21))
                if re.fullmatch(r'[0-9.]+', host):
                    ftp.host = CERT_NAME      # the name to look for in the certificate
                step = 'starting TLS'
                ftp.auth()
                step = 'logging in'
                ftp.login(env['FTP_USER'].strip(), env['FTP_PASSWORD'].strip('\r\n'))
                break
            except ssl.SSLCertVerificationError as e:
                raise Stop('The server\'s certificate does not match FTP_HOST (%s). Use the host name that Hostinger shows, '
                           'or set the variable FTP_ANY_CERT to 1.' % e.verify_message)
            except ftplib.error_perm as e:
                raise Stop('Login was refused: ' + str(e)[:3] + '. Check the FTP user name and password.')
            except (OSError, EOFError, ftplib.error_temp) as e:
                ftp.close()
                if self.ftp:
                    raise
                print('  no answer while %s (%s), try %d of %d' % (step, type(e).__name__, n, tries), flush=True)
                if n == tries:
                    raise Stop('The FTP server does not answer. FTP_HOST must be the server\'s IP address from hPanel > Files > '
                               'FTP Accounts: the domain name leads to the CDN, which has no FTP.')
                time.sleep(5 * n)
        ftp.prot_p()
        if env.get('FTP_DIR', '').strip():
            try:
                ftp.cwd(env['FTP_DIR'].strip())
            except ftplib.error_perm:
                raise Stop('The folder in FTP_DIR does not exist on the server')
        self.root = ftp.pwd()
        self.ftp = ftp
        self.lists = {}

    def path(self, rel):
        return posixpath.join(self.root, rel)

    def again(self, job):
        """Run a job; after a lost connection, connect and try it again."""
        for n in range(4):
            try:
                return job()
            except (ftplib.error_temp, ftplib.error_proto, EOFError, OSError) as e:
                if n == 3:
                    raise Stop('The connection was lost: %s %s' % (type(e).__name__, str(e)[:80]))
                time.sleep(3 * (n + 1))
                try:
                    self.ftp.close()
                except Exception:
                    pass
                try:
                    self.connect()
                except (OSError, EOFError, ftplib.Error):
                    pass

    def names(self, folder):
        """The names in a folder; None when the server will not list a folder that exists."""
        if folder not in self.lists:
            def job():
                try:
                    return {posixpath.basename(n.rstrip('/')) for n in self.ftp.nlst(self.path(folder))}
                except (ftplib.error_perm, ftplib.error_temp) as e:
                    # Hostinger answers 450 for a folder that is not there
                    if not str(e).startswith(('550', '450')):
                        raise
                try:
                    self.ftp.cwd(self.path(folder))
                    self.ftp.cwd(self.root)
                    return None
                except ftplib.error_perm:
                    return set()
            self.lists[folder] = self.again(job)
        return self.lists[folder]

    def may_have(self, rel):
        """False only when the file is certainly not there (listings can leave out names that start with a dot)."""
        folder, name = posixpath.split(rel)
        names = self.names(folder)
        return names is None or name in names or (name.startswith('.') and bool(names))

    def read(self, rel):
        """The file's bytes, or None when there is no such file."""
        def job():
            buf = io.BytesIO()
            try:
                self.ftp.retrbinary('RETR ' + self.path(rel), buf.write)
            except ftplib.error_perm as e:
                if 'no such file' in str(e).lower():
                    return None
                raise Stop('The server does not let us read %s (%s). Nothing is replaced without reading it first.' % (rel, str(e)[:3]))
            return buf.getvalue()
        return self.again(job)

    def folder(self, rel):
        if not rel or rel in self.made:
            return
        self.folder(posixpath.dirname(rel))

        def job():
            try:
                self.ftp.mkd(self.path(rel))
            except ftplib.error_perm:
                here = self.ftp.pwd()
                self.ftp.cwd(self.path(rel))   # stops here if it is missing after all
                self.ftp.cwd(here)
        self.again(job)
        self.made.add(rel)

    def write(self, rel, data):
        """Send under another name first, so visitors never get half a file."""
        self.folder(posixpath.dirname(rel))

        def job():
            temp = self.path(rel) + TEMP
            self.ftp.storbinary('STOR ' + temp, io.BytesIO(data))
            try:
                self.ftp.rename(temp, self.path(rel))
            except ftplib.error_perm:
                self.ftp.storbinary('STOR ' + self.path(rel), io.BytesIO(data))
        self.again(job)


def sha(data):
    return hashlib.sha256(data).hexdigest()


def merge(old, ours):
    """Put our block into the server's .htaccess and keep all other lines as they are."""
    old = old or b''
    ours = ours.strip() + b'\n'
    begin, end = BEGIN.encode(), END.encode()
    if old.count(begin) > 1 or old.count(end) > 1 or (begin in old) != (end in old):
        raise Stop('The marker lines in the server\'s .htaccess are damaged. Please repair that file by hand.')
    if begin in old:
        return old[:old.index(begin)] + ours.rstrip(b'\n') + old[old.index(end) + len(end):]
    return ours + (b'\n' + old if old else b'')


def stand_in(rel):
    """The page that shows "not found" for a course, blog or blog topic that is gone."""
    m = re.match(r'(hi/)?(courses|blogs/category|blogs)/_page/[^/]+\.html$', rel)
    return (m.group(1) or '') + {'courses': 'courses/course/index.html', 'blogs': 'blogs/post/index.html', 'blogs/category': 'blogs/category/index.html'}[m.group(2)] if m else None


def order(rel):
    # pictures, css and js first, then pages, the front page last
    return (rel == 'index.html', rel.endswith(('.html', '.xml')), rel)


def broken(url):
    """True when the site answers with a server error."""
    for n in range(3):
        try:
            urllib.request.urlopen(urllib.request.Request(url + '?check=%d' % time.time(), headers={'User-Agent': 'Mozilla/5.0 (site check)'}), timeout=20)
            return False
        except urllib.error.HTTPError as e:
            if e.code < 500:
                return False
        except OSError:
            pass
        time.sleep(3)
    return True


def main():
    args = [a for a in sys.argv[1:] if a != '--check']
    check = '--check' in sys.argv
    site = pathlib.Path(args[0]).resolve()
    files = {p.relative_to(site).as_posix(): p.read_bytes() for p in site.rglob('*') if p.is_file()}
    if 'index.html' not in files or '.htaccess' not in files or len(files) < 50:
        raise Stop('This folder is not a complete build of the site')
    rules = files.pop('.htaccess')

    server = Server()
    server.connect()
    top = server.names('')
    state = server.read(STATE)
    if state is None and not (top or set()) & {'index.php', 'index.html', 'default.php', 'assets'}:
        raise Stop('This does not look like the website\'s folder (no index file in it). Set FTP_DIR to the folder of '
                   'stralive.com, for example ' + ('public_html' if 'public_html' in (top or ()) else 'domains/stralive.com/public_html'))
    try:
        known = json.loads(state)['files'] if state else {}
    except (ValueError, KeyError):
        raise Stop(STATE + ' on the server cannot be read')

    gone = [r for r in known if r not in files and r != '.htaccess']
    for rel in gone:
        page = stand_in(rel)
        if page:
            files[rel] = files[page]
    left = [r for r in gone if r not in files]

    todo = sorted((r for r in files if known.get(r) != sha(files[r])), key=order)
    # files that were on the server before this site: keep a copy of each
    theirs = []
    for rel in todo:
        if rel not in known and server.may_have(rel):
            old = server.read(rel)
            if old is not None and old != files[rel]:
                theirs.append((rel, old))

    old_rules = server.read('.htaccess')
    new_rules = merge(old_rules, rules)
    print('%d files in the build: %d to send, %d already there' % (len(files), len(todo), len(files) - len(todo)))
    for rel, _ in theirs:
        print('  same name as an older file (a copy is kept): ' + rel)
    for rel in left:
        print('  no longer in the site, left on the server: ' + rel)
    print('  .htaccess: ' + ('no change' if new_rules == old_rules else 'new' if old_rules is None else 'our part changes, the rest stays'))
    if check:
        print('Check only: nothing was changed')
        return

    def keep(rel, data):
        # a copy named .htaccess would be obeyed by the server, so it gets another name
        copy = BACKUP + '/' + re.sub(r'(^|/)\.htaccess$', r'\1htaccess.txt', rel)
        if server.read(copy) is None:
            server.write(copy, data)

    for rel, old in theirs:
        keep(rel, old)
    if old_rules is not None and BEGIN.encode() not in old_rules:
        keep('.htaccess', old_rules)

    def save():
        server.write(STATE, json.dumps({'files': known}, indent=0, sort_keys=True).encode())

    try:
        for n, rel in enumerate(todo, 1):
            server.write(rel, files[rel])
            known[rel] = sha(files[rel])
            if n % 50 == 0:
                print('  %d of %d sent' % (n, len(todo)), flush=True)
    finally:
        if todo:
            save()

    url = os.environ.get('SITE_URL', '').strip()
    if new_rules != old_rules:
        server.write('.htaccess', new_rules)
        if url and broken(url):
            server.write('.htaccess', old_rules or b'')
            raise Stop('The site gave a server error with the new .htaccess, so the earlier one was put back')
    if os.environ.get('SENT_LIST'):
        pathlib.Path(os.environ['SENT_LIST']).write_text('\n'.join(todo), encoding='utf-8')
    print('Done: %d files sent, nothing deleted' % len(todo))


if __name__ == '__main__':
    try:
        main()
    except Stop as e:
        sys.exit('Stopped: ' + str(e))
