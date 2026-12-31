from __future__ import annotations

import json
import os
import tempfile
from datetime import datetime, timezone
from pathlib import Path
from uuid import UUID

from fastapi import Depends, FastAPI, Header, HTTPException, Path as FPath, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, ConfigDict, Field, field_validator


ROOT = Path(__file__).resolve().parent
DATA_DIR = Path.home() / '.diamond_nations' / 'saves'
DATA_DIR.mkdir(parents=True, exist_ok=True)
STATIC_DATA_DIR = ROOT / 'data'

_ALLOWED_RESOURCES = {'players', 'nations', 'packs', 'coaches', 'eras'}
_TRUSTED_ORIGINS = {'http://127.0.0.1:8000', 'http://localhost:8000'}
_ACCEPTED_SAVE_VERSIONS = {'v6', 'v7'}
_MAX_SAVE_PAYLOAD_BYTES = 1_000_000


class SaveEnvelope(BaseModel):
    model_config = ConfigDict(extra='forbid')

    label: str | None = Field(default=None, max_length=80)
    source: str | None = Field(default='browser', max_length=32)
    save: dict

    @field_validator('save')
    @classmethod
    def validate_save_version(cls, save: dict) -> dict:
        version = save.get('_ver')
        if not isinstance(version, str) or version not in _ACCEPTED_SAVE_VERSIONS:
            raise ValueError('只接受 v6 或 v7 存檔格式')
        if len(json.dumps(save, ensure_ascii=False).encode('utf-8')) > _MAX_SAVE_PAYLOAD_BYTES:
            raise ValueError('存檔內容超過大小限制')
        return save


def parse_owner(owner: str) -> str:
    try:
        return str(UUID(owner))
    except (ValueError, AttributeError) as exc:
        raise HTTPException(status_code=400, detail='無效的存檔擁有者識別碼') from exc


def require_owner(x_diamond_owner: str = Header(alias='X-Diamond-Owner')) -> str:
    return parse_owner(x_diamond_owner)


def optional_owner(x_diamond_owner: str | None = Header(default=None, alias='X-Diamond-Owner')) -> str | None:
    if x_diamond_owner is None:
        return None
    return parse_owner(x_diamond_owner)


def require_trusted_save_origin(request: Request, origin: str | None = Header(default=None)) -> None:
    # Non-browser clients may omit Origin. Browser requests must come from this app.
    same_origin = str(request.base_url).rstrip('/')
    if origin is not None and origin != same_origin and origin not in _TRUSTED_ORIGINS:
        raise HTTPException(status_code=403, detail='不允許這個來源存取存檔')


def slot_path(owner: str, slot: int) -> Path:
    return DATA_DIR / owner / f'slot_{slot}.json'


def iso_now() -> str:
    return datetime.now(timezone.utc).isoformat()


def build_slot_meta(slot: int, payload: dict) -> dict:
    ts = payload.get('_ts')
    updated_at = datetime.fromtimestamp(ts / 1000, timezone.utc).isoformat() if isinstance(ts, (int, float)) else iso_now()
    return {
        'slot': slot,
        'label': payload.get('_label') or ('自動存檔' if slot == 0 else f'手動存檔 {slot}'),
        'nation': payload.get('_natName'),
        'flag': payload.get('_natFlag'),
        'collection_count': payload.get('_collectionCount'),
        'ovr': payload.get('_ovr'),
        'updated_at': updated_at,
    }


def load_slot_payload(owner: str, slot: int) -> dict:
    path = slot_path(owner, slot)
    if not path.exists():
        raise HTTPException(status_code=404, detail='找不到這個存檔槽')
    try:
        return json.loads(path.read_text(encoding='utf-8'))
    except json.JSONDecodeError as exc:
        raise HTTPException(status_code=500, detail='存檔內容損毀') from exc


def list_all_slots(owner: str) -> list[dict]:
    slots = []
    for path in sorted((DATA_DIR / owner).glob('slot_*.json')):
        try:
            slot = int(path.stem.split('_')[-1])
            payload = json.loads(path.read_text(encoding='utf-8'))
            slots.append(build_slot_meta(slot, payload))
        except Exception:
            continue
    return slots


