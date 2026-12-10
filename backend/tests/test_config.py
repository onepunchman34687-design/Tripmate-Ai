from pathlib import Path

from app.config import BACKEND_ENV_FILE, Settings


def test_default_env_file_is_anchored_to_backend_directory():
    assert BACKEND_ENV_FILE.is_absolute()
    assert BACKEND_ENV_FILE.name == ".env"
    assert BACKEND_ENV_FILE.parent == Path(__file__).resolve().parents[1]
    assert Settings.model_config["env_file"] == BACKEND_ENV_FILE
    defaults = Settings(_env_file=None)
    assert defaults.gemini_model == "gemini-3.8-flash,gemini-flash-latest"
    assert defaults.groq_models == "openai/gpt-oss-120b,qwen/qwen3.8-27b"
    assert defaults.ai_timeout_seconds == 60.0
    assert defaults.osrm_base_url == "https://router.project-osrm.org"
    assert defaults.open_meteo_base_url == "https://api.open-meteo.com/v1/forecast"


def test_settings_load_expected_keys_from_dotenv_outside_working_directory(tmp_path, monkeypatch):
    env_file = tmp_path / "backend" / ".env"
    env_file.parent.mkdir()
    env_file.write_text(
        "GEMINI_API_KEY=test-gemini\n"
        "GROQ_API_KEY=test-groq\n"
        "SUPABASE_URL=https://example.supabase.co\n"
        "SUPABASE_ANON_KEY=test-publishable\n",
        encoding="utf-8",
    )
    monkeypatch.chdir(tmp_path)
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    monkeypatch.delenv("GROQ_API_KEY", raising=False)
    monkeypatch.delenv("SUPABASE_URL", raising=False)
    monkeypatch.delenv("SUPABASE_ANON_KEY", raising=False)

    settings = Settings(_env_file=env_file)

    assert settings.gemini_api_key == "test-gemini"
    assert settings.groq_api_key == "test-groq"
    assert settings.supabase_url == "https://example.supabase.co"
    assert settings.supabase_anon_key == "test-publishable"
