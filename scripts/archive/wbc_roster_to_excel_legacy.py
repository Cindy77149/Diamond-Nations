from __future__ import annotations

import argparse
import re
from pathlib import Path
from typing import Any

import pandas as pd
from playwright.sync_api import sync_playwright


BASE_URL = "https://www.mlb.com/world-baseball-classic/roster/{team_slug}"
NO_DATA_TEXT = "No roster data is available for the selected year."


def normalize_space(text: str) -> str:
    return re.sub(r"\s+", " ", text.replace("\xa0", " ")).strip()


def parse_name_and_number(text: str) -> tuple[str, str | None]:
    text = normalize_space(text)
    match = re.match(r"^(.*?)(?:\s+(\d{1,3}))?$", text)
    if not match:
        return text, None
    return normalize_space(match.group(1)), match.group(2)


def extract_roster_from_page(page: Any, season: int) -> list[dict[str, Any]]:
    sections = page.evaluate(
        """
        () => {
          const clean = (value) => (value || "").replace(/\\u00a0/g, " ").replace(/\\s+/g, " ").trim();

          return Array.from(document.querySelectorAll("h4")).map((heading) => {
            const section = clean(heading.textContent);
            const container = heading.nextElementSibling;
            const cards = Array.from(
              container?.querySelectorAll("div[class*='RosterPersonView__Container']") || []
            ).map((card) => {
              const nameText = clean(
                card.querySelector("div[class*='RosterPersonView__PersonName']")?.textContent
              );

              const labels = Array.from(
                card.querySelectorAll("div[class*='InfoCompnents__InfoLabel']")
              ).map((el) => clean(el.textContent));

              const values = Array.from(
                card.querySelectorAll("div[class*='InfoCompnents__InfoData']")
              ).map((el) => clean(el.textContent));

              const info = {};
              labels.forEach((label, index) => {
                info[label] = values[index] || "";
              });

              return {
                section,
                nameText,
                bats_throws: info["B/T"] || "",
                height_weight: info["H/W"] || "",
              };
            });

            return { section, cards };
          });
        }
        """
    )

    rows: list[dict[str, Any]] = []
    for section_block in sections:
        section = normalize_space(section_block.get("section", ""))
        for card in section_block.get("cards", []):
            player_name, jersey_no = parse_name_and_number(card.get("nameText", ""))
            if not player_name:
                continue
            rows.append(
                {
                    "season": season,
                    "section": section,
                    "player_name": player_name,
                    "jersey_no": jersey_no,
                    "bats_throws": normalize_space(card.get("bats_throws", "")) or None,
                    "height_weight": normalize_space(card.get("height_weight", "")) or None,
                }
            )

    return rows


def scrape_season(page: Any, team_slug: str, season: int, wait_ms: int) -> list[dict[str, Any]]:
    url = f"{BASE_URL.format(team_slug=team_slug)}?season={season}"
    page.goto(url, wait_until="domcontentloaded", timeout=60000)
    page.wait_for_timeout(wait_ms)

    body_text = page.locator("body").inner_text()
    if NO_DATA_TEXT in body_text:
        return []

    return extract_roster_from_page(page, season)


def scrape_rosters(
    team_slug: str,
    start_season: int,
    min_season: int = 2006,
    headless: bool = True,
    wait_ms: int = 5000,
) -> pd.DataFrame:
    all_rows: list[dict[str, Any]] = []

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=headless)
        page = browser.new_page(viewport={"width": 1440, "height": 2200})

        for season in range(start_season, min_season - 1, -1):
            rows = scrape_season(page, team_slug=team_slug, season=season, wait_ms=wait_ms)
            if rows:
                all_rows.extend(rows)

        browser.close()

    if not all_rows:
        raise RuntimeError("沒有抓到任何 roster 資料。")

    return pd.DataFrame(all_rows)


def save_to_excel(df: pd.DataFrame, output_path: str) -> None:
    path = Path(output_path)
    path.parent.mkdir(parents=True, exist_ok=True)
    with pd.ExcelWriter(path, engine="openpyxl") as writer:
        df.to_excel(writer, sheet_name="roster", index=False)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Scrape WBC roster page to Excel")
    parser.add_argument("--team", default="chinese-taipei", help="team slug in URL")
    parser.add_argument("--season", type=int, default=2026, help="start season year")
    parser.add_argument("--min-season", type=int, default=2006, help="lowest season year to try")
    parser.add_argument("--output", default="wbc_roster.xlsx", help="output Excel file path")
    parser.add_argument(
        "--headless",
        action="store_true",
        help="run without opening the browser window",
    )
    parser.add_argument("--wait-ms", type=int, default=5000, help="extra wait time for JS render")
    args = parser.parse_args()

    df = scrape_rosters(
        team_slug=args.team,
        start_season=args.season,
        min_season=args.min_season,
        headless=args.headless,
        wait_ms=args.wait_ms,
    )
    save_to_excel(df, args.output)
    print(f"✅ Saved {len(df)} rows to {args.output}")
