"""Application configuration and supported Sarvam language definitions."""

import os
from pathlib import Path
from typing import Dict, List, TypedDict
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent
ROOT_DIR = BASE_DIR.parent

# Load .env from root first, then backend/.env if present
for env_path in (ROOT_DIR / ".env", BASE_DIR / ".env"):
    if env_path.exists():
        load_dotenv(env_path, override=False)


class LanguageMeta(TypedDict):
    code: str
    name: str
    native_name: str
    speaker: str


SUPPORTED_LANGUAGES: List[LanguageMeta] = [
    {"code": "en-IN", "name": "English (India)", "native_name": "English", "speaker": "aparna_en_edtech"},
    {"code": "hi-IN", "name": "Hindi", "native_name": "हिन्दी", "speaker": "ritu_hi_edtech"},
    {"code": "mr-IN", "name": "Marathi", "native_name": "मराठी", "speaker": "ishita_mr_conversational"},
    {"code": "ta-IN", "name": "Tamil", "native_name": "தமிழ்", "speaker": "gokul_ta_narration"},
    {"code": "te-IN", "name": "Telugu", "native_name": "తెలుగు", "speaker": "kavitha_te_conversation"},
    {"code": "kn-IN", "name": "Kannada", "native_name": "ಕನ್ನಡ", "speaker": "chaitra_kn_conversation"},
    {"code": "ml-IN", "name": "Malayalam", "native_name": "മലയാളം", "speaker": "ritu"},
    {"code": "bn-IN", "name": "Bengali", "native_name": "বাংলা", "speaker": "roopa_bn_conversational"},
    {"code": "gu-IN", "name": "Gujarati", "native_name": "ગુજરાતી", "speaker": "ritu"},
    {"code": "pa-IN", "name": "Punjabi", "native_name": "ਪੰਜਾਬੀ", "speaker": "anand_pa_conversation"},
    {"code": "od-IN", "name": "Odia", "native_name": "ଓଡ଼ିଆ", "speaker": "ritu"},
]

LANGUAGE_MAP: Dict[str, LanguageMeta] = {lang["code"]: lang for lang in SUPPORTED_LANGUAGES}


def get_sarvam_api_key() -> str:
    """Return the configured Sarvam API key from environment variables."""
    return os.getenv("SARVAM_API_KEY", "").strip()


def is_sarvam_configured() -> bool:
    """Return True if a non-placeholder SARVAM_API_KEY is present."""
    key = get_sarvam_api_key()
    return bool(key and key != "your_sarvam_api_key_here")


DATABASE_URL = os.getenv("DATABASE_URL", f"sqlite+aiosqlite:///{(BASE_DIR / 'granthverse3d.db').as_posix()}")
UPLOAD_DIR = Path(os.getenv("UPLOAD_DIR", str(BASE_DIR / "uploads")))
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

_raw_cors = os.getenv(
    "CORS_ORIGINS",
    "http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000",
)
CORS_ORIGINS: List[str] = [origin.strip() for origin in _raw_cors.split(",") if origin.strip()]
