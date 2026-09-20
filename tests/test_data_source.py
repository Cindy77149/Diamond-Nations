import json
import unittest
from pathlib import Path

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


if __name__ == "__main__":
    unittest.main()
