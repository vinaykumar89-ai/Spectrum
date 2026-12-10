from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class ModelOverride(BaseModel):
    api_key: Optional[str] = None
    base_url: Optional[str] = None
    model: Optional[str] = None


class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1)
    playbook_hint: Optional[str] = Field(
        default="auto",
        description="auto | email | meetings | tasks | reminders | docs",
    )
    document_text: Optional[str] = ""
    model_override: Optional[ModelOverride] = None


class ProofItem(BaseModel):
    check: str
    passed: bool
    note: str = ""


class ActionTaken(BaseModel):
    table: str
    action: str
    summary: str


class ChatResponse(BaseModel):
    playbook_used: str
    model_used: str
    toolbox_loaded: List[str]
    response_text: str
    structured_output: Dict[str, Any] = Field(default_factory=dict)
    proof_checklist: List[ProofItem] = Field(default_factory=list)
    proof_passed: bool = True
    actions_taken: List[ActionTaken] = Field(default_factory=list)


class TaskCreate(BaseModel):
    title: str
    task_type: str = "feature"
    priority: str = "P2"
    acceptance_criteria: str = ""
    status: str = "todo"


class MeetingCreate(BaseModel):
    title: str
    start_time: str
    duration_mins: int = 30
    attendees: str = ""
    agenda: str = ""
    status: str = "scheduled"


class ReminderCreate(BaseModel):
    message: str
    remind_at: str
    trigger_rule: str = ""


class PlaybookUpdateRequest(BaseModel):
    content: str