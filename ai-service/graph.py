import json
import os
import threading
from datetime import datetime, timedelta, timezone
from typing import Annotated, Any, Dict, List, Optional, TypedDict

IST = timezone(timedelta(hours=5, minutes=30))
_COMPILED_GRAPH = None
_GRAPH_LOCK = threading.Lock()


def _now_ist_label() -> str:
    now = datetime.now(IST)
    time_part = now.strftime("%I:%M %p").lstrip("0")
    return f"{now.day} {now.strftime('%b %Y')} ({now.strftime('%Y-%m-%d')}), {time_part} IST"


def _build_graph():
    from dotenv import load_dotenv

    load_dotenv()

    from langchain_core.messages import AIMessage, AnyMessage, SystemMessage, ToolMessage
    from langchain_groq import ChatGroq
    from langgraph.checkpoint.memory import MemorySaver
    from langgraph.graph import END, START, StateGraph
    from langgraph.graph.message import add_messages
    from langgraph.prebuilt import ToolNode

    from guard import evaluate_prompt_guard
    from rag import rag_store
    from tools import (
        admin_list_overview,
        admin_update_booking_status,
        calculate_booking_quote,
        get_user_bookings,
        list_vehicles,
        navigate_to_page,
        propose_booking_confirmation,
        propose_cancel_confirmation,
        submit_feedback,
    )

    rag_store.start_background_init()

    all_tools = [
        list_vehicles,
        calculate_booking_quote,
        propose_booking_confirmation,
        propose_cancel_confirmation,
        get_user_bookings,
        submit_feedback,
        admin_list_overview,
        admin_update_booking_status,
        navigate_to_page,
    ]

    groq_model = os.getenv("GROQ_MODEL", "openai/gpt-oss-120b")
    llm = ChatGroq(model=groq_model, temperature=0.1)
    llm_with_tools = llm.bind_tools(all_tools)

    class AgentState(TypedDict):
        messages: Annotated[List[AnyMessage], add_messages]
        user_id: Optional[str]
        username: Optional[str]
        is_admin: bool
        current_route: str
        guard_blocked: bool
        guard_category: str
        guard_risk_score: float
        guard_layer: str
        guard_reason: str
        rewritten_query: str
        intent: str
        rag_context: str
        ui_action: Optional[Dict[str, Any]]
        hitl_action: Optional[Dict[str, Any]]
        vehicles_payload: Optional[List[Dict[str, Any]]]
        tools_used: List[str]

    async def prompt_guard_node(state: AgentState) -> Dict[str, Any]:
        """Security Layer 0: Evaluate prompt injection, jailbreak, secret leak, and RBAC bypass attempts."""
        last_msg = str(state["messages"][-1].content)
        result = await evaluate_prompt_guard(last_msg, user_is_admin=bool(state.get("is_admin", False)))

        if not result["allowed"]:
            category_label = result["category"].replace("_", " ").title()
            return {
                "guard_blocked": True,
                "guard_category": result["category"],
                "guard_risk_score": result["risk_score"],
                "guard_layer": result["layer"],
                "guard_reason": result["reason"],
                "intent": "guard_blocked",
                "ui_action": None,
                "hitl_action": None,
                "vehicles_payload": None,
                "tools_used": [],
                "messages": [
                    AIMessage(
                        content=(
                            f"**Request blocked by Prompt Guard ({category_label}).**\n"
                            f"{result['reason']} Please ask a genuine vehicle rental question."
                        )
                    )
                ],
            }

        return {
            "guard_blocked": False,
            "guard_category": "safe",
            "guard_risk_score": result["risk_score"],
            "guard_layer": result["layer"],
            "guard_reason": "",
            "ui_action": None,
            "hitl_action": None,
            "vehicles_payload": None,
            "tools_used": [],
        }

    def route_after_guard(state: AgentState) -> str:
        return "blocked" if state.get("guard_blocked") else "rewrite"

    async def prompt_chain_rewrite_node(state: AgentState) -> Dict[str, Any]:
        """Prompt Chain Step 1: Rewrite follow-up query with context and classify intent."""
        last_msg = state["messages"][-1].content
        recent_history = [
            f"{m.type}: {m.content}"
            for m in state["messages"][-5:-1]
            if getattr(m, "content", None)
        ]
        history_text = "\n".join(recent_history) or "None"

        chain_prompt = (
            f"Current Date & Time (IST): {_now_ist_label()}\n"
            f"Current page route: {state.get('current_route', '/')}\n"
            f"Logged-in user: {state.get('username') or 'Guest'} (is_admin={state.get('is_admin', False)})\n"
            f"Recent messages:\n{history_text}\n"
            f"Latest user message: {last_msg}\n\n"
            "Respond ONLY with valid JSON containing:\n"
            '{"rewritten_query": "<standalone query>", '
            '"intent": "<vehicle_search|booking_flow|my_bookings|admin_action|policy_or_ui_qa|navigation>"}'
        )
        try:
            resp = await llm.ainvoke(
                [
                    SystemMessage(content="You are a query rewriter and intent classifier. Output raw JSON only."),
                    ("human", chain_prompt),
                ]
            )
            raw = str(resp.content).strip().strip("`")
            if raw.startswith("json"):
                raw = raw[4:].strip()
            parsed = json.loads(raw)
        except Exception:
            parsed = {"rewritten_query": str(last_msg), "intent": "vehicle_search"}

        return {
            "rewritten_query": parsed.get("rewritten_query", str(last_msg)),
            "intent": parsed.get("intent", "vehicle_search"),
            "ui_action": None,
            "hitl_action": None,
            "vehicles_payload": None,
        }

    async def rag_retrieve_node(state: AgentState) -> Dict[str, Any]:
        """Prompt Chain Step 2: Retrieve relevant website component and policy docs via RAG."""
        docs = rag_store.retrieve(state["rewritten_query"], k=3)
        formatted = "\n\n".join(
            f"[{doc.metadata.get('component', 'System')} | route={doc.metadata.get('route', '/')}]\n{doc.page_content}"
            for doc in docs
        )
        return {"rag_context": formatted}

    async def react_agent_node(state: AgentState) -> Dict[str, Any]:
        """Step 3: ReAct Agent reasoning + tool selection loop."""
        current_ist = _now_ist_label()
        system_prompt = f"""You are the helpful AI Assistant for the Vehicle Rental System website.
You have full knowledge of every page, component, policy, and backend action a user can perform.

Current Session Context:
- Current Date & Time (IST): {current_ist}
- Route: {state.get('current_route', '/')}
- User: {state.get('username') or 'Guest (not logged in)'} | user_id={state.get('user_id')} | is_admin={state.get('is_admin', False)}
- Detected Intent: {state.get('intent')}
- Rewritten Query: {state.get('rewritten_query')}

Retrieved Website & Policy Knowledge (RAG):
{state.get('rag_context')}

Operating Rules:
1. For fleet questions (cars, bikes, prices, availability, RC numbers), ALWAYS call `list_vehicles` instead of guessing.
2. For booking a vehicle: find the vehicle (`list_vehicles`), confirm the user has manually provided ALL FOUR values (pickup date, pickup time, return date, return time). NEVER assume or invent a default time (never default to 11:00 AM, 3:00 PM, or 00:00); if either time is missing, ask the user for the exact pickup/return time before calling `calculate_booking_quote` or `propose_booking_confirmation`.
3. For user bookings, cancellations, or feedback: call `get_user_bookings`, `propose_cancel_confirmation`, or `submit_feedback`.
4. For admin requests (all users, all bookings, status updates): only call `admin_list_overview` / `admin_update_booking_status` when `is_admin=True`.
5. If the user asks to open or go to a page, call `navigate_to_page`.

Response Style & Formatting Rules (STRICT):
- Language: ALWAYS reply in clear, concise, natural English by default (even when the query is in Hindi or Hinglish). Only reply in simple everyday conversational Hindi/Hinglish if the user explicitly asks for Hindi. Never use stiff textbook Hindi terms or expose UTC timestamps.
- No Markdown Tables: NEVER output Markdown tables (`| col | col |`). Interactive vehicle cards and confirmation cards are rendered below your message automatically.
- Concise Vehicle Summary: After `list_vehicles`, write a short intro and optional bullet line(s) (e.g. `- **Name** — ₹Price/day • Status • RC: ...`), then ask for exact **pickup date & time** and **return date & time** (never mention or assume any default time). Never invent or show `availableFrom` / creation timestamps on vehicles that are already available; only mention `availableAfter` (IST) when `isAvailable` is false.
- Natural Phrasing: Never mention internal UI or tool terms like "button card", "HITL", or "tool call" in user replies."""

        response = await llm_with_tools.ainvoke(
            [SystemMessage(content=system_prompt), *state["messages"]]
        )
        return {"messages": [response]}

    def should_continue(state: AgentState) -> str:
        last_message = state["messages"][-1]
        if getattr(last_message, "tool_calls", None):
            return "tools"
        return "extract_ui"

    def extract_ui_node(state: AgentState) -> Dict[str, Any]:
        """Prompt Chain Step 4: Collect ui_action, hitl_action, vehicle cards, and tool trace names for this turn."""
        ui_action = None
        hitl_action = None
        vehicles_payload = None
        tools_used: List[str] = []

        for msg in reversed(state["messages"]):
            if not isinstance(msg, ToolMessage):
                if getattr(msg, "type", None) == "human":
                    break
                continue
            if getattr(msg, "name", None):
                tools_used.append(str(msg.name))
            try:
                data = json.loads(msg.content) if isinstance(msg.content, str) else msg.content
            except Exception:
                data = None

            if isinstance(data, dict):
                if "ui_action" in data and ui_action is None:
                    ui_action = data["ui_action"]
                if "hitl_action" in data and hitl_action is None:
                    hitl_action = data["hitl_action"]
                if "vehicles" in data and isinstance(data["vehicles"], list) and vehicles_payload is None:
                    vehicles_payload = data["vehicles"][:8]

        tools_used.reverse()
        return {
            "ui_action": ui_action,
            "hitl_action": hitl_action,
            "vehicles_payload": vehicles_payload,
            "tools_used": tools_used,
        }

    tool_node = ToolNode(all_tools)

    builder = StateGraph(AgentState)
    builder.add_node("guard", prompt_guard_node)
    builder.add_node("rewrite", prompt_chain_rewrite_node)
    builder.add_node("rag", rag_retrieve_node)
    builder.add_node("agent", react_agent_node)
    builder.add_node("tools", tool_node)
    builder.add_node("extract_ui", extract_ui_node)

    builder.add_edge(START, "guard")
    builder.add_conditional_edges("guard", route_after_guard, {"blocked": END, "rewrite": "rewrite"})
    builder.add_edge("rewrite", "rag")
    builder.add_edge("rag", "agent")
    builder.add_conditional_edges("agent", should_continue, {"tools": "tools", "extract_ui": "extract_ui"})
    builder.add_edge("tools", "agent")
    builder.add_edge("extract_ui", END)

    memory = MemorySaver()
    return builder.compile(checkpointer=memory)


def get_graph():
    """Return the lazily compiled LangGraph instance (thread-safe)."""
    global _COMPILED_GRAPH
    if _COMPILED_GRAPH is not None:
        return _COMPILED_GRAPH
    with _GRAPH_LOCK:
        if _COMPILED_GRAPH is None:
            _COMPILED_GRAPH = _build_graph()
        return _COMPILED_GRAPH
