"""Read the public entry pages in the source directory and print a dated access snapshot."""
import argparse
import concurrent.futures
import datetime
import html
import json
import re
import urllib.error
import urllib.request
from pathlib import Path
from urllib.parse import urlsplit, urlunsplit


def check(source):
    entry = {"id": source["id"], "url": source["url"]}
    request = urllib.request.Request(source["url"], headers={"User-Agent": "Mozilla/5.0 (compatible; OrbitalResearch.SourceReview/1.0)", "Accept": "text/html,*/*;q=0.6"})
    try:
        with urllib.request.urlopen(request, timeout=18) as response:
            sample = response.read(180000)
            markup = sample.decode(response.headers.get_content_charset() or "utf-8", "replace")
            title = re.search(r"<title[^>]*>(.*?)</title>", markup, re.I | re.S)
            heading = re.sub(r"\s+", " ", html.unescape(title[1])).strip() if title else ""
            interstitial = re.search(r"Just a moment|access denied|verif(y|ying) you are human|making sure you.re not a bot|captcha|resource not found|404 not found|checking your browser|リダイレクトします", heading, re.I)
            landed = urlsplit(response.geturl())
            final = response.geturl() if response.geturl() == source["url"] else urlunsplit((landed.scheme, landed.netloc, landed.path, "", ""))
            entry.update(code=response.status, final=final, title=heading[:190],
                         outcome="inspect" if interstitial or not heading else "opened")
            # The Figshare API has no HTML title. Verify the published list
            # shape and item identity fields instead of trusting HTTP 200.
            if source["id"] == "figshare-public" and response.status == 200:
                records = json.loads(markup)
                if isinstance(records, list) and records and all(
                    isinstance(r, dict) and isinstance(r.get("id"), int)
                    and isinstance(r.get("title"), str) and r["title"].strip()
                    for r in records
                ):
                    entry.update(outcome="api")
    except urllib.error.HTTPError as error:
        entry.update(code=error.code, outcome="inspect")
    except (OSError, ValueError, LookupError) as error:
        entry.update(code=None, outcome="inspect", error=type(error).__name__)
    return entry


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    sources = json.loads(Path("research/intelligence-sources-v9.json").read_text("utf-8"))
    with concurrent.futures.ThreadPoolExecutor(max_workers=8) as workers:
        entries = list(workers.map(check, sources))
    result = {"checkedOn": datetime.datetime.now(datetime.timezone.utc).date().isoformat(), "entries": entries}
    args.output.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"{len(entries)} entries, {sum(row['outcome'] == 'opened' for row in entries)} pages with titles")
