from pathlib import Path
from typing import List
from google.auth.transport.requests import Request
from google.oauth2.credentials import Credentials
from google_auth_oauthlib.flow import InstalledAppFlow
from googleapiclient.discovery import build
from app.config import settings

SCOPES: List[str] = [
    "https://www.googleapis.com/auth/gmail.readonly",
    "https://www.googleapis.com/auth/gmail.compose",
    "https://www.googleapis.com/auth/gmail.send",
    "https://www.googleapis.com/auth/calendar",
]

BACKEND_DIR = Path(__file__).resolve().parent.parent


def _resolve_path(filename_or_path: str) -> Path:
    p = Path(filename_or_path)
    return p if p.is_absolute() else BACKEND_DIR / p


def get_google_credentials(interactive: bool = True) -> Credentials:
    creds_path = _resolve_path(settings.google_credentials_file)
    token_path = _resolve_path(settings.google_token_file)

    creds = None
    if token_path.exists():
        creds = Credentials.from_authorized_user_file(str(token_path), SCOPES)

    if creds and creds.expired and creds.refresh_token:
        creds.refresh(Request())
        token_path.write_text(creds.to_json(), encoding="utf-8")
        return creds

    if creds and creds.valid:
        return creds

    if not interactive:
        raise RuntimeError(
            "Google OAuth token not found or expired. Run the Google auth setup step first."
        )

    if not creds_path.exists():
        raise FileNotFoundError(
            f"Google OAuth client file not found at {creds_path}. Download it from Google Cloud Console as credentials.json."
        )

    flow = InstalledAppFlow.from_client_secrets_file(str(creds_path), SCOPES)
    creds = flow.run_local_server(port=0)
    token_path.write_text(creds.to_json(), encoding="utf-8")
    return creds


def get_gmail_service(interactive: bool = False):
    creds = get_google_credentials(interactive=interactive)
    return build("gmail", "v1", credentials=creds)


def get_calendar_service(interactive: bool = False):
    creds = get_google_credentials(interactive=interactive)
    return build("calendar", "v3", credentials=creds)