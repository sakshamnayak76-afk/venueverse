"""Chat model for the agent: Groq if GROQ_API_KEY is set, otherwise None (rule-based mode)."""
from app.core.config import settings


def get_llm():
    if not settings.groq_api_key:
        return None
    from langchain_groq import ChatGroq  # imported only when used

    return ChatGroq(model=settings.groq_model, api_key=settings.groq_api_key, temperature=0, max_retries=1, timeout=20)
