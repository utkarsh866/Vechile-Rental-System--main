import { useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { useLocation, useNavigate } from 'react-router-dom';
import './ChatbotWidget.css';

const AI_BASE_URL = (import.meta.env.VITE_AI_API_URL || 'http://localhost:8000/chat').replace(/\/chat\/?$/, '');

const QUICK_PROMPTS = [
  'Show available bikes',
  'Show available cars',
  'Show booked vehicles',
  'My bookings',
  'Cancellation policy',
];

function getSessionUser() {
  try {
    const raw = localStorage.getItem('user');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function getThreadId(user) {
  if (user?._id || user?.id) {
    return `user-${user._id || user.id}`;
  }
  let guestId = sessionStorage.getItem('ai_guest_thread');
  if (!guestId) {
    guestId = `guest-${Date.now()}`;
    sessionStorage.setItem('ai_guest_thread', guestId);
  }
  return guestId;
}

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

function AIBotLogoIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 2v3" />
      <circle cx="12" cy="2" r="1" fill="currentColor" stroke="none" />
      <rect x="4" y="6" width="16" height="12" rx="4" />
      <circle cx="9.2" cy="11.5" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="14.8" cy="11.5" r="1.2" fill="currentColor" stroke="none" />
      <path d="M9 15c1 .8 2 1 3 1s2-.2 3-1" />
      <path d="M2 11h2M20 11h2" />
    </svg>
  );
}

const combineInputWithSpeech = (baseText, speechText) => {
  const cleanSpeech = speechText.trim();
  if (!cleanSpeech) return baseText;
  const trimmedBase = baseText.trimEnd();
  return trimmedBase ? `${trimmedBase} ${cleanSpeech}` : cleanSpeech;
};

const extractSessionTranscript = (results) => {
  let combined = '';
  for (let i = 0; i < results.length; i += 1) {
    const piece = results[i]?.[0]?.transcript || '';
    if (!piece) continue;
    combined += combined && !combined.endsWith(' ') && !piece.startsWith(' ')
      ? ` ${piece}`
      : piece;
  }
  return combined;
};

const renderInlineFormatting = (text) => {
  const parts = String(text || '').split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return <strong key={idx}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code key={idx} className="chatbot-inline-code">
          {part.slice(1, -1)}
        </code>
      );
    }
    return <span key={idx}>{part}</span>;
  });
};

const renderMessageContent = (rawText) => {
  const lines = String(rawText || '').replace(/\r\n/g, '\n').split('\n');
  return (
    <div className="chatbot-rich-text">
      {lines.map((line, idx) => {
        const trimmed = line.trim();
        if (!trimmed) {
          return <div key={idx} className="chatbot-md-spacer" />;
        }
        // Skip markdown table divider rows (e.g. |---|---|)
        if (/^\|[\s:-|]+\|$/.test(trimmed)) {
          return null;
        }
        // Convert any accidental markdown table row into a readable bullet line
        if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
          const cells = trimmed
            .slice(1, -1)
            .split('|')
            .map((cell) => cell.trim())
            .filter(Boolean);
          if (cells.length === 0) return null;
          return (
            <div key={idx} className="chatbot-md-bullet">
              <span className="chatbot-md-dot">•</span>
              <span>{renderInlineFormatting(cells.join(' • '))}</span>
            </div>
          );
        }
        // Markdown bullet list items (-, *, •)
        const bulletMatch = trimmed.match(/^[-*•]\s+(.*)$/);
        if (bulletMatch) {
          return (
            <div key={idx} className="chatbot-md-bullet">
              <span className="chatbot-md-dot">•</span>
              <span>{renderInlineFormatting(bulletMatch[1])}</span>
            </div>
          );
        }
        // Markdown headings (#, ##, ###)
        const headingMatch = trimmed.match(/^#{1,3}\s+(.*)$/);
        if (headingMatch) {
          return (
            <div key={idx} className="chatbot-md-heading">
              {renderInlineFormatting(headingMatch[1])}
            </div>
          );
        }
        return (
          <div key={idx} className="chatbot-md-line">
            {renderInlineFormatting(trimmed)}
          </div>
        );
      })}
    </div>
  );
};

