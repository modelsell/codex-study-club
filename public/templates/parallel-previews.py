#!/usr/bin/env python3
"""Run with python3 -I parallel-previews.py. Uses an ephemeral repo and loopback only."""

import argparse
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
    if actual[0] != expected[0]:
        raise RuntimeError(f"预览版本应为 {expected[0][:8]}，实际为 {actual[0][:8]}")
    if actual[1:] != expected[1:]:
        raise RuntimeError(f"版本一致，但页面应为「{expected[1]} · {expected[2]}」")


def expect_rejection(actual, expected):
    try:
        check(actual, expected)
    except RuntimeError as error:
        print(f"  拦截：{error}")
    else:
        raise RuntimeError("未拦截错版")


def diagnose_merge(main, expected_a):
    # Two integrations of the same parents. Only the second loses the button.
    stale, partial = (main.parent / name for name in ("stale", "partial"))
    for folder in (stale, partial):
        git(main, "worktree", "add", "-q", "-b", folder.name, str(folder), "a")

    def merged_page(folder):
        parents = git(folder, "show", "-s", "--format=%P", "HEAD").split()
        if parents != [revision_at(main, "a"), revision_at(main, "b")]:
            raise RuntimeError("合并记录没有按预期包含 A 和 B")
        html = git(folder, "show", "HEAD:index.html")
        button = html.split("<button>")[1].split("</button>")[0]
        print(f"  合并提交 {revision_at(folder)[:8]} · 父提交 A、B · 文件中的按钮「{button}」")
        return html

    print("对照一 · 预览启动后才合并")
    with preview(stale) as port:
        git(stale, "merge", "-q", "--no-edit", "b")
        good = merged_page(stale)
        expected = (revision_at(stale), "日落音乐会", "预约座位")
        old = read_preview("旧服务", port)
        check(old, expected_a)
        expect_rejection(old, expected)
    with preview(stale) as port:
        check(read_preview("重开预览", port), expected)

    print("对照二 · 合并时故意改回旧按钮")
    git(partial, "merge", "-q", "--no-ff", "--no-commit", "b")
    page = partial / "index.html"
    page.write_text(page.read_text(encoding="utf-8").replace("预约座位", "查看详情"),
                    encoding="utf-8")
    git(partial, "commit", "-qam", "merge with old button")
    if merged_page(partial) != good.replace("预约座位", "查看详情"):
        raise RuntimeError("未复现只漏按钮的合并")
    head = revision_at(partial)
    for label in ("漏了按钮改动", "只重开预览"):
        with preview(partial) as port:
            result = read_preview(label, port)
            check(result, (head, "日落音乐会", "查看详情"))
            expect_rejection(result, (head, "日落音乐会", "预约座位"))

    page.write_text(page.read_text(encoding="utf-8").replace("查看详情", "预约座位"),
                    encoding="utf-8")
    git(partial, "commit", "-qam", "restore reservation button")
    if git(partial, "show", "HEAD:index.html") != good:
        raise RuntimeError("修正后两份页面文件仍有差异")
    with preview(partial) as port:
        check(read_preview("修正后再预览", port), (revision_at(partial), "日落音乐会", "预约座位"))


def run(root, diagnose=False):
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
        expect_rejection(wrong, expected_b)
        check(read_preview("B 改用自己的地址", port_b), expected_b)

    git(main, "merge", "-q", "--ff-only", "a")
    git(main, "merge", "-q", "--no-edit", "b")
    with preview(main) as port:
        check(read_preview("合并", port), (revision_at(main), "日落音乐会", "预约座位"))
    if diagnose:
        diagnose_merge(main, expected_a)
        print("PASS · 旧服务重开即通过，漏改按钮需修正文件后再预览")
    else:
        print("PASS · 错版被拦截，A、B 和合并页均通过")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="在临时仓库对照两份网页预览")
    parser.add_argument("--diagnose", action="store_true", help="追加合并后仍显示旧按钮的两组对照")
    args = parser.parse_args()
    with tempfile.TemporaryDirectory(prefix="preview-demo-") as temp:
        run(Path(temp).resolve(), args.diagnose)
