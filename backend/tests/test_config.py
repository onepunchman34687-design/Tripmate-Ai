from pathlib import Path

from app.config import BACKEND_ENV_FILE, Settings


def test_default_env_file_is_anchored_to_backend_directory():
    assert BACKEND_ENV_FILE.is_absolute()
    assert BACKEND_ENV_FILE.name == ".env"
    assert BACKEND_ENV_FILE.parent == Path(__file__).resolve().parents[1]
    assert Settings.model_config["env_file"] == BACKEND_ENV_FILE
    defaults = Settings(_env_file=None)
    assert defaults.groq_models == "openai/gpt-oss-120b,qwen/qwen3.8-27b"
    assert defaults.ai_timeout_seconds == 60.0
    assert defaults.osrm_base_url == "https://router.project-osrm.org"
    assert defaults.open_meteo_base_url == "https://api.open-meteo.com/v1/forecast"
    assert defaults.database_url is None
    assert defaults.database_configured is False
    assert defaults.vertex_ai_location == "us-central1"


def test_settings_load_expected_keys_from_dotenv_outside_working_directory(tmp_path, monkeypatch):
    env_file = tmp_path / "backend" / ".env"
    env_file.parent.mkdir()
    env_file.write_text(
        "GROQ_API_KEY=test-groq\n"
        "AVIATIONSTACK_API_KEY=test-aviation\n"
        "TAVILY_API_KEY=test-tavily\n"
        "DATABASE_URL=postgresql://postgres:postgres@localhost:5432/tripmate\n",
        encoding="utf-8",
    )
    monkeypatch.chdir(tmp_path)
    for name in ("GROQ_API_KEY", "AVIATIONSTACK_API_KEY", "TAVILY_API_KEY", "DATABASE_URL"):
        monkeypatch.delenv(name, raising=False)

    settings = Settings(_env_file=env_file)

    assert settings.groq_api_key == "test-groq"
    assert settings.aviationstack_api_key == "test-aviation"
    assert settings.tavily_api_key == "test-tavily"
    assert settings.database_url == "postgresql://postgres:postgres@localhost:5432/tripmate"
    assert settings.database_configured is True
    assert settings.groq_api_key == "test-groq"
    assert not hasattr(settings, "gemini_api_key")
    assert not hasattr(settings, "supabase_url")
