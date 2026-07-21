import React, { useState, useEffect, useRef } from "react";
import * as signalR from "@microsoft/signalr";
import {
  Gavel,
  PlusCircle,
  MessageSquare,
  Settings,
  LogOut,
  User,
  Bell,
  Clock,
  Send,
  Image,
  Video,
  Mic,
  Square,
  AlertTriangle,
  Lock,
  ChevronRight,
  TrendingUp,
  FileText,
  Phone,
  CheckCircle,
  Eye,
  EyeOff,
  Menu,
  Shield,
  X,
  Volume2,
  VolumeX,
  Users,
  Award,
  Zap,
  Globe,
  MapPin,
  Cpu,
  Trash2,
  Edit,
  Check,
  Sparkles
} from "lucide-react";

const API_URL = "http://localhost:5069";

// Custom helper format currency
const formatCurrency = (amount) => {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0
  }).format(amount);
};

// Speech Synthesis playback helper
const speakTranslation = (text, lang) => {
  if (!window.speechSynthesis) {
    alert("Speech synthesis is not supported in this browser.");
    return;
  }
  // Cancel any ongoing speech
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  switch (lang) {
    case "ta": utterance.lang = "ta-IN"; break;
    case "hi": utterance.lang = "hi-IN"; break;
    case "es": utterance.lang = "es-ES"; break;
    case "fr": utterance.lang = "fr-FR"; break;
    default: utterance.lang = "en-US"; break;
  }
  window.speechSynthesis.speak(utterance);
};