def write_slot_atomic(path: Path, payload: dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp_name = tempfile.mkstemp(dir=path.parent, suffix='.tmp')
    try:
        with os.fdopen(fd, 'w', encoding='utf-8') as f:
            json.dump(payload, f, ensure_ascii=False, indent=2)
        os.replace(tmp_name, path)
    except Exception:
        os.unlink(tmp_name)
        raise


app = FastAPI(title='Diamond Nations API', version='1.0.0')
app.add_middleware(
    CORSMiddleware,
    allow_origins=sorted(_TRUSTED_ORIGINS),
    allow_credentials=False,
    allow_methods=['GET', 'POST', 'DELETE'],
    allow_headers=['Content-Type', 'X-Diamond-Owner'],
)


@app.middleware('http')
async def limit_save_payload_size(request: Request, call_next):
    if request.method == 'POST' and request.url.path.startswith('/api/saves/'):
        try:
            content_length = int(request.headers.get('content-length', '0'))
        except ValueError:
            return JSONResponse(status_code=400, content={'detail': '無效的 Content-Length'})
        if content_length > _MAX_SAVE_PAYLOAD_BYTES:
            return JSONResponse(status_code=413, content={'detail': '存檔內容超過大小限制'})
    return await call_next(request)


@app.get('/api/data/{resource}')
def get_data(resource: str):
    if resource not in _ALLOWED_RESOURCES:
        raise HTTPException(status_code=404, detail=f'資料資源 "{resource}" 不存在')
    path = STATIC_DATA_DIR / f'{resource}.json'
    if not path.exists():
        raise HTTPException(status_code=404, detail=f'找不到 {resource}.json')
    try:
        return json.loads(path.read_text(encoding='utf-8'))
    except json.JSONDecodeError as exc:
        raise HTTPException(status_code=500, detail='資料檔案損毀') from exc


@app.get('/api/health')
def health(
    owner: str | None = Depends(optional_owner),
    _origin: None = Depends(require_trusted_save_origin),
):
    return {
        'ok': True,
        'app': 'Diamond Nations API',
        'version': '1.0.0',
        'game_version': 'v6.1.0',
        'saved_slots': list_all_slots(owner) if owner else [],
        'server_time': iso_now(),
    }


@app.get('/api/saves')
def list_saves(
    owner: str = Depends(require_owner),
    _origin: None = Depends(require_trusted_save_origin),
):
    return {'items': list_all_slots(owner)}


@app.get('/api/saves/{slot}')
def get_save(
    slot: int = FPath(ge=0, le=9),
    owner: str = Depends(require_owner),
    _origin: None = Depends(require_trusted_save_origin),
):
    payload = load_slot_payload(owner, slot)
    return {
        'slot': slot,
        'meta': build_slot_meta(slot, payload),
        'save': payload,
    }


@app.post('/api/saves/{slot}')
def put_save(
    envelope: SaveEnvelope,
    slot: int = FPath(ge=0, le=9),
    owner: str = Depends(require_owner),
    _origin: None = Depends(require_trusted_save_origin),
):
    payload = dict(envelope.save)
    payload.setdefault('_label', envelope.label or ('自動存檔' if slot == 0 else f'手動存檔 {slot}'))
    payload['_serverSavedAt'] = iso_now()
    write_slot_atomic(slot_path(owner, slot), payload)
    return {
        'ok': True,
        'slot': slot,
        'meta': build_slot_meta(slot, payload),
        'source': envelope.source,
    }


@app.delete('/api/saves/{slot}')
def delete_save(
    slot: int = FPath(ge=0, le=9),
    owner: str = Depends(require_owner),
    _origin: None = Depends(require_trusted_save_origin),
):
    path = slot_path(owner, slot)
    if path.exists():
        path.unlink()
    return {'ok': True, 'slot': slot}


_PUBLIC_ROOT_FILES = {
    'bootstrap.js',
    'data-loader.js',
    'index.html',
    'manifest.json',
    'nations-data.js',
    'players-data.js',
    'style.css',
    'sw.js',
}
_PUBLIC_GAME_FILES = {
    'api.js',
    'app.js',
    'appearance.js',
    'core.js',
    'icons.js',
    'gacha.js',
    'home.js',
    'match.js',
    'sound.js',
    'team.js',
    'weekly.js',
}


@app.get('/', include_in_schema=False)
def frontend_index():
    return FileResponse(ROOT / 'index.html')


@app.get('/{asset_name}', include_in_schema=False)
def frontend_root_asset(asset_name: str):
    if asset_name not in _PUBLIC_ROOT_FILES:
        raise HTTPException(status_code=404, detail='找不到這個公開資產')
    return FileResponse(ROOT / asset_name)


@app.get('/game/{asset_name}', include_in_schema=False)
def frontend_game_asset(asset_name: str):
    if asset_name not in _PUBLIC_GAME_FILES:
        raise HTTPException(status_code=404, detail='找不到這個遊戲資產')
    return FileResponse(ROOT / 'game' / asset_name)


app.mount('/data', StaticFiles(directory=str(ROOT / 'data')), name='data-assets')
app.mount('/icons', StaticFiles(directory=str(ROOT / 'icons')), name='icon-assets')
