"""Tests deploy.py against a small FTP server on this computer.

The server's folder starts with an older site in it, and the login has no
permission to delete. Every older file must be the same at the end.

Needs:  pip install pyftpdlib pyopenssl, and openssl
Usage:  python tools/hostinger/test_deploy.py <built site> <empty folder for the server>
"""
import os
import pathlib
import shutil
import subprocess
import sys
import tempfile
import threading

from pyftpdlib.authorizers import DummyAuthorizer
from pyftpdlib.handlers import TLS_FTPHandler
from pyftpdlib.servers import ThreadedFTPServer

HERE = pathlib.Path(__file__).resolve().parent
OLD = {
    'index.php': b'<?php /* the older site */ ?>OLD SITE',
    'admin/index.html': b'OLD ADMIN',
    'assets/logo.png': b'old logo',
    'assets/banners/herox.jpg': b'old banner',
    'robots.txt': b'User-agent: old\n',
    '.htaccess': b'# older rules\nRewriteEngine On\nRewriteRule ^old-link$ /assets/logo.png [R=302,L]\n',
}


def main():
    build, root = pathlib.Path(sys.argv[1]).resolve(), pathlib.Path(sys.argv[2]).resolve()
    work = pathlib.Path(tempfile.mkdtemp())
    for rel, data in OLD.items():
        (root / rel).parent.mkdir(parents=True, exist_ok=True)
        (root / rel).write_bytes(data)

    subprocess.run(['openssl', 'req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-subj', '/CN=test', '-config', str(conf(work)),
                    '-keyout', str(work / 'k.pem'), '-out', str(work / 'c.pem')], check=True, capture_output=True)
    (work / 'both.pem').write_bytes((work / 'k.pem').read_bytes() + (work / 'c.pem').read_bytes())
    users = DummyAuthorizer()
    users.add_user('tester', 'test-only', str(root), perm='elrafmw')      # no "d": this login cannot delete
    users.add_user('wrongdir', 'test-only', str(work), perm='elrafmw')

    class Handler(TLS_FTPHandler):
        certfile = str(work / 'both.pem')
        authorizer = users
        tls_control_required = True
        tls_data_required = True
        log_prefix = ''

        def ftp_NLST(self, path):      # like Hostinger: 450 for a folder that is not there
            if not os.path.exists(path):
                self.respond('450 No such file or directory')
                return None
            return super().ftp_NLST(path)

    server = ThreadedFTPServer(('127.0.0.1', 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    port = str(server.address[1])

    def deploy(site, *more, user='tester', any_cert='1', fails=False):
        env = dict(os.environ, FTP_HOST='127.0.0.1', FTP_PORT=port, FTP_USER=user, FTP_PASSWORD='test-only', FTP_ANY_CERT=any_cert, SITE_URL='', FTP_DIR='')
        r = subprocess.run([sys.executable, str(HERE / 'deploy.py'), str(site), *more], env=env, capture_output=True, text=True)
        out = r.stdout + r.stderr
        assert (r.returncode != 0) == fails, out
        return out

    def same_old():
        for rel, data in OLD.items():
            if rel in ('robots.txt', '.htaccess'):
                assert (root / '.stra-backup' / rel.replace('.htaccess', 'htaccess.txt')).read_bytes() == data, rel + ' has no copy'
            else:
                assert (root / rel).read_bytes() == data, rel + ' changed'
        assert OLD['.htaccess'] in (root / '.htaccess').read_bytes(), 'older rules are gone'
        assert (root / '.htaccess').read_bytes().count(b'BEGIN Stra') == 1

    def tree():
        return {p.relative_to(root).as_posix(): p.read_bytes() for p in root.rglob('*') if p.is_file()}

    before = tree()
    out = deploy(build, '--check')
    assert tree() == before, 'the check changed something'
    assert 'a copy is kept): robots.txt' in out, out
    assert 'certificate' in deploy(build, any_cert='', fails=True)
    assert 'does not look like' in deploy(build, user='wrongdir', fails=True)
    print('ok  check only, wrong certificate, wrong folder')

    out = deploy(build)
    same_old()
    now = tree()
    for p in build.rglob('*'):
        rel = p.relative_to(build).as_posix()
        if p.is_file() and rel != '.htaccess':
            assert now[rel] == p.read_bytes(), rel
    # Windows cannot rename over a file, so there the temporary copy stays
    assert os.name == 'nt' or not [f for f in now if f.endswith('.stra-new')]
    print('ok  first deploy: ' + out.strip().splitlines()[-1])

    out = deploy(build)
    assert ' 0 to send' in out and tree() == now, out
    print('ok  second deploy sends nothing')

    # a later build: one course gone, one page changed, one picture gone, new rules
    later = work / 'later'
    shutil.copytree(build, later)
    course = next((later / 'courses/_page').glob('*.html')).relative_to(later).as_posix()
    (later / course).unlink()
    pic = next((later / 'assets/img').rglob('*.webp')).relative_to(later).as_posix()
    (later / pic).unlink()
    (later / 'about/index.html').write_bytes(b'changed')
    (later / '.htaccess').write_bytes((later / '.htaccess').read_bytes().replace(b'# END Stra', b'# one more line\n# END Stra'))
    out = deploy(later)
    same_old()
    assert ' 2 to send' in out, out
    assert (root / course).read_bytes() == (build / 'courses/course/index.html').read_bytes()
    assert (root / pic).exists() and (root / 'about/index.html').read_bytes() == b'changed'
    assert b'# one more line' in (root / '.htaccess').read_bytes()
    print('ok  later deploy: gone course shows "not found", nothing deleted')

    deploy(build)
    same_old()
    end = tree()
    assert not [f for f in now if not f.startswith('.stra') and not f.endswith('.stra-new') and end.get(f) != now[f]]
    print('ok  all older files are as they were')
    server.close_all()


def conf(work):
    f = work / 'openssl.cnf'
    f.write_text('[req]\ndistinguished_name=dn\n[dn]\n')
    return f


if __name__ == '__main__':
    main()
