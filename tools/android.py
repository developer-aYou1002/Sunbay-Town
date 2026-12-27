#!/usr/bin/env python3
"""用本机 JDK 17、Android 36 和专属证书构建离线 APK。"""
import argparse
import hashlib
import os
from pathlib import Path
import subprocess
import tempfile
import zipfile

from package import ROOT, files_at, verify

SRC = ROOT / 'tools/android'
SIGNING = Path.home() / '.codex/sunbay-town-signing'
CERT = '466f0fe8e74ea189a448f48bf4453570bbc9b9b13c205a93f5d77e977206d46c'
PACKAGE = 'com.developerayou1002.sunbaytown'
VERSION, CODE = '2.0.0-preview.1', 10002


def build(work, base):
    sdk = Path(os.getenv('ANDROID_HOME', Path.home() / 'Android/Sdk'))
    jar = Path(os.getenv('ANDROID_JAR', sdk / 'platforms/android-36/android.jar')).resolve()
    tools = Path(os.getenv('BUILD_TOOLS', sdk / 'build-tools/36.0.0')).resolve()
    java = Path(os.environ['JAVA_HOME']) / 'bin'
    key, secret = SIGNING / 'sunbay.p12', SIGNING / 'passphrase'
    for path in (SIGNING, key, secret):
        if not path.exists() or path.is_symlink() or path.stat().st_mode & 0o077:
            raise SystemExit('请恢复原签名目录，设目录权限 700、材料权限 600。不会创建替代证书。')
    cert = subprocess.check_output([java/'keytool', '-exportcert', '-alias', 'sunbay',
                                    '-keystore', key, '-storepass:file', secret])
    if hashlib.sha256(cert).hexdigest() != CERT:
        raise SystemExit('签名与已发布应用不符，停止构建')
    version, code = (VERSION+'-test', CODE-1) if base else (VERSION, CODE)
    files = dict(files_at(None))
    verify(files)
    if not base and ('晴湾小镇 · ' + version + ' · ').encode() not in files['town.js']:
        raise SystemExit('请同步更新小镇设置中的版本')
    def run(*args):
        subprocess.run(args, check=True, cwd=work)
    run(tools/'aapt2', 'compile', '--dir', SRC/'res', '-o', 'res.zip')
    run(tools/'aapt2', 'link', '-I', jar, '--manifest', SRC/'AndroidManifest.xml',
        '--version-code', str(code), '--version-name', version, '-o', 'unsigned.apk', 'res.zip')
    (work/'classes').mkdir()
    run(java/'javac', '-encoding', 'UTF-8', '-source', '8', '-target', '8',
        '-bootclasspath', os.pathsep.join(map(str, (tools/'core-lambda-stubs.jar', jar))), '-d', 'classes', *sorted(SRC.glob('*.java')))
    run(tools/'d8', '--release', '--lib', jar, '--min-api', '26', '--output', '.',
        *sorted((work/'classes').rglob('*.class')))
    # 直接加入原始文件，避免资源编译器重编码手绘 PNG。
    with zipfile.ZipFile(work/'unsigned.apk', 'a') as apk:
        apk.write(work/'classes.dex', 'classes.dex', compress_type=zipfile.ZIP_DEFLATED)
        for name, data in sorted(files.items()):
            apk.writestr('assets/game/'+name, data, compress_type=(
                zipfile.ZIP_STORED if name.endswith('.png') else zipfile.ZIP_DEFLATED))
    run(tools/'zipalign', '-f', '4', 'unsigned.apk', 'aligned.apk')
    out = work/'signed.apk'
    run(tools/'apksigner', 'sign', '--ks', key, '--ks-key-alias', 'sunbay',
        '--ks-pass', 'file:'+str(secret), '--v4-signing-enabled', 'false',
        '--out', out, 'aligned.apk')
    run(tools/'zipalign', '-c', '4', out)
    check = subprocess.check_output([tools/'apksigner', 'verify', '--print-certs', out]).decode()
    if CERT not in check:
        raise SystemExit('签名核对失败')
    manifest = subprocess.check_output([tools/'aapt', 'dump', 'badging', out]).decode()
    if (f"name='{PACKAGE}' versionCode='{code}' versionName='{version}'" not in manifest
            or 'uses-permission:' in manifest):
        raise SystemExit('包名、版本或权限核对失败')
    with zipfile.ZipFile(out) as apk:
        assets = [n for n in apk.namelist() if n.startswith('assets/')]
        if sorted(assets) != sorted('assets/game/'+name for name in files) or any(
                apk.read('assets/game/'+name) != data for name, data in files.items()):
            raise SystemExit('APK 与游戏文件不一致')
    print(PACKAGE, version, code, len(files), '个运行文件', hashlib.sha256(out.read_bytes()).hexdigest())
    return out


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--upgrade-base', action='store_true', help='仅用于隔离设备，使用本版游戏和前一个版本号做覆盖测试')
    parser.add_argument('--output', type=Path)
    args = parser.parse_args()
    name = 'upgrade-test-'+str(CODE-1) if args.upgrade_base else 'Sunbay-Town-'+VERSION
    dest = (args.output or ROOT/'dist'/(name+'.apk')).resolve()
    if dest.suffix != '.apk' or ROOT / 'game' in dest.parents:
        parser.error('输出必须是 game/ 以外的 .apk 文件')
    dest.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=dest.parent) as tmp:
        build(Path(tmp), args.upgrade_base).replace(dest)
