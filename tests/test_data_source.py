import json
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

from scripts import gen_player_js as generator

from openpyxl import load_workbook


ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "scripts" / "source" / "wbc_roster.xlsx"
GENERATED = ROOT / "data" / "players.json"


class PlayerSourceTests(unittest.TestCase):
    def test_hiromi_itoh_name_matches_generated_player_data(self):
        workbook = load_workbook(SOURCE, read_only=True, data_only=True)
        try:
            sheet = workbook["Sheet1"]
            rows = sheet.iter_rows(values_only=True)
            header_row = next(rows)
            headers = {value: index for index, value in enumerate(header_row) if value}
            source_matches = []
            for row in rows:
                if (
                    row[headers["season"]] == 2023
                    and row[headers["player_name"]] == "Hiromi Itoh"
                ):
                    source_matches.append(row[headers["player_name_zh"]])
        finally:
            workbook.close()

        generated_players = json.loads(GENERATED.read_text(encoding="utf-8"))
        generated_matches = [
            player["name"]
            for player in generated_players
            if player.get("year") == 2023 and player.get("en") == "Hiromi Itoh"
        ]

        self.assertEqual(source_matches, ["伊藤大海"])
        self.assertEqual(generated_matches, ["伊藤大海"])


class CatalogTests(unittest.TestCase):
    def setUp(self):
        self.legends = json.loads(generator.LEGEND_FILE.read_text(encoding="utf-8"))
        self.nations = json.loads(generator.NATIONS.read_text(encoding="utf-8"))

    def test_regeneration_matches_checked_in_catalog_and_lock(self):
        generator.generate(check=True)

    def test_generation_needs_no_existing_output_and_check_is_read_only(self):
        with TemporaryDirectory() as tmp, patch.multiple(
            generator, OUTPUT_JSON=Path(tmp)/"players.json", LOCK_FILE=Path(tmp)/"catalog.lock.json",
            OUTPUT=Path(tmp)/"players-all.js",
        ):
            generator.generate(legacy_js=True)
            self.assertEqual(generator.OUTPUT_JSON.read_bytes(), GENERATED.read_bytes())
            legacy = generator.OUTPUT.read_text(encoding="utf-8").split("=", 1)[1]
            self.assertEqual(json.loads(legacy.rstrip(";\n")), json.loads(GENERATED.read_text(encoding="utf-8")))
            generator.OUTPUT_JSON.write_bytes(b"[]")
            with self.assertRaisesRegex(ValueError, "players.json"):
                generator.generate(check=True)
            self.assertEqual(generator.OUTPUT_JSON.read_bytes(), b"[]")

    def test_invalid_legend_does_not_overwrite_catalog(self):
        with TemporaryDirectory() as tmp, patch.multiple(
            generator, LEGEND_FILE=Path(tmp)/"legends.json", OUTPUT_JSON=Path(tmp)/"players.json",
            LOCK_FILE=Path(tmp)/"catalog.lock.json",
        ):
            generator.OUTPUT_JSON.write_bytes(b"keep")
            del self.legends[0]["jersey"]
            generator.LEGEND_FILE.write_text(json.dumps(self.legends), encoding="utf-8")
            with self.assertRaisesRegex(ValueError, "背號"):
                generator.generate()
            self.assertEqual(generator.OUTPUT_JSON.read_bytes(), b"keep")
            self.assertFalse(generator.LOCK_FILE.exists())

    def test_wrong_nation_missing_duplicate_or_incomplete_legends_are_rejected(self):
        first, *rest = self.legends
        for invalid in [rest, self.legends + [first], *[
            [{**first, **change}, *rest] for change in (
                {"nat": "?"}, {"jersey": "100"}, {"jersey": 23}, {"stats": [99]},
                {"skills": first["skills"][:-1]}, {"ovr": 98}, {"year": 2009},
            )
        ]]:
            with self.assertRaises(ValueError):
                generator.validate_legends(invalid, self.nations)

    def test_zero_and_double_zero_are_valid_numbers(self):
        for value in ("0", "00"):
            self.legends[0]["jersey"] = value
            generator.validate_legends(self.legends, self.nations)


if __name__ == "__main__":
    unittest.main()