export default function ChatbotWidget() {
  const [isOpen, setIsOpen] = useState(false);
  const [showCallout, setShowCallout] = useState(true);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [thinkingSteps, setThinkingSteps] = useState([]);
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [confirmingMsgIdx, setConfirmingMsgIdx] = useState(null);
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      text: 'Hi! I am your Vehicle Booking AI Assistant. Type or tap the mic to browse cars & bikes, get instant quotes, book rides, or manage bookings.',
    },
  ]);

  const location = useLocation();
  const navigate = useNavigate();
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const recognitionRef = useRef(null);
  const baseInputRef = useRef('');
  const hasLiveTranscriptRef = useRef(false);
  const skipTranscribeRef = useRef(false);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, thinkingSteps, isOpen]);

  const handleUiAction = (uiAction) => {
    if (uiAction?.type === 'NAVIGATE' && uiAction.path) {
      navigate(uiAction.path, uiAction.state ? { state: uiAction.state } : undefined);
    }
  };

  const sendMessage = async (textOverride) => {
    const text = (textOverride ?? input).trim();
    if (!text || isLoading) return;

    const user = getSessionUser();
    const payload = {
      message: text,
      thread_id: getThreadId(user),
      user_id: user?._id || user?.id || null,
      username: user?.username || null,
      is_admin: Boolean(user?.isAdmin),
      auth_token: user?.token || null,
      current_route: location.pathname,
    };

    setMessages((prev) => [...prev, { role: 'user', text }]);
    if (!textOverride) setInput('');
    setIsLoading(true);
    setThinkingSteps(['Connecting to LangGraph AI...']);

    try {
      const response = await fetch(`${AI_BASE_URL}/chat/stream`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!response.ok || !response.body) {
        throw new Error(`HTTP ${response.status}`);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let receivedDone = false;

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const frames = buffer.split('\n\n');
        buffer = frames.pop() || '';

        for (const frame of frames) {
          const lines = frame.split('\n');
          let eventType = 'message';
          let dataRaw = '';
          for (const line of lines) {
            if (line.startsWith('event:')) eventType = line.slice(6).trim();
            if (line.startsWith('data:')) dataRaw += line.slice(5).trim();
          }
          if (!dataRaw) continue;
          const parsed = JSON.parse(dataRaw);

          if (eventType === 'step' && parsed.label) {
            setThinkingSteps((prev) => [...prev, parsed.label]);
          } else if (eventType === 'done') {
            receivedDone = true;
            setMessages((prev) => [
              ...prev,
              {
                role: 'assistant',
                text: parsed.reply || 'Done.',
                vehicles: Array.isArray(parsed.vehicles) ? parsed.vehicles : null,
                hitl_action: parsed.hitl_action || null,
                hitl_status: parsed.hitl_action ? 'pending' : null,
                guard: parsed.guard || null,
              },
            ]);
            handleUiAction(parsed.ui_action);
          } else if (eventType === 'error') {
            throw new Error(parsed.detail || 'Stream error');
          }
        }
      }

      if (!receivedDone) {
        throw new Error('Incomplete stream response');
      }
    } catch (err) {
      // Fallback to non-streaming /chat endpoint if stream was interrupted
      try {
        const res = await axios.post(`${AI_BASE_URL}/chat`, payload);
        const { reply, vehicles, ui_action, hitl_action, guard } = res.data;
        setMessages((prev) => [
          ...prev,
          {
            role: 'assistant',
            text: reply || 'Done.',
            vehicles: Array.isArray(vehicles) ? vehicles : null,
            hitl_action: hitl_action || null,
            hitl_status: hitl_action ? 'pending' : null,
            guard: guard || null,
          },
        ]);
        handleUiAction(ui_action);
      } catch (fallbackErr) {
        const detail =
          fallbackErr?.response?.data?.detail ||
          err?.message ||
          'AI service is not reachable at http://localhost:8000. Start the Python FastAPI server and try again.';
        setMessages((prev) => [...prev, { role: 'assistant', text: detail }]);
      }
    } finally {
      setIsLoading(false);
      setThinkingSteps([]);
    }
  };

  const handleHitlDecision = async (msgIdx, decision) => {
    const targetMsg = messages[msgIdx];
    const hitl = targetMsg?.hitl_action;
    if (!hitl || confirmingMsgIdx !== null) return;

    const user = getSessionUser();

    if (decision === 'cancel') {
      setMessages((prev) =>
        prev.map((m, i) => (i === msgIdx ? { ...m, hitl_status: 'cancelled' } : m))
      );
      axios
        .post(`${AI_BASE_URL}/chat/hitl-dismiss`, {
          action_type: hitl.type,
          user_id: user?._id || user?.id || null,
          username: user?.username || null,
        })
        .catch(() => {});
      return;
    }

    setConfirmingMsgIdx(msgIdx);
    try {
      const res = await axios.post(`${AI_BASE_URL}/chat/confirm`, {
        action_type: hitl.type,
        payload: hitl.payload,
        user_id: user?._id || user?.id || null,
        username: user?.username || null,
        is_admin: Boolean(user?.isAdmin),
        auth_token: user?.token || null,
      });

      setMessages((prev) => [
        ...prev.map((m, i) => (i === msgIdx ? { ...m, hitl_status: 'confirmed' } : m)),
        { role: 'assistant', text: res.data?.reply || 'Action confirmed!' },
      ]);
      handleUiAction(res.data?.ui_action);
    } catch (err) {
      const detail = err?.response?.data?.detail || 'Could not complete confirmation.';
      setMessages((prev) => [...prev, { role: 'assistant', text: detail }]);
    } finally {
      setConfirmingMsgIdx(null);
    }
  };

  const stopVoiceRecording = ({ discardPendingFallback = false, focusInput = false } = {}) => {
    if (recognitionRef.current) {
      const recognition = recognitionRef.current;
      recognitionRef.current = null;
      recognition.onresult = null;
      recognition.onerror = null;
      recognition.onend = null;
      try {
        recognition.stop();
      } catch {
        // Ignore errors when stopping an already-ended recognition session.
      }
    }

    if (mediaRecorderRef.current) {
      skipTranscribeRef.current = discardPendingFallback;
      if (mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      } else {
        mediaRecorderRef.current = null;
      }
    }

    setIsRecording(false);
    if (focusInput) {
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  };

  useEffect(() => () => {
    stopVoiceRecording({ discardPendingFallback: true });
  }, []);

  const startMediaRecorderFallback = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', text: 'Voice recording is not supported in this browser.' },
      ]);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];
      skipTranscribeRef.current = false;

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          audioChunksRef.current.push(e.data);
        }
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        mediaRecorderRef.current = null;

        if (skipTranscribeRef.current) {
          skipTranscribeRef.current = false;
          return;
        }

        const audioBlob = new Blob(audioChunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        if (audioBlob.size === 0) return;

        try {
          setIsTranscribing(true);
          const audioBase64 = await blobToBase64(audioBlob);
          const res = await axios.post(`${AI_BASE_URL}/transcribe`, {
            audio_base64: audioBase64,
            filename: 'voice.webm',
            mime_type: audioBlob.type || 'audio/webm',
          });
          const transcript = res.data?.text?.trim();
          if (transcript) {
            setInput((prev) => combineInputWithSpeech(prev, transcript));
            requestAnimationFrame(() => inputRef.current?.focus());
          } else {
            setMessages((prev) => [
              ...prev,
              { role: 'assistant', text: 'Could not hear clearly. Please try speaking again.' },
            ]);
          }
        } catch (err) {
          const detail = err?.response?.data?.detail || 'Voice transcription failed.';
          setMessages((prev) => [...prev, { role: 'assistant', text: detail }]);
        } finally {
          setIsTranscribing(false);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
    } catch {
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', text: 'Microphone permission is required for voice booking.' },
      ]);
    }
  };

  const toggleVoiceRecording = async () => {
    if (isLoading || isTranscribing) return;

    if (isRecording) {
      stopVoiceRecording({ discardPendingFallback: false, focusInput: true });
      return;
    }

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      await startMediaRecorderFallback();
      return;
    }

    try {
      const recognition = new SpeechRecognition();
      recognition.lang = 'en-IN';
      recognition.continuous = true;
      recognition.interimResults = true;

      baseInputRef.current = input;
      hasLiveTranscriptRef.current = false;
      recognitionRef.current = recognition;

      recognition.onresult = (event) => {
        const spokenText = extractSessionTranscript(event.results);
        if (spokenText.trim()) {
          hasLiveTranscriptRef.current = true;
        }
        setInput(combineInputWithSpeech(baseInputRef.current, spokenText));
      };

      recognition.onerror = (event) => {
        const errorCode = event?.error;
        if (errorCode === 'aborted') return;

        if (errorCode === 'no-speech') {
          if (!hasLiveTranscriptRef.current) {
            stopVoiceRecording({ focusInput: true });
          }
          return;
        }

        if (
          !hasLiveTranscriptRef.current &&
          (errorCode === 'network' || errorCode === 'service-not-allowed' || errorCode === 'language-not-supported')
        ) {
          stopVoiceRecording();
          startMediaRecorderFallback();
          return;
        }

        stopVoiceRecording({ focusInput: true });
        if (errorCode === 'not-allowed') {
          setMessages((prev) => [
            ...prev,
            { role: 'assistant', text: 'Microphone permission is required for voice booking.' },
          ]);
        } else {
          setMessages((prev) => [
            ...prev,
            { role: 'assistant', text: 'Voice recognition interrupted. You can edit the text or tap the mic again.' },
          ]);
        }
      };

      recognition.onend = () => {
        if (recognitionRef.current === recognition) {
          recognitionRef.current = null;
          setIsRecording(false);
          requestAnimationFrame(() => inputRef.current?.focus());
        }
      };

      recognition.start();
      setIsRecording(true);
    } catch {
      recognitionRef.current = null;
      await startMediaRecorderFallback();
    }
  };

  const handleInputChange = (e) => {
    if (recognitionRef.current) {
      // Stop live recognition when the user types so incoming results don't overwrite manual edits.
      stopVoiceRecording({ discardPendingFallback: true, focusInput: false });
    }
    setInput(e.target.value);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (isRecording) {
      stopVoiceRecording({ discardPendingFallback: true, focusInput: false });
    }
    sendMessage();
  };

  return (
    <div className="chatbot-root">
      {isOpen && (
        <div className="chatbot-window" role="dialog" aria-label="Vehicle Booking AI Assistant">
          <div className="chatbot-header">
            <div className="chatbot-header-left">
              <div className="chatbot-header-logo" aria-hidden="true">
                <AIBotLogoIcon />
              </div>
              <div>
                <h3 className="chatbot-header-title">Vehicle Booking AI</h3>
                <div className="chatbot-header-sub">Voice • LangGraph • ReAct • RAG</div>
              </div>
            </div>
            <button
              type="button"
              className="chatbot-close-btn"
              aria-label="Close chat"
              onClick={() => setIsOpen(false)}
            >
              &times;
            </button>
          </div>

          <div className="chatbot-messages">
            {messages.map((msg, idx) => (
              <div key={idx} className={`chatbot-msg-row ${msg.role}`}>
                <div className={`chatbot-bubble ${msg.guard?.blocked ? 'guard-blocked' : ''}`}>
                  {msg.guard?.blocked && (
                    <div className="chatbot-guard-badge">
                      🛡️ Prompt Guard Blocked • Risk {Math.round((msg.guard.risk_score || 0) * 100)}%
                    </div>
                  )}
                  {msg.role === 'assistant' ? renderMessageContent(msg.text) : msg.text}
                </div>

                {msg.hitl_action && (
                  <div className="chatbot-hitl-card">
                    <div className="chatbot-hitl-title">{msg.hitl_action.title}</div>
                    <div className="chatbot-hitl-details">
                      {msg.hitl_action.summary?.vehicle && (
                        <div><strong>Vehicle:</strong> {msg.hitl_action.summary.vehicle}</div>
                      )}
                      {msg.hitl_action.summary?.from && (
                        <div><strong>From:</strong> {msg.hitl_action.summary.from}</div>
                      )}
                      {msg.hitl_action.summary?.to && (
                        <div><strong>To:</strong> {msg.hitl_action.summary.to}</div>
                      )}
                      {(msg.hitl_action.summary?.duration || msg.hitl_action.summary?.days) && (
                        <div>
                          <strong>Duration:</strong>{' '}
                          {msg.hitl_action.summary.duration
                            ? `${msg.hitl_action.summary.duration} (${msg.hitl_action.summary.days} ${msg.hitl_action.summary.days === 1 ? 'day' : 'days'} billed)`
                            : `${msg.hitl_action.summary.days} ${msg.hitl_action.summary.days === 1 ? 'day' : 'days'}`}
                        </div>
                      )}
                      {msg.hitl_action.summary?.totalAmount !== undefined && (
                        <div>
                          <strong>Total:</strong> ₹{Number(msg.hitl_action.summary.totalAmount).toLocaleString('en-IN')}
                        </div>
                      )}
                      {msg.hitl_action.summary?.bookingId && (
                        <div><strong>Booking ID:</strong> {msg.hitl_action.summary.bookingId}</div>
                      )}
                    </div>

                    {msg.hitl_status === 'pending' ? (
                      <div className="chatbot-hitl-actions">
                        <button
                          type="button"
                          className="chatbot-hitl-confirm"
                          disabled={confirmingMsgIdx === idx}
                          onClick={() => handleHitlDecision(idx, 'confirm')}
                        >
                          {confirmingMsgIdx === idx
                            ? 'Processing...'
                            : msg.hitl_action.type === 'CONFIRM_CANCEL'
                              ? 'Confirm Cancel'
                              : 'Confirm & Pay'}
                        </button>
                        <button
                          type="button"
                          className="chatbot-hitl-dismiss"
                          disabled={confirmingMsgIdx === idx}
                          onClick={() => handleHitlDecision(idx, 'cancel')}
                        >
                          Dismiss
                        </button>
                      </div>
                    ) : (
                      <div className={`chatbot-hitl-status ${msg.hitl_status}`}>
                        {msg.hitl_status === 'confirmed' ? '✓ Confirmed' : 'Action dismissed'}
                      </div>
                    )}
                  </div>
                )}

                {msg.vehicles && msg.vehicles.length > 0 && (
                  <div className="chatbot-vehicle-list">
                    {msg.vehicles.map((v) => (
                      <div key={v.id} className="chatbot-vehicle-card">
                        <div className="chatbot-vehicle-info">
                          <h4>{v.description || 'Vehicle'}</h4>
                          <div className="chatbot-vehicle-meta">
                            <span className={`chatbot-status-pill ${v.isAvailable ? 'available' : 'booked'}`}>
                              {v.isAvailable ? 'Available' : 'Booked'}
                            </span>
                            {v.vehicleType === 'bike' ? 'Bike' : 'Car'} • ₹{Number(v.pricePerDay || 0).toLocaleString('en-IN')}/day
                            {v.rcNumber ? ` • RC: ${v.rcNumber}` : ''}
                          </div>
                          {!v.isAvailable && v.availableAfter && (
                            <div className="chatbot-vehicle-submeta">Free after: {v.availableAfter}</div>
                          )}
                        </div>
                        <button
                          type="button"
                          className="chatbot-book-btn"
                          disabled={!v.isAvailable}
                          onClick={() => navigate(`/booking/${v.id}`)}
                        >
                          {v.isAvailable ? 'Book' : 'Booked'}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {(isLoading || isTranscribing) && (
              <div className="chatbot-msg-row assistant">
                <div className="chatbot-thinking-box">
                  {isTranscribing ? (
                    <div className="chatbot-step-item active">🎙️ Transcribing your voice...</div>
                  ) : (
                    thinkingSteps.map((step, sIdx) => {
                      const isLast = sIdx === thinkingSteps.length - 1;
                      return (
                        <div key={sIdx} className={`chatbot-step-item ${isLast ? 'active' : 'done'}`}>
                          <span>{isLast ? '⟳' : '✓'}</span>
                          <span>{step}</span>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          <div className="chatbot-chips">
            {QUICK_PROMPTS.map((chip) => (
              <button
                key={chip}
                type="button"
                className="chatbot-chip"
                onClick={() => sendMessage(chip)}
                disabled={isLoading || isRecording || isTranscribing}
              >
                {chip}
              </button>
            ))}
          </div>

          <form className="chatbot-input-bar" onSubmit={handleSubmit}>
            <button
              type="button"
              className={`chatbot-mic-btn ${isRecording ? 'recording' : ''}`}
              onClick={toggleVoiceRecording}
              disabled={isLoading || isTranscribing}
              title={isRecording ? 'Stop mic (edit text before sending)' : 'Speak to fill message box'}
              aria-label={isRecording ? 'Stop voice recording' : 'Start voice recording'}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
                <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                <line x1="12" y1="19" x2="12" y2="22" />
              </svg>
            </button>
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={handleInputChange}
              placeholder={
                isTranscribing
                  ? 'Converting speech to text...'
                  : isRecording
                    ? 'Listening... speak now'
                    : 'Type or speak to book...'
              }
              disabled={isLoading || isTranscribing}
            />
            <button
              type="submit"
              className="chatbot-send-btn"
              disabled={isLoading || isTranscribing || !input.trim()}
            >
              Send
            </button>
          </form>
        </div>
      )}

      <div className="chatbot-launcher-wrap">
        {!isOpen && showCallout && (
          <div className="chatbot-callout" onClick={() => setIsOpen(true)} role="button" tabIndex={0}>
            <span className="chatbot-callout-dot" aria-hidden="true" />
            <span className="chatbot-callout-text">
              Vehicle Booking with <span>AI</span>
            </span>
            <button
              type="button"
              className="chatbot-callout-close"
              aria-label="Dismiss callout"
              onClick={(e) => {
                e.stopPropagation();
                setShowCallout(false);
              }}
            >
              &times;
            </button>
          </div>
        )}

        <button
          type="button"
          className="chatbot-fab"
          aria-label={isOpen ? 'Close Vehicle Booking AI' : 'Open Vehicle Booking AI'}
          onClick={() => setIsOpen((prev) => !prev)}
        >
          <AIBotLogoIcon />
          <span className="chatbot-fab-badge">AI</span>
        </button>
      </div>
    </div>
  );
}
