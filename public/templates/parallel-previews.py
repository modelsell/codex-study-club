#!/usr/bin/env python3
"""Run with python3 -I parallel-previews.py. Uses an ephemeral repo and loopback only."""

from contextlib import contextmanager
from http.client import HTTPConnection
from http.server import BaseHTTPRequestHandler, HTTPServer
import os
from pathlib import Path
import subprocess
import tempfile
from threading import Thread


def git(folder, *args):
    # Ignore inherited repository paths, user config, templates and signing hooks.
    env = {
        "PATH": os.environ["PATH"],
        "HOME": str(folder.parent),
        "GIT_CONFIG_NOSYSTEM": "1",
        "GIT_CONFIG_GLOBAL": os.devnull,
        "GIT_TERMINAL_PROMPT": "0",
    }
    return subprocess.run(
        ["git", "-c", "user.name=Preview", "-c", "user.email=demo@example.invalid",
         "-c", "core.hooksPath=" + str(folder.parent / "no-hooks"), *args],
        cwd=folder, env=env, check=True, stdout=subprocess.PIPE,
        encoding="utf-8", timeout=15,
    ).stdout


def revision_at(folder, ref="HEAD"):
    return git(folder, "rev-parse", ref).strip()


@contextmanager
def preview(folder):
    # Serve one immutable page. Never serve the working directory or .git.
    revision = revision_at(folder)
    page = git(folder, "show", revision + ":index.html").encode("utf-8")

    class Handler(BaseHTTPRequestHandler):
        timeout = 3

        def do_GET(self):
            if self.path != "/":
                self.send_error(404)
                return
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(page)))
            self.send_header("X-Preview-Commit", revision)
            self.end_headers()
            self.wfile.write(page)

        def log_message(self, *args):
            pass

    with HTTPServer(("127.0.0.1", 0), Handler) as server:
        thread = Thread(target=server.serve_forever, args=(0.05,), daemon=True)
        thread.start()
        try:
            yield server.server_port
        finally:
            server.shutdown()
            thread.join()


def read_preview(label, port):
    connection = HTTPConnection("127.0.0.1", port, timeout=5)
    try:
        connection.request("GET", "/")
        response = connection.getresponse()
        body = response.read().decode("utf-8")
        actual = response.getheader("X-Preview-Commit")
    finally:
        connection.close()
    if response.status != 200 or not actual:
        raise RuntimeError("预览响应异常")
    heading = body.split("<h1>")[1].split("</h1>")[0]
    action = body.split("<button>")[1].split("</button>")[0]
    print(f"{label}  :{port}  HTTP 200  {actual[:8]}  {heading} · {action}")
    return actual, heading, action


def check(actual, expected):
    if actual != expected:
        raise RuntimeError("版本或文案不符")


def run(root):
    main, a, b = (root / name for name in ("main", "a", "b"))
    main.mkdir()
    git(main, "init", "--quiet", "--template=", "-b", "main")
    (main / "index.html").write_text(
        '<!doctype html>\n<meta charset="utf-8">\n<title>演出</title>\n'
        '<h1>海边音乐会</h1>\n<p>周六 18:00</p>\n'
        '<p>露天舞台</p>\n<p>免费入场</p>\n<button>查看详情</button>\n',
        encoding="utf-8",
    )
    git(main, "add", "index.html")
    git(main, "commit", "-qm", "concert")
    for folder, old, new in [(a, "海边音乐会", "日落音乐会"), (b, "查看详情", "预约座位")]:
        git(main, "worktree", "add", "-q", "-b", folder.name, str(folder), "main")
        page = folder / "index.html"
        page.write_text(page.read_text(encoding="utf-8").replace(old, new), encoding="utf-8")
        git(folder, "commit", "-qam", folder.name)

    expected_a = (revision_at(main, "a"), "日落音乐会", "查看详情")
    expected_b = (revision_at(main, "b"), "海边音乐会", "预约座位")
    with preview(a) as port_a, preview(b) as port_b:
        check(read_preview("A", port_a), expected_a)
        wrong = read_preview("B 复用 A 地址", port_a)
        check(wrong, expected_a)
        try:
            check(wrong, expected_b)
        except RuntimeError:
            print("  拦截：读到 A，和 B 的预期不符")
        else:
            raise RuntimeError("未拦截错版")
        check(read_preview("B 改用自己的地址", port_b), expected_b)

    git(main, "merge", "-q", "--ff-only", "a")
    git(main, "merge", "-q", "--no-edit", "b")
    with preview(main) as port:
        check(read_preview("合并", port), (revision_at(main), "日落音乐会", "预约座位"))
    print("PASS · 错版被拦截，A、B 和合并页均通过")


if __name__ == "__main__":
    with tempfile.TemporaryDirectory(prefix="preview-demo-") as temp:
        run(Path(temp).resolve())
