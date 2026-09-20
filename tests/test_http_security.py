import tempfile
import unittest
from pathlib import Path

from fastapi.testclient import TestClient

import main


class HttpSecurityTests(unittest.TestCase):
    OWNER_A = '11111111-1111-4111-8111-111111111111'
    OWNER_B = '22222222-2222-4222-8222-222222222222'
    TRUSTED_ORIGIN = 'http://127.0.0.1:8000'

    def setUp(self):
        self.temp_dir = tempfile.TemporaryDirectory()
        self.original_data_dir = main.DATA_DIR
        main.DATA_DIR = Path(self.temp_dir.name)
        self.client = TestClient(main.app)

    def tearDown(self):
        self.client.close()
        main.DATA_DIR = self.original_data_dir
        self.temp_dir.cleanup()

    def test_frontend_serves_game_assets_without_exposing_repository_files(self):
        self.assertEqual(self.client.get('/').status_code, 200)
        self.assertEqual(self.client.get('/game/core.js').status_code, 200)
        self.assertEqual(self.client.get('/game/icons.js').status_code, 200)
        self.assertEqual(self.client.get('/data/packs.json').status_code, 200)
        self.assertEqual(self.client.get('/icons/icon-192.png').status_code, 200)

        for private_path in ('/main.py', '/wbc_roster.xlsx', '/scripts/source/wbc_roster.xlsx', '/.git/HEAD', '/game/gacha.test.js'):
            with self.subTest(private_path=private_path):
                self.assertEqual(self.client.get(private_path).status_code, 404)

    def test_save_slots_are_isolated_by_browser_owner(self):
        owner_a_headers = {
            'Origin': self.TRUSTED_ORIGIN,
            'X-Diamond-Owner': self.OWNER_A,
        }
        owner_b_headers = {
            'Origin': self.TRUSTED_ORIGIN,
            'X-Diamond-Owner': self.OWNER_B,
        }

        created = self.client.post(
            '/api/saves/0',
            headers=owner_a_headers,
            json={'save': {'_ver': 'v6', 'gems': 321}},
        )
        self.assertEqual(created.status_code, 200)
        self.assertEqual(self.client.get('/api/saves/0', headers=owner_a_headers).status_code, 200)

        self.assertEqual(self.client.get('/api/saves/0', headers=owner_b_headers).status_code, 404)
        self.assertEqual(self.client.get('/api/saves', headers=owner_b_headers).json(), {'items': []})

    def test_save_api_rejects_null_and_untrusted_browser_origins(self):
        for origin in ('null', 'https://attacker.example'):
            with self.subTest(origin=origin):
                response = self.client.get(
                    '/api/saves',
                    headers={
                        'Origin': origin,
                        'X-Diamond-Owner': self.OWNER_A,
                    },
                )
                self.assertEqual(response.status_code, 403)

    def test_save_api_accepts_the_server_same_origin(self):
        response = self.client.get(
            '/api/saves',
            headers={
                'Origin': 'http://testserver',
                'X-Diamond-Owner': self.OWNER_A,
            },
        )

        self.assertEqual(response.status_code, 200)

    def test_health_reports_only_the_current_browser_owner_slots(self):
        owner_a_headers = {
            'Origin': self.TRUSTED_ORIGIN,
            'X-Diamond-Owner': self.OWNER_A,
        }
        owner_b_headers = {
            'Origin': self.TRUSTED_ORIGIN,
            'X-Diamond-Owner': self.OWNER_B,
        }
        self.client.post(
            '/api/saves/2',
            headers=owner_a_headers,
            json={'save': {'_ver': 'v6', 'gems': 321}},
        )

        owner_a_health = self.client.get('/api/health', headers=owner_a_headers).json()
        owner_b_health = self.client.get('/api/health', headers=owner_b_headers).json()

        self.assertEqual([item['slot'] for item in owner_a_health['saved_slots']], [2])
        self.assertEqual(owner_b_health['saved_slots'], [])

    def test_health_remains_available_without_exposing_save_metadata(self):
        response = self.client.get('/api/health')

        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.json()['ok'])
        self.assertEqual(response.json()['saved_slots'], [])

    def test_save_rejects_unknown_or_missing_schema_versions(self):
        headers = {
            'Origin': self.TRUSTED_ORIGIN,
            'X-Diamond-Owner': self.OWNER_A,
        }
        for save in ({'gems': 1}, {'_ver': 'future-v99', 'gems': 1}):
            with self.subTest(save=save):
                response = self.client.post('/api/saves/0', headers=headers, json={'save': save})
                self.assertEqual(response.status_code, 422)

    def test_save_rejects_oversized_payloads(self):
        response = self.client.post(
            '/api/saves/0',
            headers={
                'Origin': self.TRUSTED_ORIGIN,
                'X-Diamond-Owner': self.OWNER_A,
            },
            json={'save': {'_ver': 'v6', 'notes': 'x' * 1_000_000}},
        )

        self.assertEqual(response.status_code, 413)


if __name__ == '__main__':
    unittest.main()
