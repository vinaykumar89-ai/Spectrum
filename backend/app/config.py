from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    llm_api_key: str = ""
    llm_base_url: str = "https://api.openai.com/v1"
    llm_model: str = "gpt-4o-mini"

    llm_fallback_api_key: str = ""
    llm_fallback_base_url: str = ""
    llm_fallback_model: str = ""

    google_credentials_file: str = "credentials.json"
    google_token_file: str = "token.json"

    trello_api_key: str = ""
    trello_token: str = ""
    trello_list_id: str = ""

    reminder_email_to: str = ""
    send_reminder_emails: bool = True

    database_url: str = "devpilot.db"

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )


settings = Settings()