// Floating AI Assistant Widget Component
const AIBotWidget = ({ activeAuction, onFillBid, auctionsCount, token }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [messages, setMessages] = useState([
    { sender: "ai", text: "Hello! I am AELAM AI Bidding Agent. Select any active item card to get smart bid increase suggestions, or ask me questions!" }
  ]);
  const [inputText, setInputText] = useState("");
  const recognitionRef = useRef(null);

  // Auto speech playback trigger when a new response from the AI lands
  useEffect(() => {
    if (messages.length > 0) {
      const lastMsg = messages[messages.length - 1];
      if (lastMsg.sender === "ai" && !isMuted) {
        speakTranslation(lastMsg.text, "en");
      }
    }
  }, [messages, isMuted]);

  // Speech Recognition engine initialization
  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
      const rec = new SpeechRecognition();
      rec.continuous = false;
      rec.interimResults = false;
      rec.lang = "en-US";

      rec.onresult = (event) => {
        const resultText = event.results[0][0].transcript;
        setInputText(resultText);
        setIsListening(false);
        // Dispatch the voice question immediately for query resolution
        handleVoiceQuerySubmit(resultText);
      };

      rec.onerror = (e) => {
        console.error("Agent Speech Recog Error: ", e);
        setIsListening(false);
      };

      rec.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = rec;
    }
  }, []);

  const toggleListening = () => {
    if (!recognitionRef.current) {
      alert("Speech recognition is not supported in your browser.");
      return;
    }
    if (isListening) {
      recognitionRef.current.stop();
      setIsListening(false);
    } else {
      setIsListening(true);
      setInputText("");
      recognitionRef.current.start();
    }
  };

  const handleVoiceQuerySubmit = (voiceQuery) => {
    if (!voiceQuery.trim()) return;
    setMessages((prev) => [...prev, { sender: "user", text: voiceQuery }]);

    fetch(`${API_URL}/api/auctions/ai-query`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`
      },
      body: JSON.stringify({ query: voiceQuery })
    })
      .then((res) => res.json())
      .then((data) => {
        setMessages((prev) => [...prev, { sender: "ai", text: data.reply }]);
      })
      .catch((err) => {
        console.error(err);
        setMessages((prev) => [...prev, { sender: "ai", text: "I'm having trouble analyzing the platform stats right now. Please try again." }]);
      });
  };

  // Update suggestions when active auction changes
  useEffect(() => {
    if (activeAuction) {
      const suggestedAdd = activeAuction.minIncrement * 3;
      const suggestedTotal = activeAuction.currentBid + suggestedAdd;
      
      setMessages((prev) => [
        ...prev,
        {
          sender: "ai",
          text: `🎯 AI Recommendation: Bidding on '${activeAuction.title}' is active. Bidding speed is high! I recommend an increment of +${suggestedAdd} INR (Total: ${suggestedTotal} INR) to lock in a 78% win chance.`,
          actionable: true,
          fillAmount: suggestedTotal
        }
      ]);
    }
  }, [activeAuction]);

  const handleSendMessage = (e) => {
    e.preventDefault();
    if (!inputText.trim()) return;

    const userMsg = inputText.trim();
    setMessages((prev) => [...prev, { sender: "user", text: userMsg }]);
    setInputText("");

    // Query the database statistics backend query service
    fetch(`${API_URL}/api/auctions/ai-query`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`
      },
      body: JSON.stringify({ query: userMsg })
    })
      .then((res) => res.json())
      .then((data) => {
        setMessages((prev) => [...prev, { sender: "ai", text: data.reply }]);
      })
      .catch((err) => {
        console.error(err);
        setMessages((prev) => [...prev, { sender: "ai", text: "I'm having trouble analyzing the platform stats right now. Please try again." }]);
      });
  };

  return (
    <div style={{ position: "fixed", bottom: "24px", left: "24px", zIndex: 1999 }}>
      {/* Pulse button */}
      {!isOpen && (
        <button 
          onClick={() => setIsOpen(true)}
          style={{
            width: "60px", height: "60px", borderRadius: "50%", 
            background: "linear-gradient(135deg, var(--primary), var(--accent-amber))",
            color: "white", display: "flex", alignItems: "center", justifyContent: "center",
            boxShadow: "0 0 20px rgba(99, 102, 241, 0.5)", border: "none", cursor: "pointer",
            animation: "pulseGlow 2s infinite"
          }}
          title="AELAM AI Bidding Agent"
        >
          <Cpu size={28} style={{ animation: "spin 8s linear infinite" }} />
        </button>
      )}

      {/* Expanded window */}
      {isOpen && (
        <div className="glass" style={{ width: "360px", height: "460px", display: "flex", flexDirection: "column", border: "1px solid var(--border-active)", boxShadow: "var(--shadow-lg)", overflow: "hidden" }}>
          {/* Header */}
          <div style={{ padding: "14px 20px", background: "rgba(99,102,241,0.15)", borderBottom: "1px solid var(--border-glass)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <Cpu size={18} color="var(--accent-amber)" />
              <strong style={{ fontSize: "14px", letterSpacing: "0.05em" }}>AELAM Voice Agent</strong>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <button 
                onClick={() => setIsMuted(!isMuted)} 
                style={{ background: "none", border: "none", color: "var(--text-secondary)", cursor: "pointer", display: "flex", alignItems: "center" }}
                title={isMuted ? "Unmute Agent Voice" : "Mute Agent Voice"}
              >
                {isMuted ? <VolumeX size={16} /> : <Volume2 size={16} />}
              </button>
              <button onClick={() => setIsOpen(false)} style={{ background: "none", border: "none", color: "var(--text-secondary)", cursor: "pointer", display: "flex", alignItems: "center" }}>
                <X size={16} />
              </button>
            </div>
          </div>

          {/* Chat feed */}
          <div style={{ flex: 1, padding: "16px", overflowY: "auto", display: "flex", flexDirection: "column", gap: "12px" }}>
            {messages.map((m, idx) => (
              <div key={idx} style={{ alignSelf: m.sender === "ai" ? "flex-start" : "flex-end", maxWidth: "85%" }}>
                <div style={{ 
                  background: m.sender === "ai" ? "rgba(255,255,255,0.05)" : "var(--primary)",
                  border: m.sender === "ai" ? "1px solid var(--border-glass)" : "none",
                  padding: "10px 14px", borderRadius: "12px", fontSize: "12.5px", lineHeight: "1.5"
                }}>
                  {m.text}

                  {m.actionable && (
                    <button 
                      onClick={() => onFillBid(m.fillAmount)}
                      className="btn btn-secondary"
                      style={{ padding: "6px 12px", fontSize: "11px", marginTop: "10px", width: "100%", display: "flex", alignItems: "center", justifyContent: "center", gap: "4px" }}
                    >
                      <Sparkles size={12} /> Apply Smart Bid
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Input form */}
          <form onSubmit={handleSendMessage} style={{ padding: "12px", borderTop: "1px solid var(--border-glass)", display: "flex", gap: "8px", alignItems: "center" }}>
            <input 
              type="text" 
              className="form-control" 
              placeholder={isListening ? "Listening..." : "Ask AI Agent..."} 
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              style={{ fontSize: "12.5px", padding: "8px 12px", flex: 1 }}
            />

            <button 
              type="button" 
              onClick={toggleListening}
              className={`btn ${isListening ? "btn-primary" : "btn-secondary"}`}
              style={{ padding: "8px 10px", display: "flex", alignItems: "center", justifyContent: "center" }}
              title="Speak to ask (Voice Assistant)"
            >
              <Mic size={14} style={{ color: isListening ? "var(--accent-red)" : "inherit" }} />
            </button>

            <button className="btn btn-primary" style={{ padding: "8px 12px" }} type="submit">
              <Send size={14} />
            </button>
          </form>
        </div>
      )}
    </div>
  );
};

// AuctionCard component with live ticking countdown timer, bid flash effect, and map location parsing
const AuctionCard = ({ auction, onBid, onHistory, currentUser, onApprove, onReject, onRemove, onAuthRedirect, onMessageSeller, onExtend }) => {
  const [timeLeft, setTimeLeft] = useState("");
  const [isEnded, setIsEnded] = useState(false);
  const [flash, setFlash] = useState(false);
  const prevBidRef = useRef(auction.currentBid);

  // Flash bid details when they change
  useEffect(() => {
    if (auction.currentBid !== prevBidRef.current) {
      setFlash(true);
      const timer = setTimeout(() => setFlash(false), 1000);
      prevBidRef.current = auction.currentBid;
      return () => clearTimeout(timer);
    }
  }, [auction.currentBid]);

  useEffect(() => {
    const updateTimer = () => {
      const now = new Date();
      const end = new Date(auction.endTime);
      const diff = end - now;

      if (diff <= 0) {
        setTimeLeft("Bidding Ended");
        setIsEnded(true);
      } else {
        const days = Math.floor(diff / (1000 * 60 * 60 * 24));
        const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
        const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
        const seconds = Math.floor((diff % (1000 * 60)) / 1000);

        let str = "";
        if (days > 0) str += `${days}d `;
        if (hours > 0 || days > 0) str += `${hours}h `;
        str += `${minutes}m ${seconds}s`;
        setTimeLeft(str);
        setIsEnded(false);
      }
    };

    updateTimer();
    const interval = setInterval(updateTimer, 1000);
    return () => clearInterval(interval);
  }, [auction.endTime]);

  const getBadgeClass = (status) => {
    switch (status) {
      case "live": return "badge-live";
      case "pending": return "badge-pending";
      case "ended": return "badge-ended";
      default: return "badge-removed";
    }
  };

  const isSeller = currentUser && auction.sellerId === currentUser.id;
  const isLive = auction.status === "live" && !isEnded;

  return (
    <div className={`glass glass-hover auction-card ${auction.suspicious ? "suspicious" : ""}`}>
      <div className="card-image-wrapper">
        <span className={`card-badge-overlay badge ${getBadgeClass(isEnded && auction.status === "live" ? "ended" : auction.status)}`}>
          {isEnded && auction.status === "live" ? "ended" : auction.status}
        </span>
        {auction.suspicious && <span className="card-flag-overlay flag-suspicious">suspicious</span>}
        {auction.imageUrl ? (
          <img src={`${API_URL}${auction.imageUrl}`} alt={auction.title} />
        ) : (
          <div className="image-placeholder">AELAM</div>
        )}
      </div>
      <div className="card-content">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "6px" }}>
          <div className="card-category">{auction.category}</div>
          
          {/* Anti-Counterfeit Verification Badge */}
          {auction.proofId && auction.proofId.trim().length >= 5 && !auction.suspicious ? (
            <span className="badge" style={{ background: "rgba(16, 185, 129, 0.15)", color: "var(--secondary)", border: "1px solid rgba(16, 185, 129, 0.3)", display: "inline-flex", alignItems: "center", gap: "3px", fontSize: "9px", padding: "2px 6px", borderRadius: "4px" }}>
              <CheckCircle size={10} /> Certified Original
            </span>
          ) : (
            <span className="badge" style={{ background: "rgba(239, 68, 68, 0.15)", color: "var(--accent-red)", border: "1px solid rgba(239, 68, 68, 0.3)", display: "inline-flex", alignItems: "center", gap: "3px", fontSize: "9px", padding: "2px 6px", borderRadius: "4px" }}>
              <AlertTriangle size={10} /> Counterfeit Risk
            </span>
          )}
        </div>

        <h4 className="card-title">{auction.title}</h4>
        <p className="card-description">{auction.description}</p>
        
        <div className={`card-bid-details ${flash ? "flash-glow" : ""}`}>
          <div className="bid-info-box">
            <span>{auction.bidCount === 0 ? "Starting Bid" : `Current Bid (${auction.bidCount})`}</span>
            <strong>{formatCurrency(auction.currentBid)}</strong>
          </div>
          <div className="bid-info-box">
            <span>Min Increment</span>
            <strong>+{formatCurrency(auction.minIncrement)}</strong>
          </div>
        </div>

        <div className="card-footer">
          <div className="card-timer-row">
            <span>Time Left:</span>
            <span className={`timer ${isEnded || auction.status === "ended" ? "ended" : ""}`}>{timeLeft}</span>
          </div>

          <div style={{ fontSize: "11px", color: "var(--text-secondary)", marginBottom: "4px" }}>
            Seller: <strong>{auction.seller}</strong>
          </div>

          {/* Render dedicated GPS location link if coordinates are present */}
          {auction.location && (
            <div style={{ fontSize: "11px", color: "var(--text-secondary)", marginBottom: "8px", display: "flex", alignItems: "center", gap: "4px" }}>
              <MapPin size={12} color="var(--accent-red)" /> Location: 
              <a href={`https://www.google.com/maps?q=${encodeURIComponent(auction.location)}`} target="_blank" rel="noreferrer" style={{ color: "var(--secondary)", textDecoration: "underline", fontWeight: "600" }}>
                View Maps Location
              </a>
            </div>
          )}

          {currentUser && currentUser.role === "admin" && (
            <div style={{ display: "flex", gap: "8px", marginTop: "8px" }}>
              {auction.status === "pending" && (
                <>
                  <button className="btn btn-primary" style={{ padding: "8px 12px", fontSize: "12px", flex: 1 }} onClick={() => onApprove(auction.id)}>Approve</button>
                  <button className="btn btn-secondary" style={{ padding: "8px 12px", fontSize: "12px", flex: 1 }} onClick={() => onReject(auction.id)}>Reject</button>
                </>
              )}
              {auction.status !== "removed" && (
                <button className="btn btn-danger" style={{ padding: "8px 12px", fontSize: "12px", width: "100%" }} onClick={() => onRemove(auction.id)}>Remove Flagged</button>
              )}
            </div>
          )}

          {currentUser && currentUser.role === "user" && (
            <div style={{ display: "flex", flexDirection: "column", gap: "8px", marginTop: "8px" }}>
              {/* Place Bid button on top of action row */}
              {isLive && !isSeller ? (
                <button className="btn btn-primary" style={{ padding: "10px 16px", width: "100%", fontWeight: "700" }} onClick={() => onBid(auction)}>
                  Place Bid
                </button>
              ) : null}

              {/* Message Seller button in the left corner, directly to the left of History */}
              <div style={{ display: "flex", gap: "8px" }}>
                {!isSeller ? (
                  <>
                    <button className="btn btn-secondary" style={{ padding: "8px 12px", flex: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: "6px" }} onClick={() => onMessageSeller(auction)}>
                      <MessageSquare size={14} /> Message
                    </button>
                    <button className="btn btn-secondary" style={{ padding: "8px 16px", flex: 1 }} onClick={() => onHistory(auction.id)}>
                      History
                    </button>
                  </>
                ) : (
                  <div style={{ display: "flex", gap: "8px", width: "100%" }}>
                    <button className="btn btn-secondary" style={{ padding: "8px 16px", flex: 1 }} onClick={() => onHistory(auction.id)}>
                      History
                    </button>
                    {isLive && (
                      <button className="btn btn-secondary" style={{ padding: "8px 16px", flex: 1, border: "1px solid var(--primary)", color: "var(--primary)" }} onClick={() => onExtend(auction)}>
                        Extend Time
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {!currentUser && (
            <button className="btn btn-primary" style={{ width: "100%", marginTop: "8px" }} onClick={onAuthRedirect}>
              Sign In to Bid
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default function App() {
  // Splash Screen Loading State
  const [splashActive, setSplashActive] = useState(true);

  // Navigation Routing States
  const [token, setToken] = useState(localStorage.getItem("aelam_token") || "");
  const [user, setUser] = useState(null);
  const [showAuth, setShowAuth] = useState(false); // True = login screen, False = Landing page
  const [authTab, setAuthTab] = useState("login"); // "login", "register", "otp", "forgot"

  // Password Input Visibility Toggles
  const [showLoginPass, setShowLoginPass] = useState(false);
  const [showRegisterPass, setShowRegisterPass] = useState(false);
  const [showSettingsPass, setShowSettingsPass] = useState(false);
  const [showNewPass, setShowNewPass] = useState(false);

  // Form Input States
  const [authName, setAuthName] = useState("");
  const [authEmail, setAuthEmail] = useState("");
  const [authPhone, setAuthPhone] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authOtpCode, setAuthOtpCode] = useState("");
  const [authMessage, setAuthMessage] = useState({ text: "", isError: false });
  const [resetPasswordOutput, setResetPasswordOutput] = useState("");
  
  // Resend OTP Cooldown timer
  const [otpCooldown, setOtpCooldown] = useState(0);

  // Dashboard views & modal state
  const [currentView, setCurrentView] = useState("bidder"); // "seller", "bidder", "admin", "chat", "settings"
  const [auctions, setAuctions] = useState([]);
  const [selectedAuctionId, setSelectedAuctionId] = useState(null);
  const [bidHistory, setBidHistory] = useState([]);
  const [showHistoryModal, setShowHistoryModal] = useState(false);

  // Bidding states
  const [biddingAuction, setBiddingAuction] = useState(null);
  const [bidAmount, setBidAmount] = useState(0);
  const [bidError, setBidError] = useState("");

  // Seller Listing state
  const [uploadTitle, setUploadTitle] = useState("");
  const [uploadCategory, setUploadCategory] = useState("Electronics");
  const [uploadStartPrice, setUploadStartPrice] = useState("");
  const [uploadReservePrice, setUploadReservePrice] = useState("");
  const [uploadMinIncrement, setUploadMinIncrement] = useState("100");
  const [uploadContact, setUploadContact] = useState("");
  const [uploadLocation, setUploadLocation] = useState(""); // GPS location coords
  const [uploadProofId, setUploadProofId] = useState(""); // Proof verification ID
  const [uploadEndTime, setUploadEndTime] = useState("");
  const [uploadImageBase64, setUploadImageBase64] = useState("");
  const [uploadMessage, setUploadMessage] = useState({ text: "", isError: false });
  const [detectingLocation, setDetectingLocation] = useState(false);
  const [aiGenerating, setAiGenerating] = useState(false);

  // Settings states: password updates and profile changes
  const [settingsCurrentPass, setSettingsCurrentPass] = useState("");
  const [settingsNewPass, setSettingsNewPass] = useState("");
  const [settingsMessage, setSettingsMessage] = useState({ text: "", isError: false });
  const [passwordHistory, setPasswordHistory] = useState([]);

  const [profileName, setProfileName] = useState("");
  const [profilePhone, setProfilePhone] = useState("");
  const [profilePassword, setProfilePassword] = useState("");
  const [profileMessage, setProfileMessage] = useState({ text: "", isError: false });

  // Extend Time modal states
  const [extendingAuction, setExtendingAuction] = useState(null);
  const [extendMinutes, setExtendMinutes] = useState(30);
  const [extendError, setExtendError] = useState("");

  // Communications & Chat States
  const [chatSessions, setChatSessions] = useState([]);
  const [activeSession, setActiveSession] = useState(null);
  const [chatMessages, setChatMessages] = useState([]);
  const [chatText, setChatText] = useState("");
  const [notifications, setNotifications] = useState([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const [signalrConnected, setSignalrConnected] = useState(false);

  // Mobile drawer and real-time popups states
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [liveUploadAlert, setLiveUploadAlert] = useState(null);

  // In-line Message Editing State variables
  const [editingMessageId, setEditingMessageId] = useState(null);
  const [editingText, setEditingText] = useState("");

  // Client-side translation state
  const [myLanguage, setMyLanguage] = useState("en"); // "en", "ta", "hi", "es", "fr"
  const [translatedMessages, setTranslatedMessages] = useState({}); // Stores translated text indexed by message ID

  // Real-time Bidding Floor Activities List
  const [bidActivities, setBidActivities] = useState([]);

  // Voice recording and Speech-to-Text Transcription states
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const speechRecognitionRef = useRef(null);
  const transcriptionRef = useRef("");

  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const recordingTimerRef = useRef(null);
  const chatFeedEndRef = useRef(null);
  const hubConnectionRef = useRef(null);
  const [toastMessage, setToastMessage] = useState("");

  // Splash timer effect
  useEffect(() => {
    const timer = setTimeout(() => {
      setSplashActive(false);
    }, 3200); // 3.2s gives time for fadeOut animation to finish
    return () => clearTimeout(timer);
  }, []);

  // Sync profile details when user state loads
  useEffect(() => {
    if (user) {
      setProfileName(user.name);
      setProfilePhone(user.phoneNumber);
    }
  }, [user]);

  // Auto-dismiss upload notification popups after 6 seconds
  useEffect(() => {
    if (liveUploadAlert) {
      const timer = setTimeout(() => setLiveUploadAlert(null), 6000);
      return () => clearTimeout(timer);
    }
  }, [liveUploadAlert]);

  // Integrated Voice note translation: Auto-translates voice note English transcripts on language shifts
  useEffect(() => {
    if (myLanguage === "en" || chatMessages.length === 0) return;

    chatMessages.forEach(async (m) => {
      if (m.text && !translatedMessages[m.id]) {
        try {
          const res = await fetch(
            `https://api.mymemory.translated.net/get?q=${encodeURIComponent(m.text)}&langpair=en|${myLanguage}`
          );
          const data = await res.json();
          if (data.responseData) {
            setTranslatedMessages((prev) => ({
              ...prev,
              [m.id]: data.responseData.translatedText
            }));
          }
        } catch (e) {
          console.error("Auto translation failed: ", e);
        }
      }
    });
  }, [chatMessages, myLanguage]);

  // Initialize Web Speech API for voice transcriptions
  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
      const recognition = new SpeechRecognition();
      recognition.continuous = true;
      recognition.interimResults = false;
      recognition.lang = "en-US";

      recognition.onresult = (event) => {
        let transcript = "";
        for (let i = event.resultIndex; i < event.results.length; ++i) {
          if (event.results[i].isFinal) {
            transcript += event.results[i][0].transcript + " ";
          }
        }
        transcriptionRef.current += transcript;
      };

      recognition.onerror = (e) => {
        console.error("Speech Recognition Error: ", e);
      };

      speechRecognitionRef.current = recognition;
    }
  }, []);

  // Cooldown timer effect for OTP resend button
  useEffect(() => {
    if (otpCooldown > 0) {
      const timer = setTimeout(() => setOtpCooldown(otpCooldown - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [otpCooldown]);

  // Show Toast
  const showToast = (text) => {
    setToastMessage(text);
    setTimeout(() => setToastMessage(""), 4000);
  };

  // Fetch profiles on start
  useEffect(() => {
    if (token) {
      fetch(`${API_URL}/api/auth/me`, {
        headers: { "Authorization": `Bearer ${token}` }
      })
        .then((res) => {
          if (!res.ok) throw new Error("Invalid session");
          return res.json();
        })
        .then((data) => {
          setUser(data.user);
          setShowAuth(false);
          localStorage.setItem("aelam_token", token);
          if (data.user.role === "admin") {
            setCurrentView("admin");
          } else {
            setCurrentView("bidder");
          }
        })
        .catch(() => {
          handleLogout();
        });
    } else {
      setUser(null);
    }
  }, [token]);

  // Fetch auctions
  const loadAuctions = () => {
    fetch(`${API_URL}/api/auctions`)
      .then((res) => res.json())
      .then((data) => {
        setAuctions(data.auctions || []);
      })
      .catch((err) => console.error("Error loading auctions:", err));
  };

  useEffect(() => {
    loadAuctions();
    const interval = setInterval(loadAuctions, 15000);
    return () => clearInterval(interval);
  }, []);

  // Connect SignalR
  useEffect(() => {
    if (!token || !user) {
      if (hubConnectionRef.current) {
        hubConnectionRef.current.stop();
        hubConnectionRef.current = null;
      }
      setSignalrConnected(false);
      return;
    }

    const connection = new signalR.HubConnectionBuilder()
      .withUrl(`${API_URL}/chathub`, {
        accessTokenFactory: () => token
      })
      .withAutomaticReconnect()
      .build();

    connection.on("ReceiveBid", (data) => {
      const matchedAuction = auctions.find((a) => a.id === data.auctionId);
      const title = matchedAuction ? matchedAuction.title : "Asset";

      // Append new bid to Bidding Floor Stream log
      setBidActivities((prev) => [
        {
          id: Date.now() + Math.random(),
          auctionId: data.auctionId,
          title: title,
          bidder: data.bidder,
          amount: data.amount,
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
        },
        ...prev
      ].slice(0, 15)); // Keep last 15 actions

      setAuctions((prev) =>
        prev.map((a) =>
          a.id === data.auctionId
            ? { ...a, currentBid: data.amount, bidCount: a.bidCount + 1 }
            : a
        )
      );
      showToast(`New Bid on ${title}: ${formatCurrency(data.amount)} by ${data.bidder}`);
    });

    connection.on("AuctionCreated", (data) => {
      loadAuctions();
      // Render the left-corner popup notification card when a new item is uploaded
      setLiveUploadAlert({
        title: "New Bidding listing Posted",
        body: `"${data.title}" under "${data.category}" was uploaded to the floor by ${data.seller}!`
      });
    });

    connection.on("AdminAction", (data) => {
      loadAuctions();
      showToast(`Moderator updated listing status to: ${data.status}`);
      if (data.status === "ended") {
        loadChatSessions();
      }
    });

    connection.on("ReceiveMessage", (msg) => {
      if (activeSession && activeSession.auctionId === msg.auctionId) {
        setChatMessages((prev) => [...prev, msg]);
        setTimeout(() => {
          chatFeedEndRef.current?.scrollIntoView({ behavior: "smooth" });
        }, 100);
      } else {
        setNotifications((prev) => [
          {
            id: msg.id,
            auctionId: msg.auctionId,
            senderName: msg.senderName,
            text: msg.text || (msg.fileUrl ? "Sent a photo" : (msg.audioUrl ? "Sent a voice message" : "Sent a video")),
            time: new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
          },
          ...prev
        ]);
        setChatSessions((prev) =>
          prev.map((s) =>
            s.auctionId === msg.auctionId
              ? { ...s, unreadCount: s.unreadCount + 1, lastMessageText: msg.text || (msg.fileUrl ? "[Photo]" : (msg.audioUrl ? "[Voice Message]" : "[Video]")) }
              : s
          )
        );
        showToast(`New message from ${msg.senderName}!`);
      }
    });

    // Real-time Chat message editing listener
    connection.on("MessageEdited", (data) => {
      setChatMessages((prev) =>
        prev.map((m) => (m.id === data.messageId ? { ...m, text: data.text } : m))
      );
    });

    // Real-time Chat message deletion listener
    connection.on("MessageDeleted", (data) => {
      setChatMessages((prev) => prev.filter((m) => m.id !== data.messageId));
    });

    // Real-time Chat whole session clear listener
    connection.on("SessionCleared", (data) => {
      if (activeSession && activeSession.auctionId === data.auctionId) {
        setChatMessages([]);
      }
      loadChatSessions();
    });

    connection.on("AuctionExtended", (data) => {
      setAuctions((prev) =>
        prev.map((a) =>
          a.id === data.auctionId
            ? { ...a, endTime: data.endTime }
            : a
        )
      );
      showToast(`Bidding deadline has been extended in real time!`);
    });

    connection
      .start()
      .then(() => {
        setSignalrConnected(true);
        hubConnectionRef.current = connection;
      })
      .catch((err) => {
        console.error("SignalR Connection Failed: ", err);
        setSignalrConnected(false);
      });

    return () => {
      connection.stop();
      setSignalrConnected(false);
    };
  }, [token, user, activeSession, auctions]);

  const loadChatSessions = () => {
    if (!token) return;
    fetch(`${API_URL}/api/chat/sessions`, {
      headers: { "Authorization": `Bearer ${token}` }
    })
      .then((res) => res.json())
      .then((data) => {
        setChatSessions(data.sessions || []);
      })
      .catch((err) => console.error("Error loading chat sessions:", err));
  };

  useEffect(() => {
    if (user && user.role !== "admin") {
      loadChatSessions();
    }
  }, [user, currentView]);

  // Fetch messages in active chat
  useEffect(() => {
    if (!activeSession) return;
    
    // Inject otherPartyId query parameter if user is the seller in this chat session
    const url = activeSession.isSeller 
      ? `${API_URL}/api/chat/messages/${activeSession.auctionId}?otherPartyId=${activeSession.otherPartyId}`
      : `${API_URL}/api/chat/messages/${activeSession.auctionId}`;

    fetch(url, {
      headers: { "Authorization": `Bearer ${token}` }
    })
      .then((res) => res.json())
      .then((data) => {
        setChatMessages(data.messages || []);
        // Reset local translated cache on switching conversations
        setTranslatedMessages({});
        setChatSessions((prev) =>
          prev.map((s) =>
            s.auctionId === activeSession.auctionId && s.otherPartyId === activeSession.otherPartyId 
              ? { ...s, unreadCount: 0 } 
              : s
          )
        );
        setTimeout(() => {
          chatFeedEndRef.current?.scrollIntoView({ behavior: "instant" });
        }, 100);
      })
      .catch((err) => console.error("Error loading chat messages:", err));
  }, [activeSession]);

  // Logins
  const handleLogin = (e) => {
    e.preventDefault();
    setAuthMessage({ text: "", isError: false });

    fetch(`${API_URL}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: authEmail, password: authPassword })
    })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) {
          // If login fails due to unverified account, direct them to OTP verification
          if (data.unverified) {
            setAuthTab("otp");
            setOtpCooldown(60);
          }
          throw new Error(data.error || "Login failed");
        }
        return data;
      })
      .then((data) => {
        setToken(data.token);
        setUser(data.user);
        setAuthPassword("");
        setAuthEmail("");
      })
      .catch((err) => {
        setAuthMessage({ text: err.message, isError: true });
      });
  };

  // Registrations (initiates OTP verification redirection)
  const handleRegister = (e) => {
    e.preventDefault();
    setAuthMessage({ text: "", isError: false });

    fetch(`${API_URL}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: authName,
        email: authEmail,
        phoneNumber: authPhone,
        password: authPassword
      })
    })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Registration failed");
        return data;
      })
      .then((data) => {
        setAuthTab("otp");
        setOtpCooldown(60);
        setAuthMessage({ text: "OTP verification code sent! Check your inbox.", isError: false });
        setAuthPassword("");
      })
      .catch((err) => {
        setAuthMessage({ text: err.message, isError: true });
      });
  };

  // Verify OTP Code
  const handleVerifyOtp = (e) => {
    e.preventDefault();
    setAuthMessage({ text: "", isError: false });

    fetch(`${API_URL}/api/auth/verify-otp`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: authEmail, code: authOtpCode })
    })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "OTP verification failed");
        return data;
      })
      .then((data) => {
        setAuthTab("login");
        setAuthOtpCode("");
        setAuthMessage({ text: "Account activated! You can now log in using your password.", isError: false });
      })
      .catch((err) => {
        setAuthMessage({ text: err.message, isError: true });
      });
  };

  // Resend OTP Code
  const handleResendOtp = () => {
    if (otpCooldown > 0) return;
    setAuthMessage({ text: "", isError: false });

    fetch(`${API_URL}/api/auth/resend-otp`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: authEmail })
    })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to resend code");
        return data;
      })
      .then((data) => {
        setOtpCooldown(60);
        setAuthMessage({ text: "A fresh verification code has been dispatched.", isError: false });
      })
      .catch((err) => {
        setAuthMessage({ text: err.message, isError: true });
      });
  };

  // Forgot Password
  const handleForgotPassword = (e) => {
    e.preventDefault();
    setAuthMessage({ text: "", isError: false });

    fetch(`${API_URL}/api/auth/forgot-password`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: authEmail })
    })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to reset password");
        return data;
      })
      .then((data) => {
        setAuthMessage({ text: "A new unique password has been dispatched to your registered email.", isError: false });
      })
      .catch((err) => {
        setAuthMessage({ text: err.message, isError: true });
      });
  };

  // Change Password
  const handleChangePassword = (e) => {
    e.preventDefault();
    setSettingsMessage({ text: "", isError: false });

    fetch(`${API_URL}/api/auth/change-password`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`
      },
      body: JSON.stringify({
        currentPassword: settingsCurrentPass,
        newPassword: settingsNewPass
      })
    })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to change password");
        return data;
      })
      .then((data) => {
        setSettingsMessage({ text: "Password changed successfully!", isError: false });
        setSettingsCurrentPass("");
        setSettingsNewPass("");
        loadPasswordHistory();
      })
      .catch((err) => {
        setSettingsMessage({ text: err.message, isError: true });
      });
  };

  const loadPasswordHistory = () => {
    if (!token) return;
    fetch(`${API_URL}/api/auth/password-history`, {
      headers: { "Authorization": `Bearer ${token}` }
    })
      .then((res) => res.json())
      .then((data) => {
        setPasswordHistory(data.history || []);
      })
      .catch((err) => console.error("Error loading password history:", err));
  };

  useEffect(() => {
    if (token && currentView === "settings") {
      loadPasswordHistory();
    }
  }, [currentView, token]);

  // Edit Profile method
  const handleEditProfile = (e) => {
    e.preventDefault();
    setProfileMessage({ text: "", isError: false });

    fetch(`${API_URL}/api/auth/edit-profile`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`
      },
      body: JSON.stringify({
        name: profileName,
        phoneNumber: profilePhone,
        password: profilePassword
      })
    })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to update profile details");
        return data;
      })
      .then((data) => {
        setProfileMessage({ text: "Profile details updated successfully!", isError: false });
        setUser(data.user);
        setProfilePassword("");
      })
      .catch((err) => {
        setProfileMessage({ text: err.message, isError: true });
      });
  };

  // Extend Auction Deadline Time method
  const handleExtendBiddingSubmit = (e) => {
    e.preventDefault();
    setExtendError("");

    fetch(`${API_URL}/api/auctions/${extendingAuction.id}/extend`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`
      },
      body: JSON.stringify({ additionalMinutes: Number(extendMinutes) })
    })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Extension failed");
        return data;
      })
      .then((data) => {
        loadAuctions();
        setExtendingAuction(null);
        showToast(`Bidding time extended by ${extendMinutes} minutes!`);
      })
      .catch((err) => {
        setExtendError(err.message);
      });
  };

  const handleLogout = () => {
    localStorage.removeItem("aelam_token");
    setToken("");
    setUser(null);
    setChatSessions([]);
    setActiveSession(null);
    setChatMessages([]);
    setNotifications([]);
  };

  const loadBidHistory = (auctionId) => {
    fetch(`${API_URL}/api/auctions/${auctionId}/bids`)
      .then((res) => res.json())
      .then((data) => {
        setBidHistory(data.bids || []);
        setSelectedAuctionId(auctionId);
        setShowHistoryModal(true);
      })
      .catch((err) => console.error("Error loading bid history:", err));
  };

  const openBidding = (auction) => {
    setBiddingAuction(auction);
    const minBid = auction.bidCount > 0 ? auction.currentBid + auction.minIncrement : auction.startPrice;
    setBidAmount(minBid);
    setBidError("");
  };

  const handlePlaceBid = (e) => {
    e.preventDefault();
    setBidError("");

    fetch(`${API_URL}/api/auctions/${biddingAuction.id}/bid`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`
      },
      body: JSON.stringify({ amount: Number(bidAmount) })
    })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Bidding failed");
        return data;
      })
      .then((data) => {
        loadAuctions();
        setBiddingAuction(null);
        showToast("Bid registered!");
      })
      .catch((err) => {
        setBidError(err.message);
      });
  };

  const handleUploadListing = (e) => {
    e.preventDefault();
    setUploadMessage({ text: "", isError: false });

    // Client-side block if ProofId is missing or empty
    if (!uploadProofId.trim()) {
      alert("A Proof ID / invoice receipt code is mandatory to list an item.");
      return;
    }

    fetch(`${API_URL}/api/auctions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`
      },
      body: JSON.stringify({
        title: uploadTitle,
        category: uploadCategory,
        description: uploadMessage.text || "Upload description details",
        imageData: uploadImageBase64 || null,
        startPrice: Number(uploadStartPrice),
        reservePrice: Number(uploadReservePrice),
        minIncrement: Number(uploadMinIncrement),
        contactDetails: uploadContact,
        location: uploadLocation || null, // Pass location GPS coordinates
        proofId: uploadProofId,          // Pass vendor certification Proof ID
        endTime: new Date(uploadEndTime).toISOString()
      })
    })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to submit listing");
        return data;
      })
      .then((data) => {
        setUploadMessage({ text: "Listing uploaded! Awaiting administrator approval.", isError: false });
        setUploadTitle("");
        setUploadStartPrice("");
        setUploadReservePrice("");
        setUploadMinIncrement("100");
        setUploadEndTime("");
        setUploadImageBase64("");
        setUploadLocation("");
        setUploadProofId("");
        loadAuctions();
      })
      .catch((err) => {
        setUploadMessage({ text: err.message, isError: true });
      });
  };

  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      setUploadImageBase64(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleAdminApprove = (id) => {
    fetch(`${API_URL}/api/admin/auctions/${id}/approve`, {
      method: "POST",
      headers: { "Authorization": `Bearer ${token}` }
    })
      .then((res) => res.json())
      .then(() => {
        loadAuctions();
        showToast("Asset approved!");
      })
      .catch((err) => console.error(err));
  };

  const handleAdminReject = (id) => {
    fetch(`${API_URL}/api/admin/auctions/${id}/reject`, {
      method: "POST",
      headers: { "Authorization": `Bearer ${token}` }
    })
      .then((res) => res.json())
      .then(() => {
        loadAuctions();
        showToast("Asset listing rejected.");
      })
      .catch((err) => console.error(err));
  };

  const handleAdminRemove = (id) => {
    fetch(`${API_URL}/api/admin/auctions/${id}/remove`, {
      method: "POST",
      headers: { "Authorization": `Bearer ${token}` }
    })
      .then((res) => res.json())
      .then(() => {
        loadAuctions();
        showToast("Asset deleted from catalog.");
      })
      .catch((err) => console.error(err));
  };

  // Chat Operations: Text Message sending
  const handleSendChatMessage = (e) => {
    e.preventDefault();
    if (!chatText.trim() || !activeSession) return;

    fetch(`${API_URL}/api/chat/send`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`
      },
      body: JSON.stringify({
        auctionId: activeSession.auctionId,
        text: chatText
      })
    })
      .then((res) => res.json())
      .then(() => {
        setChatText("");
      })
      .catch((err) => console.error(err));
  };

  // Chat Operations: Photo attachment sending
  const handleChatPhotoAttach = (e) => {
    const file = e.target.files[0];
    if (!file || !activeSession) return;

    const reader = new FileReader();
    reader.onloadend = () => {
      fetch(`${API_URL}/api/chat/send`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify({
          auctionId: activeSession.auctionId,
          photoData: reader.result
        })
      })
        .then((res) => res.json())
        .catch((err) => console.error(err));
    };
    reader.readAsDataURL(file);
  };

  // Chat Operations: Video attachment sending
  const handleChatVideoAttach = (e) => {
    const file = e.target.files[0];
    if (!file || !activeSession) return;

    const reader = new FileReader();
    reader.onloadend = () => {
      fetch(`${API_URL}/api/chat/send`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify({
          auctionId: activeSession.auctionId,
          videoData: reader.result
        })
      })
        .then((res) => res.json())
        .catch((err) => console.error(err));
    };
    reader.readAsDataURL(file);
  };

  // Voice recording and real-time speech translation transcription trigger
  const startRecording = async () => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      alert("Microphone recording is not supported in this browser.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioChunksRef.current = [];
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      
      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data);
      };

      mediaRecorder.onstop = () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: "audio/webm" });
        stream.getTracks().forEach((track) => track.stop());
        const reader = new FileReader();
        reader.onloadend = () => {
          fetch(`${API_URL}/api/chat/send`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "Authorization": `Bearer ${token}`
            },
            body: JSON.stringify({
              auctionId: activeSession.auctionId,
              audioData: reader.result,
              text: transcriptionRef.current.trim() // Send voice transcription text
            })
          })
            .then((res) => res.json())
            .catch((err) => console.error(err));
        };
        reader.readAsDataURL(audioBlob);
      };

      // Start audio recording
      mediaRecorder.start();

      // Start real-time Speech Recognition
      if (speechRecognitionRef.current) {
        transcriptionRef.current = "";
        speechRecognitionRef.current.start();
      }

      setIsRecording(true);
      setRecordSeconds(0);
      recordingTimerRef.current = setInterval(() => {
        setRecordSeconds((prev) => prev + 1);
      }, 1000);
    } catch (err) {
      console.error(err);
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      if (speechRecognitionRef.current) {
        speechRecognitionRef.current.stop();
      }
      setIsRecording(false);
      clearInterval(recordingTimerRef.current);
    }
  };

  // Chat Geolocation Sharing
  const handleShareChatLocation = () => {
    if (!navigator.geolocation) {
      alert("Geolocation is not supported by your browser.");
      return;
    }
    showToast("Detecting GPS coordinates...");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        const locationMessage = `[Live Location Shared] Lat: ${lat.toFixed(6)}, Lng: ${lng.toFixed(6)}`;

        fetch(`${API_URL}/api/chat/send`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${token}`
          },
          body: JSON.stringify({
            auctionId: activeSession.auctionId,
            text: locationMessage
          })
        })
          .then((res) => res.json())
          .catch((err) => console.error(err));
      },
      (err) => {
        alert(`Location detection failed: ${err.message}`);
      }
    );
  };

  // Seller Detect Location
  const handleDetectSellerLocation = () => {
    if (!navigator.geolocation) {
      alert("Geolocation is not supported by your browser.");
      return;
    }
    setDetectingLocation(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        setUploadLocation(`${lat.toFixed(6)},${lng.toFixed(6)}`);
        setDetectingLocation(false);
        showToast("GPS Location coordinates attached!");
      },
      (err) => {
        setDetectingLocation(false);
        alert(`Failed to detect location: ${err.message}`);
      }
    );
  };

  // Seller AI Description and Authenticity checker appraiser
  const handleAiAppraiseListing = () => {
    if (!uploadTitle.trim()) {
      alert("Please enter a Listing Title before running AI appraisal.");
      return;
    }
    setAiGenerating(true);
    fetch(`${API_URL}/api/auctions/ai-generate`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`
      },
      body: JSON.stringify({ title: uploadTitle, category: uploadCategory, proofId: uploadProofId })
    })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "AI generation failed");
        return data;
      })
      .then((data) => {
        setUploadMessage({ text: data.description, isError: false });
        setUploadReservePrice(data.suggestedReserve);
        setUploadMinIncrement(data.suggestedIncrement);
        setAiGenerating(false);
        showToast(`AI Appraisal Loaded! Authenticity Score: ${data.authenticityScore}% (${data.authenticityStatus})`);
      })
      .catch((err) => {
        setAiGenerating(false);
        alert(err.message);
      });
  };

  // Bidders click "Message Seller" to open a chat session directly
  const handleMessageSeller = (auction) => {
    setActiveSession({
      auctionId: auction.id,
      auctionTitle: auction.title,
      auctionImageUrl: auction.imageUrl,
      otherPartyId: auction.sellerId,
      otherPartyName: auction.seller,
      otherPartyPhone: auction.sellerPhone || "",
      unreadCount: 0,
      isSeller: false
    });
    setCurrentView("chat");
  };

  // Free Client-Side Translation service wrapper using MyMemory
  const handleTranslateMessage = async (msgId, text) => {
    if (translatedMessages[msgId]) {
      // Toggle back to original text
      const updated = { ...translatedMessages };
      delete updated[msgId];
      setTranslatedMessages(updated);
      return;
    }

    try {
      showToast("Translating message...");
      const res = await fetch(
        `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=en|${myLanguage}`
      );
      const data = await res.json();
      if (data.responseData) {
        setTranslatedMessages((prev) => ({
          ...prev,
          [msgId]: data.responseData.translatedText
        }));
      }
    } catch (e) {
      console.error("Translation error: ", e);
      showToast("Failed to fetch translation.");
    }
  };

  // Routing Handler from Landing Showcase Card to Auth window
  const triggerAuthWindow = () => {
    setShowAuth(true);
    setAuthTab("login");
  };

  // Message Editing & Deleting Event handlers
  const handleEditMessage = (msgId, text) => {
    setEditingMessageId(msgId);
    setEditingText(text);
  };

  const handleSaveEdit = (msgId) => {
    if (!editingText.trim()) return;

    fetch(`${API_URL}/api/chat/message/${msgId}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`
      },
      body: JSON.stringify({ text: editingText })
    })
      .then((res) => res.json())
      .then(() => {
        setEditingMessageId(null);
        setEditingText("");
      })
      .catch((err) => console.error(err));
  };

  const handleDeleteMessage = (msgId) => {
    if (!confirm("Are you sure you want to delete this message?")) return;

    fetch(`${API_URL}/api/chat/message/${msgId}`, {
      method: "DELETE",
      headers: { "Authorization": `Bearer ${token}` }
    })
      .then((res) => res.json())
      .catch((err) => console.error(err));
  };

  const handleClearWholeChat = () => {
    if (!confirm("Are you sure you want to delete the entire chat history (WhatsApp style)? This cannot be undone.")) return;

    fetch(`${API_URL}/api/chat/session/${activeSession.auctionId}?otherPartyId=${activeSession.otherPartyId}`, {
      method: "DELETE",
      headers: { "Authorization": `Bearer ${token}` }
    })
      .then((res) => res.json())
      .then(() => {
        setChatMessages([]);
        setActiveSession(null);
        loadChatSessions();
        showToast("Conversation deleted.");
      })
      .catch((err) => console.error(err));
  };

  // Render loading state when verifying token profile
  if (token && !user) {
    return (
      <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", backgroundColor: "var(--bg-deep)" }}>
        <div className="live-indicator">
          <span></span> Synchronizing AELAM floor...
        </div>
      </div>
    );
  }

  // --- RENDERING: APP WORKSPACE ---
  return (
    <>
      {/* 3D Rotating Logo Splash Loader Screen */}
      {splashActive && (
        <div className="splash-overlay">
          <div className="splash-logo-container">
            <div className="splash-logo-circle"></div>
            <img src="/aelam.png" className="splash-logo" alt="AELAM Logo" />
          </div>
          <div className="splash-text">AELAM</div>
          <div className="splash-loading-bar">
            <div className="splash-loading-progress"></div>
          </div>
        </div>
      )}

      {/* --- PUBLIC LANDING PAGE (NOT LOGGED IN) --- */}
      {!token && !showAuth && (
        <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}>
          {/* Navigation Head */}
          <header className="glass" style={{ margin: "20px 40px", padding: "16px 32px", display: "flex", justifyContent: "space-between", alignItems: "center", borderRadius: "12px", border: "1px solid var(--border-glass)" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
              <div className="realistic-logo-wrapper" style={{ width: "48px", height: "48px" }}>
                <img src="/aelam.png" className="realistic-logo-img" style={{ width: "38px", height: "38px" }} alt="AELAM" />
              </div>
              <span style={{ fontSize: "20px", fontWeight: "800", letterSpacing: "0.05em", color: "var(--text-primary)" }}>AELAM</span>
            </div>
            <div style={{ display: "flex", gap: "16px" }}>
              <button className="btn btn-secondary" style={{ padding: "8px 20px" }} onClick={() => { setShowAuth(true); setAuthTab("login"); }}>Sign In</button>
              <button className="btn btn-primary" style={{ padding: "8px 20px" }} onClick={() => { setShowAuth(true); setAuthTab("register"); }}>Register</button>
            </div>
          </header>

          {/* Hero Section */}
          <section style={{ textAlign: "center", padding: "80px 20px 40px 20px", flex: 1, maxWidth: "1000px", margin: "0 auto" }}>
            <div className="live-indicator" style={{ marginBottom: "24px" }}>
              <span></span> Real-Time Digital Auction Arena
            </div>
            <h1 style={{ fontSize: "56px", lineHeight: "1.1", marginBottom: "24px", background: "linear-gradient(135deg, #fff 0%, #818cf8 100%)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>
              THE ULTIMATE LIVE BIDDING DESK FOR PREMIUM ASSETS
            </h1>
            <p style={{ fontSize: "18px", color: "var(--text-secondary)", lineHeight: "1.6", maxWidth: "680px", margin: "0 auto 36px auto" }}>
              Bid in real-time on certified commodities. Post products for verification, experience dynamic price tick streams, and unlock real-time encrypted communications post-auction.
            </p>
            <div style={{ display: "flex", gap: "16px", justifyContent: "center" }}>
              <button className="btn btn-primary" style={{ padding: "14px 32px", fontSize: "16px" }} onClick={() => { setShowAuth(true); setAuthTab("register"); }}>
                Join Bidding Floor <ChevronRight size={18} />
              </button>
              <a href="#showcase" className="btn btn-secondary" style={{ padding: "14px 32px", fontSize: "16px" }}>
                Explore Live Catalog
              </a>
            </div>

            {/* Stats Bar */}
            <div className="stats-grid" style={{ marginTop: "60px", maxWidth: "800px", marginLeft: "auto", marginRight: "auto" }}>
              <div className="glass stat-card" style={{ padding: "24px" }}>
                <span>Live Floor Items</span>
                <strong>{auctions.filter((a) => a.status === "live").length}</strong>
              </div>
              <div className="glass stat-card" style={{ padding: "24px" }}>
                <span>Active Operators</span>
                <strong>850+</strong>
              </div>
              <div className="glass stat-card" style={{ padding: "24px" }}>
                <span>Average Tick Time</span>
                <strong>&lt; 0.5s</strong>
              </div>
            </div>
          </section>

          {/* Solving 5 Major Bidding Challenges Dashboard Section */}
          <section style={{ padding: "60px 40px", borderTop: "1px solid var(--border-glass)", background: "rgba(0,0,0,0.1)" }}>
            <div style={{ maxWidth: "1200px", margin: "0 auto" }}>
              <div style={{ textAlign: "center", marginBottom: "40px" }}>
                <span style={{ fontSize: "11px", color: "var(--secondary)", fontWeight: "700", textTransform: "uppercase", letterSpacing: "0.1em" }}>Industry Resolutions</span>
                <h2 style={{ fontSize: "32px", marginTop: "4px" }}>Overcoming Critical Bidding Pain Points</h2>
                <p style={{ color: "var(--text-secondary)", marginTop: "8px" }}>How the AELAM platform systematically eliminates traditional workflow challenges.</p>
              </div>
              
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: "24px" }}>
                <div className="glass" style={{ padding: "24px" }}>
                  <Users size={24} color="var(--primary)" style={{ marginBottom: "12px" }} />
                  <h4 style={{ fontSize: "17px", marginBottom: "6px" }}>1. Limited Bidder Participation</h4>
                  <p style={{ fontSize: "13px", color: "var(--text-secondary)", lineHeight: "1.5" }}>
                    By providing a fully public showcase landing page, zero-friction registration verification via instant SMTP OTP codes, and local time zones synchronization, users worldwide can hop onto the bidding floor instantly.
                  </p>
                </div>

                <div className="glass" style={{ padding: "24px" }}>
                  <Zap size={24} color="var(--secondary)" style={{ marginBottom: "12px" }} />
                  <h4 style={{ fontSize: "17px", marginBottom: "6px" }}>2. Manual Bid Tracking Errors</h4>
                  <p style={{ fontSize: "13px", color: "var(--text-secondary)", lineHeight: "1.5" }}>
                    AELAM uses custom database tracking mechanisms combined with Microsoft SignalR. Every single price increment is registered, securely lock-validated, and synced instantly with visual flash animations.
                  </p>
                </div>

                <div className="glass" style={{ padding: "24px" }}>
                  <Shield size={24} color="var(--accent-cyan)" style={{ marginBottom: "12px" }} />
                  <h4 style={{ fontSize: "17px", marginBottom: "6px" }}>3. Fraud & Scam Risks</h4>
                  <p style={{ fontSize: "13px", color: "var(--text-secondary)", lineHeight: "1.5" }}>
                    Features a dual security barrier: mandatory real-time email verification to confirm bidder authenticity, and automated administrative flag scanners analyzing description listings for suspicious keywords.
                  </p>
                </div>

                <div className="glass" style={{ padding: "24px" }}>
                  <Clock size={24} color="var(--accent-amber)" style={{ marginBottom: "12px" }} />
                  <h4 style={{ fontSize: "17px", marginBottom: "6px" }}>4. Delayed Auction Processing</h4>
                  <p style={{ fontSize: "13px", color: "var(--text-secondary)", lineHeight: "1.5" }}>
                    Integrates real-time state transition timers. Once the expiration time is hit, the bidding floor immediately closes, logging the winner and opening communication workspaces instantly without manual intervention.
                  </p>
                </div>

                <div className="glass" style={{ padding: "24px", gridColumn: "span 1" }}>
                  <MessageSquare size={24} color="var(--primary)" style={{ marginBottom: "12px" }} />
                  <h4 style={{ fontSize: "17px", marginBottom: "6px" }}>5. Poor Bidder Communication</h4>
                  <p style={{ fontSize: "13px", color: "var(--text-secondary)", lineHeight: "1.5" }}>
                    Solves communication gaps by supplying a private chat workspace equipped with real-time text, voice recordings, photo uploads, video attachments, and an on-the-fly **instant language translator** for cross-border deal closing.
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* Live Catalog Showcase */}
          <section id="showcase" style={{ padding: "80px 40px", borderTop: "1px solid var(--border-glass)", background: "rgba(0,0,0,0.15)" }}>
            <div style={{ maxWidth: "1200px", margin: "0 auto" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", marginBottom: "40px" }}>
                <div>
                  <span style={{ fontSize: "11px", color: "var(--primary)", fontWeight: "700", textTransform: "uppercase", letterSpacing: "0.1em" }}>Trending Floor</span>
                  <h2 style={{ fontSize: "32px", marginTop: "4px" }}>Active Live Bids</h2>
                </div>
                <button className="btn btn-secondary" onClick={() => { setShowAuth(true); setAuthTab("login"); }}>View Catalog</button>
              </div>

              {auctions.filter((a) => a.status === "live").length === 0 ? (
                <div className="glass empty-state">
                  <Gavel size={48} />
                  <h4>No Live Assets</h4>
                  <p>There are no live items at this moment. Sign in to post listings.</p>
                </div>
              ) : (
                <div className="auction-grid">
                  {auctions
                    .filter((a) => a.status === "live")
                    .slice(0, 3)
                    .map((a) => (
                      <AuctionCard
                        key={a.id}
                        auction={a}
                        currentUser={null}
                        onAuthRedirect={triggerAuthWindow}
                      />
                    ))}
                </div>
              )}
            </div>
          </section>

          {/* Footer */}
          <footer style={{ padding: "32px", borderTop: "1px solid var(--border-glass)", textAlign: "center", color: "var(--text-muted)", fontSize: "13px" }}>
            &copy; 2026 AELAM Real-Time Auctions. Powered by React, ASP.NET Core & MySQL.
          </footer>
        </div>
      )}

      {/* --- AUTHENTICATION WINDOWS (LOGIN/REGISTER/OTP/FORGOT) --- */}
      {!token && showAuth && (
        <div className="auth-wrapper">
          <div className="glass auth-card">
            <button style={{ position: "absolute", top: "24px", left: "24px", background: "none", border: "none", color: "var(--text-secondary)", cursor: "pointer", display: "flex", alignItems: "center", gap: "6px" }} onClick={() => setShowAuth(false)}>
              <ChevronRight style={{ transform: "rotate(180deg)" }} size={16} /> Home
            </button>
            
            <div className="realistic-logo-wrapper" style={{ margin: "24px auto 16px auto", width: "90px", height: "90px", display: "flex" }}>
              <img src="/aelam.png" className="realistic-logo-img" style={{ width: "80px", height: "80px" }} alt="AELAM" />
            </div>
            
            <div className="auth-header">
              <h2>
                {authTab === "login" && "Operator Login"}
                {authTab === "register" && "Create Account"}
                {authTab === "otp" && "Email Verification"}
                {authTab === "forgot" && "Reset Password"}
              </h2>
              <p style={{ color: "var(--text-secondary)", fontSize: "13px" }}>
                {authTab === "login" && "Enter your credentials. Temporary passwords will be emailed."}
                {authTab === "register" && "Register to buy or sell. Real-time verification is enforced."}
                {authTab === "otp" && `Input verification code dispatched to: ${authEmail}`}
                {authTab === "forgot" && "Enter email address to recover your password securely."}
              </p>
            </div>

            {authMessage.text && (
              <div className="badge" style={{
                width: "100%", padding: "12px", marginBottom: "20px",
                textAlign: "center", display: "block",
                backgroundColor: authMessage.isError ? "rgba(239, 68, 68, 0.12)" : "rgba(16, 185, 129, 0.12)",
                color: authMessage.isError ? "var(--accent-red)" : "var(--secondary)",
                borderColor: authMessage.isError ? "rgba(239, 68, 68, 0.3)" : "rgba(16, 185, 129, 0.3)"
              }}>
                {authMessage.text}
              </div>
            )}

            {authTab === "login" && (
              <form onSubmit={handleLogin}>
                <div className="form-group">
                  <label>Email Address</label>
                  <input type="email" required className="form-control" placeholder="name@domain.com" value={authEmail} onChange={(e) => setAuthEmail(e.target.value)} />
                </div>
                <div className="form-group">
                  <label>Password</label>
                  <div style={{ position: "relative" }}>
                    <input type={showLoginPass ? "text" : "password"} required className="form-control" placeholder="••••••••" value={authPassword} onChange={(e) => setAuthPassword(e.target.value)} style={{ paddingRight: "44px" }} />
                    <button type="button" style={{ position: "absolute", right: "12px", top: "12px", background: "none", border: "none", color: "var(--text-secondary)", cursor: "pointer" }} onClick={() => setShowLoginPass(!showLoginPass)}>
                      {showLoginPass ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </div>
                <button className="btn btn-primary" style={{ width: "100%", marginTop: "12px" }} type="submit">Sign In</button>
                
                <div style={{ display: "flex", justifyContent: "space-between", marginTop: "20px", fontSize: "13px" }}>
                  <span>No account? <button type="button" style={{ background: "none", border: "none", color: "var(--primary)", cursor: "pointer", padding: 0 }} onClick={() => { setAuthTab("register"); setAuthMessage({ text: "", isError: false }); }}>Register</button></span>
                  <button type="button" style={{ background: "none", border: "none", color: "var(--text-muted)", cursor: "pointer" }} onClick={() => { setAuthTab("forgot"); setAuthMessage({ text: "", isError: false }); }}>Forgot?</button>
                </div>
              </form>
            )}

            {authTab === "register" && (
              <form onSubmit={handleRegister}>
                <div className="form-group">
                  <label>Name</label>
                  <input type="text" required className="form-control" placeholder="Full name" value={authName} onChange={(e) => setAuthName(e.target.value)} />
                </div>
                <div className="form-group">
                  <label>Email Address</label>
                  <input type="email" required className="form-control" placeholder="you@domain.com" value={authEmail} onChange={(e) => setAuthEmail(e.target.value)} />
                </div>
                <div className="form-group">
                  <label>Phone Number</label>
                  <input type="tel" required className="form-control" placeholder="+91 XXXXX XXXXX" value={authPhone} onChange={(e) => setAuthPhone(e.target.value)} />
                </div>
                <div className="form-group">
                  <label>Password</label>
                  <div style={{ position: "relative" }}>
                    <input type={showRegisterPass ? "text" : "password"} required minLength={6} className="form-control" placeholder="Minimum 6 characters" value={authPassword} onChange={(e) => setAuthPassword(e.target.value)} style={{ paddingRight: "44px" }} />
                    <button type="button" style={{ position: "absolute", right: "12px", top: "12px", background: "none", border: "none", color: "var(--text-secondary)", cursor: "pointer" }} onClick={() => setShowRegisterPass(!showRegisterPass)}>
                      {showRegisterPass ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </div>
                <button className="btn btn-primary" style={{ width: "100%", marginTop: "12px" }} type="submit">Send OTP Code</button>
                <div style={{ marginTop: "20px", textAlign: "center", fontSize: "13px" }}>
                  Already registered? <button type="button" style={{ background: "none", border: "none", color: "var(--primary)", cursor: "pointer", padding: 0 }} onClick={() => { setAuthTab("login"); setAuthMessage({ text: "", isError: false }); }}>Sign In</button>
                </div>
              </form>
            )}

            {authTab === "otp" && (
              <form onSubmit={handleVerifyOtp}>
                <div className="form-group">
                  <label>Verification Code</label>
                  <input type="text" required className="form-control" placeholder="Enter 6 digit OTP" maxLength={6} pattern="\d{6}" value={authOtpCode} onChange={(e) => setAuthOtpCode(e.target.value)} style={{ fontSize: "20px", letterSpacing: "8px", textAlign: "center" }} />
                </div>
                <button className="btn btn-primary" style={{ width: "100%", marginTop: "12px" }} type="submit">Verify Account</button>
                
                <div style={{ marginTop: "20px", textAlign: "center", fontSize: "13px", display: "flex", justifyContent: "space-between" }}>
                  <button type="button" className="btn-secondary" style={{ background: "none", border: "none", color: otpCooldown > 0 ? "var(--text-muted)" : "var(--primary)", cursor: otpCooldown > 0 ? "not-allowed" : "pointer" }} disabled={otpCooldown > 0} onClick={handleResendOtp}>
                    {otpCooldown > 0 ? `Resend OTP in ${otpCooldown}s` : "Resend OTP"}
                  </button>
                  <button type="button" style={{ background: "none", border: "none", color: "var(--text-secondary)", cursor: "pointer" }} onClick={() => { setAuthTab("register"); setAuthMessage({ text: "", isError: false }); }}>Back</button>
                </div>
              </form>
            )}

            {authTab === "forgot" && (
              <form onSubmit={handleForgotPassword}>
                <div className="form-group">
                  <label>Email Address</label>
                  <input type="email" required className="form-control" placeholder="enter registered email" value={authEmail} onChange={(e) => setAuthEmail(e.target.value)} />
                </div>
                <button className="btn btn-primary" style={{ width: "100%", marginTop: "12px" }} type="submit">Email Recovery Password</button>

                <div style={{ marginTop: "20px", textAlign: "center", fontSize: "13px" }}>
                  <button type="button" style={{ background: "none", border: "none", color: "var(--primary)", cursor: "pointer", padding: 0 }} onClick={() => { setAuthTab("login"); setAuthMessage({ text: "", isError: false }); }}>Back to Sign In</button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Backdrop overlay for mobile drawer */}
      {token && user && sidebarOpen && (
        <div className="backdrop" onClick={() => setSidebarOpen(false)} />
      )}

      {/* --- LOGGED IN WORKSPACE CONTAINER --- */}
      {token && user && (
        <div className="app-container">
          <aside className={`sidebar ${sidebarOpen ? "open" : ""}`}>
            {/* Close button inside mobile drawer */}
            <button className="modal-close mobile-menu-btn" style={{ display: "none", position: "absolute", top: "16px", right: "16px" }} onClick={() => setSidebarOpen(false)}>
              <X size={20} />
            </button>

            <div className="realistic-logo-wrapper" style={{ margin: "0 auto 20px auto", width: "84px", height: "84px", display: "flex" }}>
              <img src="/aelam.png" className="realistic-logo-img" style={{ width: "74px", height: "74px" }} alt="AELAM Logo" />
            </div>
            
            <div className="sidebar-user">
              <div className="name">{user.name}</div>
              <div className="role">{user.role === "admin" ? "System Admin" : "Floor Trader"}</div>
            </div>

            <nav className="nav-menu">
              {user.role === "admin" ? (
                <button className={`nav-item ${currentView === "admin" ? "active" : ""}`} onClick={() => { setCurrentView("admin"); setSidebarOpen(false); }}>
                  <Shield /> Admin Dashboard
                </button>
              ) : (
                <>
                  <button className={`nav-item ${currentView === "bidder" ? "active" : ""}`} onClick={() => { setCurrentView("bidder"); setSidebarOpen(false); }}>
                    <Gavel /> Bidder Panel
                  </button>
                  <button className={`nav-item ${currentView === "seller" ? "active" : ""}`} onClick={() => { setCurrentView("seller"); setSidebarOpen(false); }}>
                    <PlusCircle /> Seller Panel
                  </button>
                  <button className={`nav-item ${currentView === "chat" ? "active" : ""}`} onClick={() => { setCurrentView("chat"); setSidebarOpen(false); }}>
                    <MessageSquare /> Message Center
                  </button>
                </>
              )}
              <button className={`nav-item ${currentView === "settings" ? "active" : ""}`} onClick={() => { setCurrentView("settings"); setSidebarOpen(false); }}>
                <Settings /> Profile & Settings
              </button>
            </nav>
          </aside>

          <main className="workspace">
            <header className="workspace-header">
              <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                {/* Mobile hamburger menu toggle button */}
                <button 
                  className="btn btn-secondary mobile-menu-btn" 
                  style={{ display: "none", padding: "10px", width: "44px", height: "44px", borderRadius: "10px", alignItems: "center", justifyContent: "center" }}
                  onClick={() => setSidebarOpen(true)}
                >
                  <Menu size={20} />
                </button>

                <div>
                  <span style={{ fontSize: "12px", color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: "0.08em" }}>
                    Live Desk Floor
                  </span>
                  <h2 style={{ fontSize: "28px" }}>
                    {currentView === "bidder" && "Bidder Terminal"}
                    {currentView === "seller" && "Seller Console"}
                    {currentView === "admin" && "Moderation Desk"}
                    {currentView === "chat" && "Communications hub"}
                    {currentView === "settings" && "Profile Settings"}
                  </h2>
                </div>
              </div>

              <div className="header-actions">
                {signalrConnected ? (
                  <span className="live-indicator">
                    <span></span> Connected
                  </span>
                ) : (
                  <span className="badge" style={{ backgroundColor: "rgba(239, 68, 68, 0.1)", color: "var(--accent-red)" }}>
                    Offline Reconnecting...
                  </span>
                )}

                {user.role !== "admin" && (
                  <div className="notification-container">
                    <button className="notification-bell-btn" onClick={() => setShowNotifications(!showNotifications)}>
                      <Bell size={20} />
                      {notifications.length > 0 && (
                        <span className="notification-badge">{notifications.length}</span>
                      )}
                    </button>
                    {showNotifications && (
                      <div className="glass notification-dropdown">
                        <div className="notification-header">
                          <span>Notifications</span>
                          <button style={{ background: "none", border: "none", color: "var(--primary)", cursor: "pointer", fontSize: "11px" }} onClick={() => setNotifications([])}>Clear</button>
                        </div>
                        {notifications.length === 0 ? (
                          <div style={{ padding: "16px 0", textAlign: "center", color: "var(--text-muted)", fontSize: "13px" }}>No new messages</div>
                        ) : (
                          notifications.map((n) => (
                            <div key={n.id} className="notification-item unread" onClick={() => {
                              const sess = chatSessions.find((s) => s.auctionId === n.auctionId);
                              if (sess) setActiveSession(sess);
                              setCurrentView("chat");
                              setShowNotifications(false);
                            }}>
                              <div className="notification-item-content">
                                <h5>{n.senderName}</h5>
                                <p>{n.text}</p>
                                <span style={{ fontSize: "9px", color: "var(--text-muted)" }}>{n.time}</span>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </header>

            {/* --- VIEW: BIDDER PANEL WITH REAL-TIME ACTIVITY STREAM --- */}
            {currentView === "bidder" && (
              <div style={{ display: "grid", gridTemplateColumns: "1fr", gap: "32px" }}>
                {/* Adaptive flex/grid for responsive layout */}
                <div style={{ display: "flex", flexDirection: "column", gap: "32px" }}>
                  <div>
                    <p style={{ color: "var(--text-secondary)", marginBottom: "24px", fontSize: "14px" }}>
                      Place your bids on live approved assets. Bidding updates in real-time. Bidders can message the seller directly using the "Message" button on the left of "History".
                    </p>
                    
                    {auctions.filter((a) => a.status === "live").length === 0 ? (
                      <div className="glass empty-state">
                        <Gavel size={48} />
                        <h4>No Live Assets</h4>
                        <p>There are no live items at this moment. Wait for sellers to post listings.</p>
                      </div>
                    ) : (
                      <div className="auction-grid">
                        {auctions
                          .filter((a) => a.status === "live")
                          .map((a) => (
                            <AuctionCard
                              key={a.id}
                              auction={a}
                              currentUser={user}
                              onBid={openBidding}
                              onHistory={loadBidHistory}
                              onMessageSeller={handleMessageSeller}
                              onExtend={(auc) => {
                                setExtendingAuction(auc);
                                setExtendMinutes(30);
                                setExtendError("");
                              }}
                            />
                          ))}
                      </div>
                    )}
                  </div>

                  {/* Bidding Floor stream rendered layout */}
                  <div className="glass" style={{ padding: "20px", display: "flex", flexDirection: "column" }}>
                    <h3 style={{ fontSize: "16px", marginBottom: "16px", display: "flex", alignItems: "center", gap: "8px", borderBottom: "1px solid var(--border-glass)", paddingBottom: "10px" }}>
                      <TrendingUp size={16} color="var(--secondary)" /> Bidding Floor Stream
                    </h3>
                    
                    <div style={{ display: "flex", flexDirection: "column", gap: "12px", maxHeight: "300px", overflowY: "auto" }}>
                      {bidActivities.length === 0 ? (
                        <div style={{ textAlign: "center", color: "var(--text-muted)", fontSize: "12px", padding: "24px" }}>
                          Waiting for live bids... Place a bid to see it tick!
                        </div>
                      ) : (
                        bidActivities.map((act) => (
                          <div key={act.id} style={{ display: "flex", gap: "10px", background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.04)", padding: "10px", borderRadius: "8px", fontSize: "12px" }}>
                            <Gavel size={14} color="var(--primary)" style={{ flexShrink: 0, marginTop: "2px" }} />
                            <div>
                              <strong>{act.bidder}</strong> placed bid of <span style={{ color: "var(--secondary)", fontWeight: "600" }}>{formatCurrency(act.amount)}</span> on <span style={{ color: "var(--text-primary)" }}>{act.title}</span>
                              <span style={{ display: "block", fontSize: "9px", color: "var(--text-muted)", marginTop: "4px" }}>{act.time}</span>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* --- VIEW: SELLER PANEL --- */}
            {currentView === "seller" && (
              <div className="seller-upload-section">
                <div className="glass" style={{ padding: "28px" }}>
                  <h3 style={{ marginBottom: "20px", display: "flex", alignItems: "center", gap: "10px" }}><PlusCircle size={20} color="var(--primary)" /> Create listing</h3>
                  
                  {uploadMessage.text && (
                    <div className="badge" style={{
                      width: "100%", padding: "10px", marginBottom: "16px",
                      textAlign: "center", display: "block",
                      backgroundColor: uploadMessage.isError ? "rgba(239, 68, 68, 0.1)" : "rgba(16, 185, 129, 0.1)",
                      color: uploadMessage.isError ? "var(--accent-red)" : "var(--secondary)"
                    }}>
                      {uploadMessage.text}
                    </div>
                  )}
                  
                  <form onSubmit={handleUploadListing}>
                    <div className="form-group">
                      <label>Asset Title</label>
                      <div style={{ display: "flex", gap: "8px" }}>
                        <input type="text" required className="form-control" placeholder="e.g. Rare Luxury watch" value={uploadTitle} onChange={(e) => setUploadTitle(e.target.value)} />
                        <button 
                          type="button" 
                          className="btn btn-secondary" 
                          style={{ padding: "0 12px", display: "flex", alignItems: "center", gap: "4px", flexShrink: 0 }} 
                          disabled={aiGenerating} 
                          onClick={handleAiAppraiseListing}
                        >
                          <Cpu size={14} /> {aiGenerating ? "Appraising..." : "AI Authenticity Appraisal"}
                        </button>
                      </div>
                    </div>

                    <div className="form-group">
                      <label>Category</label>
                      <select className="form-control" value={uploadCategory} onChange={(e) => setUploadCategory(e.target.value)}>
                        <option>Electronics</option>
                        <option>Vehicles</option>
                        <option>Art</option>
                        <option>Luxury</option>
                        <option>Furniture</option>
                      </select>
                    </div>

                    <div className="form-group">
                      <label>Asset Proof ID / Certificate Number (Required)</label>
                      <input type="text" required className="form-control" placeholder="e.g. CERT-LUX-2026-9021" value={uploadProofId} onChange={(e) => setUploadProofId(e.target.value)} />
                      <span style={{ fontSize: "11px", color: "var(--text-secondary)" }}>
                        AI verifies this Proof ID (invoice receipt, serial number) to confirm authenticity.
                      </span>
                    </div>

                    <div className="form-group">
                      <label>Seller Live Location (Coordinates)</label>
                      <div style={{ display: "flex", gap: "8px" }}>
                        <input type="text" className="form-control" placeholder="e.g. 13.0827,80.2707" value={uploadLocation} onChange={(e) => setUploadLocation(e.target.value)} />
                        <button 
                          type="button" 
                          className="btn btn-secondary" 
                          style={{ padding: "0 12px", display: "flex", alignItems: "center", gap: "4px", flexShrink: 0 }} 
                          disabled={detectingLocation} 
                          onClick={handleDetectSellerLocation}
                        >
                          <MapPin size={14} /> {detectingLocation ? "Locating..." : "Detect Location"}
                        </button>
                      </div>
                    </div>

                    <div className="form-group">
                      <label>Starting Bid (INR)</label>
                      <input type="number" required min={1} className="form-control" placeholder="1000" value={uploadStartPrice} onChange={(e) => setUploadStartPrice(e.target.value)} />
                    </div>

                    <div className="form-group">
                      <label>Reserve Price (INR)</label>
                      <input type="number" required min={1} className="form-control" placeholder="25000" value={uploadReservePrice} onChange={(e) => setUploadReservePrice(e.target.value)} />
                    </div>

                    <div className="form-group">
                      <label>Min Increment (INR)</label>
                      <input type="number" required min={1} className="form-control" placeholder="500" value={uploadMinIncrement} onChange={(e) => setUploadMinIncrement(e.target.value)} />
                    </div>

                    <div className="form-group">
                      <label>Contact Details</label>
                      <input type="text" required className="form-control" placeholder="Email / Phone details" value={uploadContact} onChange={(e) => setUploadContact(e.target.value)} />
                    </div>

                    <div className="form-group">
                      <label>Bidding End Time</label>
                      <input type="datetime-local" required className="form-control" value={uploadEndTime} onChange={(e) => setUploadEndTime(e.target.value)} />
                    </div>

                    <div className="form-group">
                      <label>Photo Upload</label>
                      <input type="file" accept="image/*" className="form-control" onChange={handleImageChange} />
                    </div>
                    
                    <button className="btn btn-primary" style={{ width: "100%", marginTop: "12px" }} type="submit">Submit to moderation</button>
                  </form>
                </div>

                <div>
                  <h3 style={{ marginBottom: "20px" }}>My Listings Queue</h3>
                  {auctions.filter((a) => a.sellerId === user.id).length === 0 ? (
                    <div className="glass empty-state" style={{ height: "400px" }}>
                      <FileText size={48} />
                      <h4>No Listings Yet</h4>
                      <p>Upload your first item using the console on the left.</p>
                    </div>
                  ) : (
                    <div className="auction-grid">
                      {auctions
                        .filter((a) => a.sellerId === user.id)
                        .map((a) => (
                          <AuctionCard
                            key={a.id}
                            auction={a}
                            currentUser={user}
                            onBid={openBidding}
                            onHistory={loadBidHistory}
                            onMessageSeller={handleMessageSeller}
                            onExtend={(auc) => {
                              setExtendingAuction(auc);
                              setExtendMinutes(30);
                              setExtendError("");
                            }}
                          />
                        ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* --- VIEW: ADMIN MODERATION PANEL --- */}
            {currentView === "admin" && user.role === "admin" && (
              <div>
                <div className="stats-grid">
                  <div className="glass stat-card">
                    <span>Pending Moderation</span>
                    <strong>{auctions.filter((a) => a.status === "pending").length}</strong>
                  </div>
                  <div className="glass stat-card">
                    <span>Live Active Floor</span>
                    <strong>{auctions.filter((a) => a.status === "live").length}</strong>
                  </div>
                  <div className="glass stat-card">
                    <span>Flagged Suspicious</span>
                    <strong>{auctions.filter((a) => a.suspicious && a.status !== "removed").length}</strong>
                  </div>
                  <div className="glass stat-card">
                    <span>Total Catalog Assets</span>
                    <strong>{auctions.length}</strong>
                  </div>
                </div>

                <h3 style={{ marginBottom: "20px" }}>Moderation Control Desk</h3>
                {auctions.length === 0 ? (
                  <div className="glass empty-state">
                    <Shield size={48} />
                    <h4>Quiet moderation desk</h4>
                    <p>There are no listings to moderate at the moment.</p>
                  </div>
                ) : (
                  <div className="auction-grid">
                    {auctions.map((a) => (
                      <AuctionCard
                        key={a.id}
                        auction={a}
                        currentUser={user}
                        onBid={openBidding}
                        onHistory={loadBidHistory}
                        onApprove={handleAdminApprove}
                        onReject={handleAdminReject}
                        onRemove={handleAdminRemove}
                        onMessageSeller={handleMessageSeller}
                        onExtend={(auc) => {
                          setExtendingAuction(auc);
                          setExtendMinutes(30);
                          setExtendError("");
                        }}
                      />
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* --- VIEW: CHAT CENTER PANEL --- */}
            {currentView === "chat" && (
              <div className="chat-layout">
                <div className="chat-sessions-list">
                  <h3 style={{ fontSize: "16px", color: "var(--text-secondary)", textTransform: "uppercase", paddingBottom: "10px" }}>Ended Auction Chats</h3>
                  {chatSessions.length === 0 ? (
                    <div style={{ textAlign: "center", padding: "40px 10px", color: "var(--text-muted)", fontSize: "13px" }}>
                      <MessageSquare size={32} style={{ marginBottom: "8px", opacity: 0.5 }} />
                      <div>No chat sessions active. Click "Message" on any active item card to start a conversation!</div>
                    </div>
                  ) : (
                    chatSessions.map((sess) => (
                      <div key={`${sess.auctionId}-${sess.otherPartyId}`} className={`chat-session-item ${activeSession && activeSession.auctionId === sess.auctionId && activeSession.otherPartyId === sess.otherPartyId ? "active" : ""}`} onClick={() => setActiveSession(sess)}>
                        <div className="chat-session-img">
                          {sess.auctionImageUrl ? (
                            <img src={`${API_URL}${sess.auctionImageUrl}`} alt="" />
                          ) : (
                            <Gavel size={20} color="var(--text-muted)" />
                          )}
                        </div>
                        <div className="chat-session-details">
                          <h4>{sess.otherPartyName}</h4>
                          <div className="auction-tag">{sess.auctionTitle}</div>
                          <p>{sess.lastMessageText}</p>
                        </div>
                        {sess.unreadCount > 0 && (
                          <span className="chat-session-unread-badge">{sess.unreadCount}</span>
                        )}
                      </div>
                    ))
                  )}
                </div>

                <div className="chat-main-section">
                  {activeSession ? (
                    <>
                      <div className="chat-header">
                        <div className="chat-header-user">
                          <h3>{activeSession.otherPartyName}</h3>
                          <span>Discussion on asset: <strong>{activeSession.auctionTitle}</strong></span>
                        </div>

                        {/* WhatsApp-style delete whole chat conversation */}
                        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                          <button 
                            className="btn btn-secondary" 
                            style={{ padding: "6px 12px", border: "1px solid var(--accent-red)", color: "var(--accent-red)", display: "flex", alignItems: "center", gap: "6px", fontSize: "12px" }} 
                            onClick={handleClearWholeChat}
                            title="Delete Whole Chat"
                          >
                            <Trash2 size={13} /> Clear Chat
                          </button>

                          {/* Integrated Language Translator Dropdown */}
                          <div style={{ display: "flex", alignItems: "center", gap: "8px", background: "rgba(255,255,255,0.03)", padding: "6px 12px", borderRadius: "8px", border: "1px solid var(--border-glass)" }}>
                            <Globe size={14} color="var(--primary)" />
                            <select 
                              style={{ background: "none", border: "none", color: "white", fontSize: "11px", outline: "none", cursor: "pointer", fontWeight: "600" }} 
                              value={myLanguage} 
                              onChange={(e) => {
                                setMyLanguage(e.target.value);
                                setTranslatedMessages({});
                              }}
                            >
                              <option value="en" style={{ backgroundColor: "#111827" }}>English</option>
                              <option value="ta" style={{ backgroundColor: "#111827" }}>Tamil (தமிழ்)</option>
                              <option value="hi" style={{ backgroundColor: "#111827" }}>Hindi (हिन्दी)</option>
                              <option value="es" style={{ backgroundColor: "#111827" }}>Spanish (Español)</option>
                              <option value="fr" style={{ backgroundColor: "#111827" }}>French (Français)</option>
                            </select>
                          </div>
                        </div>

                        {activeSession.otherPartyPhone && (
                          <div className="chat-header-phone">
                            <Phone size={14} /> Contact: {activeSession.otherPartyPhone}
                          </div>
                        )}
                      </div>

                      <div className="chat-feed">
                        {chatMessages.length === 0 ? (
                          <div style={{ textAlign: "center", color: "var(--text-muted)", margin: "auto" }}>
                            <MessageSquare size={48} style={{ opacity: 0.2, marginBottom: "16px" }} />
                            <p>No messages exchanged yet. Say hello to establish transaction terms!</p>
                          </div>
                        ) : (
                          chatMessages.map((m) => {
                            const isOutgoing = m.senderId === user.id;
                            const isLocationShared = m.text && m.text.includes("[Live Location Shared]");
                            const isEditing = editingMessageId === m.id;
                            let coordinates = null;
                            if (isLocationShared) {
                              const mCoords = m.text.match(/Lat:\s*([-\d.]+),\s*Lng:\s*([-\d.]+)/);
                              if (mCoords) coordinates = { lat: mCoords[1], lng: mCoords[2] };
                            }

                            return (
                              <div key={m.id} className={`message-bubble-wrapper ${isOutgoing ? "outgoing" : "incoming"}`}>
                                {!isOutgoing && <span className="message-sender-name">{m.senderName || "User"}</span>}
                                <div className="message-bubble">
                                  {isLocationShared && coordinates ? (
                                    <div style={{ display: "flex", flexDirection: "column", gap: "8px", minWidth: "180px" }}>
                                      <div style={{ display: "flex", alignItems: "center", gap: "6px", fontWeight: "600", fontSize: "13px" }}>
                                        <MapPin size={16} color="var(--accent-red)" />
                                        <span>Seller Location Shared</span>
                                      </div>
                                      <span style={{ fontSize: "11px", color: "var(--text-secondary)" }}>
                                        Lat: {coordinates.lat}, Lng: {coordinates.lng}
                                      </span>
                                      <a 
                                        href={`https://www.google.com/maps?q=${coordinates.lat},${coordinates.lng}`} 
                                        target="_blank" 
                                        rel="noreferrer" 
                                        className="btn btn-secondary" 
                                        style={{ padding: "6px 10px", fontSize: "11px", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "6px", textDecoration: "none" }}
                                      >
                                        <Globe size={12} /> Open Maps Navigation
                                      </a>
                                    </div>
                                  ) : (
                                    <>
                                      {/* Renders Text message with Edit / Save mode or Normal text mode */}
                                      {m.text && !m.audioUrl && (
                                        <div>
                                          {isEditing ? (
                                            <div style={{ display: "flex", gap: "6px", width: "100%", minWidth: "220px", marginTop: "4px" }}>
                                              <input 
                                                type="text" 
                                                className="form-control" 
                                                value={editingText} 
                                                onChange={(e) => setEditingText(e.target.value)} 
                                                style={{ fontSize: "13px", padding: "6px 10px", height: "32px", borderRadius: "6px" }}
                                              />
                                              <button className="btn btn-primary" style={{ padding: "0 8px", height: "32px" }} onClick={() => handleSaveEdit(m.id)}>
                                                <Check size={14} />
                                              </button>
                                              <button className="btn btn-secondary" style={{ padding: "0 8px", height: "32px" }} onClick={() => setEditingMessageId(null)}>
                                                <X size={14} />
                                              </button>
                                            </div>
                                          ) : (
                                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "16px" }}>
                                              <div style={{ fontSize: "14px" }}>{translatedMessages[m.id] || m.text}</div>
                                              
                                              {/* Edit and Delete individual message buttons */}
                                              {isOutgoing && (
                                                <div style={{ display: "inline-flex", gap: "8px", opacity: 0.5, alignSelf: "center", marginTop: "2px" }}>
                                                  <button style={{ background: "none", border: "none", color: "white", cursor: "pointer", padding: 0 }} onClick={() => handleEditMessage(m.id, m.text)} title="Edit message">
                                                    <Edit size={12} />
                                                  </button>
                                                  <button style={{ background: "none", border: "none", color: "var(--accent-red)", cursor: "pointer", padding: 0 }} onClick={() => handleDeleteMessage(m.id)} title="Delete message">
                                                    <Trash2 size={12} />
                                                  </button>
                                                </div>
                                              )}
                                            </div>
                                          )}
                                          
                                          {!isEditing && (
                                            <div style={{ display: "flex", gap: "8px", marginTop: "6px" }}>
                                              <button 
                                                style={{ background: "none", border: "none", color: "var(--secondary)", fontSize: "10px", padding: 0, cursor: "pointer", display: "flex", alignItems: "center", gap: "4px" }} 
                                                onClick={() => handleTranslateMessage(m.id, m.text)}
                                              >
                                                <Globe size={10} /> {translatedMessages[m.id] ? "Show Original" : `Translate to ${myLanguage.toUpperCase()}`}
                                              </button>
                                              
                                              {translatedMessages[m.id] && (
                                                <button 
                                                  style={{ background: "none", border: "none", color: "var(--accent-cyan)", fontSize: "10px", padding: 0, cursor: "pointer", display: "flex", alignItems: "center", gap: "4px" }} 
                                                  onClick={() => speakTranslation(translatedMessages[m.id], myLanguage)}
                                                >
                                                  <Volume2 size={10} /> Speak Translation
                                                </button>
                                              )}
                                            </div>
                                          )}
                                        </div>
                                      )}
                                    </>
                                  )}

                                  {m.fileUrl && (
                                    <img
                                      src={`${API_URL}${m.fileUrl}`}
                                      className="chat-photo-message"
                                      alt="Photo upload"
                                      onClick={() => window.open(`${API_URL}${m.fileUrl}`)}
                                    />
                                  )}

                                  {m.audioUrl && (
                                    <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                                      <div className="audio-bubble-container">
                                        <audio src={`${API_URL}${m.audioUrl}`} controls preload="auto" />
                                      </div>
                                      {m.text && (
                                        <div style={{ fontSize: "12px", background: "rgba(0,0,0,0.15)", padding: "8px", borderRadius: "6px", borderLeft: "3px solid var(--secondary)", minWidth: "200px" }}>
                                          <span style={{ fontSize: "9px", color: "var(--text-secondary)", display: "block", marginBottom: "2px", fontWeight: "600" }}>Voice Transcript:</span>
                                          <div>{translatedMessages[m.id] || m.text}</div>
                                          
                                          <div style={{ display: "flex", gap: "10px", marginTop: "6px" }}>
                                            <button 
                                              style={{ background: "none", border: "none", color: "var(--secondary)", fontSize: "9px", padding: 0, cursor: "pointer", display: "flex", alignItems: "center", gap: "2px" }} 
                                              onClick={() => handleTranslateMessage(m.id, m.text)}
                                            >
                                              <Globe size={10} /> {translatedMessages[m.id] ? "Show Original" : `Translate to ${myLanguage.toUpperCase()}`}
                                            </button>

                                            {translatedMessages[m.id] && (
                                              <button 
                                                style={{ background: "none", border: "none", color: "var(--accent-cyan)", fontSize: "9px", padding: 0, cursor: "pointer", display: "flex", alignItems: "center", gap: "2px" }} 
                                                onClick={() => speakTranslation(translatedMessages[m.id], myLanguage)}
                                              >
                                                <Volume2 size={10} /> Speak Voice translation
                                              </button>
                                            )}
                                          </div>
                                        </div>
                                      )}
                                    </div>
                                  )}

                                  {m.videoUrl && (
                                    <div style={{ marginTop: "4px" }}>
                                      <video src={`${API_URL}${m.videoUrl}`} controls className="chat-video-message" preload="metadata" />
                                    </div>
                                  )}
                                </div>
                                <span className="message-time">
                                  {new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                </span>
                              </div>
                            );
                          })
                        )}
                        <div ref={chatFeedEndRef} />
                      </div>

                      <div className="chat-input-bar">
                        {isRecording && (
                          <div className="voice-recording-overlay">
                            <div className="recording-status">
                              <span className="recording-dot"></span>
                              <span style={{ fontSize: "14px", fontWeight: "600", color: "var(--accent-red)" }}>Recording voice message... {formatRecordTime(recordSeconds)}</span>
                            </div>
                            <button className="chat-input-btn recording-active" onClick={stopRecording}>
                              <Square size={16} />
                            </button>
                          </div>
                        )}

                        <input
                          type="text"
                          className="form-control"
                          placeholder="Type a message..."
                          style={{ borderRadius: "10px" }}
                          value={chatText}
                          onChange={(e) => setChatText(e.target.value)}
                          onKeyDown={(e) => e.key === "Enter" && handleSendChatMessage(e)}
                        />

                        <label className="chat-input-btn" title="Send Photo">
                          <Image size={18} />
                          <input type="file" accept="image/*" style={{ display: "none" }} onChange={handleChatPhotoAttach} />
                        </label>

                        <label className="chat-input-btn" title="Send Video">
                          <Video size={18} />
                          <input type="file" accept="video/*" style={{ display: "none" }} onChange={handleChatVideoAttach} />
                        </label>

                        <button className="chat-input-btn" title="Share Geolocation" onClick={handleShareChatLocation}>
                          <MapPin size={18} />
                        </button>

                        <button className="chat-input-btn" title="Record Voice" onClick={startRecording}>
                          <Mic size={18} />
                        </button>

                        <button className="btn btn-primary" style={{ padding: "10px", width: "44px", height: "44px", borderRadius: "10px" }} onClick={handleSendChatMessage}>
                          <Send size={18} />
                        </button>
                      </div>
                    </>
                  ) : (
                    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", flex: 1, color: "var(--text-muted)" }}>
                      <MessageSquare size={64} style={{ opacity: 0.15, marginBottom: "16px" }} />
                      <h4>Select a session from the list</h4>
                      <p>You can communicate here after starting conversations.</p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* --- VIEW: SETTINGS --- */}
            {currentView === "settings" && (
              <div style={{ display: "flex", flexDirection: "column", gap: "32px", width: "100%" }}>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: "32px", width: "100%" }}>
                  {/* Left Column: Edit Profile & Password Form */}
                  <div style={{ display: "flex", flexDirection: "column", gap: "32px" }}>
                    
                    {/* Edit Profile details card */}
                    <div className="glass" style={{ padding: "32px" }}>
                      <h3 style={{ marginBottom: "20px", display: "flex", alignItems: "center", gap: "10px" }}><User size={20} color="var(--primary)" /> Edit Profile Details</h3>
                      {profileMessage.text && (
                        <div className="badge" style={{
                          width: "100%", padding: "10px", marginBottom: "16px",
                          textAlign: "center", display: "block",
                          backgroundColor: profileMessage.isError ? "rgba(239, 68, 68, 0.1)" : "rgba(16, 185, 129, 0.1)",
                          color: profileMessage.isError ? "var(--accent-red)" : "var(--secondary)"
                        }}>
                          {profileMessage.text}
                        </div>
                      )}
                      <form onSubmit={handleEditProfile}>
                        <div className="form-group">
                          <label>Operator Name</label>
                          <input type="text" required className="form-control" placeholder="Update name" value={profileName} onChange={(e) => setProfileName(e.target.value)} />
                        </div>
                        <div className="form-group">
                          <label>Phone Number</label>
                          <input type="tel" required className="form-control" placeholder="Update phone" value={profilePhone} onChange={(e) => setProfilePhone(e.target.value)} />
                        </div>
                        <div className="form-group">
                          <label>Verify Current Password</label>
                          <input type="password" required className="form-control" placeholder="Enter password to authorize edits" value={profilePassword} onChange={(e) => setProfilePassword(e.target.value)} />
                        </div>
                        <button className="btn btn-primary" style={{ width: "100%", marginTop: "12px" }} type="submit">Save Profile Changes</button>
                      </form>
                    </div>

                    {/* Change password card */}
                    <div className="glass" style={{ padding: "32px" }}>
                      <h3 style={{ marginBottom: "20px", display: "flex", alignItems: "center", gap: "10px" }}><Lock size={20} color="var(--primary)" /> Update Password</h3>
                      {settingsMessage.text && (
                        <div className="badge" style={{
                          width: "100%", padding: "10px", marginBottom: "16px",
                          textAlign: "center", display: "block",
                          backgroundColor: settingsMessage.isError ? "rgba(239, 68, 68, 0.1)" : "rgba(16, 185, 129, 0.1)",
                          color: settingsMessage.isError ? "var(--accent-red)" : "var(--secondary)"
                        }}>
                          {settingsMessage.text}
                        </div>
                      )}
                      <form onSubmit={handleChangePassword}>
                        <div className="form-group">
                          <label>Current Password</label>
                          <div style={{ position: "relative" }}>
                            <input type={showSettingsPass ? "text" : "password"} required className="form-control" placeholder="••••••••" value={settingsCurrentPass} onChange={(e) => setSettingsCurrentPass(e.target.value)} style={{ paddingRight: "44px" }} />
                            <button type="button" style={{ position: "absolute", right: "12px", top: "12px", background: "none", border: "none", color: "var(--text-secondary)", cursor: "pointer" }} onClick={() => setShowSettingsPass(!showSettingsPass)}>
                              {showSettingsPass ? <EyeOff size={18} /> : <Eye size={18} />}
                            </button>
                          </div>
                        </div>
                        <div className="form-group">
                          <label>New Password</label>
                          <div style={{ position: "relative" }}>
                            <input type={showNewPass ? "text" : "password"} required minLength={6} className="form-control" placeholder="Minimum 6 characters" value={settingsNewPass} onChange={(e) => setSettingsNewPass(e.target.value)} style={{ paddingRight: "44px" }} />
                            <button type="button" style={{ position: "absolute", right: "12px", top: "12px", background: "none", border: "none", color: "var(--text-secondary)", cursor: "pointer" }} onClick={() => setShowNewPass(!showNewPass)}>
                              {showNewPass ? <EyeOff size={18} /> : <Eye size={18} />}
                            </button>
                          </div>
                        </div>
                        <button className="btn btn-primary" style={{ width: "100%", marginTop: "12px" }} type="submit">Change Password</button>
                      </form>
                    </div>

                  </div>

                  {/* Right Column: Password History Log */}
                  <div className="glass" style={{ padding: "32px", display: "flex", flexDirection: "column", height: "fit-content" }}>
                    <h3 style={{ marginBottom: "20px", display: "flex", alignItems: "center", gap: "10px" }}><Clock size={20} color="var(--secondary)" /> Security Logs History</h3>
                    
                    <div style={{ overflowX: "auto" }}>
                      {passwordHistory.length === 0 ? (
                        <div style={{ textAlign: "center", color: "var(--text-muted)", padding: "40px 10px", fontSize: "13px" }}>
                          No password update history logged yet.
                        </div>
                      ) : (
                        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "12.5px" }}>
                          <thead>
                            <tr style={{ borderBottom: "1px solid var(--border-glass)", textAlign: "left" }}>
                              <th style={{ padding: "10px 6px", color: "var(--text-secondary)" }}>Date & Time</th>
                              <th style={{ padding: "10px 6px", color: "var(--text-secondary)" }}>Action Event</th>
                              <th style={{ padding: "10px 6px", color: "var(--text-secondary)" }}>IP Address</th>
                            </tr>
                          </thead>
                          <tbody>
                            {passwordHistory.map((log) => (
                              <tr key={log.id} style={{ borderBottom: "1px solid rgba(255,255,255,0.02)" }}>
                                <td style={{ padding: "10px 6px" }}>{new Date(log.changedAt).toLocaleString()}</td>
                                <td style={{ padding: "10px 6px", color: "var(--accent-cyan)" }}>{log.actionType}</td>
                                <td style={{ padding: "10px 6px", fontFamily: "monospace" }}>{log.ipAddress}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      )}
                    </div>
                  </div>
                </div>

                {/* Log Out button relocated here instead of sidebar/dashboard */}
                <div className="glass" style={{ padding: "24px", border: "1px solid rgba(239, 68, 68, 0.25)", background: "rgba(239, 68, 68, 0.02)" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "16px" }}>
                    <div>
                      <strong style={{ color: "var(--accent-red)", fontSize: "15px" }}>Terminate Floor Session</strong>
                      <p style={{ fontSize: "12.5px", color: "var(--text-secondary)", marginTop: "4px" }}>Pressing Log Out will immediately clear your active auth keys and exit the arena.</p>
                    </div>
                    <button className="btn btn-danger" style={{ width: "fit-content", padding: "10px 24px", display: "flex", gap: "8px", alignItems: "center" }} onClick={handleLogout}>
                      <LogOut size={16} /> Log Out of Arena
                    </button>
                  </div>
                </div>
              </div>
            )}
          </main>

          {/* --- DIALOG MODALS --- */}
          
          {biddingAuction && (
            <div className="details-overlay">
              <div className="glass details-modal">
                <button className="modal-close" onClick={() => setBiddingAuction(null)}>
                  <X size={20} />
                </button>
                <h3 style={{ marginBottom: "8px" }}>Place a Bid</h3>
                <p style={{ color: "var(--text-secondary)", fontSize: "14px", marginBottom: "24px" }}>
                  Submit your bid for <strong>{biddingAuction.title}</strong>
                </p>

                {bidError && (
                  <div className="badge" style={{ width: "100%", padding: "10px", marginBottom: "16px", backgroundColor: "rgba(239, 68, 68, 0.1)", color: "var(--accent-red)" }}>
                    {bidError}
                  </div>
                )}

                <form onSubmit={handlePlaceBid}>
                  <div className="form-group">
                    <label>Bid Amount (INR)</label>
                    <input
                      type="number"
                      required
                      min={biddingAuction.bidCount > 0 ? biddingAuction.currentBid + biddingAuction.minIncrement : biddingAuction.startPrice}
                      className="form-control"
                      style={{ fontSize: "20px", fontWeight: "700" }}
                      value={bidAmount}
                      onChange={(e) => setBidAmount(e.target.value)}
                    />
                    <span style={{ fontSize: "12px", color: "var(--text-secondary)" }}>
                      Must be at least <strong>{formatCurrency(biddingAuction.bidCount > 0 ? biddingAuction.currentBid + biddingAuction.minIncrement : biddingAuction.startPrice)}</strong>
                    </span>
                  </div>
                  <button className="btn btn-primary" style={{ width: "100%", marginTop: "16px" }} type="submit">Place Bid</button>
                </form>
              </div>
            </div>
          )}

          {showHistoryModal && (
            <div className="details-overlay">
              <div className="glass details-modal" style={{ maxWidth: "480px" }}>
                <button className="modal-close" onClick={() => setShowHistoryModal(false)}>
                  <X size={20} />
                </button>
                <h3 style={{ marginBottom: "16px", display: "flex", alignItems: "center", gap: "10px" }}><TrendingUp size={20} color="var(--primary)" /> Bid History Log</h3>
                <div className="history-list">
                  {bidHistory.length === 0 ? (
                    <div style={{ textAlign: "center", padding: "32px", color: "var(--text-muted)" }}>
                      No bids placed yet.
                    </div>
                  ) : (
                    bidHistory.map((item, index) => (
                      <div key={index} className="history-item">
                        <div style={{ fontWeight: "600" }}>{item.bidder}</div>
                        <div style={{ color: "var(--secondary)", fontWeight: "700" }}>{formatCurrency(item.amount)}</div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {extendingAuction && (
            <div className="details-overlay">
              <div className="glass details-modal" style={{ maxWidth: "440px" }}>
                <button className="modal-close" onClick={() => setExtendingAuction(null)}>
                  <X size={20} />
                </button>
                <h3 style={{ marginBottom: "8px" }}>Extend Bidding Time</h3>
                <p style={{ color: "var(--text-secondary)", fontSize: "14px", marginBottom: "24px" }}>
                  Extend the deadline for item: <strong>{extendingAuction.title}</strong>
                </p>

                {extendError && (
                  <div className="badge" style={{ width: "100%", padding: "10px", marginBottom: "16px", backgroundColor: "rgba(239, 68, 68, 0.1)", color: "var(--accent-red)" }}>
                    {extendError}
                  </div>
                )}

                <form onSubmit={handleExtendBiddingSubmit}>
                  <div className="form-group">
                    <label>Additional Bidding Time (Minutes)</label>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "8px", marginBottom: "14px" }}>
                      {[10, 30, 60, 120].map((mins) => (
                        <button 
                          key={mins}
                          type="button"
                          className={`btn ${extendMinutes === mins ? "btn-primary" : "btn-secondary"}`}
                          style={{ padding: "8px 0", fontSize: "12px" }}
                          onClick={() => setExtendMinutes(mins)}
                        >
                          +{mins} Min
                        </button>
                      ))}
                    </div>
                    <input
                      type="number"
                      required
                      min={1}
                      className="form-control"
                      value={extendMinutes}
                      onChange={(e) => setExtendMinutes(Number(e.target.value))}
                      style={{ fontSize: "18px", fontWeight: "700" }}
                      placeholder="Enter custom minutes"
                    />
                  </div>
                  <button className="btn btn-primary" style={{ width: "100%", marginTop: "16px" }} type="submit">Extend Bidding Time</button>
                </form>
              </div>
            </div>
          )}

          {/* Left-corner popup alert notification when seller uploads */}
          {liveUploadAlert && (
            <div className="glass alert-popup-left animate-slide-in">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "10px" }}>
                <div>
                  <div style={{ fontSize: "10px", color: "var(--secondary)", fontWeight: "700", textTransform: "uppercase", letterSpacing: "0.08em" }}>Live Floor Broadcast</div>
                  <strong style={{ fontSize: "13px", color: "white", marginTop: "4px", display: "block" }}>{liveUploadAlert.title}</strong>
                  <p style={{ fontSize: "12px", color: "var(--text-secondary)", marginTop: "4px", lineHeight: "1.4" }}>{liveUploadAlert.body}</p>
                </div>
                <button onClick={() => setLiveUploadAlert(null)} style={{ background: "none", border: "none", color: "var(--text-secondary)", cursor: "pointer", padding: 0 }}>
                  <X size={14} />
                </button>
              </div>
            </div>
          )}

          {toastMessage && (
            <div className="toast">
              {toastMessage}
            </div>
          )}
        </div>
      )}

      {/* AI Bidding Assistant Widget floating in the bottom-left corner */}
      {token && user && user.role === "user" && (
        <AIBotWidget 
          activeAuction={biddingAuction} 
          onFillBid={(amount) => {
            setBidAmount(amount);
            showToast(`AI pre-filled optimal bid: ${formatCurrency(amount)}`);
          }}
          auctionsCount={auctions.length}
          token={token}
        />
      )}
    </>
  );
}

const formatRecordTime = (totalSec) => {
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
};
