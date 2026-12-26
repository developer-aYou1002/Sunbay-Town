#!/usr/bin/env python3
"""从当前 game/ 或给定 Git 提交生成可独立打开的离线包。"""
import argparse
import hashlib
from html.parser import HTMLParser
import io
from pathlib import Path, PurePosixPath
import subprocess
import tarfile
import tempfile
import zipfile

ROOT = Path(__file__).resolve().parents[1]
GAME = ROOT / "game"
ASSET_TYPES = {".png", ".webp", ".jpg", ".svg", ".woff2", ".ogg", ".wav", ".mp3"}


def git(*args):
    return subprocess.check_output(["git", *args], cwd=ROOT)


def files_at(commit):
    if not commit:
        if not GAME.is_dir() or GAME.is_symlink():
            raise SystemExit("缺少独立的 game/ 目录")
        for file in GAME.rglob("*"):
            if file.is_symlink():
                raise SystemExit(f"不允许符号链接 {file.name}")
            if file.is_file() and file.name != ".DS_Store":
                yield file.relative_to(GAME).as_posix(), file.read_bytes()
        return

    # 固定一次解析得到的提交，避免打包中途 main 改变或混入工作区文件。
    source = git("archive", "--format=tar", commit + ":game")
    with tarfile.open(fileobj=io.BytesIO(source), mode="r:") as archive:
        for item in archive:
            if item.isdir():
                continue
            if not item.isfile():
                raise SystemExit(f"不允许链接或特殊文件 {item.name}")
            yield item.name, archive.extractfile(item).read()


class Entry(HTMLParser):
    def __init__(self):
        super().__init__()
        self.refs = set()

    def handle_starttag(self, tag, attrs):
        for name, value in attrs:
            if name in ("src", "href") and value and not value.startswith("#"):
                self.refs.add(value)


def verify(files):
    for name in files:
        p = PurePosixPath(name)
        if (p.is_absolute() or "\\" in name or ":" in name or
                any(s.startswith(".") for s in p.parts) or
                not (name == "index.html" or
                     (len(p.parts) == 1 and p.suffix in {".js", ".css"}) or
                     (p.parts[0] == "assets" and p.suffix in ASSET_TYPES))):
            raise SystemExit(f"发现非运行文件或不安全路径，请先检查 game/{name}")
    if "index.html" not in files:
        raise SystemExit("缺少 game/index.html")
    entry = Entry()
    entry.feed(files["index.html"].decode())
    for ref in sorted(entry.refs):
        if ref not in files:
            raise SystemExit(f"入口引用了包外文件或缺少资源 {ref}")
    for name in files:
        if name.endswith((".css", ".js")) and name not in entry.refs:
            raise SystemExit(f"入口未引用 {name}，请确认是否为运行文件")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--ref", help="已拉取的 Git 引用，例如 origin/main 或 v0.5。省略则验收当前工作区。")
    parser.add_argument("--output", type=Path, default=ROOT / "dist/Sunbay-Town.zip")
    args = parser.parse_args()
    dest = args.output.resolve()
    if dest.suffix != ".zip" or GAME in dest.parents:
        parser.error("输出必须是 game/ 以外的 .zip 文件")
    commit = None
    if args.ref:
        commit = git("rev-parse", "--verify", "--end-of-options", args.ref + "^{commit}").decode().strip()
    files = dict(files_at(commit))
    verify(files)
    dest.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=dest.parent) as tmp:
        output = Path(tmp) / "game.zip"
        with zipfile.ZipFile(output, "w") as archive:
            for name in sorted(files):
                item = zipfile.ZipInfo(name, date_time=(1980, 1, 1, 0, 0, 0))
                item.create_system = 3
                item.external_attr = 0o100644 << 16
                archive.writestr(item, files[name], compress_type=zipfile.ZIP_DEFLATED)
        with zipfile.ZipFile(output) as archive:
            if sorted(archive.namelist()) != sorted(files) or any(archive.read(k) != v for k, v in files.items()):
                raise SystemExit("解压核对失败，保留原包")
        output.replace(dest)
    print(commit or "工作区", len(files), "个文件", hashlib.sha256(dest.read_bytes()).hexdigest(), dest.name)


if __name__ == "__main__":
    main()
