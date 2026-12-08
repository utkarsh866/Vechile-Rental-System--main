import logging
import math
import re
import socket
import tempfile
import threading
from collections import Counter
from pathlib import Path
from typing import List

from knowledge_base import Document, SYSTEM_DOCS

logger = logging.getLogger(__name__)


class SimpleBM25Retriever:
    """Lightweight offline fallback retriever if FastEmbed model download is unavailable."""

    def __init__(self, docs: List[Document]):
        self.docs = docs
        self.tokenized = [self._tokenize(d.page_content) for d in docs]

    @staticmethod
    def _tokenize(text: str) -> Counter:
        words = re.findall(r"[a-z0-9_]+", text.lower())
        return Counter(words)

    def get_relevant_documents(self, query: str, k: int = 3) -> List[Document]:
        q_tokens = self._tokenize(query)
        scored = []
        for doc, d_tokens in zip(self.docs, self.tokenized):
            overlap = sum(min(q_tokens[w], d_tokens[w]) for w in q_tokens)
            norm = math.sqrt(sum(v * v for v in d_tokens.values()) or 1)
            scored.append((overlap / norm, doc))
        scored.sort(key=lambda pair: pair[0], reverse=True)
        return [doc for _, doc in scored[:k]]


class HybridRAGStore:
    """Manages fast lexical RAG immediately and warms semantic FastEmbed in background."""

    def __init__(self):
        self._vector_store = None
        self._fallback = SimpleBM25Retriever(SYSTEM_DOCS)
        self._init_started = False
        self._lock = threading.Lock()

    def start_background_init(self) -> None:
        with self._lock:
            if self._init_started or self._vector_store is not None:
                return
            self._init_started = True
        threading.Thread(
            target=self._init_vector_store,
            name="rag-fastembed-warmup",
            daemon=True,
        ).start()

    def _init_vector_store(self) -> None:
        try:
            cache_dir = Path(tempfile.gettempdir()) / "fastembed_cache"
            has_cached_model = any(cache_dir.glob("*bge-small-en-v1.5*")) if cache_dir.exists() else False
            if not has_cached_model:
                # Fail fast if offline and model isn't cached yet (avoid 39s retry loop)
                with socket.create_connection(("huggingface.co", 443), timeout=2.0):
                    pass

            from langchain_community.embeddings import FastEmbedEmbeddings
            from langchain_core.documents import Document as LangchainDocument
            from langchain_core.vectorstores import InMemoryVectorStore

            lc_docs = [
                LangchainDocument(page_content=d.page_content, metadata=d.metadata)
                for d in SYSTEM_DOCS
            ]
            embeddings = FastEmbedEmbeddings(model_name="BAAI/bge-small-en-v1.5")
            store = InMemoryVectorStore(embedding=embeddings)
            store.add_documents(lc_docs)
            self._vector_store = store
            logger.info("Initialized FastEmbed InMemoryVectorStore for RAG (%d docs).", len(SYSTEM_DOCS))
        except Exception as exc:
            logger.warning("FastEmbed init skipped/failed (%s); using local lexical RAG fallback.", exc)
            self._vector_store = None

    def retrieve(self, query: str, k: int = 3) -> List[Document]:
        store = self._vector_store
        if store is not None:
            try:
                return store.similarity_search(query, k=k)
            except Exception as exc:
                logger.warning("Vector search failed (%s); falling back to lexical search.", exc)
        return self._fallback.get_relevant_documents(query, k=k)


rag_store = HybridRAGStore()
