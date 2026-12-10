import json
import urllib.parse
import urllib.request
from typing import Any, Dict, List
from app.config import settings


def is_trello_configured() -> bool:
    return bool(
        settings.trello_api_key.strip()
        and settings.trello_token.strip()
        and settings.trello_list_id.strip()
    )


def _auth_query() -> str:
    return urllib.parse.urlencode(
        {
            "key": settings.trello_api_key.strip(),
            "token": settings.trello_token.strip(),
        }
    )


def fetch_trello_cards() -> List[Dict[str, Any]]:
    if not is_trello_configured():
        return []
    list_id = settings.trello_list_id.strip()
    url = f"https://api.trello.com/1/lists/{list_id}/cards?{_auth_query()}"
    with urllib.request.urlopen(url, timeout=10) as resp:
        data = json.loads(resp.read().decode("utf-8"))
    return [
        {
            "id": c.get("id", ""),
            "name": c.get("name", ""),
            "desc": c.get("desc", ""),
            "url": c.get("shortUrl", ""),
        }
        for c in (data if isinstance(data, list) else [])
    ]


def create_trello_card(title: str, description: str = "") -> Dict[str, Any]:
    if not is_trello_configured():
        raise RuntimeError("Trello credentials (TRELLO_API_KEY, TRELLO_TOKEN, TRELLO_LIST_ID) are not configured.")

    query = urllib.parse.urlencode(
        {
            "key": settings.trello_api_key.strip(),
            "token": settings.trello_token.strip(),
            "idList": settings.trello_list_id.strip(),
            "name": title,
            "desc": description,
        }
    )
    url = f"https://api.trello.com/1/cards?{query}"
    req = urllib.request.Request(url, method="POST", data=b"")
    with urllib.request.urlopen(req, timeout=10) as resp:
        created = json.loads(resp.read().decode("utf-8"))

    return {
        "id": created.get("id", ""),
        "name": created.get("name", title),
        "url": created.get("shortUrl", ""),
    }


def archive_trello_cards_by_title_prefix(prefix: str = "") -> int:
    cards = fetch_trello_cards()
    archived = 0
    for card in cards:
        card_id = card.get("id")
        name = card.get("name", "")
        if not card_id:
            continue
        if not prefix or name.lower().startswith(prefix.lower()):
            query = urllib.parse.urlencode(
                {
                    "key": settings.trello_api_key.strip(),
                    "token": settings.trello_token.strip(),
                    "closed": "true",
                }
            )
            url = f"https://api.trello.com/1/cards/{card_id}?{query}"
            req = urllib.request.Request(url, method="PUT", data=b"")
            with urllib.request.urlopen(req, timeout=10):
                archived += 1
    return archived