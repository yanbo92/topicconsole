#!/usr/bin/env python3
"""Validate generated PulsarDesk website output using the Python standard library."""

from __future__ import annotations

import argparse
import json
import struct
import sys
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlparse
from xml.etree import ElementTree


RELEASES_URL = "https://github.com/yanbo92/pulsardesk/releases"
LICENSE_URL = "https://github.com/yanbo92/pulsardesk/blob/main/LICENSE"
STALE_MARKERS = ("sneiko.github.io", "kafkalet", "screenshots/Screenshot")


class HeadParser(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.in_title = False
        self.title_parts: list[str] = []
        self.meta: list[dict[str, str]] = []
        self.links: list[dict[str, str]] = []
        self.images: list[dict[str, str]] = []
        self.sources: list[dict[str, str]] = []
        self.json_ld: list[str] = []
        self.html_lang = ""
        self._json_buffer: list[str] | None = None

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        values = {key: value or "" for key, value in attrs}
        if tag == "html":
            self.html_lang = values.get("lang", "")
        elif tag == "title":
            self.in_title = True
        elif tag == "meta":
            self.meta.append(values)
        elif tag == "link":
            self.links.append(values)
        elif tag == "img":
            self.images.append(values)
        elif tag == "source":
            self.sources.append(values)
        elif tag == "script" and values.get("type") == "application/ld+json":
            self._json_buffer = []

    def handle_endtag(self, tag: str) -> None:
        if tag == "title":
            self.in_title = False
        elif tag == "script" and self._json_buffer is not None:
            self.json_ld.append("".join(self._json_buffer).strip())
            self._json_buffer = None

    def handle_data(self, data: str) -> None:
        if self.in_title:
            self.title_parts.append(data)
        if self._json_buffer is not None:
            self._json_buffer.append(data)

    @property
    def title(self) -> str:
        return "".join(self.title_parts).strip()


def fail(message: str) -> None:
    raise AssertionError(message)


def one(items: list[str], label: str) -> str:
    if len(items) != 1:
        fail(f"expected one {label}, found {len(items)}")
    return items[0]


def meta_values(parser: HeadParser, key: str, value: str) -> list[str]:
    return [item.get("content", "").strip() for item in parser.meta if item.get(key) == value]


def link_values(parser: HeadParser, rel: str, attribute: str = "href") -> list[str]:
    return [item.get(attribute, "").strip() for item in parser.links if rel in item.get("rel", "").split()]


def parse_html(path: Path) -> tuple[HeadParser, str]:
    text = path.read_text(encoding="utf-8")
    parser = HeadParser()
    parser.feed(text)
    return parser, text


def validate_home(path: Path, language: str) -> dict[str, str]:
    parser, text = parse_html(path)
    lowered = text.lower()
    for marker in STALE_MARKERS:
        if marker.lower() in lowered:
            fail(f"{path}: stale marker found: {marker}")
    if RELEASES_URL not in text:
        fail(f"{path}: releases CTA is missing")
    if any("/blog/" in item.get("href", "") for item in parser.links):
        fail(f"{path}: empty blog navigation must not be exposed")

    description = one(meta_values(parser, "name", "description"), f"description in {path}")
    canonical = one(link_values(parser, "canonical"), f"canonical in {path}")
    robots = one(meta_values(parser, "name", "robots"), f"robots meta in {path}")
    if "index" not in robots or "follow" not in robots:
        fail(f"{path}: production robots meta is not index, follow")

    required_meta = (
        ("property", "og:title"),
        ("property", "og:description"),
        ("property", "og:url"),
        ("property", "og:image"),
        ("name", "twitter:card"),
        ("name", "twitter:title"),
        ("name", "twitter:description"),
        ("name", "twitter:image"),
    )
    for key, value in required_meta:
        if not one(meta_values(parser, key, value), f"{value} in {path}"):
            fail(f"{path}: empty {value}")

    og_image = one(meta_values(parser, "property", "og:image"), f"og:image in {path}")
    twitter_image = one(meta_values(parser, "name", "twitter:image"), f"twitter:image in {path}")
    expected_social_card = f"/images/pulsardesk-social-card.{language}.png"
    if og_image != twitter_image or not og_image.endswith(expected_social_card):
        fail(f"{path}: social metadata must use {expected_social_card}")

    product_alt = (
        "PulsarDesk browsing topics and inspecting Pulsar messages"
        if language == "en"
        else "PulsarDesk 浏览主题并检查 Pulsar 消息"
    )
    product_image = one(
        [item.get("src", "") for item in parser.images if item.get("alt") == product_alt],
        f"responsive product image in {path}",
    )
    if not product_image.endswith(".png"):
        fail(f"{path}: product image must use lossless PNG output")
    expected_product_marker = f"pulsardesk-window.{language}_hu_"
    if expected_product_marker not in Path(urlparse(product_image).path).name:
        fail(f"{path}: product image must come from the {language} screenshot")
    product_srcset = one(
        [item.get("srcset", "") for item in parser.images if item.get("alt") == product_alt],
        f"responsive product srcset in {path}",
    )
    candidates = [candidate.strip().split() for candidate in product_srcset.split(",")]
    if (
        [candidate[-1] for candidate in candidates] != ["720w", "1280w"]
        or any(len(candidate) != 2 or not candidate[0].endswith(".png") for candidate in candidates)
    ):
        fail(f"{path}: lossless product image srcset is incomplete")

    alternates = {
        item.get("hreflang", ""): item.get("href", "")
        for item in parser.links
        if "alternate" in item.get("rel", "").split() and item.get("hreflang")
    }
    if set(alternates) != {"en", "zh-CN", "x-default"}:
        fail(f"{path}: unexpected hreflang set {sorted(alternates)}")
    if alternates["x-default"] != alternates["en"]:
        fail(f"{path}: x-default must point to English")

    rss_links = [
        item.get("href", "")
        for item in parser.links
        if "alternate" in item.get("rel", "").split()
        and item.get("type") == "application/rss+xml"
    ]
    rss = one(rss_links, f"RSS discovery link in {path}")

    if len(parser.json_ld) != 1:
        fail(f"{path}: expected one JSON-LD block, found {len(parser.json_ld)}")
    schema = json.loads(parser.json_ld[0])
    graph = schema.get("@graph", [])
    types = {item.get("@type") for item in graph}
    if types != {"WebSite", "SoftwareApplication"}:
        fail(f"{path}: unexpected JSON-LD graph types {types}")
    application = next(item for item in graph if item.get("@type") == "SoftwareApplication")
    if application.get("downloadUrl") != RELEASES_URL:
        fail(f"{path}: SoftwareApplication download URL is incorrect")
    if application.get("license") != LICENSE_URL:
        fail(f"{path}: SoftwareApplication license is incorrect")
    if "softwareVersion" in application:
        fail(f"{path}: volatile softwareVersion must not be hard-coded")
    if application.get("operatingSystem") != ["macOS", "Windows", "Linux"]:
        fail(f"{path}: operating systems are incomplete")

    expected_lang = "en" if language == "en" else "zh-cn"
    if parser.html_lang != expected_lang:
        fail(f"{path}: expected html lang={expected_lang}")

    return {
        "title": parser.title,
        "description": description,
        "canonical": canonical,
        "rss": rss,
        "og_image": og_image,
        "product_image": product_image,
        "en": alternates["en"],
        "zh-CN": alternates["zh-CN"],
    }


def url_to_local_file(site_dir: Path, url: str) -> Path:
    parsed = urlparse(url)
    path = parsed.path.strip("/")
    parts = path.split("/") if path else []
    if "pulsardesk" in parts:
        parts = parts[parts.index("pulsardesk") + 1 :]
    relative = Path(*parts) if parts else Path("index.html")
    if not relative.suffix:
        relative = relative / "index.html"
    return site_dir / relative


def validate_xml_file(path: Path, label: str) -> ElementTree.Element:
    if not path.is_file():
        fail(f"missing {label}: {path}")
    try:
        return ElementTree.parse(path).getroot()
    except ElementTree.ParseError as error:
        fail(f"invalid {label} {path}: {error}")


def collect_sitemap_urls(site_dir: Path, sitemap: Path) -> set[str]:
    root = validate_xml_file(sitemap, "sitemap")
    namespace = "{http://www.sitemaps.org/schemas/sitemap/0.9}"
    urls = {element.text or "" for element in root.findall(f".//{namespace}url/{namespace}loc")}
    for element in root.findall(f".//{namespace}sitemap/{namespace}loc"):
        if element.text:
            urls.update(collect_sitemap_urls(site_dir, url_to_local_file(site_dir, element.text)))
    return urls


def validate_png(path: Path, width: int, height: int) -> None:
    data = path.read_bytes()
    if len(data) < 24 or data[:8] != b"\x89PNG\r\n\x1a\n":
        fail(f"invalid PNG image: {path}")
    actual_width, actual_height = struct.unpack(">II", data[16:24])
    if (actual_width, actual_height) != (width, height):
        fail(f"{path}: expected {width}x{height}, got {actual_width}x{actual_height}")


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--site-dir", type=Path, required=True)
    args = parser.parse_args()
    site_dir = args.site_dir.resolve()

    english = validate_home(site_dir / "index.html", "en")
    chinese = validate_home(site_dir / "zh-cn" / "index.html", "zh-cn")
    if english["title"] == chinese["title"]:
        fail("localized homepages must have unique titles")
    if english["description"] == chinese["description"]:
        fail("localized homepages must have unique descriptions")
    if english["canonical"] != english["en"] or chinese["canonical"] != chinese["zh-CN"]:
        fail("canonical and hreflang URLs disagree")
    if english["product_image"] == chinese["product_image"]:
        fail("localized homepages must not reuse the same product screenshot")
    if english["og_image"] == chinese["og_image"]:
        fail("localized homepages must not reuse the same social card")

    for home in (english, chinese):
        validate_xml_file(url_to_local_file(site_dir, home["rss"]), "RSS feed")

    robots = (site_dir / "robots.txt").read_text(encoding="utf-8")
    if "User-agent: *" not in robots or "Sitemap:" not in robots:
        fail("robots.txt must allow crawling and advertise the sitemap")

    sitemap_urls = collect_sitemap_urls(site_dir, site_dir / "sitemap.xml")
    if english["canonical"] not in sitemap_urls or chinese["canonical"] not in sitemap_urls:
        fail("sitemap does not contain both localized homepages")

    product_images = []
    for home in (english, chinese):
        product_image = url_to_local_file(site_dir, home["product_image"])
        validate_png(product_image, 1280, 720)
        if product_image.stat().st_size < 50_000:
            fail(f"lossless product image is unexpectedly small: {product_image}")
        product_images.append(product_image)
    if product_images[0].read_bytes() == product_images[1].read_bytes():
        fail("localized product screenshots must contain different artwork")

    social_cards = []
    for home in (english, chinese):
        social_card = url_to_local_file(site_dir, home["og_image"])
        validate_png(social_card, 1200, 630)
        if social_card.stat().st_size < 20_000:
            fail(f"localized social card is unexpectedly small: {social_card}")
        social_cards.append(social_card)
    if social_cards[0].read_bytes() == social_cards[1].read_bytes():
        fail("localized social cards must contain different artwork")

    for stale_image in (
        "pulsardesk-window.png",
        "pulsardesk-social-card.png",
    ):
        if (site_dir / "images" / stale_image).exists():
            fail(f"shared language-neutral image must not be published: {stale_image}")

    print("website check passed: bilingual pages, SEO metadata, feeds, robots, and localized media")
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except (AssertionError, json.JSONDecodeError, OSError) as error:
        print(f"website check failed: {error}", file=sys.stderr)
        raise SystemExit(1)
