"""Check rendered page links against a local production server, without external requests."""
import argparse
from collections import Counter
from html.parser import HTMLParser
from pathlib import PurePosixPath
import sys
from urllib.error import HTTPError, URLError
from urllib.parse import quote, unquote, urljoin, urlsplit, urlunsplit
from urllib.request import HTTPRedirectHandler, ProxyHandler, build_opener
import xml.etree.ElementTree as ET


class LinkParser(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.links = []
        self.ids = Counter()

    def handle_starttag(self, tag, attrs):
        attributes = dict(attrs)
        if attributes.get("id"):
            self.ids[attributes["id"]] += 1
        if tag in ("a", "area"):
            href = attributes.get("href")
            if href:
                download = ((attributes.get("download") or "")
                            if tag == "a" and "download" in attributes else None)
                self.links.append((href, download))


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def internal_target(href, page_url, origins):
    url = urlsplit(urljoin(page_url, href.strip()))
    if url.scheme not in ("http", "https") or url.netloc not in origins:
        return None
    return urlunsplit(("", "", quote(url.path or "/", safe="/%:@"), url.query, ""))


def expects_non_html_download(target, download):
    path = unquote(urlsplit(target).path)
    if download is None and not path.startswith("/templates/"):
        return False
    # An explicit filename takes precedence; an unknown format is not an error.
    suffix = PurePosixPath(download or "").suffix or PurePosixPath(path).suffix
    return bool(suffix) and suffix.lower() not in (".html", ".htm", ".xhtml")


class LocalClient:
    def __init__(self, base_url):
        parsed = urlsplit(base_url)
        if (parsed.scheme != "http" or parsed.hostname not in ("127.0.0.1", "localhost", "::1")
                or parsed.username or parsed.password or parsed.path not in ("", "/")
                or parsed.query or parsed.fragment):
            raise ValueError("--base-url must be a loopback HTTP origin, e.g. http://127.0.0.1:3107")
        self.base = base_url.rstrip("/")
        self.origins = {parsed.netloc}
        self.opener = build_opener(ProxyHandler({}), NoRedirect())
        self.cache = {}

    def get(self, path, seen=()):
        if path in self.cache:
            return self.cache[path]
        if path in seen or len(seen) >= 5:
            return ("REDIRECT", "redirect loop or too many redirects", "")
        try:
            with self.opener.open(self.base + path, timeout=10) as response:
                result = (response.status, response.read().decode("utf-8", errors="replace"),
                          response.headers.get("Content-Type", ""))
        except HTTPError as error:
            if error.code in (301, 302, 303, 307, 308):
                target = internal_target(error.headers.get("Location", ""), self.base + path, self.origins)
                result = (self.get(target, seen + (path,)) if target is not None
                          else ("REDIRECT", "redirect leaves the site; not followed", ""))
            else:
                result = (error.code, "", "")
            error.close()
        except (URLError, TimeoutError, OSError) as error:
            result = ("NETWORK", type(error).__name__, "")
        self.cache[path] = result
        return result


def check_site(base_url):
    client = LocalClient(base_url)
    status, body, _ = client.get("/sitemap.xml")
    if status != 200:
        raise ValueError(f"Sitemap unavailable: {status}; start the production server after npm run build")
    root = ET.fromstring(body)
    # Only page URL entries, not a sitemap index or image locations.
    locations = [entry.text for entry in root.findall("{*}url/{*}loc") if entry.text]
    if not locations:
        raise ValueError("Sitemap has no page URLs")
    site = urlsplit(locations[0])
    if site.scheme not in ("http", "https") or not site.netloc:
        raise ValueError("Sitemap must contain absolute page URLs")
    client.origins.add(site.netloc)
    targets = {}
    download_sources = {}
    toolkit_fragments = {}
    failures = []
    for location in locations:
        url = urlsplit(location)
        if url.scheme != site.scheme or url.netloc != site.netloc:
            raise ValueError("Sitemap mixes site origins")
        path = internal_target(location, location, client.origins)
        status, html, content_type = client.get(path)
        if status != 200 or "text/html" not in content_type:
            failures.append((location, path, status if status != 200 else "NOT_HTML"))
            continue
        parser = LinkParser()
        parser.feed(html)
        for href, download in parser.links:
            target = internal_target(href, location, client.origins)
            if target is not None:
                targets.setdefault(target, set()).add(path)
                # Toolkit links must land on exactly one server-rendered group or pack.
                if urlsplit(target).path == "/toolkit":
                    fragment = unquote(urlsplit(href.strip()).fragment)
                    if fragment:
                        toolkit_fragments.setdefault(target, {}).setdefault(fragment, set()).add(path)
                if expects_non_html_download(target, download):
                    download_sources.setdefault(target, set()).add(path)
    for target, sources in sorted(targets.items()):
        status, html, content_type = client.get(target)
        if status != 200:
            failures.extend((source, target, status) for source in sorted(sources))
        elif content_type.split(";", 1)[0].strip().lower() in ("text/html", "application/xhtml+xml"):
            failures.extend((source, target, "DOWNLOAD_HTML")
                            for source in sorted(download_sources.get(target, ())))
        if target in toolkit_fragments and status == 200:
            parser = LinkParser()
            parser.feed(html)
            for fragment, origins in toolkit_fragments[target].items():
                count = parser.ids[fragment]
                if count != 1:
                    reason = "MISSING_FRAGMENT" if count == 0 else "DUPLICATE_FRAGMENT"
                    failures.extend((source, f"{target}#{fragment}", reason) for source in sorted(origins))
    return len(locations), len(targets), failures


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--base-url", default="http://127.0.0.1:3107")
    args = parser.parse_args()
    try:
        pages, links, failures = check_site(args.base_url)
    except (ValueError, ET.ParseError) as error:
        print(f"SETUP: {error}", file=sys.stderr)
        return 2
    for source, target, status in failures:
        print(f"{status}: {source} -> {target}", file=sys.stderr)
    print(f"Checked {pages} sitemap pages and {links} unique internal link targets; {len(failures)} failures.")
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
