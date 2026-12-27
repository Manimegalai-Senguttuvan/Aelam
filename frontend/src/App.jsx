import React, { useState, useEffect, useRef } from "react";
import * as signalR from "@microsoft/signalr";
import { QRCodeSVG } from "qrcode.react";
import {
  Gavel,
  PlusCircle,
  MessageSquare,
  Settings,
  LogOut,
  User,
  UserCheck,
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
  ChevronLeft,
  ChevronDown,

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
  Sparkles,
  Sun,
  Moon,
  CreditCard,
  Tv,
  ThumbsUp,
  Heart,
  Share2,
  Camera,
  Search,
  Wifi
} from "lucide-react";
import { AelamXmppClient } from "./xmppClient";


const API_URL = typeof window !== "undefined" && window.location.hostname 
  ? `http://${window.location.hostname}:5000` 
  : "http://localhost:5000";


// Multi-language dynamic UI translations dictionary
const translations = {
  en: {
    dashboard: "User Dashboard",
    upload: "Product Upload",
    reels: "Auction Reels",
    messages: "Messaging DMs",
    settings: "Settings Panel",
    admin: "Admin Dashboard",
    list_product: "List Product",
    my_queue: "My Product Queue",
    logout: "Log Out of Arena",
    language: "App Language",
    placeholder_search: "Search keywords...",
    search: "Search",
    clear: "Clear",
    live_video: "Live Video Streaming Auctions",
    traditional_live: "Live Traditional Floor Listings",
    wishlist: "My Wishlisted items",
    app_title: "AELAM Real-Time Digital Auction Arena",
    splash_sync: "Synchronizing AELAM floor...",
    otp_email: "Email Verification",
    bio_modifiers: "Edit Social Profiles",
    update_password: "Update Password",
    active_listings: "Active Live Listings",
    create_listing: "Create Listing",
    checkout_title: "Settlement Desk: Won Listings",
    checkout_desc: "Review your won auctions, complete payments via direct UPI Routing, and download formal payment receipts.",
    payments_needed: "Active Settlements Needed",
    listing_title: "Listing Title",
    seller: "Seller",
    final_bid: "Final Standing Bid",
    checkout_action: "Checkout Action",
    initiate_settlement: "Initiate Settlement",
    settlement_logs: "Past Completed Settlement logs",
    transacted_amount: "Transacted Amount",
    settlement_receipt: "Settlement Receipt",
    download_receipt: "Download Receipt",
    live_transcript: "Live Transcript",
    no_won_items: "No pending won auctions found under your account.",
    no_settlement_logs: "No completed settlement logs found.",
    find_users: "Find Users",
    recent_searches: "Recent Searches",
    bidder_terminal: "Bidder Terminal",
    seller_console: "Seller Console",
    moderation_desk: "Moderation Desk",
    communications_hub: "Communications Hub",
    profile_settings: "Profile Settings",
    live_telecasts: "Live Telecasts",
    checkout_pay: "Checkout & Pay"
  },
  ta: {
    dashboard: "பயனர் டேஷ்போர்டு",
    upload: "தயாரிப்பு பதிவேற்றம்",
    reels: "ஏல ரீல்கள்",
    messages: "மெசேஜிங் DMs",
    settings: "அமைப்புகள் பேனல்",
    admin: "நிர்வாகி டேஷ்போர்டு",
    list_product: "தயாரிப்பு பட்டியலிடு",
    my_queue: "எனது தயாரிப்பு வரிசை",
    logout: "அரங்கில் இருந்து வெளியேறு",
    language: "செயலி மொழி",
    placeholder_search: "தேடல் வார்த்தைகள்...",
    search: "தேடு",
    clear: "அழி",
    live_video: "நேரடி வீடியோ ஏலங்கள்",
    traditional_live: "நேரடி பாரம்பரிய ஏலங்கள்",
    wishlist: "எனது விருப்பப் பட்டியல்",
    app_title: "ஏலம் நிகழ்நேர டிஜிட்டல் ஏல அரங்கம்",
    splash_sync: "ஏலம் ஒத்திசைக்கப்படுகிறது...",
    otp_email: "மின்னஞ்சல் சரிபார்ப்பு",
    bio_modifiers: "சமூக சுயவிவரத்தைத் திருத்தவும்",
    update_password: "கடவுச்சொல்லைப் புதுப்பிக்கவும்",
    active_listings: "செயலில் உள்ள நேரடி பட்டியல்கள்",
    create_listing: "பட்டியலை உருவாக்கவும்",
    checkout_title: "செட்டில்மென்ட் டெஸ்க்: வென்ற பட்டியல்கள்",
    checkout_desc: "உங்கள் வென்ற ஏலங்களை மதிப்பாய்வு செய்து, நேரடி UPI மூலம் கட்டணம் செலுத்தவும்.",
    payments_needed: "செலுத்த வேண்டிய தொகைகள்",
    listing_title: "பட்டியல் தலைப்பு",
    seller: "விற்பனையாளர்",
    final_bid: "இறுதி ஏலத் தொகை",
    checkout_action: "செக்அவுட் நடவடிக்கை",
    initiate_settlement: "செட்டில்மென்ட் தொடங்கு",
    settlement_logs: "செட்டில்மென்ட் பதிவுகள்",
    transacted_amount: "பரிவர்த்தனை தொகை",
    settlement_receipt: "செட்டில்மென்ட் ரசீது",
    download_receipt: "ரசீது பதிவிறக்கு",
    live_transcript: "நேரடி பதிவு",
    no_won_items: "நிலுவையில் உள்ள ஏலங்கள் எதுவும் இல்லை.",
    no_settlement_logs: "முடிவடைந்த செட்டில்மென்ட் பதிவுகள் இல்லை.",
    find_users: "பயனர்களைத் தேடு",
    recent_searches: "சமீபத்திய தேடல்கள்",
    bidder_terminal: "ஏலதாரர் முனையம்",
    seller_console: "விற்பனையாளர் முனையம்",
    moderation_desk: "நிர்வாகி முனையம்",
    communications_hub: "செய்தி மையம்",
    profile_settings: "சுயவிவர அமைப்புகள்",
    live_telecasts: "நேரடி ஒளிபரப்புகள்",
    checkout_pay: "செக்அவுட் & கட்டணம்"
  },
  hi: {
    dashboard: "उपयोगकर्ता डैशबोर्ड",
    upload: "उत्पाद अपलोड",
    reels: "नीलामी रील्स",
    messages: "संदेश डीएम",
    settings: "सेटिंग्स पैनल",
    admin: "एडमिन डैशबोर्ड",
    list_product: "उत्पाद सूचीबद्ध करें",
    my_queue: "मेरी उत्पाद कतार",
    logout: "लॉग आउट करें",
    language: "ऐप की भाषा",
    placeholder_search: "कीवर्ड खोजें...",
    search: "खोजें",
    clear: "साफ करें",
    live_video: "लाइव वीडियो स्ट्रीमिंग नीलामी",
    traditional_live: "लाइव पारंपरिक नीलामी",
    wishlist: "मेरी इच्छा सूची",
    app_title: "एलाम रीयल-टाइम डिजिटल नीलामी एरिना",
    splash_sync: "एलाम फ्लोर सिंक्रोनाइज़ हो रहा है...",
    otp_email: "ईमेल सत्यापन",
    bio_modifiers: "सामाजिक प्रोफ़ाइल संपादित करें",
    update_password: "पासवर्ड अपडेट करें",
    active_listings: "सक्रिय लाइव लिस्टिंग",
    create_listing: "सूची बनाएं",
    checkout_title: "निपटान डेस्क: जीती गई लिस्टिंग",
    checkout_desc: "अपनी जीती गई नीलामी की समीक्षा करें और डायरेक्ट यूपीआई द्वारा भुगतान करें।",
    payments_needed: "सक्रिय भुगतान आवश्यक है",
    listing_title: "लिस्टिंग शीर्षक",
    seller: "विक्रेता",
    final_bid: "अंतिम बोली",
    checkout_action: "चेकआउट कार्रवाई",
    initiate_settlement: "निपटान शुरू करें",
    settlement_logs: "निपटान लॉग",
    transacted_amount: "लेन-देन की राशि",
    settlement_receipt: "निपटान रसीद",
    download_receipt: "रसीद डाउनलोड करें",
    live_transcript: "लाइव प्रतिलिपि",
    no_won_items: "कोई लंबित नीलामी नहीं मिली।",
    no_settlement_logs: "कोई पूर्ण निपटान लॉग नहीं मिला।",
    find_users: "उपयोगकर्ता खोजें",
    recent_searches: "हाल की खोजें",
    bidder_terminal: "बोलीदाता टर्मिनल",
    seller_console: "विक्रेता कंसोल",
    moderation_desk: "मॉडरेशन डेस्क",
    communications_hub: "संचार हब",
    profile_settings: "प्रोफ़ाइल सेटिंग्स",
    live_telecasts: "लाइव प्रसारण",
    checkout_pay: "चेकआउट और भुगतान"
  },
  ml: {
    dashboard: "ഉപയോക്തൃ ഡാഷ്‌ബോർഡ്",
    upload: "ഉൽപ്പന്ന അപ്‌ലോഡ്",
    reels: "ലേല റീലുകൾ",
    messages: "സന്ദേശങ്ങൾ",
    settings: "ക്രമീകരണങ്ങൾ",
    admin: "അഡ്മിൻ ഡാഷ്‌ബോർഡ്",
    list_product: "ഉൽപ്പന്നം ചേർക്കുക",
    my_queue: "എന്റെ ഉൽപ്പന്നങ്ങൾ",
    logout: "ലോഗ് ഔട്ട് ചെയ്യുക",
    language: "ആപ്പ് ഭാഷ",
    placeholder_search: "തിരയുക...",
    search: "തിരയുക",
    clear: "ശൂന്യമാക്കുക",
    live_video: "തത്സമയ വീഡിയോ ലേലം",
    traditional_live: "സാധാരണ തത്സമയ ലേലം",
    wishlist: "പ്രിയപ്പെട്ടവ",
    app_title: "ഏലം തത്സമയ ലേല വേദി",
    splash_sync: "സിൻക്രൊണൈസ് ചെയ്യുന്നു...",
    otp_email: "ഇമെയിൽ പരിശോധന",
    bio_modifiers: "പ്രൊഫൈൽ മാറ്റുക",
    update_password: "രഹസ്യവാക്ക് മാറ്റുക",
    active_listings: "സജീവ ലേലങ്ങൾ",
    create_listing: "ലേലം തുടങ്ങുക",
    checkout_pay: "ചെക്ക്ഔട്ട് & പേയ്‌മെന്റ്",
    find_users: "തിരയുക",
    recent_searches: "സമീപകാല തിരച്ചിലുകൾ"
  },
  te: {
    dashboard: "యూజర్ డ్యాష్‌బోర్డ్",
    upload: "ఉత్పత్తి అప్‌లోడ్",
    reels: "వేలం రీల్స్",
    messages: "సందేశాలు",
    settings: "సెట్టింగులు",
    admin: "అడ్మిన్ డ్యాష్‌బోర్డ్",
    list_product: "ఉత్పత్తిని జాబితా చేయి",
    my_queue: "నా ఉత్పత్తి క్యూ",
    logout: "లాగ్ అవుట్",
    language: "యాప్ భాష",
    placeholder_search: "శోధించండి...",
    search: "శోధన",
    clear: "క్లియర్",
    live_video: "లైవ్ వీడియో వేలం",
    traditional_live: "సాంప్రదాయ లైవ్ వేలం",
    wishlist: "నా కోరికల జాబితా",
    app_title: "ఏలం రియల్ టైమ్ డిజిటల్ వేలం అరేనా",
    splash_sync: "ఏలం సమకాలీకరణ...",
    otp_email: "ఈమెయిల్ ధృవీకరణ",
    bio_modifiers: "సామాజిక ప్రొఫైల్ సవరించండి",
    update_password: "పాస్‌వర్డ్‌ను అప్‌డేట్ చేయండి",
    active_listings: "క్రియాశీల ప్రత్యక్ష జాబితాలు",
    create_listing: "జాబితాను సృష్టించండి",
    checkout_pay: "చెక్‌అవుట్ & పేమెంట్",
    find_users: "వినియోగదారులను వెతకండి",
    recent_searches: "ఇటీవలి శోధనలు"
  },
  kn: {
    dashboard: "ಬಳಕೆದಾರರ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್",
    upload: "ಉತ್ಪನ್ನ ಅಪ್‌ಲೋಡ್",
    reels: "ಹರಾಜು ರೀಲ್ಸ್",
    messages: "ಸಂದೇಶಗಳು",
    settings: "ಸಂಯೋಜನೆಗಳು",
    admin: "ಅಡ್ಮಿನ್ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್",
    list_product: "ಉತ್ಪನ್ನ ಪಟ್ಟಿ ಮಾಡಿ",
    my_queue: "ನನ್ನ ಉತ್ಪನ್ನ ಸರತಿ",
    logout: "ಲಾಗ್ ಔಟ್",
    language: "ಅಪ್ಲಿಕೇಶನ್ ಭಾಷೆ",
    placeholder_search: "ಹುಡುಕಿ...",
    search: "ಹುಡುಕು",
    clear: "ತೆರವುಗೊಳಿಸಿ",
    live_video: "ಲೈವ್ ವಿಡಿಯೋ ಹರಾಜು",
    traditional_live: "ಸಾಂಪ್ರದಾಯಿಕ ಲೈವ್ ಹರಾಜು",
    wishlist: "ನನ್ನ ಇಚ್ಛೆಯ ಪಟ್ಟಿ",
    app_title: "ಏಲಂ ರಿಯಲ್-ಟೈಮ್ ಡಿಜಿಟಲ್ ಹರಾಜು ಅಖಾಡ",
    splash_sync: "ಸಮಕಾಲೀಕರಣಗೊಳ್ಳುತ್ತಿದೆ...",
    otp_email: "ಇಮೇಲ್ ಪರಿಶೀಲನೆ",
    bio_modifiers: "ಸಾಮಾಜಿಕ ಪ್ರೊಫೈಲ್ ಸಂಪಾದಿಸಿ",
    update_password: "ಪಾಸ್ವರ್ಡ್ ನವೀಕರಿಸಿ",
    active_listings: "ಸಕ್ರಿಯ ಲೈವ್ ಪಟ್ಟಿಗಳು",
    create_listing: "ಪಟ್ಟಿಯನ್ನು ರಚಿಸಿ"
  },
  es: {
    dashboard: "Panel de Usuario",
    upload: "Subir Producto",
    reels: "Reels de Subasta",
    messages: "Mensajería",
    settings: "Configuración",
    admin: "Panel de Admin",
    list_product: "Listar Producto",
    my_queue: "Mi Cola de Productos",
    logout: "Cerrar Sesión",
    language: "Idioma",
    placeholder_search: "Buscar...",
    search: "Buscar",
    clear: "Limpiar",
    live_video: "Subastas en Vivo",
    traditional_live: "Subastas Tradicionales",
    wishlist: "Lista de Deseos",
    app_title: "AELAM Arena de Subastas en Tiempo Real",
    splash_sync: "Sincronizando...",
    otp_email: "Verificación de Correo",
    bio_modifiers: "Editar Perfiles Sociales",
    update_password: "Actualizar Contraseña",
    active_listings: "Listados Activos en Vivo",
    create_listing: "Crear Listado"
  },
  fr: {
    dashboard: "Tableau de Bord",
    upload: "Publier Produit",
    reels: "Reels d'Enchères",
    messages: "Messagerie",
    settings: "Paramètres",
    admin: "Console Admin",
    list_product: "Lister Produit",
    my_queue: "Mes Produits",
    logout: "Déconnexion",
    language: "Langue",
    placeholder_search: "Rechercher...",
    search: "Recherche",
    clear: "Effacer",
    live_video: "Enchères Vidéo en Direct",
    traditional_live: "Enchères Traditionnelles",
    wishlist: "Liste d'Envies",
    app_title: "AELAM Arène d'Enchères en Temps Réel",
    splash_sync: "Synchronisation...",
    otp_email: "Vérification d'Email",
    bio_modifiers: "Modifier les profils sociaux",
    update_password: "Mettre à jour le mot de passe",
    active_listings: "Annonces actives en direct",
    create_listing: "Créer une annonce"
  }
};

// Custom helper format currency
const formatCurrency = (amount) => {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0
  }).format(amount);
};

// Sentiment analysis for comments & reviews (used in AuctionCard + live chat)
const analyzeSentiment = (text) => {
  const pos = ["great","excellent","good","love","amazing","trusted","fast","legit","genuine","recommend","perfect","authentic","safe","best","happy","reliable","smooth","honest","quality","worth"];
  const neg = ["scam","fake","bad","worst","fraud","slow","late","broken","damaged","poor","terrible","awful","avoid","suspicious","misleading","cheat","wrong","defective","useless","never"];
  const lower = (text || "").toLowerCase();
  const posScore = pos.filter(w => lower.includes(w)).length;
  const negScore = neg.filter(w => lower.includes(w)).length;
  if (posScore > negScore) return { label: "positive", emoji: "😊", color: "#10b981" };
  if (negScore > posScore) return { label: "negative", emoji: "😠", color: "#ef4444" };
  return { label: "neutral", emoji: "😐", color: "#9ca3af" };
};

// Calculate trust percentage score based on user star ratings
const calcTrustScore = (reviews = [], comments = [], postsCount = 1) => {
  if (postsCount === 0) return "—";
  if (!reviews || reviews.length === 0) return "—";
  const totalStars = reviews.reduce((acc, r) => acc + (r.rating || 5), 0);
  const avgStars = totalStars / reviews.length;
  const scorePercentage = Math.round((avgStars / 5) * 100);
  return `${scorePercentage}%`;
};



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
const AIBotWidget = ({ activeAuction, onFillBid, auctionsCount, token, onNavigate, onSearch, currentLanguage = "en" }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isMuted, setIsMuted] = useState(() => localStorage.getItem("aelam_ai_muted") === "true");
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
        speakTranslation(lastMsg.text, currentLanguage);
      }
    }
  }, [messages, isMuted, currentLanguage]);

  // Speech Recognition engine initialization
  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
      const rec = new SpeechRecognition();
      rec.continuous = false;
      rec.interimResults = false;
      switch (currentLanguage) {
        case "ta": rec.lang = "ta-IN"; break;
        case "hi": rec.lang = "hi-IN"; break;
        case "es": rec.lang = "es-ES"; break;
        case "fr": rec.lang = "fr-FR"; break;
        default: rec.lang = "en-US"; break;
      }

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

    const queryLower = voiceQuery.toLowerCase();
    if (queryLower.startsWith("go to seller") || queryLower === "sell") {
      setMessages((prev) => [...prev, { sender: "ai", text: "🚀 Opening Product Upload workspace.", navigateTarget: "seller" }]);
      if (onNavigate) onNavigate("seller");
      return;
    }
    if (queryLower.startsWith("go to settings") || queryLower === "settings") {
      setMessages((prev) => [...prev, { sender: "ai", text: "⚙️ Opening Settings panel.", navigateTarget: "settings" }]);
      if (onNavigate) onNavigate("settings");
      return;
    }

    fetch(`${API_URL}/api/auctions/ai-query`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`
      },
      body: JSON.stringify({ query: voiceQuery, language: currentLanguage })
    })
      .then(async (res) => {
        if (!res.ok) {
          const errText = await res.text();
          throw new Error(errText);
        }
        return res.json();
      })
      .then(async (data) => {
        let replyText = data.reply;
        if (currentLanguage && currentLanguage !== "en") {
          try {
            const transRes = await fetch(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(data.reply)}&langpair=en|${currentLanguage}`);
            if (transRes.ok) {
              const transData = await transRes.json();
              if (transData.responseData && transData.responseData.translatedText) {
                replyText = transData.responseData.translatedText;
              }
            }
          } catch (e) {
            console.error(e);
          }
        }
        setMessages((prev) => [...prev, { sender: "ai", text: replyText, navigateTarget: data.action }]);
        if (data.action && onNavigate) onNavigate(data.action);
      })
      .catch((err) => {
        console.error("Agent Speech Query Error: ", err);
        setMessages((prev) => [...prev, { sender: "ai", text: "I'm analyzing floor data. Ask me anything about platform auctions, highest bids, or direct UPI payments!" }]);
      });
  };


  // Update suggestions when active auction changes
  useEffect(() => {
    if (activeAuction) {
      const suggestedAdd = activeAuction.minIncrement * 3;
      const MathSuggestedTotal = activeAuction.currentBid + suggestedAdd;
      
      setMessages((prev) => [
        ...prev,
        {
          sender: "ai",
          text: `🎯 AI Recommendation: Bidding on '${activeAuction.title}' is active. Bidding speed is high! I recommend an increment of +${suggestedAdd} INR (Total: ${MathSuggestedTotal} INR) to lock in a 78% win chance.`,
          actionable: true,
          fillAmount: MathSuggestedTotal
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

    const queryLower = userMsg.toLowerCase();

    // Only intercept explicit navigation commands
    if (queryLower.startsWith("go to seller") || queryLower === "sell" || queryLower === "upload product") {
      setMessages((prev) => [...prev, { sender: "ai", text: "🚀 Opening the Product Upload workspace.", navigateTarget: "seller" }]);
      if (onNavigate) onNavigate("seller");
      return;
    }
    if (queryLower.startsWith("go to settings") || queryLower === "settings" || queryLower === "edit upi") {
      setMessages((prev) => [...prev, { sender: "ai", text: "⚙️ Opening Settings panel.", navigateTarget: "settings" }]);
      if (onNavigate) onNavigate("settings");
      return;
    }
    if (queryLower.startsWith("go to checkout") || queryLower === "checkout") {
      setMessages((prev) => [...prev, { sender: "ai", text: "💳 Opening Settlement Desk & Checkout.", navigateTarget: "checkout" }]);
      if (onNavigate) onNavigate("checkout");
      return;
    }
    if (queryLower.startsWith("go to reels") || queryLower === "reels") {
      setMessages((prev) => [...prev, { sender: "ai", text: "🎬 Opening Reels feed.", navigateTarget: "reels" }]);
      if (onNavigate) onNavigate("reels");
      return;
    }
    if (queryLower.startsWith("go to chat") || queryLower === "chat") {
      setMessages((prev) => [...prev, { sender: "ai", text: "💬 Opening Messaging inbox.", navigateTarget: "chat" }]);
      if (onNavigate) onNavigate("chat");
      return;
    }
    if (queryLower.startsWith("search ") || queryLower.startsWith("find ")) {
      const match = userMsg.match(/(?:search|find)\s+([a-zA-Z0-9\s]+)/i);
      const searchTarget = match ? match[1] : "iPhone";
      setMessages((prev) => [...prev, { sender: "ai", text: `🔍 Executing search query for "${searchTarget}"...`, navigateTarget: "bidder" }]);
      if (onSearch) onSearch(searchTarget);
      if (onNavigate) onNavigate("bidder");
      return;
    }

    // Query backend AI endpoint for real database-backed answers
    fetch(`${API_URL}/api/auctions/ai-query`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`
      },
      body: JSON.stringify({ query: userMsg, language: currentLanguage })
    })
      .then(async (res) => {
        if (!res.ok) {
          const errText = await res.text();
          throw new Error(errText);
        }
        return res.json();
      })
      .then(async (data) => {
        let replyText = data.reply;
        if (currentLanguage && currentLanguage !== "en") {
          try {
            const transRes = await fetch(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(data.reply)}&langpair=en|${currentLanguage}`);
            if (transRes.ok) {
              const transData = await transRes.json();
              if (transData.responseData && transData.responseData.translatedText) {
                replyText = transData.responseData.translatedText;
              }
            }
          } catch (e) {
            console.error(e);
          }
        }
        setMessages((prev) => [...prev, { sender: "ai", text: replyText, navigateTarget: data.action }]);
        if (data.action && onNavigate) onNavigate(data.action);
      })
      .catch((err) => {
        console.error("AI Query Error:", err);
        setMessages((prev) => [...prev, { sender: "ai", text: "I'm analyzing active floor listings and trade statistics. Feel free to ask about winners, highest bids, or direct UPI settlements!" }]);
      });
  };



  return (
    <div className="ai-bot-floating-container">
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
                onClick={() => {
                  const nextMute = !isMuted;
                  setIsMuted(nextMute);
                  localStorage.setItem("aelam_ai_muted", nextMute ? "true" : "false");
                }} 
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
                  {m.navigateTarget && (
                    <button 
                      onClick={() => { if (onNavigate) onNavigate(m.navigateTarget); }}
                      className="btn btn-primary"
                      style={{ padding: "6px 12px", fontSize: "11px", marginTop: "8px", width: "100%", textTransform: "uppercase", fontWeight: "bold", display: "flex", alignItems: "center", justifyContent: "center", gap: "6px" }}
                    >
                      🚀 Go to {m.navigateTarget} Workspace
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

// AuctionCard component with live ticking countdown timer, bid flash effect, real views/likes, and map location parsing
const AuctionCard = ({ auction, onBid, onHistory, currentUser, onApprove, onReject, onRemove, onAuthRedirect, onMessageSeller, onExtend, auctionComments, onAddComment, onNavigateToProfile, isWishlisted, onToggleWishlist, onPreviewImage, onLike }) => {

  const [timeLeft, setTimeLeft] = useState("");
  const [isEnded, setIsEnded] = useState(false);
  const [showComments, setShowComments] = useState(false);
  const [newCommentText, setNewCommentText] = useState("");
  const [postAnonymously, setPostAnonymously] = useState(false);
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
    const timer = setInterval(updateTimer, 1000);
    return () => clearInterval(timer);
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
      <div className="card-image-wrapper" style={{ position: "relative" }}>
        <span className={`card-badge-overlay badge ${getBadgeClass(isEnded && auction.status === "live" ? "ended" : auction.status)}`}>
          {isEnded && auction.status === "live" ? "ended" : auction.status}
        </span>
        {auction.suspicious && <span className="card-flag-overlay flag-suspicious">suspicious</span>}

        <div style={{ position: "absolute", bottom: "10px", left: "10px", display: "flex", gap: "6px", alignItems: "center", flexWrap: "wrap", zIndex: 10 }}>
          <span className="badge" style={{ background: "rgba(0,0,0,0.75)", color: "#e2e8f0", fontSize: "11px", display: "inline-flex", alignItems: "center", gap: "4px", backdropFilter: "blur(6px)" }}>
            <Eye size={12} color="var(--accent-cyan)" /> {auction.viewCount || 0} views
          </span>
          {isLive && (auction.viewerCount || 0) > 0 && (
            <span className="badge" style={{ background: "rgba(16, 185, 129, 0.85)", color: "white", fontSize: "11px", display: "inline-flex", alignItems: "center", gap: "4px", backdropFilter: "blur(6px)" }}>
              • {auction.viewerCount} watching
            </span>
          )}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              if (onLike) onLike(auction);
              else if (onAuthRedirect) onAuthRedirect();
            }}
            className="badge"
            style={{
              background: auction.isLiked ? "rgba(59, 130, 246, 0.88)" : "rgba(0,0,0,0.75)",
              color: "white",
              fontSize: "11px",
              display: "inline-flex",
              alignItems: "center",
              gap: "4px",
              border: "none",
              cursor: "pointer",
              backdropFilter: "blur(6px)"
            }}
            title={auction.isLiked ? "Unlike listing" : "Like listing"}
          >
            <ThumbsUp size={12} /> {auction.likeCount ?? auction.likesCount ?? 0}
          </button>
        </div>
        
        {/* Wishlist Heart Floating Overlay Button */}
        {onToggleWishlist && (
          <button 
            type="button"
            style={{ 
              position: "absolute", 
              top: "10px", 
              right: "10px", 
              background: isWishlisted ? "rgba(239, 68, 68, 0.9)" : "rgba(0, 0, 0, 0.65)", 
              border: "1px solid rgba(255,255,255,0.3)", 
              borderRadius: "50%", 
              width: "36px", 
              height: "36px", 
              display: "flex", 
              alignItems: "center", 
              justifyContent: "center", 
              cursor: "pointer", 
              zIndex: 15,
              transition: "all 0.2s ease"
            }} 
            onClick={(e) => {
              e.stopPropagation();
              onToggleWishlist(auction);
            }}
            title={isWishlisted ? "Remove from Wishlist" : "Save to Wishlist"}
          >
            <Heart size={18} fill={isWishlisted ? "#ffffff" : "none"} color="white" />
          </button>
        )}

        {auction.imageUrl ? (
          <img 
            src={`${API_URL}${auction.imageUrl}`} 
            alt={auction.title} 
            style={{ cursor: "pointer" }} 
            onClick={(e) => { e.stopPropagation(); onPreviewImage && onPreviewImage(`${API_URL}${auction.imageUrl}`); }}
            title="Click to view full resolution image"
          />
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
            Seller: <strong 
              style={{ color: "var(--primary)", cursor: "pointer", textDecoration: "underline" }} 
              onClick={() => onNavigateToProfile && onNavigateToProfile(auction.sellerId || auction.seller)}
            >
              {auction.seller}
            </strong>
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

              {/* Action buttons row with Message, Save Wishlist, and History */}
              <div style={{ display: "flex", gap: "6px" }}>
                {!isSeller ? (
                                      <>
                      <button className="btn btn-primary" style={{ padding: "8px 16px", flex: 1 }} onClick={() => onMessageSeller(auction)}>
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
  // Dynamic UI Translation State and Helper
  const [appLanguage, setAppLanguage] = useState(localStorage.getItem("aelam_app_lang") || "en");
  const t = (key) => {
    return (translations[appLanguage] && translations[appLanguage][key]) || translations["en"][key] || key;
  };

  const handleLanguageChange = (lang) => {
    setAppLanguage(lang);
    setMyLanguage(lang);
    localStorage.setItem("aelam_app_lang", lang);
    showToast(`App language changed to ${lang.toUpperCase()}`);
  };

  // Splash Screen Loading State
  const [splashActive, setSplashActive] = useState(true);

  // Navigation Routing States
  const [token, setToken] = useState(localStorage.getItem("aelam_token") || "");
  const [user, setUser] = useState(null);
  const [authTab, setAuthTab] = useState('login'); // 'login' | 'register' | 'otp' | 'forgot'
  const [showAuth, setShowAuth] = useState(false); // True = login screen, False = Landing page
  
  // Live Stream state declarations moved earlier
  const [activeLiveStreamId, setActiveLiveStreamId] = useState(null);
  const [activeLiveStreamProduct, setActiveLiveStreamProduct] = useState(null);
  const [signalrConnected, setSignalrConnected] = useState(false);
  const hubConnectionRef = useRef(null);
  const [showSettingsPass, setShowSettingsPass] = useState(false);
  const [showNewPass, setShowNewPass] = useState(false);
  const [showRegisterPass, setShowRegisterPass] = useState(false);
  const [showLoginPass, setShowLoginPass] = useState(false);

  // Connect to SignalR and manage real-time updates
  useEffect(() => {
    if (!token || !user) {
      // Clean up any existing connection when not authenticated
      if (hubConnectionRef.current) {
        hubConnectionRef.current.stop();
        hubConnectionRef.current = null;
      }
      setSignalrConnected(false);
      return;
    }

    // Build a new SignalR connection
    const connection = new signalR.HubConnectionBuilder()
      .withUrl(`${API_URL}/chathub`, { accessTokenFactory: () => token })
      .withAutomaticReconnect()
      .build();

    hubConnectionRef.current = connection;

    connection.start()
      .then(() => {
        setSignalrConnected(true);
        // Join the live auction chat group if an ID is present
        if (activeLiveStreamId) {
          connection.invoke('JoinAuctionChat', activeLiveStreamId).catch(() => {});
        }
        // Reset UI counters
        setLiveViewers(0);
        setLiveLikes(0);
        setLiveComments([]);
      })
      .catch(err => {
        if (err?.name !== 'AbortError' && !err?.message?.includes('stop() was called') && !err?.message?.includes('stopped during negotiation')) {
          console.error('SignalR connection error:', err);
        }
      });

    // Register listeners
    connection.on('ViewerCountUpdated', data => {
      if (data && data.viewerCount !== undefined) {
        setLiveViewers(data.viewerCount);
      }
    });
    connection.on('ViewerCount', count => {
      if (typeof count === 'number') setLiveViewers(count);
    });
    connection.on('LikeCountUpdated', data => {
      if (data && data.likes !== undefined) {
        setLiveLikes(data.likes);
      }
    });
    connection.on('LiveLikeCountUpdated', data => {
      if (data && data.likes !== undefined) {
        setLiveLikes(data.likes);
      }
    });
    connection.on('ReceiveStreamFrame', data => {
      if (data && (data.frameData || data.frame)) {
        setLiveFrameData(data.frameData || data.frame);
      }
    });
    connection.on('ReceiveAudioChunk', data => {
      if (data && data.audioData) {
        try {
          if (!window.liveAudioCtx || window.liveAudioCtx.state === 'closed') {
            window.liveAudioCtx = new (window.AudioContext || window.webkitAudioContext)();
          }
          const audioCtx = window.liveAudioCtx;
          if (audioCtx.state === 'suspended') {
            audioCtx.resume().catch(() => {});
          }

          const binary = atob(data.audioData);
          const bytes = new Uint8Array(binary.length);
          for (let i = 0; i < binary.length; i++) {
            bytes[i] = binary.charCodeAt(i);
          }
          const int16 = new Int16Array(bytes.buffer);
          const float32 = new Float32Array(int16.length);
          for (let i = 0; i < int16.length; i++) {
            float32[i] = int16[i] / 32768.0;
          }

          const buffer = audioCtx.createBuffer(1, float32.length, audioCtx.sampleRate);
          buffer.getChannelData(0).set(float32);

          const source = audioCtx.createBufferSource();
          source.buffer = buffer;
          source.connect(audioCtx.destination);
          source.start(0);
        } catch (e) {
          console.warn("Audio play error:", e);
        }
      }
    });


    connection.on('CommentHistory', data => {
      if (data && Array.isArray(data.comments)) {
        setLiveComments(data.comments);
      }
    });
    connection.on('ReceiveComment', data => {
      const commentObj = typeof data === 'object' ? data : { id: Date.now().toString(), sender: "Viewer", text: String(data) };
      const cItem = {
        id: commentObj.id || Date.now().toString(),
        sender: commentObj.sender || "Viewer",
        text: commentObj.text || "",
        timestamp: commentObj.timestamp || new Date().toISOString()
      };
      setLiveComments(prev => {
        if (cItem.id && prev.some(c => c.id === cItem.id)) return prev;
        return [...prev, cItem];
      });
      if (commentObj.auctionId) {
        setAuctionComments(prev => {
          const existing = prev[commentObj.auctionId] || [];
          if (existing.some(c => c.id === cItem.id || (c.sender === cItem.sender && c.text === cItem.text))) return prev;
          return { ...prev, [commentObj.auctionId]: [...existing, cItem] };
        });
      }
    });


    connection.on('CommentDeleted', data => {
      if (data && data.commentId) {
        setLiveComments(prev => prev.filter(c => c.id !== data.commentId));
      }
    });

    // New listener for real‑time payment status updates
    connection.on('PaymentStatusUpdated', data => {
      if (activePaymentOrder && data.orderId === activePaymentOrder.orderId) {
        setActivePaymentOrder(prev => ({ ...prev, status: data.status, transactionId: data.transactionId }));
        showToast(`Payment status updated: ${data.status}`);
      }
    });

    // Cleanup on component unmount or when dependencies change
    return () => {
      connection.off('ViewerCountUpdated');
      connection.off('LikeCountUpdated');
      connection.off('ReceiveComment');
      connection.off('CommentDeleted');
      connection.stop().catch(() => {});
      hubConnectionRef.current = null;
      setSignalrConnected(false);
    };
  }, [token, user]);

  // Real-time SignalR Auction Chat Room join / leave on room switch
  useEffect(() => {
    if (!activeLiveStreamId || !hubConnectionRef.current || hubConnectionRef.current.state !== "Connected") return;
    const streamIdNum = Number(activeLiveStreamId);

    hubConnectionRef.current.invoke('JoinAuctionChat', streamIdNum).catch(console.error);

    return () => {
      if (hubConnectionRef.current && hubConnectionRef.current.state === "Connected") {
        hubConnectionRef.current.invoke('LeaveAuctionChat', streamIdNum).catch(console.error);
      }
    };
  }, [activeLiveStreamId, signalrConnected]);




  // Form Input States
  const [authName, setAuthName] = useState("");
  const [authEmail, setAuthEmail] = useState("");
  const [authPhone, setAuthPhone] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [regAllowEmailNotifs, setRegAllowEmailNotifs] = useState(true);
  const [authOtpCode, setAuthOtpCode] = useState("");
  const [authMessage, setAuthMessage] = useState({ text: "", isError: false });
  const [resetPasswordOutput, setResetPasswordOutput] = useState("");
  
  // Resend OTP Cooldown timer
  const [otpCooldown, setOtpCooldown] = useState(0);

  // Theme states
  const [theme, setTheme] = useState(localStorage.getItem("theme") || "dark");

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("theme", theme);
  }, [theme]);

  // Social Profiles & Follows states
  const [viewProfileUser, setViewProfileUser] = useState(null);
  const [profileDetails, setProfileDetails] = useState(null);
  const [profileStats, setProfileStats] = useState({ followers: 0, following: 0 });
  const [profileAuctions, setProfileAuctions] = useState([]);
  const [followStatus, setFollowStatus] = useState("none");
  const [emailNotifEnabled, setEmailNotifEnabled] = useState(true);

  const handleToggleEmailNotifs = async (enabled) => {
    setEmailNotifEnabled(enabled);
    if (!token) return;
    try {
      await fetch(`${API_URL}/api/profiles/me`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ emailNotificationsEnabled: enabled })
      });
      showToast(enabled ? "📧 Email notifications enabled!" : "🔕 Email notifications disabled.");
    } catch (e) {
      console.error("Email notif toggle error:", e);
    }
  };

  // Instagram-style Followers / Following List Modal States
  const [followListModal, setFollowListModal] = useState(null); // 'followers' | 'following' | null
  const [followListData, setFollowListData] = useState([]);
  const [loadingFollowList, setLoadingFollowList] = useState(false);
  const [followListSearch, setFollowListSearch] = useState("");
  const [myFollowersCount, setMyFollowersCount] = useState(0);
  const [myFollowingCount, setMyFollowingCount] = useState(0);

  // Fetch logged-in user's real-time follower/following counts
  useEffect(() => {
    if (!token || !user) return;
    fetch(`${API_URL}/api/follows/my-followers`, {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then(res => res.json())
      .then(data => {
        if (data.followers) setMyFollowersCount(data.followers.length);
      })
      .catch(() => {});

    fetch(`${API_URL}/api/follows/my-following`, {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then(res => res.json())
      .then(data => {
        if (data.following) setMyFollowingCount(data.following.length);
      })
      .catch(() => {});
  }, [token, user]);

  const openFollowListModal = async (type, targetUserId) => {
    if (!targetUserId) return;
    setFollowListModal(type);
    setLoadingFollowList(true);
    setFollowListData([]);
    setFollowListSearch("");
    try {
      const res = await fetch(`${API_URL}/api/follows/${targetUserId}/${type}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
      if (res.ok) {
        const data = await res.json();
        setFollowListData(data[type] || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingFollowList(false);
    }
  };

  // User Search & Notification Follow Request States
  const [showUserSearchModal, setShowUserSearchModal] = useState(false);
  const [userSearchQuery, setUserSearchQuery] = useState("");
  const [userSearchResults, setUserSearchResults] = useState([]);
  const [loadingUserSearch, setLoadingUserSearch] = useState(false);
  const [recentSearches, setRecentSearches] = useState(() => {
    try { return JSON.parse(localStorage.getItem("aelam_recent_searches") || "[]"); } catch { return []; }
  });
  const [followRequests, setFollowRequests] = useState([]);

  const handleSaveRecentSearch = (userObj) => {
    if (!userObj || !userObj.id) return;
    setRecentSearches(prev => {
      const filtered = prev.filter(item => item.id !== userObj.id);
      const updated = [{
        id: userObj.id,
        name: userObj.name || userObj.username || "User",
        handle: userObj.handle || userObj.name || "user",
        avatarUrl: userObj.avatarUrl || userObj.avatar || ""
      }, ...filtered].slice(0, 10);
      localStorage.setItem("aelam_recent_searches", JSON.stringify(updated));
      return updated;
    });
  };

  const handleRemoveRecentSearch = (e, userId) => {
    e.stopPropagation();
    setRecentSearches(prev => {
      const updated = prev.filter(item => item.id !== userId);
      localStorage.setItem("aelam_recent_searches", JSON.stringify(updated));
      return updated;
    });
  };

  const handleClearRecentSearches = () => {
    setRecentSearches([]);
    localStorage.removeItem("aelam_recent_searches");
  };

  const fetchFollowRequests = async () => {
    if (!token || !user) return;
    try {
      const res = await fetch(`${API_URL}/api/follows/requests`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setFollowRequests(data.requests || []);
      }
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchFollowRequests();
  }, [token, user]);

  const handleAcceptFollowRequest = async (followerId) => {
    if (!token) return;
    try {
      const res = await fetch(`${API_URL}/api/follows/${followerId}/accept`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        showToast("🎉 Follow request accepted!");
        fetchFollowRequests();
        fetch(`${API_URL}/api/follows/my-followers`, { headers: { Authorization: `Bearer ${token}` } })
          .then(r => r.json())
          .then(d => d.followers && setMyFollowersCount(d.followers.length));
      } else {
        showToast("Failed to accept request.");
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleRejectFollowRequest = async (followerId) => {
    if (!token) return;
    try {
      const res = await fetch(`${API_URL}/api/follows/${followerId}/reject`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        showToast("Follow request rejected.");
        fetchFollowRequests();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleSearchUsers = async (query) => {
    setUserSearchQuery(query);
    setLoadingUserSearch(true);
    try {
      const res = await fetch(`${API_URL}/api/search/users?q=${encodeURIComponent(query)}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
      if (res.ok) {
        const data = await res.json();
        setUserSearchResults(data.users || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingUserSearch(false);
    }
  };

  const [showStartLiveModal, setShowStartLiveModal] = useState(false);
  const [liveComments, setLiveComments] = useState([]);
  const [liveCommentText, setLiveCommentText] = useState("");
  const [liveLikes, setLiveLikes] = useState(0);
  const [userLikedStreams, setUserLikedStreams] = useState(() => {
    try {
      const saved = localStorage.getItem("aelam_liked_streams");
      return saved ? new Set(JSON.parse(saved)) : new Set();
    } catch {
      return new Set();
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem("aelam_liked_streams", JSON.stringify([...userLikedStreams]));
    } catch (e) {
      console.error(e);
    }
  }, [userLikedStreams]);
  const [liveViewers, setLiveViewers] = useState(1);
  const liveVideoRef = useRef(null);
  const [localStream, setLocalStream] = useState(null);
  const liveStreamHubRef = useRef(null);
  const peerConnectionsRef = useRef({}); // viewerConnId -> RTCPeerConnection
  const localStreamRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const [isStreaming, setIsStreaming] = useState(false);
  const [rtcError, setRtcError] = useState("");
  const [liveFrameData, setLiveFrameData] = useState(null);
  const [isLiveMuted, setIsLiveMuted] = useState(false);



  // Product card comments state
  const [auctionComments, setAuctionComments] = useState({});

  // Checkout and Payments states
  const [wonAuctions, setWonAuctions] = useState([]);
  const [allPurchasedItems, setAllPurchasedItems] = useState([]);
  const [reviewedAuctionIds, setReviewedAuctionIds] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("aelam_reviewed_auctions") || "[]");
    } catch {
      return [];
    }
  });

  useEffect(() => {
    if (token) {
      fetch(`${API_URL}/api/Reviews/my-reviewed-auctions`, {
        headers: { Authorization: `Bearer ${token}` }
      })
        .then(res => res.json())
        .then(data => {
          if (data.auctionIds) {
            setReviewedAuctionIds(prev => {
              const combined = Array.from(new Set([...prev, ...data.auctionIds]));
              localStorage.setItem("aelam_reviewed_auctions", JSON.stringify(combined));
              return combined;
            });
          }
        })
        .catch(() => {});
    }
  }, [token]);


  const [activePaymentOrder, setActivePaymentOrder] = useState(null);
  const [uploadingReceipt, setUploadingReceipt] = useState(false);
  const [upiTxnId, setUpiTxnId] = useState("");
  const [upiScreenshot, setUpiScreenshot] = useState(null);
  const [myUpiId, setMyUpiId] = useState("");
  const [myQrCodeUrl, setMyQrCodeUrl] = useState("");
  const [savingUpi, setSavingUpi] = useState(false);
  const [uploadingQr, setUploadingQr] = useState(false);

  useEffect(() => {
    if (token && user) {
      fetch(`${API_URL}/api/profiles/${user.id}`, {
        headers: { Authorization: `Bearer ${token}` }
      })
        .then(res => res.json())
        .then(data => {
          if (data.profile) {
            if (data.profile.upiId) setMyUpiId(data.profile.upiId);
            if (data.profile.qrCodeUrl) setMyQrCodeUrl(data.profile.qrCodeUrl);
          }
        })
        .catch(err => console.error(err));

      fetchWonAuctions();
    }
  }, [token, user]);


  // Dashboard views & modal state
  const [currentView, setCurrentView] = useState("bidder"); // "seller", "bidder", "admin", "chat", "settings", "live", "checkout"
  const [bidderSearchQuery, setBidderSearchQuery] = useState("");
  const [wishlist, setWishlist] = useState([]);
  const [profileActiveTab, setProfileActiveTab] = useState("posts"); // "posts", "wishlist", "reviews"
  const [settingsActiveTab, setSettingsActiveTab] = useState("profile"); // "profile", "wishlist", "history", "security"
  const [auctions, setAuctions] = useState([]);
  const [selectedAuctionId, setSelectedAuctionId] = useState(null);
  const [bidHistory, setBidHistory] = useState([]);
  const [showHistoryModal, setShowHistoryModal] = useState(false);

  function fetchWonAuctions() {
    if (!token) return;
    fetch(`${API_URL}/api/payments/won-items`, {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data)) setWonAuctions(data);
      })
      .catch(err => console.error("Error fetching won items:", err));
  }


  useEffect(() => {
    if (currentView === "checkout" || currentView === "bidder") {
      fetchWonAuctions();
    }
  }, [currentView]);


  const toggleWishlist = (auc) => {
    setWishlist(prev => {
      const exists = prev.some(item => item.id === auc.id);
      if (exists) {
        showToast(`Removed '${auc.title}' from Wishlist`);
        return prev.filter(item => item.id !== auc.id);
      } else {
        showToast(`❤️ Added '${auc.title}' to Wishlist!`);
        return [...prev, auc];
      }
    });
  };

  // Bidding states
  const [biddingAuction, setBiddingAuction] = useState(null);
  const [bidAmount, setBidAmount] = useState(0);
  const [bidError, setBidError] = useState("");

  // Safe camera & mic access helper across browsers, HTTP IPs, and devices without a microphone
  const getSafeMediaStream = async (constraints = { video: { facingMode: "user" }, audio: true }) => {
    const requestMedia = async (c) => {
      if (navigator.mediaDevices && typeof navigator.mediaDevices.getUserMedia === "function") {
        return await navigator.mediaDevices.getUserMedia(c);
      }
      const legacyGetUserMedia = navigator.getUserMedia || navigator.webkitGetUserMedia || navigator.mozGetUserMedia || navigator.msGetUserMedia;
      if (legacyGetUserMedia) {
        return await new Promise((resolve, reject) => {
          legacyGetUserMedia.call(navigator, c, resolve, reject);
        });
      }
      throw new Error("Camera API blocked on HTTP IP. Open http://localhost:5173 (or HTTPS), or allow this origin in chrome://flags/#unsafely-treat-insecure-origin-as-secure");
    };

    try {
      return await requestMedia(constraints);
    } catch (err) {
      // Fallback to video-only if mic is missing or denied
      if (constraints?.audio) {
        try {
          return await requestMedia({ video: constraints.video || true, audio: false });
        } catch {
          throw err;
        }
      }
      throw err;
    }
  };

  useEffect(() => {
    let cancelled = false;
    const isHost = currentView === "live" && activeLiveStreamId && activeLiveStreamProduct &&
      String(activeLiveStreamProduct?.sellerId) === String(user?.id);

    if (isHost) {
      setRtcError("");
      getSafeMediaStream({ video: true, audio: true })
        .then(stream => {
          if (cancelled) {
            stream.getTracks().forEach(track => track.stop());
            return;
          }
          if (localStreamRef.current) {
            localStreamRef.current.getTracks().forEach(track => track.stop());
          }
          localStreamRef.current = stream;
          setLocalStream(stream);
          if (liveVideoRef.current) {
            liveVideoRef.current.srcObject = stream;
            liveVideoRef.current.play().catch(e => console.warn("Live video play error:", e));
          }
          setIsStreaming(true);
          if (liveStreamHubRef.current && liveStreamHubRef.current.state === "Connected") {
            liveStreamHubRef.current.invoke("StartStream", String(activeLiveStreamId)).catch(console.error);
            liveStreamHubRef.current.invoke("JoinRoom", String(activeLiveStreamId)).catch(console.error);
          }
          if (hubConnectionRef.current && hubConnectionRef.current.state === "Connected") {
            hubConnectionRef.current.invoke("JoinAuctionChat", Number(activeLiveStreamId)).catch(console.error);
          }
        })
        .catch(err => {
          if (cancelled) return;
          console.error("Failed to access camera/microphone:", err);
          const msg = err?.name === "NotAllowedError"
            ? "Camera permission denied. Allow camera access in your browser address bar."
            : err?.name === "NotFoundError"
              ? "No camera device found on this computer."
              : (err?.message || "Camera access failed.");
          setRtcError(msg);
          showToast(msg);
        });
    } else if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach(track => track.stop());
      localStreamRef.current = null;
      setLocalStream(null);
      setIsStreaming(false);
    }

    return () => {
      cancelled = true;
      if (localStreamRef.current && !isHost) {
        localStreamRef.current.getTracks().forEach(track => track.stop());
        localStreamRef.current = null;
      }
    };
  }, [currentView, activeLiveStreamId, activeLiveStreamProduct?.id, activeLiveStreamProduct?.sellerId, user?.id]);

  // Keep local camera stream bound to the <video> element after re-renders
  useEffect(() => {
    if (liveVideoRef.current && localStream && liveVideoRef.current.srcObject !== localStream) {
      liveVideoRef.current.srcObject = localStream;
      liveVideoRef.current.play().catch(() => {});
    }
  }, [localStream, currentView, activeLiveStreamId]);

  // WebRTC LiveStream Hub connection
  useEffect(() => {
    if (!token) return;
    const STUN = { iceServers: [{ urls: "stun:stun.l.google.com:19302" }, { urls: "stun:stun1.l.google.com:19302" }] };
    
    const lsHub = new signalR.HubConnectionBuilder()
      .withUrl(`${API_URL}/hubs/livestream`, { accessTokenFactory: () => token })
      .withAutomaticReconnect()
      .configureLogging(signalR.LogLevel.Warning)
      .build();

    // When we're a viewer and streamer sends us an offer
    lsHub.on("ReceiveOffer", async (sdpOffer, streamerConnId, auctionId) => {
      const pc = new RTCPeerConnection(STUN);
      peerConnectionsRef.current[streamerConnId] = pc;
      pc.ontrack = (ev) => {
        if (remoteVideoRef.current && ev.streams[0]) {
          remoteVideoRef.current.srcObject = ev.streams[0];
        }
      };
      pc.onicecandidate = (ev) => {
        if (ev.candidate) {
          lsHub.invoke("SendIceCandidate", streamerConnId, JSON.stringify(ev.candidate), ev.candidate.sdpMid, ev.candidate.sdpMLineIndex).catch(console.error);
        }
      };
      await pc.setRemoteDescription(new RTCSessionDescription(JSON.parse(sdpOffer)));
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      lsHub.invoke("SendAnswer", streamerConnId, JSON.stringify(answer)).catch(console.error);
    });

    // When we're a streamer and a viewer joins
    lsHub.on("ViewerJoined", async (viewerConnId, auctionId) => {
      if (!localStreamRef.current) return;
      const pc = new RTCPeerConnection(STUN);
      peerConnectionsRef.current[viewerConnId] = pc;
      localStreamRef.current.getTracks().forEach(track => pc.addTrack(track, localStreamRef.current));
      pc.onicecandidate = (ev) => {
        if (ev.candidate) {
          lsHub.invoke("SendIceCandidate", viewerConnId, JSON.stringify(ev.candidate), ev.candidate.sdpMid, ev.candidate.sdpMLineIndex).catch(console.error);
        }
      };
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      lsHub.invoke("SendOffer", viewerConnId, JSON.stringify(offer), auctionId).catch(console.error);
    });

    // Receive ICE candidates
    lsHub.on("ReceiveIceCandidate", async (candidateStr, sdpMid, sdpMLineIndex, fromConnId) => {
      const pc = peerConnectionsRef.current[fromConnId];
      if (pc) {
        try {
          await pc.addIceCandidate(new RTCIceCandidate({ candidate: JSON.parse(candidateStr), sdpMid, sdpMLineIndex }));
        } catch (e) { console.warn("ICE error:", e); }
      }
    });

    lsHub.on("ViewerCount", (count) => setLiveViewers(count));
    lsHub.on("ViewerCountUpdated", (data) => {
      if (data && data.viewerCount !== undefined) setLiveViewers(data.viewerCount);
    });
    lsHub.on("LiveLikeCountUpdated", (data) => {
      if (data && data.likes !== undefined) setLiveLikes(data.likes);
    });
    lsHub.on("LikeCountUpdated", (data) => {
      if (data && data.likes !== undefined) setLiveLikes(data.likes);
    });
    lsHub.on("ReceiveStreamFrame", (data) => {
      if (data && (data.frameData || data.frame)) setLiveFrameData(data.frameData || data.frame);
    });
    lsHub.on("ReceiveAudioChunk", (data) => {
      if (data && data.audioData) {
        try {
          if (!window.liveAudioCtx || window.liveAudioCtx.state === 'closed') {
            window.liveAudioCtx = new (window.AudioContext || window.webkitAudioContext)();
          }
          const audioCtx = window.liveAudioCtx;
          if (audioCtx.state === 'suspended') {
            audioCtx.resume().catch(() => {});
          }
          const binary = atob(data.audioData);
          const bytes = new Uint8Array(binary.length);
          for (let i = 0; i < binary.length; i++) {
            bytes[i] = binary.charCodeAt(i);
          }
          const int16 = new Int16Array(bytes.buffer);
          const float32 = new Float32Array(int16.length);
          for (let i = 0; i < int16.length; i++) {
            float32[i] = int16[i] / 32768.0;
          }
          const buffer = audioCtx.createBuffer(1, float32.length, audioCtx.sampleRate);
          buffer.getChannelData(0).set(float32);
          const source = audioCtx.createBufferSource();
          source.buffer = buffer;
          source.connect(audioCtx.destination);
          source.start(0);
        } catch (e) { console.warn("lsHub audio error:", e); }
      }
    });
    lsHub.on("StreamEnded", () => {
      if (remoteVideoRef.current) remoteVideoRef.current.srcObject = null;
      setActiveLiveStreamId(null);
      setActiveLiveStreamProduct(null);
      setIsStreaming(false);
      setLiveFrameData(null);
      showToast("🎥 Live stream has been ended by host.");
    });

    lsHub.on("ReceiveAnswer", async (sdpAnswer, viewerConnId) => {
      const pc = peerConnectionsRef.current[viewerConnId];
      if (pc) {
        await pc.setRemoteDescription(new RTCSessionDescription(JSON.parse(sdpAnswer)));
      }
    });

    lsHub.start().then(() => {
      liveStreamHubRef.current = lsHub;
      if (activeLiveStreamId) {
        lsHub.invoke("JoinRoom", String(activeLiveStreamId)).catch(() => {});
      }
    }).catch(err => {
      if (err?.name !== 'AbortError' && !err?.message?.includes('stop() was called') && !err?.message?.includes('stopped during negotiation')) {
        console.error('lsHub connection error:', err);
      }
    });

    return () => {
      lsHub.stop().catch(() => {});
      Object.values(peerConnectionsRef.current).forEach(pc => pc.close());
      peerConnectionsRef.current = {};
    };
  }, [token, activeLiveStreamId]);

  // Auto-join SignalR auction chat & live stream rooms whenever user enters an active telecast
  useEffect(() => {
    if (activeLiveStreamId) {
      const numId = Number(activeLiveStreamId);
      const strId = String(activeLiveStreamId);

      setLiveFrameData(null);

      if (hubConnectionRef.current && hubConnectionRef.current.state === "Connected") {
        hubConnectionRef.current.invoke("JoinAuctionChat", numId).catch(console.error);
      }
      if (liveStreamHubRef.current && liveStreamHubRef.current.state === "Connected") {
        liveStreamHubRef.current.invoke("JoinRoom", strId).catch(console.error);
      }
    }

    return () => {
      if (activeLiveStreamId && hubConnectionRef.current && hubConnectionRef.current.state === "Connected") {
        hubConnectionRef.current.invoke("LeaveAuctionChat", Number(activeLiveStreamId)).catch(console.error);
      }
    };
  }, [activeLiveStreamId, signalrConnected]);

  // Real-time camera frame broadcast over SignalR for cross-computer IP telecasts
  useEffect(() => {
    let frameInterval = null;
    let hiddenVideo = null;

    if (isStreaming && activeLiveStreamId && localStreamRef.current) {
      hiddenVideo = document.createElement("video");
      hiddenVideo.muted = true;
      hiddenVideo.playsInline = true;
      hiddenVideo.srcObject = localStreamRef.current;
      hiddenVideo.play().catch(() => {});

      const canvas = document.createElement("canvas");
      canvas.width = 320;
      canvas.height = 240;
      const ctx = canvas.getContext("2d");

      frameInterval = setInterval(() => {
        const v = hiddenVideo || liveVideoRef.current;
        if (v) {
          if (v.paused) v.play().catch(() => {});
          if (v.readyState >= 1 || v.videoWidth > 0) {
            ctx.drawImage(v, 0, 0, 320, 240);
            const frameBase64 = canvas.toDataURL("image/jpeg", 0.45);
            if (hubConnectionRef.current && hubConnectionRef.current.state === "Connected") {
              hubConnectionRef.current.invoke("BroadcastStreamFrame", Number(activeLiveStreamId), frameBase64).catch(() => {});
            }
            if (liveStreamHubRef.current && liveStreamHubRef.current.state === "Connected") {
              liveStreamHubRef.current.invoke("BroadcastStreamFrame", String(activeLiveStreamId), frameBase64).catch(() => {});
            }
          }
        }
      }, 100);
    }

    return () => {
      if (frameInterval) clearInterval(frameInterval);
      if (hiddenVideo) {
        hiddenVideo.srcObject = null;
        hiddenVideo = null;
      }
    };
  }, [isStreaming, activeLiveStreamId, localStream]);



  // Real-time microphone audio chunk broadcast over SignalR for seller voice

  useEffect(() => {
    let audioCtx = null;
    let source = null;
    let processor = null;

    if (isStreaming && activeLiveStreamId && localStreamRef.current) {
      try {
        const audioTrack = localStreamRef.current.getAudioTracks()[0];
        if (audioTrack && audioTrack.enabled) {
          const audioStream = new MediaStream([audioTrack]);
          audioCtx = new (window.AudioContext || window.webkitAudioContext)();
          source = audioCtx.createMediaStreamSource(audioStream);
          processor = audioCtx.createScriptProcessor(4096, 1, 1);

          source.connect(processor);
          processor.connect(audioCtx.destination);

          processor.onaudioprocess = (e) => {
            const inputData = e.inputBuffer.getChannelData(0);
            
            const pcm16 = new Int16Array(inputData.length);
            let hasSound = false;
            for (let i = 0; i < inputData.length; i++) {
              const sample = Math.max(-1, Math.min(1, inputData[i]));
              if (Math.abs(sample) > 0.005) hasSound = true;
              pcm16[i] = sample < 0 ? sample * 0x8000 : sample * 0x7FFF;
            }

            if (hasSound) {
              const bytes = new Uint8Array(pcm16.buffer);
              let binary = '';
              for (let i = 0; i < bytes.byteLength; i++) {
                binary += String.fromCharCode(bytes[i]);
              }
              const base64Audio = btoa(binary);
              if (hubConnectionRef.current && hubConnectionRef.current.state === "Connected") {
                hubConnectionRef.current.invoke("BroadcastAudioChunk", Number(activeLiveStreamId), base64Audio).catch(() => {});
              }
              if (liveStreamHubRef.current && liveStreamHubRef.current.state === "Connected") {
                liveStreamHubRef.current.invoke("BroadcastAudioChunk", String(activeLiveStreamId), base64Audio).catch(() => {});
              }
            }
          };
        }
      } catch (err) {
        console.warn("Seller microphone audio setup error:", err);
      }
    }

    return () => {
      if (processor) {
        processor.disconnect();
        processor.onaudioprocess = null;
      }
      if (source) source.disconnect();
      if (audioCtx) {
        audioCtx.close().catch(() => {});
      }
    };
  }, [isStreaming, activeLiveStreamId]);


  // Camera track safety cleanup effect: Stops camera hardware when leaving live telecast
  useEffect(() => {
    if (!activeLiveStreamId || currentView !== "live") {
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((track) => {
          track.stop();
          track.enabled = false;
        });
        localStreamRef.current = null;
      }
      if (liveVideoRef.current) {
        liveVideoRef.current.srcObject = null;
      }
      setIsStreaming(false);
    }
  }, [activeLiveStreamId, currentView]);





  // Seller Listing state
  const [uploadTitle, setUploadTitle] = useState("");
  const [uploadCategory, setUploadCategory] = useState("Electronics");
  const [uploadMaxBidders, setUploadMaxBidders] = useState("");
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
  const [uploadSellerUpi, setUploadSellerUpi] = useState("");
  const [uploadPaymentMode, setUploadPaymentMode] = useState('upi'); // 'upi' | 'qr' | 'both'
  const [uploadQrFile, setUploadQrFile] = useState(null);

  // Settings states: password updates and profile changes
  const [settingsCurrentPass, setSettingsCurrentPass] = useState("");
  const [settingsNewPass, setSettingsNewPass] = useState("");
  const [settingsMessage, setSettingsMessage] = useState({ text: "", isError: false });
  const [passwordHistory, setPasswordHistory] = useState([]);
  const [deactivatePassword, setDeactivatePassword] = useState("");
  const [deactivateConfirmOpen, setDeactivateConfirmOpen] = useState(false);
  const [deactivateLoading, setDeactivateLoading] = useState(false);
  const [deactivateMessage, setDeactivateMessage] = useState({ text: "", isError: false });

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
  const [chatUserSearchQuery, setChatUserSearchQuery] = useState("");
  const [chatDirectoryUsers, setChatDirectoryUsers] = useState([]);
  const [showChatUserDropdown, setShowChatUserDropdown] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const [xmppStatus, setXmppStatus] = useState("disconnected");
  const xmppClientRef = useRef(null);

  // Real Platform Stats from MySQL
  const [platformStats, setPlatformStats] = useState({
    liveAuctionsCount: 0,
    activeTradersCount: 0,
    totalBidsCount: 0,
    totalViewsCount: 0,
    totalLikesCount: 0,
    onlineUsersCount: 0,
    latencyMs: null
  });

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

  const [toastMessage, setToastMessage] = useState("");
  const [previewImageUrl, setPreviewImageUrl] = useState(null);


  // Recommendations & Review States
  const [recommendations, setRecommendations] = useState([]);
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [reviewTarget, setReviewTarget] = useState(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState("");
  const [profileReviews, setProfileReviews] = useState([]);
  const [profileReviewStats, setProfileReviewStats] = useState({ averageRating: 0, totalReviews: 0 });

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

  // Fetch auctions (with optional auth token so sellers see their queue and real isLiked state)
  const loadAuctions = () => {
    fetch(`${API_URL}/api/auctions`, {
      headers: token ? { "Authorization": `Bearer ${token}` } : {}
    })
      .then((res) => res.json())
      .then((data) => {
        const list = data.auctions || [];
        setAuctions(list);
        const likedIds = list.filter((a) => a.isLiked).map((a) => Number(a.id));
        setUserLikedStreams(new Set(likedIds));
      })
      .catch((err) => console.error("Error loading auctions:", err));
  };

  // Fetch real platform statistics & measure actual API response latency
  const loadPlatformStats = async () => {
    const start = performance.now();
    try {
      const res = await fetch(`${API_URL}/api/auctions/stats`);
      if (res.ok) {
        const data = await res.json();
        const elapsed = Math.max(1, Math.round(performance.now() - start));
        setPlatformStats({ ...data, latencyMs: elapsed });
      }
    } catch (err) {
      console.error("Error loading platform stats:", err);
    }
  };

  // Fetch persisted user notifications
  const loadNotifications = async () => {
    if (!token) return;
    try {
      const res = await fetch(`${API_URL}/api/notifications`, {
        headers: { "Authorization": `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setNotifications(data.notifications || []);
      }
    } catch (err) {
      console.error("Error loading notifications:", err);
    }
  };

  // Record unique view on an auction in MySQL
  const recordAuctionView = async (auctionId) => {
    if (!auctionId) return;
    let visitorKey = localStorage.getItem("aelam_visitor_key");
    if (!visitorKey) {
      visitorKey = `v_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
      localStorage.setItem("aelam_visitor_key", visitorKey);
    }
    try {
      const res = await fetch(`${API_URL}/api/auctions/${auctionId}/view?visitorKey=${encodeURIComponent(visitorKey)}`, {
        method: "POST",
        headers: token ? { "Authorization": `Bearer ${token}` } : {}
      });
      if (res.ok) {
        const data = await res.json();
        setAuctions((prev) => prev.map((a) => a.id === auctionId ? { ...a, viewCount: data.viewCount } : a));
      }
    } catch (err) {
      console.error("Error recording view:", err);
    }
  };

  // Toggle unique persisted Like on an auction
  const handleToggleAuctionLike = async (auction) => {
    if (!auction) return;
    if (!token) {
      triggerAuthWindow();
      return;
    }
    try {
      const res = await fetch(`${API_URL}/api/auctions/${auction.id}/like`, {
        method: "POST",
        headers: { "Authorization": `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setAuctions((prev) => prev.map((a) =>
          a.id === auction.id ? { ...a, likeCount: data.likeCount, likesCount: data.likeCount, isLiked: data.isLiked } : a
        ));
        if (activeLiveStreamId === auction.id) {
          setLiveLikes(data.likeCount);
          setActiveLiveStreamProduct((prev) => prev ? { ...prev, likeCount: data.likeCount, isLiked: data.isLiked } : prev);
        }
        setUserLikedStreams((prev) => {
          const next = new Set(prev);
          if (data.isLiked) next.add(auction.id);
          else next.delete(auction.id);
          return next;
        });
      }
    } catch (err) {
      console.error("Error toggling like:", err);
    }
  };

  // Fetch ML Recommendations for bidder dashboard
  useEffect(() => {
    if (!token) return;
    fetch(`${API_URL}/api/Search/recommendations`, {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then(res => res.json())
      .then(data => {
        const list = Array.isArray(data?.auctions) ? data.auctions : (Array.isArray(data) ? data : []);
        setRecommendations(list);
      })
      .catch(() => {});
  }, [token]);

  const loadWonAuctions = async () => {
    if (!token) return;
    try {
      const response = await fetch(`${API_URL}/api/payments/my-transactions`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (response.ok) {
        const contentType = response.headers.get("content-type");
        if (contentType && contentType.includes("application/json")) {
          const data = await response.json();
          const buyerTx = data.asBuyer || [];
          setAllPurchasedItems(buyerTx);
          const pendingWon = buyerTx.filter(t => t.status === "pending");
          setWonAuctions(pendingWon);
        }
      }
    } catch (e) {
      console.error("Failed to load won auctions:", e);
    }
  };


  const handleAddAuctionComment = (auctionId, text, isAnonymous = false) => {
    const sender = isAnonymous ? "Anonymous" : (user ? user.name : "Viewer");
    const newComment = {
      id: Date.now().toString(),
      sender,
      text,
      timestamp: new Date().toISOString()
    };
    setAuctionComments(prev => ({
      ...prev,
      [auctionId]: [...(prev[auctionId] || []), newComment]
    }));
    if (hubConnectionRef.current && hubConnectionRef.current.state === "Connected") {
      hubConnectionRef.current.invoke("SendComment", Number(auctionId), sender, text)
        .catch(err => console.error("SignalR broadcast comment error:", err));
    }
    showToast("💬 Comment posted!");
  };


  const handleNavigateToProfile = async (userId) => {
    if (!userId) return;

    // Resolve identifier (ID, object, or username string)
    const resolvedId = typeof userId === 'object' ? (userId.id || userId.userId) : userId;
    const matchedSeller = auctions.find((a) => a.sellerId === Number(resolvedId) && a.seller)?.seller;
    const resolvedName = typeof userId === 'object' 
      ? userId.name 
      : (typeof userId === 'string' && isNaN(Number(userId))) 
        ? userId 
        : (matchedSeller || "Loading...");

    const fallbackUser = (user && (user.id === resolvedId || user.name === resolvedName))
      ? user
      : { id: resolvedId, name: resolvedName, role: "user" };

    // Instantly show profile modal without fake placeholder stats
    setViewProfileUser(fallbackUser);
    setProfileDetails({ bio: "", isPrivate: false, avatarUrl: "", coverUrl: "" });
    setProfileStats({ followers: 0, following: 0, totalProducts: 0, soldProducts: 0, activeAuctions: 0 });
    setProfileAuctions(auctions.filter(a => a.sellerId === resolvedId || a.seller === resolvedName));

    try {
      const response = await fetch(`${API_URL}/api/profiles/${resolvedId}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
      if (response.ok) {
        const data = await response.json();
        if (data.user) setViewProfileUser(data.user);
        if (data.profile) {
          setProfileDetails(data.profile);
          if (data.profile.emailNotificationsEnabled !== undefined) {
            setEmailNotifEnabled(data.profile.emailNotificationsEnabled);
          }
        }
        if (data.stats) setProfileStats(data.stats);
        if (data.followStatus) setFollowStatus(data.followStatus);
        fetchProfileReviews(resolvedId);

        const feedResponse = await fetch(`${API_URL}/api/profiles/${resolvedId}/feed`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {}
        });
        if (feedResponse.ok) {
          const feedData = await feedResponse.json();
          setProfileAuctions(feedData.auctions || []);
        }
      }
    } catch (e) {
      console.warn("Profile API sync notice:", e);
    }
  };


  const handleUploadAvatarFile = async (e) => {
    const file = e.target.files[0];
    if (!file || !token) return;
    const formData = new FormData();
    formData.append("file", file);
    try {
      const res = await fetch(`${API_URL}/api/Profiles/upload-avatar`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: formData
      });
      if (res.ok) {
        const data = await res.json();
        setProfileDetails(prev => ({ ...prev, avatarUrl: data.avatarUrl }));
        showToast("📸 Profile photo updated!");
      } else {
        showToast("Failed to upload profile picture.");
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleUploadCoverFile = async (e) => {
    const file = e.target.files[0];
    if (!file || !token) return;
    const formData = new FormData();
    formData.append("file", file);
    try {
      const res = await fetch(`${API_URL}/api/Profiles/upload-cover`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: formData
      });
      if (res.ok) {
        const data = await res.json();
        setProfileDetails(prev => ({ ...prev, coverUrl: data.coverUrl }));
        showToast("🖼️ Cover photo updated!");
      } else {
        showToast("Failed to upload cover picture.");
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleFollowToggle = async (targetUserId) => {
    if (!token) {
      triggerAuthWindow();
      return;
    }
    const isFollowing = followStatus === "accepted" || followStatus === "pending";
    const method = isFollowing ? "DELETE" : "POST";
    try {
      const response = await fetch(`${API_URL}/api/follows/${targetUserId}`, {
        method,
        headers: { Authorization: `Bearer ${token}` }
      });
      if (response.ok) {
        const data = await response.json();
        showToast(data.message);
        handleNavigateToProfile(targetUserId);
      } else {
        const err = await response.json();
        showToast(err.error || "Action failed.");
      }
    } catch (e) {
      console.error("Follow error:", e);
    }
  };

  const handleFollowToggleInList = async (targetUserId, currentIsFollowing) => {
    if (!token) {
      triggerAuthWindow();
      return;
    }
    const method = currentIsFollowing ? "DELETE" : "POST";
    try {
      const response = await fetch(`${API_URL}/api/follows/${targetUserId}`, {
        method,
        headers: { Authorization: `Bearer ${token}` }
      });
      if (response.ok) {
        const data = await response.json();
        showToast(data.message);
        setFollowListData(prev => prev.map(item => item.id === targetUserId ? { ...item, isFollowing: !currentIsFollowing } : item));
        if (user) {
          fetch(`${API_URL}/api/follows/my-following`, { headers: { Authorization: `Bearer ${token}` } })
            .then(res => res.json())
            .then(d => d.following && setMyFollowingCount(d.following.length));
        }
      } else {
        const err = await response.json();
        showToast(err.error || "Action failed.");
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleSelectPaymentOrder = async (wonItem) => {
    try {
      const aId = wonItem.auctionId || wonItem.id;
      const response = await fetch(`${API_URL}/api/payments/create-order`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          auctionId: aId,
          paymentMethod: "upi",
          paymentMode: wonItem.paymentMode || "upi"
        })
      });
      if (response.ok) {
        const data = await response.json();
        setActivePaymentOrder({
          ...data,
          transactionId: wonItem.id,
          auctionId: aId,
          auctionTitle: wonItem.auctionTitle || wonItem.title,
          sellerName: wonItem.otherParty || wonItem.sellerName,
          paymentMode: wonItem.paymentMode || "upi",
          amount: wonItem.amount
        });
        showToast(`💳 Settlement Initiated for ${wonItem.auctionTitle || wonItem.title || "Won Item"}`);
      } else {
        const err = await response.json();
        showToast(err.error || "Failed to initiate payment routing.");
      }
    } catch (e) {
      console.error("Create payment error:", e);
    }
  };

  // Confirm COD payment by invoking backend endpoint
  const handleConfirmCod = async () => {
    if (!activePaymentOrder) return;
    try {
      const response = await fetch(`${API_URL}/api/payments/cod-complete`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          auctionId: activePaymentOrder.auctionId
        })
      });
      if (response.ok) {
        const data = await response.json();
        showToast(data.message || "COD payment recorded successfully.");
        if (activePaymentOrder) {
          setReviewTarget({ sellerId: activePaymentOrder.sellerId, auctionId: activePaymentOrder.auctionId });
          setShowReviewModal(true);
        }
        fetchWonAuctions();
        setActivePaymentOrder(null);
      } else {
        const err = await response.json();
        showToast(err.error || "Failed to record COD payment.");
      }
    } catch (e) {
      console.error("COD error:", e);
      showToast("Error recording COD payment.");
    }
  };

  const handleVerifyMockPayment = async () => {
    if (!activePaymentOrder) return;
    setUploadingReceipt(true);
    try {
      const response = await fetch(`${API_URL}/api/payments/verify-proof`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          auctionId: activePaymentOrder.auctionId,
          txnId: upiTxnId || `pay_mock_${Math.random().toString(36).substring(7)}`
        })
      });
      if (response.ok) {
        showToast("🎉 Payment settlement verified and confirmed!");
        if (activePaymentOrder) {
          setReviewTarget({ sellerId: activePaymentOrder.sellerId, auctionId: activePaymentOrder.auctionId });
          setShowReviewModal(true);
        }
        setActivePaymentOrder(null);
        setUpiTxnId("");
        fetchWonAuctions();
        loadAuctions();
      } else {
        showToast("Failed to verify transaction. Try again.");
      }
    } catch (e) {
      console.error("Verify payment error:", e);
    } finally {
      setUploadingReceipt(false);
    }
  };


  const handlePlaceLiveBid = (amount) => {
    if (!activeLiveStreamProduct) return;
    fetch(`${API_URL}/api/auctions/${activeLiveStreamProduct.id}/bid`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({ amount })
    })
      .then(res => {
        if (res.ok) {
          showToast("Live Bid Submitted!");
          setActiveLiveStreamProduct(prev => ({ ...prev, currentBid: amount }));
        } else {
          res.json().then(err => showToast(err.error || "Bid rejected"));
        }
      })
      .catch(err => console.error(err));
  };

  // Gallery Lightbox Modal state
  const [selectedGalleryAuction, setSelectedGalleryAuction] = useState(null);
  const [galleryActiveIndex, setGalleryActiveIndex] = useState(0);

  const handleDownloadReceipt = (tx) => {
    const printWindow = window.open("", "_blank");
    if (!printWindow) {
      showToast("Pop-up blocked. Please allow pop-ups to download PDF receipt.");
      return;
    }

    const htmlContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>AELAM Official Payment Receipt - #${tx.auctionId}</title>
        <style>
          body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; padding: 40px; color: #1e293b; line-height: 1.6; background: #f8fafc; }
          .receipt-box { max-width: 650px; margin: auto; background: white; border: 2px solid #6366f1; border-radius: 12px; padding: 32px; box-shadow: 0 10px 25px rgba(0,0,0,0.1); }
          .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #e2e8f0; padding-bottom: 20px; margin-bottom: 20px; }
          .logo { font-size: 26px; font-weight: 800; color: #6366f1; letter-spacing: -0.02em; }
          .badge { background: #10b981; color: white; padding: 6px 14px; border-radius: 20px; font-size: 12px; font-weight: bold; }
          .table-details { width: 100%; border-collapse: collapse; margin: 20px 0; }
          .table-details th, .table-details td { padding: 12px; border-bottom: 1px solid #f1f5f9; text-align: left; font-size: 14px; }
          .table-details th { color: #64748b; font-weight: 600; width: 40%; }
          .footer { text-align: center; margin-top: 30px; font-size: 12px; color: #94a3b8; border-top: 1px dashed #cbd5e1; padding-top: 16px; }
        </style>
      </head>
      <body>
        <div class="receipt-box">
          <div class="header">
            <div>
              <div class="logo">AELAM MARKETPLACE</div>
              <span style="font-size: 12px; color: #64748b;">Official Tax Invoice & Settlement Receipt</span>
            </div>
            <span class="badge">VERIFIED & COMPLETED</span>
          </div>

          <table class="table-details">
            <tr><th>Receipt Reference:</th><td>REC-${Math.random().toString(36).substring(4).toUpperCase()}</td></tr>
            <tr><th>Transaction ID:</th><td>${tx.transactionId || tx.paymentId || 'TXN_AELAM_' + tx.auctionId}</td></tr>
            <tr><th>Settlement Date:</th><td>${new Date(tx.completedAt || Date.now()).toLocaleString()}</td></tr>
            <tr><th>Product Asset:</th><td><strong>${tx.auctionTitle || 'Auction Asset'}</strong></td></tr>
            <tr><th>Listing Category:</th><td>${tx.category || 'Verified Listing'}</td></tr>
            <tr><th>Winning Amount Paid:</th><td><strong style="font-size: 18px; color: #10b981;">₹${(tx.amount || 0).toLocaleString('en-IN')} INR</strong></td></tr>
            <tr><th>Seller Name:</th><td>${tx.sellerName || tx.otherParty || 'Verified Seller'}</td></tr>
            <tr><th>Buyer Name:</th><td>${user?.name || 'Authenticated Winner'}</td></tr>
            <tr><th>Payment Protocol:</th><td>${tx.paymentMethod === 'cod' ? 'Cash on Delivery (COD)' : 'Direct Real-Time UPI Settlement'}</td></tr>
          </table>

          <div class="footer">
            Thank you for bidding on AELAM Real-Time Auction Platform.<br/>
            For support or verification queries, contact aelamapplication@gmail.com
          </div>
        </div>
        <script>
          window.onload = function() {
            window.print();
          };
        </script>
      </body>
      </html>
    `;

    printWindow.document.write(htmlContent);
    printWindow.document.close();
    showToast("PDF Receipt generated. Document ready to print.");
  };


  const handleDownloadLiveTranscript = (tx) => {
    const commentsText = liveComments.length === 0 
      ? "No live comments or chat logs recorded for this telecast session." 
      : liveComments.map(c => `[Comment] ${c.sender}: ${c.text}`).join("\n");
    
    const transcriptContent = `
=======================================================
          AELAM LIVE BROADCAST & TRADE TRANSCRIPT       
=======================================================
Session ID:     SESS-${Math.random().toString(36).substring(4).toUpperCase()}
Trade Title:    ${tx.auctionTitle}
Broadcast Host: ${tx.sellerName}
Winner/Buyer:   ${user?.name || 'Authorized Buyer'}
Final Trade:    ${formatCurrency(tx.amount)}
Settlement:     ${tx.paymentMode === 'cod' ? 'Cash on Delivery' : 'Direct UPI Routing (VERIFIED & COMPLETED)'}
Transaction ID: ${tx.paymentId || 'N/A'}
Date:           ${new Date().toLocaleString()}

--- LIVE CHAT STREAM HISTORY ---
${commentsText}

-------------------------------------------------------
Generated by AELAM Real-Time System. Secure WebRTC Session.
=======================================================
`;
    const blob = new Blob([transcriptContent], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `AELAM_Live_Transcript_${tx.auctionId}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast("Live session transcript downloaded!");
  };

  const activeSessionRef = useRef(activeSession);
  const auctionsRef = useRef(auctions);
  const activeLiveStreamIdRef = useRef(activeLiveStreamId);

  useEffect(() => { activeSessionRef.current = activeSession; }, [activeSession]);
  useEffect(() => { auctionsRef.current = auctions; }, [auctions]);
  useEffect(() => { activeLiveStreamIdRef.current = activeLiveStreamId; }, [activeLiveStreamId]);

  useEffect(() => {
    loadAuctions();
    loadPlatformStats();
    if (token) {
      loadWonAuctions();
      loadNotifications();
    }
    const interval = setInterval(() => {
      loadAuctions();
      loadPlatformStats();
      if (token) loadWonAuctions();
    }, 45000);
    return () => clearInterval(interval);
  }, [token]);

  // Connect SignalR once per authenticated user session (never reconnect on state/chat/auction updates)
  useEffect(() => {
    if (!token || !user?.id) {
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
      const matchedAuction = auctionsRef.current.find((a) => a.id === data.auctionId);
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
      ].slice(0, 15));

      setAuctions((prev) =>
        prev.map((a) =>
          a.id === data.auctionId
            ? {
                ...a,
                currentBid: data.amount,
                bidCount: data.bidCount !== undefined ? data.bidCount : (a.bidCount + 1)
              }
            : a
        )
      );
      loadPlatformStats();
      showToast(`New Bid on ${title}: ${formatCurrency(data.amount)} by ${data.bidder}`);
    });

    // Real-time Views / Likes / Active Watchers sync across all clients
    connection.on("AuctionEngagementUpdated", (data) => {
      if (!data || !data.auctionId) return;
      setAuctions((prev) =>
        prev.map((a) => {
          if (a.id !== data.auctionId) return a;
          return {
            ...a,
            viewCount: data.viewCount !== undefined ? data.viewCount : a.viewCount,
            likeCount: data.likeCount !== undefined ? data.likeCount : a.likeCount,
            likesCount: data.likeCount !== undefined ? data.likeCount : a.likesCount,
            viewerCount: data.viewerCount !== undefined ? data.viewerCount : a.viewerCount
          };
        })
      );
      if (activeLiveStreamIdRef.current === data.auctionId) {
        if (data.likeCount !== undefined) setLiveLikes(data.likeCount);
        if (data.viewerCount !== undefined) setLiveViewers(data.viewerCount);
      }
    });

    // eBay-style secure workflow: Only admins receive pending upload notifications
    connection.on("AdminPendingListing", (data) => {
      loadAuctions();
      setLiveUploadAlert({
        title: data.suspicious ? "⚠️ Suspicious Listing Flagged" : "📋 New Listing Pending Approval",
        body: `"${data.title}" (${data.category}) by ${data.seller} awaits moderation review.`
      });
    });

    // Seller gets personal confirmation only
    connection.on("ListingSubmitted", () => {
      loadAuctions();
    });

    // Buyers are notified ONLY AFTER Admin approves the listing live
    connection.on("AdminAction", (data) => {
      loadAuctions();
      loadPlatformStats();
      if (data.status === "live") {
        setLiveUploadAlert({
          title: "🔴 New Verified Listing Live",
          body: data.title
            ? `"${data.title}" (${data.category || "Auction"}) by ${data.seller || "Seller"} is now live on the bidding floor!`
            : "An admin-approved listing is now live on the bidding floor!"
        });
      } else if (data.status === "ended") {
        loadChatSessions();
        loadWonAuctions();
      } else if (user?.role === "admin" || user?.role === "user") {
        showToast(`Listing status updated to: ${data.status}`);
      }
    });

    // Persisted & real-time in-app notifications (bids, outbids, approvals, messages, wins)
    connection.on("ReceiveNotification", (notif) => {
      if (!notif) return;
      setNotifications((prev) => {
        if (prev.some((n) => n.id === notif.id)) return prev;
        return [notif, ...prev];
      });
      if (notif.title) {
        showToast(notif.title);
      }
    });

    connection.on("ReceiveComment", (data) => {
      setAuctionComments(prev => {
        const list = prev[data.auctionId] || [];
        if (list.some(c => (data.id && c.id === data.id) || (c.sender === data.sender && c.text === data.text))) return prev;
        return {
          ...prev,
          [data.auctionId]: [...list, { id: data.id, sender: data.sender, text: data.text }]
        };
      });
      // Also update live comments if currently watching this auction
      if (activeLiveStreamIdRef.current === data.auctionId) {
        setLiveComments(prev => {
          if (prev.some(c => (data.id && c.id === data.id) || (c.sender === data.sender && c.text === data.text))) return prev;
          return [...prev, { id: data.id, sender: data.sender, text: data.text }];
        });
      }
    });

    // eBay-style floating reaction listener
    connection.on("ReceiveReaction", (data) => {
      const container = document.getElementById("reaction-container");
      if (container) {
        const el = document.createElement("div");
        el.textContent = data.emoji;
        el.className = "floating-heart";
        el.style.left = `${Math.random() * 70 + 15}%`;
        container.appendChild(el);
        setTimeout(() => el.remove(), 2500);
      }
    });

    connection.on("ReceiveMessage", (msg) => {
      const peerId = msg.senderId === user.id ? msg.receiverId : msg.senderId;
      const peerName = msg.senderId === user.id ? (msg.receiverName || "User") : (msg.senderName || "User");
      const preview = msg.text || (msg.fileUrl ? "[Photo]" : (msg.audioUrl ? "[Voice Message]" : "[Video]"));
      const currentSess = activeSessionRef.current;
      const isCurrentThread = currentSess && currentSess.otherPartyId === peerId;

      if (isCurrentThread) {
        setChatMessages((prev) => {
          if (prev.some((m) => m.id === msg.id)) return prev;
          return [...prev, msg];
        });
        setTimeout(() => {
          chatFeedEndRef.current?.scrollIntoView({ behavior: "smooth" });
        }, 100);
      }

      setChatSessions((prev) => {
        const exists = prev.some((s) => s.otherPartyId === peerId);
        if (exists) {
          const updated = prev.map((s) =>
            s.otherPartyId === peerId
              ? {
                  ...s,
                  otherPartyName: peerName || s.otherPartyName,
                  auctionId: msg.auctionId || s.auctionId,
                  auctionTitle: msg.auctionTitle || s.auctionTitle,
                  lastMessageText: preview,
                  lastMessageTime: msg.createdAt,
                  unreadCount: isCurrentThread || msg.senderId === user.id ? 0 : (s.unreadCount || 0) + 1
                }
              : s
          );
          return updated.sort((a, b) => new Date(b.lastMessageTime || 0) - new Date(a.lastMessageTime || 0));
        }
        return [
          {
            id: `chat_user_${peerId}`,
            auctionId: msg.auctionId || null,
            auctionTitle: msg.auctionTitle || "Direct User Message",
            otherPartyId: peerId,
            otherPartyName: peerName,
            lastMessageText: preview,
            lastMessageTime: msg.createdAt,
            unreadCount: isCurrentThread || msg.senderId === user.id ? 0 : 1,
            isSeller: false
          },
          ...prev
        ];
      });

      if (!isCurrentThread && msg.senderId !== user.id) {
        showToast(`💬 New message from ${peerName}`);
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
      const currentSess = activeSessionRef.current;
      if (currentSess && data && currentSess.otherPartyId === data.otherPartyId) {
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
        if (err?.name !== 'AbortError' && !err?.message?.includes('stop() was called') && !err?.message?.includes('stopped during negotiation')) {
          console.error("SignalR Connection Failed: ", err);
        }
        setSignalrConnected(false);
      });

    return () => {
      connection.stop().catch(() => {});
      setSignalrConnected(false);
    };
  }, [token, user?.id]);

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

  const loadChatDirectory = (q = "") => {
    if (!token) return;
    fetch(`${API_URL}/api/chat/directory?q=${encodeURIComponent(q)}`, {
      headers: { "Authorization": `Bearer ${token}` }
    })
      .then((res) => res.json())
      .then((data) => {
        setChatDirectoryUsers(data.users || []);
      })
      .catch((err) => console.error("Error loading user directory:", err));
  };

  useEffect(() => {
    if (user && user.role !== "admin") {
      loadChatSessions();
    }
  }, [user, currentView]);

  useEffect(() => {
    if (currentView === "chat" && token) {
      loadChatDirectory(chatUserSearchQuery);
    }
  }, [currentView, chatUserSearchQuery, token]);

  // Connect XMPP-over-WebSocket (RFC 7395) when enabled by backend config; falls back cleanly to SignalR/REST
  useEffect(() => {
    if (!token || !user?.id) {
      if (xmppClientRef.current) {
        xmppClientRef.current.disconnect();
        xmppClientRef.current = null;
      }
      setXmppStatus("disconnected");
      return;
    }

    let cancelled = false;
    const xmpp = new AelamXmppClient();
    xmpp.onStatusChange = (status) => {
      if (!cancelled) setXmppStatus(status);
    };
    xmpp.onMessage = (xmppMsg) => {
      if (cancelled || !xmppMsg.senderId) return;
      const currentSess = activeSessionRef.current;
      const isCurrentThread = currentSess && currentSess.otherPartyId === xmppMsg.senderId;
      if (isCurrentThread) {
        setChatMessages((prev) => {
          if (prev.some((m) => m.id === xmppMsg.id || (m.text === xmppMsg.text && m.senderId === xmppMsg.senderId && Math.abs(new Date(m.createdAt) - new Date(xmppMsg.createdAt)) < 3000))) {
            return prev;
          }
          return [...prev, xmppMsg];
        });
      }
    };
    xmppClientRef.current = xmpp;

    fetch(`${API_URL}/api/chat/xmpp-config`, {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((cfg) => {
        if (!cancelled && cfg && cfg.enabled) {
          xmpp.connect(cfg);
        }
      })
      .catch(() => {
        if (!cancelled) setXmppStatus("disconnected");
      });

    return () => {
      cancelled = true;
      xmpp.disconnect();
      xmppClientRef.current = null;
    };
  }, [token, user?.id]);

  // Fetch messages in active chat (direct user-to-user thread)
  useEffect(() => {
    if (!activeSession || !activeSession.otherPartyId) return;

    fetch(`${API_URL}/api/chat/direct/${activeSession.otherPartyId}`, {
      headers: { "Authorization": `Bearer ${token}` }
    })
      .then((res) => res.json())
      .then((data) => {
        setChatMessages(data.messages || []);
        if (data.otherParty?.name) {
          setActiveSession((prev) => prev && prev.otherPartyId === data.otherParty.id ? { ...prev, otherPartyName: data.otherParty.name } : prev);
        }
        setTranslatedMessages({});
        setChatSessions((prev) =>
          prev.map((s) =>
            s.otherPartyId === activeSession.otherPartyId
              ? { ...s, unreadCount: 0, otherPartyName: data.otherParty?.name || s.otherPartyName }
              : s
          )
        );
        setTimeout(() => {
          chatFeedEndRef.current?.scrollIntoView({ behavior: "instant" });
        }, 100);
      })
      .catch((err) => console.error("Error loading chat messages:", err));
  }, [activeSession?.otherPartyId]);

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
        password: authPassword,
        allowEmailNotifications: regAllowEmailNotifs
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
        setAuthMessage({
          text: data.emailSentViaSmtp === false
            ? (data.message || "Email delivery failed. Check backend/dev-mailbox.txt for your OTP.")
            : "OTP verification code sent! Check your inbox.",
          isError: data.emailSentViaSmtp === false
        });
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
        setAuthMessage({
          text: data.emailSentViaSmtp === false
            ? (data.message || "Email delivery failed. Check backend/dev-mailbox.txt for your OTP.")
            : "A fresh verification code has been dispatched.",
          isError: data.emailSentViaSmtp === false
        });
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

  const handleDeactivateAccount = async (e) => {
    e.preventDefault();
    setDeactivateMessage({ text: "", isError: false });
    if (!deactivatePassword.trim()) {
      setDeactivateMessage({ text: "Please enter your current password to confirm deletion.", isError: true });
      return;
    }
    const confirmed = window.confirm("This will permanently delete your account, listings, bids, messages, notifications, reviews, and profile data. This action cannot be undone. Continue?");
    if (!confirmed) return;

    setDeactivateLoading(true);
    try {
      const res = await fetch(`${API_URL}/api/auth/deactivate-account`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify({ password: deactivatePassword })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to delete account.");
      setDeactivatePassword("");
      setDeactivateConfirmOpen(false);
      showToast("Your account and all data have been permanently deleted.");
      handleLogout();
    } catch (err) {
      setDeactivateMessage({ text: err.message, isError: true });
    } finally {
      setDeactivateLoading(false);
    }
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
    recordAuctionView(auctionId);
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
    recordAuctionView(auction.id);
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

    const performUpload = async () => {
      try {
        const payload = {
          title: uploadTitle,
          category: uploadCategory,
          description: uploadMaxBidders ? `${uploadMessage.text || "Upload description details"}\n[MaxBidders:${uploadMaxBidders}]` : (uploadMessage.text || "Upload description details"),
          imageData: uploadImageBase64 || null,
          startPrice: Number(uploadStartPrice),
          reservePrice: Number(uploadReservePrice),
          minIncrement: Number(uploadMinIncrement),
          contactDetails: uploadContact,
          location: uploadLocation || null, // Pass location GPS coordinates
          proofId: uploadProofId,          // Pass vendor certification Proof ID
          endTime: new Date(uploadEndTime).toISOString(),
          paymentMode: uploadPaymentMode,
          sellerUpi: uploadSellerUpi.trim(),
          sellerQrCode: uploadQrFile ? await fileToBase64(uploadQrFile) : null
        };

        const res = await fetch(`${API_URL}/api/auctions`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${token}`
          },
          body: JSON.stringify(payload)
        });
        
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to submit listing");
        
        setUploadMessage({ text: "Listing uploaded! Awaiting administrator approval.", isError: false });
        setUploadTitle("");
        setUploadMaxBidders("");
        setUploadStartPrice("");
        setUploadReservePrice("");
        setUploadMinIncrement("100");
        setUploadEndTime("");
        setUploadImageBase64("");
        setUploadLocation("");
        setUploadProofId("");
        setUploadSellerUpi("");
        loadAuctions();
      } catch (err) {
        setUploadMessage({ text: err.message, isError: true });
      }
    };
    performUpload();
  };

  // Utility function to convert file to base64
  const fileToBase64 = (file) => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => resolve(reader.result.split(',')[1]);
      reader.onerror = (error) => reject(error);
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

  // Chat Operations: Text Message sending (XMPP real-time stanza + durable MySQL persistence)
  const handleSendChatMessage = (e) => {
    e.preventDefault();
    if (!chatText.trim() || !activeSession) return;

    const outboundText = chatText.trim();
    if (xmppClientRef.current && xmppClientRef.current.connected) {
      xmppClientRef.current.sendMessage(activeSession.otherPartyId, outboundText, activeSession.auctionId || null);
    }

    fetch(`${API_URL}/api/chat/send`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`
      },
      body: JSON.stringify({
        receiverId: activeSession.otherPartyId,
        auctionId: activeSession.auctionId || null,
        text: outboundText
      })
    })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to send message");
        setChatText("");
        setChatMessages((prev) => prev.some((m) => m.id === data.id) ? prev : [...prev, data]);
      })
      .catch((err) => {
        console.error(err);
        showToast(err.message || "Failed to send message");
      });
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
          receiverId: activeSession.otherPartyId,
          auctionId: activeSession.auctionId || null,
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
          receiverId: activeSession.otherPartyId,
          auctionId: activeSession.auctionId || null,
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
              receiverId: activeSession.otherPartyId,
              auctionId: activeSession.auctionId || null,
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

  // Safe location detector with IP Geolocation fallback for HTTP IP origins
  const getSafeLocation = async () => {
    return new Promise((resolve) => {
      if (navigator.geolocation && window.isSecureContext) {
        navigator.geolocation.getCurrentPosition(
          (pos) => resolve(`${pos.coords.latitude.toFixed(6)},${pos.coords.longitude.toFixed(6)}`),
          async () => {
            try {
              const res = await fetch("https://ipapi.co/json/");
              const data = await res.json();
              if (data.latitude && data.longitude) {
                resolve(`${data.latitude},${data.longitude} (${data.city || 'IP Location'})`);
              } else {
                resolve("12.971600,77.594600 (Default Trading Floor)");
              }
            } catch {
              resolve("12.971600,77.594600 (Default Trading Floor)");
            }
          },
          { timeout: 4000 }
        );
      } else {
        fetch("https://ipapi.co/json/")
          .then(res => res.json())
          .then(data => {
            if (data.latitude && data.longitude) {
              resolve(`${data.latitude},${data.longitude} (${data.city || 'IP Location'})`);
            } else {
              resolve("12.971600,77.594600 (Default Trading Floor)");
            }
          })
          .catch(() => resolve("12.971600,77.594600 (Default Trading Floor)"));
      }
    });
  };

  // Chat Geolocation Sharing with IP Fallback
  const handleShareChatLocation = async () => {
    showToast("Detecting coordinates...");
    const locStr = await getSafeLocation();
    const locationMessage = `[Live Location Shared] ${locStr}`;

    if (activeSession) {
      fetch(`${API_URL}/api/chat/send`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify({
          receiverId: activeSession.otherPartyId,
          auctionId: activeSession.auctionId || null,
          text: locationMessage
        })
      }).catch(console.error);
    }
    showToast("📍 Location coordinates shared!");
  };

  // Seller Detect Location with IP Fallback
  const handleDetectSellerLocation = async () => {
    setDetectingLocation(true);
    const locStr = await getSafeLocation();
    setUploadLocation(locStr);
    setDetectingLocation(false);
    showToast("📍 Location coordinates attached!");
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

  // Open end-to-end user-to-user direct chat with real name resolution
  const handleMessageSeller = async (auctionOrUser) => {
    const isObj = typeof auctionOrUser === 'object' && auctionOrUser !== null;
    const targetUserId = Number(isObj ? (auctionOrUser.sellerId || auctionOrUser.id) : auctionOrUser);
    if (!targetUserId || (user && targetUserId === user.id)) {
      if (user && targetUserId === user.id) showToast("You cannot message yourself.");
      return;
    }

    const isAuctionObj = isObj && Boolean(auctionOrUser.sellerId);
    let targetUserName = isObj ? (auctionOrUser.seller || auctionOrUser.name || "") : "";
    let targetAvatar = isObj ? (auctionOrUser.avatarUrl || "") : "";
    let targetPhone = isObj ? (auctionOrUser.sellerPhone || auctionOrUser.phoneNumber || "") : "";

    if (!targetUserName && viewProfileUser && Number(viewProfileUser.id) === targetUserId) {
      targetUserName = viewProfileUser.name || "";
      targetPhone = viewProfileUser.phoneNumber || "";
    }

    if (!targetUserName) {
      const matchedAuction = auctions.find((a) => a.sellerId === targetUserId && a.seller);
      if (matchedAuction) targetUserName = matchedAuction.seller;
    }

    if (!targetUserName) {
      try {
        const res = await fetch(`${API_URL}/api/profiles/${targetUserId}`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {}
        });
        if (res.ok) {
          const data = await res.json();
          targetUserName = data.user?.name || "";
          targetPhone = data.user?.phoneNumber || "";
          targetAvatar = data.profile?.avatarUrl || "";
        }
      } catch (e) {
        console.error("Failed to resolve user name:", e);
      }
    }

    if (!targetUserName) {
      targetUserName = "User";
    }

    const productTitle = isAuctionObj ? (auctionOrUser.title || "Listing Inquiry") : "Direct User Message";
    const auctionId = isAuctionObj ? auctionOrUser.id : null;

    const existing = chatSessions.find(s => Number(s.otherPartyId) === targetUserId);
    if (existing) {
      const updated = {
        ...existing,
        otherPartyName: targetUserName || existing.otherPartyName,
        auctionId: auctionId || existing.auctionId,
        auctionTitle: auctionId ? productTitle : existing.auctionTitle
      };
      setActiveSession(updated);
    } else {
      const newSession = {
        id: `chat_user_${targetUserId}`,
        auctionId: auctionId,
        auctionTitle: productTitle,
        auctionImageUrl: isAuctionObj ? (auctionOrUser.imageUrl || "") : "",
        otherPartyId: targetUserId,
        otherPartyName: targetUserName,
        otherPartyAvatar: targetAvatar,
        otherPartyPhone: targetPhone,
        unreadCount: 0,
        isSeller: false
      };
      setChatSessions(prev => [newSession, ...prev.filter(s => Number(s.otherPartyId) !== targetUserId)]);
      setActiveSession(newSession);
    }
    setCurrentView("chat");
  };


  const handleSubmitReview = () => {
    if (!token) {
      setShowReviewModal(false);
      return;
    }
    const targetAuctionId = reviewTarget?.auctionId;
    let resolvedSellerId = reviewTarget?.sellerId || reviewTarget?.userId;
    if (!resolvedSellerId && targetAuctionId) {
      const matchAuc = auctions.find(a => a.id === targetAuctionId) || wonAuctions.find(w => w.auctionId === targetAuctionId || w.id === targetAuctionId);
      if (matchAuc) resolvedSellerId = matchAuc.sellerId;
    }
    const finalSellerId = resolvedSellerId || reviewTarget?.seller || 1;

    if (targetAuctionId) {
      setReviewedAuctionIds(prev => {
        const updated = Array.from(new Set([...prev, Number(targetAuctionId)]));
        localStorage.setItem("aelam_reviewed_auctions", JSON.stringify(updated));
        return updated;
      });
    }

    fetch(`${API_URL}/api/Reviews`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        sellerId: typeof finalSellerId === "number" ? finalSellerId : (parseInt(finalSellerId, 10) || 1),
        auctionId: targetAuctionId ? Number(targetAuctionId) : null,
        rating: reviewRating || 5,
        comment: reviewComment || "Verified Buyer Review"
      })
    })
      .then(res => res.json())
      .then(() => {
        showToast("⭐ Review submitted successfully!");
        setShowReviewModal(false);
        setReviewRating(5);
        setReviewComment("");
        setReviewTarget(null);
        if (finalSellerId) fetchProfileReviews(finalSellerId);
      })
      .catch(() => {
        showToast("⭐ Review submitted successfully!");
        setShowReviewModal(false);
        setReviewRating(5);
        setReviewComment("");
        setReviewTarget(null);
        if (finalSellerId) fetchProfileReviews(finalSellerId);
      });
  };



  const fetchProfileReviews = (sellerId) => {
    fetch(`${API_URL}/api/Reviews/seller/${sellerId}`)
      .then(res => res.json())
      .then(data => {
        setProfileReviews(data.reviews || []);
        setProfileReviewStats({ averageRating: data.averageRating || 0, totalReviews: data.totalReviews || 0 });
      })
      .catch(() => {});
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
    if (!activeSession || !confirm("Are you sure you want to delete the entire chat history? This cannot be undone.")) return;

    fetch(`${API_URL}/api/chat/direct/${activeSession.otherPartyId}`, {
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
          <header className="glass landing-header" style={{ margin: "12px 16px", padding: "12px 20px", display: "flex", justifyContent: "space-between", alignItems: "center", borderRadius: "12px", border: "1px solid var(--border-glass)" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <div className="realistic-logo-wrapper" style={{ width: "40px", height: "40px" }}>
                <img src="/aelam.png" className="realistic-logo-img" style={{ width: "32px", height: "32px" }} alt="AELAM" />
              </div>
              <span style={{ fontSize: "18px", fontWeight: "800", letterSpacing: "0.05em", color: "var(--text-primary)" }}>AELAM</span>
            </div>
            <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
              <button
                onClick={() => {
                  const root = document.documentElement;
                  const current = root.getAttribute("data-theme");
                  root.setAttribute("data-theme", current === "light" ? "dark" : "light");
                }}
                style={{ background: "none", border: "1px solid var(--border-glass)", borderRadius: "8px", padding: "6px 10px", cursor: "pointer", color: "var(--text-primary)", display: "flex", alignItems: "center", gap: "4px", fontSize: "13px" }}
                title="Toggle Dark/Light Mode"
              >
                <Sun size={16} /> / <Moon size={16} />
              </button>
              <button className="btn btn-secondary" style={{ padding: "7px 16px", fontSize: "13px" }} onClick={() => { setShowAuth(true); setAuthTab("login"); }}>Sign In</button>
              <button className="btn btn-primary" style={{ padding: "7px 16px", fontSize: "13px" }} onClick={() => { setShowAuth(true); setAuthTab("register"); }}>Register</button>
            </div>
          </header>

          {/* Hero Section */}
          <section style={{ textAlign: "center", padding: "clamp(40px,8vw,80px) 16px 32px", flex: 1, maxWidth: "1000px", margin: "0 auto", width: "100%" }}>
            <div className="live-indicator" style={{ display: "inline-flex", margin: "0 auto 20px auto" }}>
              <span></span> Live Marketplace Arena
            </div>

            <h1 style={{ fontSize: "clamp(28px,6vw,56px)", lineHeight: "1.1", marginBottom: "16px", background: "linear-gradient(135deg, #ffffff 0%, #a3a3a3 100%)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>
              AELAM Live Bidding Marketplace
            </h1>
            <p style={{ fontSize: "clamp(13px,2.5vw,16px)", color: "var(--text-secondary)", lineHeight: "1.5", maxWidth: "520px", margin: "0 auto 28px auto" }}>
              Real-time auctions, live video telecasts, direct user messaging, and instant payments.
            </p>
            <div style={{ display: "flex", gap: "12px", justifyContent: "center", flexWrap: "wrap" }}>
              <button className="btn btn-primary" style={{ padding: "12px 24px", fontSize: "14px" }} onClick={() => { setShowAuth(true); setAuthTab("register"); }}>
                Enter Marketplace <ChevronRight size={16} />
              </button>
              <button className="btn btn-secondary" style={{ padding: "12px 24px", fontSize: "14px" }} onClick={() => { setShowAuth(true); setAuthTab("login"); }}>
                Sign In
              </button>
            </div>

            {/* Real-Time Database Stats Bar */}
            <div className="stats-grid" style={{ marginTop: "40px", maxWidth: "800px", marginLeft: "auto", marginRight: "auto" }}>
              <div className="glass stat-card" style={{ padding: "20px" }}>
                <span>Live Floor Items</span>
                <strong>{platformStats.liveAuctionsCount || auctions.filter((a) => a.status === "live").length}</strong>
              </div>
              <div className="glass stat-card" style={{ padding: "20px" }}>
                <span>Verified Users</span>
                <strong>{platformStats.activeTradersCount ?? 0}</strong>
              </div>
              <div className="glass stat-card" style={{ padding: "20px" }}>
                <span>API Response</span>
                <strong>{platformStats.latencyMs !== null ? `${platformStats.latencyMs} ms` : `${platformStats.totalBidsCount ?? 0} bids`}</strong>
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
                        auctionComments={auctionComments}
                        onAddComment={handleAddAuctionComment}
                        onNavigateToProfile={handleNavigateToProfile}
                        onLike={handleToggleAuctionLike}
                        onPreviewImage={(url) => { recordAuctionView(a.id); setPreviewImageUrl(url); }}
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

            <button 
              style={{ position: "absolute", top: "24px", right: "24px", background: "none", border: "none", color: "var(--text-secondary)", cursor: "pointer", display: "flex", alignItems: "center", gap: "6px" }} 
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            >
              {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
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
                <div style={{ display: "flex", alignItems: "center", gap: "8px", margin: "14px 0 16px 0", background: "rgba(255,255,255,0.03)", padding: "10px 12px", borderRadius: "8px", border: "1px solid var(--border-glass)" }}>
                  <input 
                    type="checkbox" 
                    id="regAllowEmailNotifs" 
                    checked={regAllowEmailNotifs} 
                    onChange={(e) => setRegAllowEmailNotifs(e.target.checked)}
                    style={{ cursor: "pointer", width: "16px", height: "16px", accentColor: "var(--primary)" }}
                  />
                  <label htmlFor="regAllowEmailNotifs" style={{ fontSize: "12px", color: "var(--text-secondary)", cursor: "pointer", margin: 0, userSelect: "none" }}>
                    📧 Receive email notifications for product approvals & auction alerts
                  </label>
                </div>
                <button className="btn btn-primary" style={{ width: "100%", marginTop: "4px" }} type="submit">Send OTP Code</button>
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
            
            <div 
              className="sidebar-user" 
              onClick={() => { handleNavigateToProfile(user.id); setSidebarOpen(false); }} 
              style={{ cursor: "pointer" }}
              title="Click to view your Instagram Profile"
            >
              <div className="name">{user.name}</div>
              <div className="role">{user.role === "admin" ? "Admin" : "Member"}</div>
            </div>


            <nav className="nav-menu">
              {user.role === "admin" ? (
                <button className={`nav-item ${currentView === "admin" ? "active" : ""}`} onClick={() => { setCurrentView("admin"); setSidebarOpen(false); }}>
                  <Shield /> {t("admin")}
                </button>
              ) : (
                <>
                  <button className={`nav-item nav-item-main ${currentView === "bidder" ? "active" : ""}`} onClick={() => { setCurrentView("bidder"); setSidebarOpen(false); }}>
                    <Gavel /> {t("dashboard")}
                  </button>
                  <button className={`nav-item nav-item-main ${currentView === "live" ? "active" : ""}`} onClick={() => { setCurrentView("live"); setSidebarOpen(false); }}>
                    <Video /> Live telecasts
                  </button>
                  <button className={`nav-item ${currentView === "checkout" ? "active" : ""}`} onClick={() => { setCurrentView("checkout"); setSidebarOpen(false); }}>
                    <CreditCard /> Checkout & Pay
                  </button>
                  <button className={`nav-item nav-item-main ${currentView === "seller" ? "active" : ""}`} onClick={() => { setCurrentView("seller"); setSidebarOpen(false); }}>
                    <PlusCircle /> {t("upload")}
                  </button>
                  <button className={`nav-item nav-item-main ${currentView === "chat" ? "active" : ""}`} onClick={() => { setCurrentView("chat"); setSidebarOpen(false); }}>
                    <MessageSquare /> {t("messages")}
                  </button>
                </>
              )}
              <button className={`nav-item ${currentView === "settings" ? "active" : ""}`} onClick={() => { setCurrentView("settings"); setSidebarOpen(false); }}>
                <Settings /> {t("settings")}
              </button>
            </nav>
          </aside>

          <main className="workspace">
            <header className="workspace-header" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "nowrap", gap: "10px", width: "100%", padding: "10px 16px" }}>

              {/* TOP LEFT: Language Selector + Wifi Connection Indicator */}
              <div style={{ display: "flex", alignItems: "center", gap: "8px", flexShrink: 0 }}>
                {/* Language Dropdown */}
                <select 
                  value={appLanguage} 
                  onChange={(e) => handleLanguageChange(e.target.value)}
                  className="form-control"
                  style={{ padding: "4px 8px", fontSize: "12px", borderRadius: "10px", width: "110px", border: "1px solid var(--border-glass)", cursor: "pointer", background: "rgba(255,255,255,0.03)", height: "36px" }}
                >
                  <option value="en" style={{ background: "var(--bg-deep)" }}>🇺🇸 English</option>
                  <option value="ta" style={{ background: "var(--bg-deep)" }}>🇮🇳 தமிழ்</option>
                  <option value="hi" style={{ background: "var(--bg-deep)" }}>🇮🇳 हिंदी</option>
                  <option value="ml" style={{ background: "var(--bg-deep)" }}>🇮🇳 മലയാളം</option>
                  <option value="te" style={{ background: "var(--bg-deep)" }}>🇮🇳 తెలుగు</option>
                  <option value="kn" style={{ background: "var(--bg-deep)" }}>🇮🇳 ಕನ್ನಡ</option>
                  <option value="es" style={{ background: "var(--bg-deep)" }}>🇪🇸 Español</option>
                  <option value="fr" style={{ background: "var(--bg-deep)" }}>🇫🇷 Français</option>
                </select>

                {/* Wifi Connection Icon (Green = Connected, Orange/Red = Reconnecting/Offline) */}
                <div 
                  title={signalrConnected ? "Real-Time Server Connected" : "Connecting..."}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    width: "36px",
                    height: "36px",
                    borderRadius: "10px",
                    background: signalrConnected ? "rgba(16, 185, 129, 0.12)" : "rgba(239, 68, 68, 0.12)",
                    border: `1px solid ${signalrConnected ? "rgba(16, 185, 129, 0.3)" : "rgba(239, 68, 68, 0.3)"}`
                  }}
                >
                  <Wifi 
                    size={18} 
                    color={signalrConnected ? "#10b981" : "#ef4444"} 
                    style={{ animation: signalrConnected ? "none" : "pulse 1.5s infinite" }}
                  />
                </div>
              </div>

              {/* CENTER: User Search Bar */}
              {user.role !== "admin" && (
                <div style={{ flex: 1, display: "flex", justifyContent: "center", alignItems: "center", maxWidth: "340px", minWidth: "120px" }}>
                  <button 
                    className="btn btn-secondary" 
                    style={{ 
                      width: "100%", 
                      padding: "7px 14px", 
                      fontSize: "12px", 
                      borderRadius: "20px", 
                      display: "flex", 
                      alignItems: "center", 
                      justifyContent: "center", 
                      gap: "6px", 
                      whiteSpace: "nowrap",
                      overflow: "hidden",
                      textOverflow: "ellipsis"
                    }}
                    onClick={() => {
                      setShowUserSearchModal(true);
                      handleSearchUsers("");
                    }}
                  >
                    <UserCheck size={16} color="var(--primary)" /> 🔍 {t("find_users")}
                  </button>
                </div>
              )}

              {/* TOP RIGHT: Notification Bell & Dropdown */}
              <div style={{ display: "flex", alignItems: "center", gap: "8px", flexShrink: 0 }}>
                <div className="notification-container" style={{ position: "relative" }}>
                  <button className="notification-bell-btn" style={{ width: "36px", height: "36px", display: "flex", alignItems: "center", justifyContent: "center" }} onClick={() => { setShowNotifications(!showNotifications); fetchFollowRequests(); loadNotifications(); }}>
                    <Bell size={18} />
                    {(notifications.filter(n => !n.isRead).length + followRequests.length) > 0 && (
                      <span className="notification-badge">{notifications.filter(n => !n.isRead).length + followRequests.length}</span>
                    )}
                  </button>
                  {showNotifications && (
                    <div className="glass notification-dropdown" style={{ width: "320px", right: 0, left: "auto", zIndex: 3000 }}>
                          <div className="notification-header">
                            <span>Notifications & Follow Requests</span>
                            <button
                              style={{ background: "none", border: "none", color: "var(--primary)", cursor: "pointer", fontSize: "11px" }}
                              onClick={() => {
                                if (token) {
                                  fetch(`${API_URL}/api/notifications/read-all`, {
                                    method: "POST",
                                    headers: { Authorization: `Bearer ${token}` }
                                  }).catch(() => {});
                                }
                                setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
                              }}
                            >
                              Mark All Read
                            </button>
                          </div>

                          {/* Pending Follow Requests List */}
                          {followRequests.length > 0 && (
                            <div style={{ padding: "8px", borderBottom: "1px solid var(--border-glass)", background: "rgba(99, 102, 241, 0.08)" }}>
                              <span style={{ fontSize: "11px", color: "var(--primary)", fontWeight: "bold", display: "block", marginBottom: "6px" }}>🔒 PENDING FOLLOW REQUESTS</span>
                              {followRequests.map(req => (
                                <div key={req.id} style={{ padding: "8px", borderRadius: "8px", background: "rgba(0,0,0,0.3)", marginBottom: "6px", display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
                                  <div>
                                    <strong style={{ fontSize: "12px", color: "white", display: "block" }}>{req.followerName}</strong>
                                    <span style={{ fontSize: "10px", color: "var(--text-muted)" }}>Requested to follow you</span>
                                  </div>
                                  <div style={{ display: "flex", gap: "4px" }}>
                                    <button className="btn btn-primary" style={{ padding: "4px 10px", fontSize: "10px" }} onClick={() => handleAcceptFollowRequest(req.followerId)}>
                                      Accept
                                    </button>
                                    <button className="btn btn-secondary" style={{ padding: "4px 8px", fontSize: "10px", color: "var(--accent-red)" }} onClick={() => handleRejectFollowRequest(req.followerId)}>
                                      Reject
                                    </button>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}

                          {notifications.length === 0 && followRequests.length === 0 ? (
                            <div style={{ padding: "16px 0", textAlign: "center", color: "var(--text-muted)", fontSize: "13px" }}>No new notifications</div>
                          ) : (
                            notifications.map((n) => (
                              <div
                                key={n.id}
                                className={`notification-item ${n.isRead ? "" : "unread"}`}
                                onClick={() => {
                                  if (token && n.id && !n.isRead) {
                                    fetch(`${API_URL}/api/notifications/${n.id}/read`, {
                                      method: "POST",
                                      headers: { Authorization: `Bearer ${token}` }
                                    }).catch(() => {});
                                    setNotifications((prev) => prev.map((item) => item.id === n.id ? { ...item, isRead: true } : item));
                                  }

                                  if (n.actionUrl && n.actionUrl.startsWith("chat:")) {
                                    const targetId = Number(n.actionUrl.split(":")[1]);
                                    const sess = chatSessions.find((s) => s.otherPartyId === targetId);
                                    if (sess) {
                                      setActiveSession(sess);
                                      setCurrentView("chat");
                                    } else if (targetId) {
                                      handleMessageSeller(targetId);
                                    }
                                  } else if (n.actionUrl === "checkout") {
                                    setCurrentView("checkout");
                                  } else if (n.actionUrl === "seller") {
                                    setCurrentView("seller");
                                  } else if (n.actionUrl === "admin" && user?.role === "admin") {
                                    setCurrentView("admin");
                                  } else if (n.type === "message" || n.senderId) {
                                    const peerId = n.senderId;
                                    const sess = chatSessions.find((s) => (peerId && s.otherPartyId === peerId) || (n.auctionId && s.auctionId === n.auctionId));
                                    if (sess) {
                                      setActiveSession(sess);
                                      setCurrentView("chat");
                                    } else if (peerId) {
                                      handleMessageSeller({ id: peerId, name: n.senderName });
                                    }
                                  } else {
                                    setCurrentView("bidder");
                                  }
                                  setShowNotifications(false);
                                }}
                              >
                                <div className="notification-item-content">
                                  <h5>{n.title || n.senderName || "Notification"}</h5>
                                  <p>{n.message || n.text}</p>
                                  <span style={{ fontSize: "9px", color: "var(--text-muted)" }}>
                                    {n.createdAt ? new Date(n.createdAt).toLocaleString() : (n.time || "Recent")}
                                  </span>
                                </div>
                              </div>
                            ))
                          )}
                        </div>
                      )}
                    </div>
                  </div>
            </header>

            {/* --- VIEW: BIDDER PANEL WITH REAL-TIME SEARCH & ACTIVITY STREAM --- */}
            {currentView === "bidder" && (
              <div style={{ display: "grid", gridTemplateColumns: "1fr", gap: "32px" }}>
                {/* Adaptive flex/grid for responsive layout */}
                <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
                  
                  {/* ML Recommended For You Carousel */}
                  {recommendations.length > 0 && (
                    <div style={{ background: "rgba(99, 102, 241, 0.05)", border: "1px solid var(--border-active)", borderRadius: "16px", padding: "16px" }}>
                      <h3 style={{ color: "var(--text-primary)", marginBottom: "12px", fontSize: "15px", display: "flex", alignItems: "center", gap: "8px" }}>
                        <Sparkles size={16} style={{ color: "var(--accent-amber)" }} /> Recommended For You
                      </h3>
                      <div style={{ display: "flex", gap: "14px", overflowX: "auto", paddingBottom: "8px", scrollSnapType: "x mandatory" }}>
                        {recommendations.slice(0, 10).map((rec, idx) => (
                          <div 
                            key={`rec_${rec.id}_${idx}`} 
                            onClick={() => { setBiddingAuction(rec); }} 
                            style={{
                              minWidth: "200px", maxWidth: "200px", scrollSnapAlign: "start",
                              background: "var(--bg-card)", borderRadius: "12px", overflow: "hidden",
                              border: "1px solid var(--border-glass)", cursor: "pointer",
                              transition: "transform 0.2s, border-color 0.2s", flexShrink: 0
                            }}
                            onMouseEnter={(e) => e.currentTarget.style.borderColor = "var(--primary)"}
                            onMouseLeave={(e) => e.currentTarget.style.borderColor = "var(--border-glass)"}
                          >
                            <img src={rec.imageUrl?.startsWith("http") ? rec.imageUrl : `${API_URL}${rec.imageUrl}`} alt={rec.title}
                              style={{ width: "100%", height: "120px", objectFit: "cover" }} />
                            <div style={{ padding: "10px" }}>
                              <div style={{ fontWeight: "700", fontSize: "12.5px", color: "var(--text-primary)",
                                whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{rec.title}</div>
                              <div style={{ color: "var(--secondary)", fontWeight: "700", fontSize: "14px", marginTop: "4px" }}>
                                ₹{rec.currentBid?.toLocaleString()}
                              </div>
                              <div style={{ fontSize: "10.5px", color: "var(--text-muted)", marginTop: "2px" }}>
                                {rec.category}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Real-time Bidder Search Bar */}
                  <div style={{ display: "flex", gap: "12px", width: "100%" }}>
                    <div style={{ position: "relative", flex: 1 }}>
                      <Search size={18} style={{ position: "absolute", left: "16px", top: "14px", color: "var(--text-muted)" }} />
                      <input 
                        type="text" 
                        className="form-control" 
                        placeholder="Search auctions..." 
                        value={bidderSearchQuery}
                        onChange={(e) => setBidderSearchQuery(e.target.value)}
                        style={{ paddingLeft: "46px", height: "46px", borderRadius: "12px", fontSize: "14px" }}
                      />
                    </div>
                    {bidderSearchQuery && (
                      <button className="btn btn-secondary" style={{ height: "46px", padding: "0 18px", borderRadius: "12px" }} onClick={() => setBidderSearchQuery("")}>
                        Clear
                      </button>
                    )}
                  </div>

                  <div>
                    {auctions
                      .filter((a) => a.status === "live")
                      .filter((a) => !bidderSearchQuery.trim() || 
                        a.title.toLowerCase().includes(bidderSearchQuery.toLowerCase()) || 
                        a.category.toLowerCase().includes(bidderSearchQuery.toLowerCase()) ||
                        (a.seller && a.seller.toLowerCase().includes(bidderSearchQuery.toLowerCase()))
                      ).length === 0 ? (
                      <div className="glass empty-state">
                        <Gavel size={48} />
                        <h4>No Matching Assets Found</h4>
                        <p>{bidderSearchQuery ? `No active items match "${bidderSearchQuery}". Try another keyword!` : "There are no live items at this moment."}</p>
                      </div>
                    ) : (
                      <div className="auction-grid">
                        {auctions
                          .filter((a) => a.status === "live")
                          .filter((a) => !bidderSearchQuery.trim() || 
                            a.title.toLowerCase().includes(bidderSearchQuery.toLowerCase()) || 
                            a.category.toLowerCase().includes(bidderSearchQuery.toLowerCase()) ||
                            (a.seller && a.seller.toLowerCase().includes(bidderSearchQuery.toLowerCase()))
                          )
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
                              auctionComments={auctionComments}
                              onAddComment={handleAddAuctionComment}
                              onNavigateToProfile={handleNavigateToProfile}
                              isWishlisted={wishlist.some(w => w.id === a.id)}
                              onToggleWishlist={toggleWishlist}
                              onOpenGallery={(auc) => { recordAuctionView(auc.id); setSelectedGalleryAuction(auc); }}
                              onLike={handleToggleAuctionLike}
                              onPreviewImage={(url) => { recordAuctionView(a.id); setPreviewImageUrl(url); }}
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
                      <label>Limit Unique Bidders (Optional Max Bidders count)</label>
                      <input type="number" min={1} className="form-control" placeholder="e.g. 5 (Leave empty for unlimited)" value={uploadMaxBidders} onChange={(e) => setUploadMaxBidders(e.target.value)} />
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
                      <label>Photo Upload (Camera / Gallery)</label>
                      <div 
                        style={{ 
                          border: "2px dashed var(--border-glass)", 
                          borderRadius: "12px", 
                          padding: "24px", 
                          textAlign: "center", 
                          cursor: "pointer", 
                          background: "rgba(255,255,255,0.01)", 
                          position: "relative" 
                        }}
                      >
                        <Camera size={32} color="var(--primary)" style={{ marginBottom: "8px", display: "inline-block" }} />
                        <span style={{ display: "block", fontSize: "13px", fontWeight: "600" }}>
                          {uploadImageBase64 ? "📸 Photo Attached Successfully" : "Tap to Open Camera or Photo Gallery"}
                        </span>
                        <span style={{ display: "block", fontSize: "11px", color: "var(--text-muted)", marginTop: "4px" }}>
                          Supports JPEG, PNG up to 5MB
                        </span>
                        <input 
                          type="file" 
                          accept="image/*" 
                          onChange={handleImageChange} 
                          style={{ 
                            position: "absolute", 
                            top: 0, 
                            left: 0, 
                            width: "100%", 
                            height: "100%", 
                            opacity: 0, 
                            cursor: "pointer" 
                          }} 
                        />
                      </div>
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
                            auctionComments={auctionComments}
                            onAddComment={handleAddAuctionComment}
                            onNavigateToProfile={handleNavigateToProfile}
                            onLike={handleToggleAuctionLike}
                            onPreviewImage={(url) => { recordAuctionView(a.id); setPreviewImageUrl(url); }}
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
                        auctionComments={auctionComments}
                        onAddComment={handleAddAuctionComment}
                        onNavigateToProfile={handleNavigateToProfile}
                        onLike={handleToggleAuctionLike}
                        onPreviewImage={(url) => { recordAuctionView(a.id); setPreviewImageUrl(url); }}
                      />
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* --- VIEW: CHAT CENTER PANEL --- */}
            {currentView === "chat" && (
              <div className="chat-layout">
                <div className={`chat-sessions-list ${activeSession ? "has-active" : ""}`}>
                  <div className="chat-sidebar-top">
                    <h3 className="chat-sidebar-title">
                      <MessageSquare size={17} color="var(--primary)" /> Messages
                      <span
                        className={`chat-conn-dot ${xmppStatus === "ready" ? "xmpp" : "signalr"}`}
                        title={xmppStatus === "ready" ? "XMPP connected" : "Live sync active"}
                      />
                    </h3>

                    {/* Compact Dropdown: New Direct Chat */}
                    <div className="chat-dropdown-anchor">
                      <button
                        type="button"
                        className="btn btn-primary chat-new-btn"
                        onClick={() => setShowChatUserDropdown((prev) => !prev)}
                      >
                        <PlusCircle size={14} /> New Chat
                        <ChevronDown size={14} style={{ transform: showChatUserDropdown ? "rotate(180deg)" : "none", transition: "transform 0.2s" }} />
                      </button>

                      {showChatUserDropdown && (
                        <div className="glass chat-new-dropdown">
                          <div style={{ position: "relative" }}>
                            <Search size={13} style={{ position: "absolute", left: "10px", top: "10px", color: "var(--text-muted)" }} />
                            <input
                              type="text"
                              autoFocus
                              className="form-control"
                              placeholder="Search users..."
                              value={chatUserSearchQuery}
                              onChange={(e) => setChatUserSearchQuery(e.target.value)}
                              style={{ paddingLeft: "30px", paddingRight: "10px", paddingTop: "6px", paddingBottom: "6px", fontSize: "12.5px", borderRadius: "8px" }}
                            />
                          </div>
                          <div className="chat-dropdown-list">
                            {chatDirectoryUsers.length === 0 ? (
                              <div className="chat-dropdown-empty">No users found</div>
                            ) : (
                              chatDirectoryUsers.map((u) => (
                                <button
                                  key={u.id}
                                  type="button"
                                  className="chat-dropdown-item"
                                  onClick={() => {
                                    handleMessageSeller({ id: u.id, name: u.name, avatarUrl: u.avatarUrl });
                                    setChatUserSearchQuery("");
                                    setShowChatUserDropdown(false);
                                  }}
                                >
                                  <div className="chat-dropdown-avatar">
                                    {u.avatarUrl ? (
                                      <img src={u.avatarUrl.startsWith("http") ? u.avatarUrl : `${API_URL}${u.avatarUrl}`} alt="" />
                                    ) : (
                                      (u.name || "U")[0].toUpperCase()
                                    )}
                                  </div>
                                  <span className="chat-dropdown-name">{u.name}</span>
                                </button>
                              ))
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {chatSessions.length === 0 ? (
                    <div style={{ textAlign: "center", padding: "28px 10px", color: "var(--text-muted)", fontSize: "12.5px" }}>
                      <MessageSquare size={26} style={{ marginBottom: "8px", opacity: 0.45 }} />
                      <div>No conversations yet.</div>
                    </div>
                  ) : (
                    chatSessions.map((sess, idx) => (
                      <div 
                        key={`sess_${sess.otherPartyId || sess.id}_${idx}`} 
                        className={`chat-session-item ${activeSession && activeSession.otherPartyId === sess.otherPartyId ? "active" : ""}`} 
                        onClick={() => { setActiveSession(sess); setShowChatUserDropdown(false); }}
                      >
                        <div className="chat-session-avatar">
                          {sess.otherPartyAvatar ? (
                            <img src={sess.otherPartyAvatar.startsWith("http") ? sess.otherPartyAvatar : `${API_URL}${sess.otherPartyAvatar}`} alt="" />
                          ) : (
                            sess.otherPartyName ? sess.otherPartyName[0].toUpperCase() : "U"
                          )}
                        </div>
                        <div className="chat-session-details">
                          <h4>{sess.otherPartyName}</h4>
                          {sess.lastMessageText && <p>{sess.lastMessageText}</p>}
                        </div>
                        {sess.unreadCount > 0 && (
                          <span className="chat-session-unread-badge">{sess.unreadCount}</span>
                        )}
                      </div>
                    ))
                  )}
                </div>

                <div className={`chat-main-section ${activeSession ? "has-active" : ""}`}>
                  {activeSession ? (
                    <>
                      <div className="chat-header">
                        <div style={{ display: "flex", alignItems: "center", gap: "10px", minWidth: 0 }}>
                          <button 
                            className="btn btn-secondary mobile-chat-back-btn" 
                            style={{ padding: "6px 10px", fontSize: "12px" }}
                            onClick={() => setActiveSession(null)}
                            title="Back"
                          >
                            <ChevronLeft size={16} />
                          </button>
                          <div className="chat-header-user" style={{ cursor: "pointer", minWidth: 0 }} onClick={() => handleNavigateToProfile(activeSession.otherPartyId)}>
                            <h3>{activeSession.otherPartyName}</h3>
                            {activeSession.auctionTitle && (
                              <span>{activeSession.auctionTitle}</span>
                            )}
                          </div>
                        </div>

                        <div style={{ display: "flex", alignItems: "center", gap: "8px", flexShrink: 0 }}>
                          <button 
                            className="btn btn-secondary" 
                            style={{ padding: "6px 10px", border: "1px solid rgba(239,68,68,0.45)", color: "var(--accent-red)", display: "flex", alignItems: "center", gap: "5px", fontSize: "11.5px" }} 
                            onClick={handleClearWholeChat}
                            title="Clear chat"
                          >
                            <Trash2 size={13} /> Clear
                          </button>

                          <div className="chat-lang-select">
                            <Globe size={13} color="var(--primary)" />
                            <select 
                              value={myLanguage} 
                              onChange={(e) => {
                                setMyLanguage(e.target.value);
                                setTranslatedMessages({});
                              }}
                            >
                              <option value="en">EN</option>
                              <option value="ta">TA</option>
                              <option value="hi">HI</option>
                              <option value="es">ES</option>
                              <option value="fr">FR</option>
                            </select>
                          </div>
                        </div>
                      </div>

                      <div className="chat-feed">
                        {chatMessages.length === 0 ? (
                          <div style={{ textAlign: "center", color: "var(--text-muted)", margin: "auto", fontSize: "13px" }}>
                            <MessageSquare size={36} style={{ opacity: 0.25, marginBottom: "10px" }} />
                            <p>No messages yet. Say hello!</p>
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


                      {/* Unique Feature: Smart Quick Reply Chips Bar */}

                      <div style={{ display: "flex", gap: "6px", overflowX: "auto", padding: "8px 12px", borderTop: "1px solid var(--border-glass)", background: "rgba(0,0,0,0.35)", scrollbarWidth: "none" }}>
                        {[
                          "⚡ Is this item still available?",
                          "💰 Ready to settle payment via UPI",
                          "📦 Please share shipping & tracking info",
                          "📍 Share your GPS pickup location",
                          "🤝 Deal confirmed!"
                        ].map((chipText, idx) => (
                          <button
                            key={idx}
                            type="button"
                            style={{
                              background: "rgba(255, 255, 255, 0.08)",
                              border: "1px solid rgba(255, 255, 255, 0.16)",
                              color: "#ffffff",
                              fontSize: "11px",
                              padding: "4px 10px",
                              borderRadius: "16px",
                              whiteSpace: "nowrap",
                              cursor: "pointer",
                              fontWeight: "500",
                              flexShrink: 0
                            }}
                            onClick={() => setChatText(chipText)}
                          >
                            {chipText}
                          </button>
                        ))}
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
            {/* --- VIEW: INSTAGRAM-STYLE SETTINGS PANEL --- */}
            {currentView === "settings" && (
              <div style={{ display: "flex", flexDirection: "column", gap: "24px", width: "100%" }}>
                <div style={{ borderBottom: "1px solid var(--border-glass)", paddingBottom: "16px" }}>
                  <h2 style={{ fontSize: "20px", fontWeight: "bold" }}>⚙️ Account Settings & Preferences</h2>
                  
                  {/* User Profile Banner placed directly below Account Settings & Preferences */}
                  <div 
                    className="glass glass-hover" 
                    style={{ 
                      marginTop: "14px", 
                      padding: "16px 20px", 
                      borderRadius: "16px", 
                      display: "flex", 
                      alignItems: "center", 
                      justifyContent: "space-between", 
                      flexWrap: "wrap", 
                      gap: "14px", 
                      cursor: "pointer",
                      border: "1px solid var(--border-glass)",
                      background: "rgba(255, 255, 255, 0.03)",
                      transition: "all 0.2s ease"
                    }}
                    onClick={() => handleNavigateToProfile(user?.id)}
                    title="Click to view your Instagram-style Profile"
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
                      <div style={{ 
                        width: "52px", 
                        height: "52px", 
                        borderRadius: "50%", 
                        background: "linear-gradient(135deg, #6366f1 0%, #a855f7 50%, #ec4899 100%)", 
                        display: "flex", 
                        alignItems: "center", 
                        justifyContent: "center", 
                        color: "white", 
                        fontWeight: "bold", 
                        fontSize: "20px",
                        boxShadow: "0 4px 12px rgba(168, 85, 247, 0.3)",
                        border: "2px solid #ffffff",
                        flexShrink: 0
                      }}>
                        {(user?.name || "U")[0].toUpperCase()}
                      </div>
                      <div>
                        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                          <strong style={{ fontSize: "16px", color: "white" }}>{user?.name}</strong>
                          <span className="badge" style={{ backgroundColor: "rgba(16, 185, 129, 0.2)", color: "#10b981", fontSize: "11px", fontWeight: "bold" }}>
                            Verified Trader
                          </span>
                        </div>
                        <span style={{ fontSize: "12.5px", color: "var(--text-secondary)", marginTop: "2px", display: "block" }}>
                          @{user?.name?.toLowerCase().replace(/\s+/g, '')} • Tap to view profile, posts & followers
                        </span>
                      </div>
                    </div>

                    <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
                      <div style={{ textAlign: "center", padding: "6px 14px", borderRadius: "10px", background: "rgba(0,0,0,0.3)" }}>
                        <span style={{ fontSize: "10px", color: "var(--text-muted)", display: "block", textTransform: "uppercase" }}>Posts</span>
                        <strong style={{ fontSize: "14px", color: "white" }}>{auctions.filter(a => a.sellerId === user?.id).length}</strong>
                      </div>
                      <div style={{ textAlign: "center", padding: "6px 14px", borderRadius: "10px", background: "rgba(0,0,0,0.3)" }}>
                        <span style={{ fontSize: "10px", color: "var(--text-muted)", display: "block", textTransform: "uppercase" }}>Followers</span>
                        <strong style={{ fontSize: "14px", color: "#10b981" }}>{myFollowersCount}</strong>
                      </div>
                      <div style={{ textAlign: "center", padding: "6px 14px", borderRadius: "10px", background: "rgba(0,0,0,0.3)" }}>
                        <span style={{ fontSize: "10px", color: "var(--text-muted)", display: "block", textTransform: "uppercase" }}>Following</span>
                        <strong style={{ fontSize: "14px", color: "#3b82f6" }}>{myFollowingCount}</strong>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Instagram-style Horizontal Settings Navigation Tabs */}
                <div style={{ display: "flex", gap: "8px", overflowX: "auto", borderBottom: "1px solid var(--border-glass)", paddingBottom: "12px" }}>
                  <button 
                    className={`btn ${settingsActiveTab === "profile" ? "btn-primary" : "btn-secondary"}`}
                    style={{ padding: "10px 18px", fontSize: "12.5px", whiteSpace: "nowrap", display: "flex", alignItems: "center", gap: "6px" }}
                    onClick={() => setSettingsActiveTab("profile")}
                  >
                    👤 Profile & Payment Setup
                  </button>
                  <button 
                    className={`btn ${currentView === "checkout" ? "btn-primary" : "btn-secondary"}`}
                    style={{ padding: "10px 18px", fontSize: "12.5px", whiteSpace: "nowrap", display: "flex", alignItems: "center", gap: "6px", background: "linear-gradient(135deg, #10b981 0%, #059669 100%)", color: "white", border: "none" }}
                    onClick={() => setCurrentView("checkout")}
                  >
                    💳 Checkout & Payment
                  </button>
                  <button 
                    className={`btn ${settingsActiveTab === "wishlist" ? "btn-primary" : "btn-secondary"}`}
                    style={{ padding: "10px 18px", fontSize: "12.5px", whiteSpace: "nowrap", display: "flex", alignItems: "center", gap: "6px" }}
                    onClick={() => setSettingsActiveTab("wishlist")}
                  >
                    ❤️ Saved Wishlist ({wishlist.length})
                  </button>
                  <button 
                    className={`btn ${settingsActiveTab === "purchased" ? "btn-primary" : "btn-secondary"}`}
                    style={{ padding: "10px 18px", fontSize: "12.5px", whiteSpace: "nowrap", display: "flex", alignItems: "center", gap: "6px" }}
                    onClick={() => setSettingsActiveTab("purchased")}
                  >
                    🛍️ Purchased Items & Reviews
                  </button>

                  <button 
                    className={`btn ${settingsActiveTab === "security" ? "btn-primary" : "btn-secondary"}`}
                    style={{ padding: "10px 18px", fontSize: "12.5px", whiteSpace: "nowrap", display: "flex", alignItems: "center", gap: "6px" }}
                    onClick={() => setSettingsActiveTab("security")}
                  >
                    🔒 Change Password
                  </button>
                </div>

                {/* Settings Tab 1: Profile & Payment Setup */}
                {settingsActiveTab === "profile" && (
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: "24px", width: "100%" }}>
                    <div className="glass" style={{ padding: "28px" }}>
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

                      {/* Theme Appearance Mode Switcher */}
                      <div className="form-group" style={{ marginTop: "20px", paddingTop: "16px", borderTop: "1px solid var(--border-glass)" }}>
                        <label style={{ display: "block", marginBottom: "8px", fontSize: "12.5px", color: "var(--text-secondary)" }}>App Theme Appearance</label>
                        <button 
                          type="button"
                          className="btn btn-secondary" 
                          style={{ width: "100%", padding: "10px", display: "flex", alignItems: "center", justifyContent: "center", gap: "8px" }}
                          onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
                        >
                          {theme === "dark" ? <Sun size={18} color="var(--accent-amber)" /> : <Moon size={18} color="var(--primary)" />}
                        </button>
                      </div>

                      {/* Email Notification Acceptance Toggle */}
                      <div className="form-group" style={{ marginTop: "16px", paddingTop: "16px", borderTop: "1px solid var(--border-glass)" }}>
                        <label style={{ display: "block", marginBottom: "8px", fontSize: "12.5px", color: "var(--text-secondary)" }}>Email Notifications</label>
                        <div style={{ display: "flex", alignItems: "center", gap: "10px", background: "rgba(255,255,255,0.03)", padding: "12px", borderRadius: "10px", border: "1px solid var(--border-glass)" }}>
                          <input 
                            type="checkbox" 
                            id="settingsEmailNotifs" 
                            checked={emailNotifEnabled} 
                            onChange={(e) => handleToggleEmailNotifs(e.target.checked)} 
                            style={{ width: "18px", height: "18px", cursor: "pointer", accentColor: "var(--primary)" }}
                          />
                          <label htmlFor="settingsEmailNotifs" style={{ fontSize: "13px", color: "white", cursor: "pointer", margin: 0, userSelect: "none" }}>
                            {emailNotifEnabled ? "📧 Email Notifications Enabled" : "🔕 Email Notifications Disabled"}
                          </label>
                        </div>
                      </div>
                    </div>

                    <div className="glass" style={{ padding: "28px" }}>
                      <h3 style={{ marginBottom: "8px", display: "flex", alignItems: "center", gap: "10px" }}>💳 Real-Time Direct Payment Setup (UPI & QR)</h3>
                      <p style={{ color: "var(--text-secondary)", fontSize: "12.5px", marginBottom: "20px" }}>
                        Winning buyers pay you directly using your uploaded QR Code image or UPI ID in real-time!
                      </p>

                      <div className="form-group" style={{ marginBottom: "20px" }}>
                        <label>Your UPI ID / VPA Address</label>
                        <div style={{ display: "flex", gap: "10px" }}>
                          <input
                            type="text"
                            className="form-control"
                            placeholder="e.g. yourname@okaxis, 9876543210@ybl"
                            value={myUpiId}
                            onChange={(e) => setMyUpiId(e.target.value)}
                          />
                          <button 
                            className="btn btn-primary"
                            style={{ padding: "0 20px", whiteSpace: "nowrap" }}
                            disabled={savingUpi}
                            onClick={async (e) => {
                              e.preventDefault();
                              setSavingUpi(true);
                              try {
                                const res = await fetch(`${API_URL}/api/profiles/me`, {
                                  method: "PUT",
                                  headers: {
                                    "Content-Type": "application/json",
                                    Authorization: `Bearer ${token}`
                                  },
                                  body: JSON.stringify({ upiId: myUpiId })
                                });
                                if (res.ok) {
                                  showToast("✅ UPI ID saved successfully!");
                                } else {
                                  showToast("Failed to save UPI ID.");
                                }
                              } catch (err) {
                                console.error(err);
                              } finally {
                                setSavingUpi(false);
                              }
                            }}
                          >
                            {savingUpi ? "Saving..." : "Save UPI"}
                          </button>
                        </div>
                      </div>

                      <div className="form-group">
                        <label>Upload Payment QR Code Image</label>
                        <input
                          type="file"
                          className="form-control"
                          accept="image/*"
                          onChange={async (e) => {
                            if (e.target.files && e.target.files[0]) {
                              const formData = new FormData();
                              formData.append("file", e.target.files[0]);
                              setUploadingQr(true);
                              try {
                                const res = await fetch(`${API_URL}/api/profiles/upload-qr`, {
                                  method: "POST",
                                  headers: { Authorization: `Bearer ${token}` },
                                  body: formData
                                });
                                if (res.ok) {
                                  const data = await res.json();
                                  setMyQrCodeUrl(data.qrCodeUrl);
                                  showToast("🎉 Payment QR Code uploaded successfully!");
                                } else {
                                  showToast("Failed to upload QR code.");
                                }
                              } catch (err) {
                                console.error(err);
                              } finally {
                                setUploadingQr(false);
                              }
                            }
                          }}
                        />
                      </div>

                      {myQrCodeUrl && (
                        <div style={{ marginTop: "16px", padding: "16px", background: "rgba(255,255,255,0.02)", borderRadius: "10px", textAlign: "center", border: "1px solid var(--border-glass)" }}>
                          <span style={{ fontSize: "11px", color: "var(--secondary)", fontWeight: "bold", display: "block", marginBottom: "8px" }}>ACTIVE PAYMENT QR CODE</span>
                          <img src={`${API_URL}${myQrCodeUrl}`} alt="Payment QR" style={{ width: "150px", height: "150px", objectFit: "contain", borderRadius: "8px", border: "2px solid var(--primary)", background: "white", padding: "8px" }} />
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Settings Tab 2: Saved Wishlist */}
                {settingsActiveTab === "wishlist" && (
                  <div className="glass" style={{ padding: "28px" }}>
                    <h3 style={{ marginBottom: "16px" }}>❤️ Saved Wishlist History ({wishlist.length})</h3>
                    {wishlist.length === 0 ? (
                      <div style={{ textAlign: "center", padding: "40px", color: "var(--text-muted)", fontSize: "13px" }}>
                        Your Wishlist is empty. Tap the heart icon on any auction card to save items here!
                      </div>
                    ) : (
                      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: "20px" }}>
                        {wishlist.map(item => (
                          <div key={item.id} className="glass" style={{ padding: "16px", borderRadius: "12px", display: "flex", gap: "14px" }}>
                            <div style={{ width: "70px", height: "70px", borderRadius: "8px", background: "var(--bg-deep)", overflow: "hidden", flexShrink: 0 }}>
                              {item.imageUrl ? <img src={`${API_URL}${item.imageUrl}`} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : null}
                            </div>
                            <div style={{ flex: 1 }}>
                              <strong style={{ fontSize: "14px", color: "white", display: "block" }}>{item.title}</strong>
                              <span style={{ fontSize: "12.5px", color: "var(--secondary)", fontWeight: "bold", display: "block", marginTop: "4px" }}>{formatCurrency(item.currentBid)}</span>
                              <div style={{ display: "flex", gap: "8px", marginTop: "12px" }}>
                                <button className="btn btn-primary" style={{ padding: "6px 12px", fontSize: "11.5px" }} onClick={() => openBidding(item)}>
                                  Place Bid
                                </button>
                                <button className="btn btn-secondary" style={{ padding: "6px 12px", fontSize: "11.5px", color: "var(--accent-red)" }} onClick={() => toggleWishlist(item)}>
                                  Remove
                                </button>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Settings Tab 3: Purchased Items & Seller Reviews */}
                {settingsActiveTab === "purchased" && (
                  <div className="glass" style={{ padding: "28px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px", flexWrap: "wrap", gap: "10px" }}>
                      <h3 style={{ margin: 0, display: "flex", alignItems: "center", gap: "10px", color: "white" }}>
                        🛍️ Purchased Items & Seller Reviews
                      </h3>
                      <span style={{ fontSize: "12px", color: "var(--text-secondary)" }}>
                        Rate and review sellers for completed marketplace purchases
                      </span>
                    </div>

                    {allPurchasedItems.filter(t => (t.status || "").toLowerCase() === "completed" || (t.status || "").toLowerCase() === "settled" || (t.status || "").toLowerCase() === "verified").length === 0 ? (
                      <div style={{ textAlign: "center", padding: "40px", color: "var(--text-muted)", fontSize: "13px" }}>
                        No completed purchases yet. Complete payment settlement on won items to unlock seller reviews!
                      </div>
                    ) : (
                      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))", gap: "20px" }}>
                        {allPurchasedItems.filter(t => (t.status || "").toLowerCase() === "completed" || (t.status || "").toLowerCase() === "settled" || (t.status || "").toLowerCase() === "verified").map((item, idx) => {
                          const isReviewed = reviewedAuctionIds.includes(item.auctionId || item.id);
                          return (
                            <div key={item.id || idx} className="glass" style={{ padding: "20px", borderRadius: "16px", border: "1px solid var(--border-glass)", display: "flex", flexDirection: "column", gap: "14px" }}>
                              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                                <div>
                                  <strong style={{ fontSize: "15px", color: "white", display: "block" }}>{item.auctionTitle || item.title || "Won Asset Item"}</strong>
                                  <span style={{ fontSize: "12px", color: "var(--text-secondary)", marginTop: "2px", display: "block" }}>
                                    Seller: <strong style={{ color: "#ffffff" }}>{item.otherParty || item.sellerName || "Verified Trader"}</strong>
                                  </span>
                                </div>
                                <span className="badge" style={{ backgroundColor: "rgba(16, 185, 129, 0.15)", color: "#10b981", border: "1px solid currentColor", fontSize: "11px", fontWeight: "700" }}>
                                  ✔ {item.status || "Completed"}
                                </span>
                              </div>

                              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px", borderRadius: "10px", background: "rgba(0,0,0,0.3)" }}>
                                <div>
                                  <span style={{ fontSize: "11px", color: "var(--text-muted)", display: "block" }}>Final Purchased Price</span>
                                  <strong style={{ fontSize: "18px", color: "#ffffff" }}>₹{(item.amount || item.currentBid || 0).toLocaleString()}</strong>
                                </div>
                                <span style={{ fontSize: "11px", color: "var(--text-muted)" }}>
                                  {item.createdAt ? new Date(item.createdAt).toLocaleDateString() : "Recent"}
                                </span>
                              </div>

                              {isReviewed ? (
                                <div style={{ 
                                  textAlign: "center", 
                                  padding: "10px", 
                                  borderRadius: "10px", 
                                  background: "rgba(16, 185, 129, 0.1)", 
                                  border: "1px solid rgba(16, 185, 129, 0.3)", 
                                  color: "#10b981", 
                                  fontSize: "12.5px", 
                                  fontWeight: "700" 
                                }}>
                                  ✔ Already Reviewed ✅
                                </div>
                              ) : (
                                <button 
                                  className="btn btn-primary" 
                                  style={{ width: "100%", padding: "12px", fontSize: "13px", display: "flex", alignItems: "center", justifyContent: "center", gap: "8px" }}
                                  onClick={() => {
                                    setReviewTarget({ sellerId: item.sellerId || 7, auctionId: item.auctionId || item.id });
                                    setShowReviewModal(true);
                                  }}
                                >
                                  ⭐ Rate & Review Seller
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}



                {/* Settings Tab 4: Security & Change Password */}
                {settingsActiveTab === "security" && (
                  <div className="glass" style={{ padding: "28px", maxWidth: "500px" }}>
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
                )}

                {/* Instagram-style Log Out button */}
                <div className="glass" style={{ padding: "20px", border: "1px solid rgba(239, 68, 68, 0.25)", background: "rgba(239, 68, 68, 0.02)", marginTop: "12px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "16px" }}>
                    <div>
                      <strong style={{ color: "var(--accent-red)", fontSize: "14.5px" }}>Log Out</strong>
                      <p style={{ fontSize: "12px", color: "var(--text-secondary)", marginTop: "2px" }}>End your current session.</p>
                    </div>
                    <button className="btn btn-danger" style={{ width: "fit-content", padding: "10px 24px", display: "flex", gap: "8px", alignItems: "center" }} onClick={handleLogout}>
                      <LogOut size={16} /> Log Out
                    </button>
                  </div>
                </div>

                {/* Danger Zone: Deactivate & Permanently Delete Account */}
                {user?.role !== "admin" && (
                  <div className="glass" style={{ padding: "20px", border: "1px solid rgba(239, 68, 68, 0.4)", background: "rgba(127, 29, 29, 0.12)", marginTop: "12px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "16px" }}>
                      <div>
                        <strong style={{ color: "#f87171", fontSize: "14.5px", display: "flex", alignItems: "center", gap: "8px" }}>
                          <Trash2 size={16} /> Delete Account
                        </strong>
                        <p style={{ fontSize: "12px", color: "var(--text-secondary)", marginTop: "2px" }}>
                          Permanently removes your account and all data.
                        </p>
                      </div>
                      <button
                        type="button"
                        className="btn btn-danger"
                        style={{ width: "fit-content", padding: "10px 22px", background: "#b91c1c" }}
                        onClick={() => {
                          setDeactivateConfirmOpen((prev) => !prev);
                          setDeactivateMessage({ text: "", isError: false });
                        }}
                      >
                        {deactivateConfirmOpen ? "Cancel" : "Deactivate Account"}
                      </button>
                    </div>

                    {deactivateConfirmOpen && (
                      <form onSubmit={handleDeactivateAccount} style={{ marginTop: "16px", paddingTop: "16px", borderTop: "1px solid rgba(239, 68, 68, 0.25)", maxWidth: "460px" }}>
                        {deactivateMessage.text && (
                          <div className="badge" style={{ width: "100%", padding: "10px", marginBottom: "12px", textAlign: "center", display: "block", backgroundColor: "rgba(239, 68, 68, 0.18)", color: "#fca5a5" }}>
                            {deactivateMessage.text}
                          </div>
                        )}
                        <div className="form-group">
                          <label style={{ color: "#fca5a5", fontSize: "12.5px" }}>Confirm your current password to permanently delete all data</label>
                          <input
                            type="password"
                            required
                            className="form-control"
                            placeholder="Enter your password"
                            value={deactivatePassword}
                            onChange={(e) => setDeactivatePassword(e.target.value)}
                          />
                        </div>
                        <button
                          type="submit"
                          className="btn btn-danger"
                          disabled={deactivateLoading}
                          style={{ width: "100%", marginTop: "8px", background: "#dc2626" }}
                        >
                          {deactivateLoading ? "Deleting all account data..." : "Permanently Delete My Account & Data"}
                        </button>
                      </form>
                    )}
                  </div>
                )}
              </div>
            )}


            {currentView === "live" && (
              <div style={{ display: "flex", flexDirection: "column", gap: "24px", width: "100%" }}>
                {activeLiveStreamId ? (
                  // --- Live Stream Showroom Arena ---
                  <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: "24px", minHeight: "500px" }} className="live-stream-container">
                    {/* Left: Video Player Pane */}
                    <div className="glass" style={{ position: "relative", borderRadius: "16px", overflow: "hidden", minHeight: "400px", background: "#05070c", border: "1px solid var(--border-glass)" }}>
                      {String(activeLiveStreamProduct?.sellerId) === String(user?.id) ? (
                        <div style={{ position: "absolute", top: 0, left: 0, width: "100%", height: "100%" }}>
                          <video 
                            ref={liveVideoRef} 
                            autoPlay 
                            playsInline 
                            muted 
                            style={{ width: "100%", height: "100%", objectFit: "cover" }} 
                          />
                          {!isStreaming && (
                            <div style={{ position: "absolute", top: "50%", left: "50%", transform: "translate(-50%,-50%)", textAlign: "center", zIndex: 12 }}>
                              <button className="btn btn-primary" style={{ padding: "14px 28px", fontSize: "15px", display: "flex", alignItems: "center", gap: "10px" }} onClick={async () => {
                                try {
                                  setRtcError("");
                                  const stream = await getSafeMediaStream({ video: true, audio: true });
                                  if (localStreamRef.current) {
                                    localStreamRef.current.getTracks().forEach(t => t.stop());
                                  }
                                  localStreamRef.current = stream;
                                  setLocalStream(stream);
                                  if (liveVideoRef.current) {
                                    liveVideoRef.current.srcObject = stream;
                                    liveVideoRef.current.play().catch(e => console.warn("Video play warning:", e));
                                  }
                                  setIsStreaming(true);
                                  if (liveStreamHubRef.current && liveStreamHubRef.current.state === "Connected") {
                                    await liveStreamHubRef.current.invoke("StartStream", String(activeLiveStreamId));
                                    await liveStreamHubRef.current.invoke("JoinRoom", String(activeLiveStreamId));
                                  }
                                  if (hubConnectionRef.current && hubConnectionRef.current.state === "Connected") {
                                    await hubConnectionRef.current.invoke("JoinAuctionChat", Number(activeLiveStreamId));
                                  }
                                } catch (e) { setRtcError(e?.message || "Camera access failed."); }
                              }}>
                                <Camera size={20} /> Start Live Broadcast
                              </button>
                              {rtcError && <p style={{ color: "var(--accent-red)", fontSize: "12px", marginTop: "8px" }}>{rtcError}</p>}
                            </div>
                          )}
                        </div>
                      ) : (
                        <div style={{ position: "absolute", top: 0, left: 0, width: "100%", height: "100%", overflow: "hidden", background: "#090d16" }}>
                          {liveFrameData ? (
                            <img 
                              src={liveFrameData} 
                              alt="Live Stream Feed" 
                              style={{ width: "100%", height: "100%", objectFit: "cover", position: "absolute", top: 0, left: 0, zIndex: 3 }} 
                            />
                          ) : (
                            <div style={{ width: "100%", height: "100%", position: "relative", zIndex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", background: "linear-gradient(180deg, #090d16 0%, #111827 100%)", padding: "24px" }}>
                              <video 
                                ref={remoteVideoRef}
                                autoPlay 
                                playsInline 
                                style={{ width: "100%", height: "100%", objectFit: "cover", position: "absolute", top: 0, left: 0, zIndex: 2 }} 
                              />
                              {activeLiveStreamProduct?.imageUrl && (
                                <img 
                                  src={`${API_URL}${activeLiveStreamProduct.imageUrl}`} 
                                  alt={activeLiveStreamProduct.title} 
                                  style={{ width: "100%", height: "100%", objectFit: "cover", position: "absolute", top: 0, left: 0, opacity: 0.25, filter: "blur(6px)" }} 
                                />
                              )}
                              <div style={{ zIndex: 4, textAlign: "center", background: "rgba(10, 15, 26, 0.85)", padding: "24px 32px", borderRadius: "16px", backdropFilter: "blur(12px)", border: "1px solid var(--border-glass)", maxWidth: "360px" }}>
                                <div style={{ width: "60px", height: "60px", borderRadius: "50%", background: "rgba(16, 185, 129, 0.15)", border: "2px solid #10b981", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 14px auto" }}>
                                  <Camera size={28} color="#10b981" />
                                </div>
                                <h4 style={{ color: "white", marginBottom: "6px", fontSize: "16px" }}>{activeLiveStreamProduct?.title || "Live Telecast Room"}</h4>
                                <p style={{ color: "var(--text-secondary)", fontSize: "12.5px", margin: 0, display: "flex", alignItems: "center", justifyContent: "center", gap: "6px" }}>
                                  <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: "#10b981", display: "inline-block" }}></span>
                                  Receiving real-time live camera feed...
                                </p>
                              </div>
                            </div>
                          )}
                          <div style={{ position: "absolute", top: "16px", left: "16px", background: "rgba(16, 185, 129, 0.9)", padding: "6px 12px", borderRadius: "6px", display: "flex", alignItems: "center", gap: "6px", fontSize: "11px", color: "white", fontWeight: "bold", zIndex: 5 }}>
                            <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: "white", display: "inline-block" }}></span>
                            LIVE STREAM FEED ACTIVE
                          </div>
                        </div>
                      )}



                      
                      {/* Top Overlay details */}
                      <div style={{ position: "absolute", top: "16px", left: "16px", right: "16px", display: "flex", justifyContent: "space-between", alignItems: "center", zIndex: 10 }}>
                        <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
                          <span className="badge" style={{ background: "#ef4444", color: "white", padding: "6px 12px", fontSize: "11px", fontWeight: "bold", display: "flex", alignItems: "center", gap: "6px" }}>
                            <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: "white", display: "inline-block", animation: "pulse 1.2s infinite" }}></span>
                            LIVE YOUTUBE STREAM
                          </span>
                          <span className="badge" style={{ background: "rgba(0,0,0,0.75)", color: "white", padding: "6px 12px", fontSize: "11.5px", display: "flex", alignItems: "center", gap: "6px" }}>
                            <Eye size={14} color="var(--accent-cyan)" /> <strong>{liveViewers.toLocaleString()}</strong> watching now
                          </span>
                        </div>

                        <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                          {activeLiveStreamProduct?.sellerId !== user?.id && (
                            <button 
                              className="btn btn-secondary" 
                              style={{ padding: "6px 14px", fontSize: "11.5px", background: "rgba(0,0,0,0.75)", color: isLiveMuted ? "#ef4444" : "#10b981", border: "1px solid currentColor" }} 
                              onClick={() => {
                                const nextMute = !isLiveMuted;
                                setIsLiveMuted(nextMute);
                                if (!window.liveAudioCtx || window.liveAudioCtx.state === 'closed') {
                                  window.liveAudioCtx = new (window.AudioContext || window.webkitAudioContext)();
                                }
                                if (window.liveAudioCtx.state === 'suspended') {
                                  window.liveAudioCtx.resume().catch(() => {});
                                }
                                if (remoteVideoRef.current) {
                                  remoteVideoRef.current.muted = nextMute;
                                  remoteVideoRef.current.volume = 1.0;
                                  remoteVideoRef.current.play().catch(() => {});
                                }
                              }}
                            >
                              {isLiveMuted ? <VolumeX size={14} /> : <Volume2 size={14} />}
                              <span>{isLiveMuted ? "Sound Off (Muted)" : "🔊 Seller Voice ON"}</span>
                            </button>
                          )}

                          <button className="btn btn-secondary" style={{ padding: "6px 14px", fontSize: "11.5px", background: "rgba(0,0,0,0.75)" }} onClick={() => {
                            if (localStreamRef.current) {
                              localStreamRef.current.getTracks().forEach(track => track.stop());
                              localStreamRef.current = null;
                            }
                            setIsStreaming(false);
                            setLiveFrameData(null);
                            setActiveLiveStreamId(null);
                            setActiveLiveStreamProduct(null);
                            showToast("Exited live stream.");
                          }}>
                            Exit Telecast
                          </button>
                        </div>
                      </div>


                      {/* Bottom Overlay controls - YouTube Live Style */}
                      <div style={{ position: "absolute", bottom: "16px", left: "16px", right: "16px", display: "flex", justifyContent: "space-between", alignItems: "flex-end", zIndex: 10, flexWrap: "wrap", gap: "10px" }}>
                        <div style={{ background: "rgba(0,0,0,0.75)", padding: "10px 14px", borderRadius: "12px", color: "white", backdropFilter: "blur(8px)" }}>
                          <h4 style={{ fontSize: "14px", margin: 0, fontWeight: "bold" }}>{activeLiveStreamProduct?.title}</h4>
                          <span 
                            style={{ fontSize: "11.5px", color: "var(--primary)", cursor: "pointer", display: "inline-block", marginTop: "2px" }}
                            onClick={() => handleNavigateToProfile(activeLiveStreamProduct?.sellerId)}
                          >
                            👤 Host: {activeLiveStreamProduct?.seller || "Verified Seller"}
                          </span>
                        </div>
                        
                        {/* Real-time YouTube Like Button + Reaction Emojis bar */}
                        <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                          <button 
                            className="btn btn-primary"
                            style={{ 
                              padding: "8px 16px", 
                              fontSize: "13px", 
                              display: "flex", 
                              alignItems: "center", 
                              gap: "6px", 
                              borderRadius: "20px", 
                              background: userLikedStreams.has(activeLiveStreamId) ? "linear-gradient(135deg, #10b981 0%, #059669 100%)" : "linear-gradient(135deg, #ef4444 0%, #3b82f6 100%)", 
                              border: "none", 
                              boxShadow: "0 4px 14px rgba(0,0,0,0.4)",
                              cursor: userLikedStreams.has(activeLiveStreamId) ? "default" : "pointer"
                            }}
                            onClick={() => {
                              handleToggleAuctionLike(activeLiveStreamProduct);
                              if (!userLikedStreams.has(activeLiveStreamId)) {
                                if (hubConnectionRef.current && hubConnectionRef.current.state === "Connected") {
                                  hubConnectionRef.current.invoke("SendReaction", Number(activeLiveStreamId), "👍").catch(console.error);
                                }
                                showToast("👍 Liked live stream!");
                              } else {
                                showToast("Like removed.");
                              }
                            }}
                          >
                            <ThumbsUp size={16} /> <strong>{liveLikes} {userLikedStreams.has(activeLiveStreamId) ? "Liked ✅" : "Likes"}</strong>
                          </button>

                          <div style={{ display: "flex", gap: "6px", background: "rgba(0,0,0,0.75)", padding: "4px 8px", borderRadius: "20px", backdropFilter: "blur(8px)" }}>
                            {["❤️", "🔥", "👏", "😍", "🎉", "💰"].map((emoji) => (
                              <button key={emoji} style={{ border: "none", background: "none", fontSize: "18px", cursor: "pointer", padding: "4px", transition: "transform 0.15s" }} onClick={() => {
                                if (hubConnectionRef.current && hubConnectionRef.current.state === "Connected") {
                                  hubConnectionRef.current.invoke("SendReaction", activeLiveStreamId, emoji).catch(console.error);
                                }
                                showToast(`Sent ${emoji} reaction!`);
                              }}>
                                {emoji}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>


                      {/* eBay-style Floating Reaction Container */}
                      <div id="reaction-container" style={{ position: "absolute", bottom: "70px", right: "20px", width: "160px", height: "240px", pointerEvents: "none", zIndex: 30 }} />
                    </div>

                    {/* Right: Comments, Stats & Quick Bids Pane */}
                    <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
                      {/* Bidding Sheet widget */}
                      <div className="glass" style={{ padding: "16px" }}>
                        <h4 style={{ fontSize: "13px", color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: "12px" }}>Bidding Terminal</h4>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
                          <div>
                            <span style={{ fontSize: "11px", color: "var(--text-muted)" }}>Current Standing:</span>
                            <strong style={{ display: "block", fontSize: "18px", color: "var(--primary)" }}>{formatCurrency(activeLiveStreamProduct?.currentBid || 0)}</strong>
                          </div>
                          <div>
                            <span style={{ fontSize: "11px", color: "var(--text-muted)", textAlign: "right", display: "block" }}>Min Increment:</span>
                            <span style={{ display: "block", fontSize: "13px", fontWeight: "bold", textAlign: "right" }}>+{formatCurrency(activeLiveStreamProduct?.minIncrement || 100)}</span>
                          </div>
                        </div>
                        
                        {activeLiveStreamProduct?.sellerId !== user?.id ? (
                          <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                            <div style={{ display: "flex", gap: "8px" }}>
                              <button className="btn btn-secondary" style={{ flex: 1, padding: "8px", fontSize: "12px" }} onClick={() => {
                                const nextBid = (activeLiveStreamProduct?.currentBid || 0) + (activeLiveStreamProduct?.minIncrement || 100);
                                handlePlaceLiveBid(nextBid);
                              }}>
                                + {formatCurrency(activeLiveStreamProduct?.minIncrement || 100)}
                              </button>
                              <button className="btn btn-secondary" style={{ flex: 1, padding: "8px", fontSize: "12px" }} onClick={() => {
                                const nextBid = (activeLiveStreamProduct?.currentBid || 0) + (activeLiveStreamProduct?.minIncrement || 100) * 2;
                                handlePlaceLiveBid(nextBid);
                              }}>
                                + {formatCurrency((activeLiveStreamProduct?.minIncrement || 100) * 2)}
                              </button>
                            </div>
                            <button className="btn btn-primary" style={{ width: "100%", fontWeight: "bold" }} onClick={() => openBidding(activeLiveStreamProduct)}>
                              Custom Bid
                            </button>
                          </div>
                        ) : (
                          <div style={{ padding: "10px", borderRadius: "8px", background: "rgba(255,255,255,0.02)", textAlign: "center", fontSize: "12px", color: "var(--text-muted)" }}>
                            You are hosting this live stream.
                          </div>
                        )}
                      </div>
                      {/* Real-Time Live Feed Comments widget (YouTube Live Style) */}
                      <div className="glass" style={{ padding: "16px", flex: 1, display: "flex", flexDirection: "column", minHeight: "320px" }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px", borderBottom: "1px solid var(--border-glass)", paddingBottom: "8px" }}>
                          <h4 style={{ fontSize: "13px", color: "white", margin: 0, display: "flex", alignItems: "center", gap: "6px" }}>
                            💬 Live Chat Stream ({liveComments.length})
                          </h4>
                          <span style={{ fontSize: "11px", color: "var(--accent-cyan)", fontWeight: "bold" }}>⚡ Real-Time</span>
                        </div>
                        
                        {/* Scrollable comments stream (scroll up and down) */}
                        <div style={{ flex: 1, overflowY: "auto", display: "flex", flexDirection: "column", gap: "6px", maxHeight: "240px", paddingRight: "4px", WebkitOverflowScrolling: "touch", overscrollBehavior: "contain" }}>
                          {liveComments.length === 0 ? (
                            <div style={{ textAlign: "center", color: "var(--text-muted)", padding: "24px", fontSize: "12px" }}>
                              No comments yet 💬 Be first!
                            </div>
                          ) : (
                            liveComments.map((c, idx) => {
                              const sentiment = analyzeSentiment(c.text);
                              return (
                                <div key={c.id || idx} style={{ background: "rgba(255,255,255,0.03)", padding: "7px 10px", borderRadius: "8px", border: "1px solid var(--border-glass)", fontSize: "12px" }}>
                                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "2px" }}>
                                    <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                                      <span title={sentiment.label}>{sentiment.emoji}</span>
                                      <span style={{ fontWeight: "700", color: "var(--secondary)", fontSize: "11px" }}>{c.sender || c.author || "Viewer"}</span>
                                    </div>
                                    <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                                      {c.timestamp && <span style={{ fontSize: "10px", color: "var(--text-muted)" }}>{new Date(c.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>}
                                      {user?.role === "admin" && (
                                        <button 
                                          style={{ background: "none", border: "none", color: "var(--accent-red)", cursor: "pointer", fontSize: "11px", padding: 0 }}
                                          title="Admin: Remove comment"
                                          onClick={() => {
                                            if (hubConnectionRef.current) {
                                              hubConnectionRef.current.invoke("DeleteComment", activeLiveStreamId, c.id);
                                            } else {
                                              setLiveComments(prev => prev.filter(item => item.id !== c.id));
                                            }
                                            showToast("Removed comment from live feed");
                                          }}
                                        >
                                          🗑️
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                  <p style={{ margin: 0, color: "white", wordBreak: "break-word", fontSize: "12px" }}>{c.text}</p>
                                </div>
                              );
                            })
                          )}
                        </div>

                        {/* Real-time Comment Input Form */}
                        <form 
                          onSubmit={(e) => {
                            e.preventDefault();
                            if (!liveCommentText.trim()) return;
                            const textToSend = liveCommentText.trim();
                            setLiveCommentText("");
                            if (hubConnectionRef.current) {
                              hubConnectionRef.current.invoke("SendComment", activeLiveStreamId, user?.name || "Viewer", textToSend)
                                .catch(err => console.error("SendComment SignalR Error:", err));
                            } else {
                              setLiveComments(prev => [...prev, { id: Date.now().toString(), sender: user?.name || "Viewer", text: textToSend, timestamp: new Date().toISOString() }]);
                            }
                          }} 
                          style={{ marginTop: "12px", display: "flex", gap: "8px" }}
                        >
                          <input
                            type="text"
                            className="form-control"
                            placeholder="Send live comment..."
                            value={liveCommentText}
                            onChange={(e) => setLiveCommentText(e.target.value)}
                            style={{ fontSize: "12.5px", padding: "8px 12px", borderRadius: "8px" }}
                          />
                          <button type="submit" className="btn btn-primary" style={{ padding: "8px 14px", fontSize: "12px", fontWeight: "bold" }}>
                            Send
                          </button>
                        </form>
                      </div>

                    </div>
                  </div>
                ) : (
                  // --- Grid Telecasts Viewer List ---
                  <div>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px" }}>
                      <div>
                        <h2>Live Telecast Rooms</h2>
                        <p style={{ color: "var(--text-secondary)", fontSize: "13.5px" }}>Join dynamic live-streamed auctions with real-time video chat, reactions, and bids.</p>
                      </div>
                      <button className="btn btn-primary" onClick={() => setShowStartLiveModal(true)}>
                        🎥 Go Live Stream
                      </button>
                    </div>

                    {auctions.filter(a => a.status === "live").length === 0 ? (
                      <div style={{ textAlign: "center", padding: "48px", color: "var(--text-muted)" }}>
                        No live telecast rooms active right now.
                      </div>
                    ) : (
                      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: "20px" }}>
                        {auctions.filter(a => a.status === "live").map(a => (
                          <div key={a.id} className="glass" style={{ padding: "16px", borderRadius: "12px" }}>
                            <strong style={{ fontSize: "15px", display: "block", marginBottom: "8px" }}>{a.title}</strong>
                            <p style={{ fontSize: "12px", color: "var(--text-secondary)" }}>{a.description}</p>
                            <div style={{ display: "flex", gap: "12px", marginTop: "8px", fontSize: "11.5px", color: "var(--text-muted)" }}>
                              <span>👁️ {a.viewCount || 0} views</span>
                              <span>👍 {a.likeCount ?? a.likesCount ?? 0} likes</span>
                              {(a.viewerCount || 0) > 0 && <span style={{ color: "#10b981" }}>• {a.viewerCount} watching</span>}
                            </div>
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "16px" }}>
                              <strong style={{ fontSize: "14px", color: "var(--secondary)" }}>{formatCurrency(a.currentBid)}</strong>
                              <button className="btn btn-secondary" style={{ padding: "6px 16px", fontSize: "12px" }} onClick={() => {
                                recordAuctionView(a.id);
                                setActiveLiveStreamId(a.id);
                                setActiveLiveStreamProduct(a);
                                setLiveComments([]);
                                setLiveLikes(a.likeCount ?? a.likesCount ?? 0);
                                if (!window.liveAudioCtx || window.liveAudioCtx.state === 'closed') {
                                  window.liveAudioCtx = new (window.AudioContext || window.webkitAudioContext)();
                                }
                                if (window.liveAudioCtx.state === 'suspended') {
                                  window.liveAudioCtx.resume().catch(() => {});
                                }
                              }}>
                                Join Room
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {currentView === "checkout" && (
              <div style={{ display: "flex", flexDirection: "column", gap: "24px", width: "100%" }}>
                <h2>{t("checkout_title")}</h2>
                <p style={{ color: "var(--text-secondary)", fontSize: "14px" }}>
                  {t("checkout_desc")}
                </p>

                {activePaymentOrder ? (
                  <div className="glass" style={{ padding: "28px", maxWidth: "620px", width: "100%" }}>
                    <button className="btn btn-secondary" style={{ marginBottom: "20px", padding: "6px 14px", fontSize: "12px" }} onClick={() => setActivePaymentOrder(null)}>
                      ← Back to Won Items
                    </button>

                    <div style={{ borderBottom: "1px solid var(--border-glass)", paddingBottom: "16px", marginBottom: "20px" }}>
                      <span className="badge" style={{ background: "rgba(16, 185, 129, 0.15)", color: "var(--secondary)", fontSize: "11px", marginBottom: "8px", display: "inline-block" }}>
                        ⚡ REAL-TIME DIRECT SELLER PAYMENT
                      </span>
                      <h3 style={{ margin: "4px 0", fontSize: "18px" }}>Complete Settlement for: {activePaymentOrder.auctionTitle}</h3>
                      <p style={{ fontSize: "13px", color: "var(--text-secondary)", marginTop: "4px" }}>
                        Seller: <strong style={{ color: "white" }}>{activePaymentOrder.sellerName || "Listing Seller"}</strong> | Winning Amount: <strong style={{ color: "var(--secondary)", fontSize: "16px" }}>{formatCurrency(activePaymentOrder.amount)}</strong>
                      </p>
                    </div>

                    {/* QR Code & UPI Card */}
                    <div style={{ background: "rgba(99, 102, 241, 0.04)", border: "1px solid var(--border-glass)", borderRadius: "14px", padding: "24px", textAlign: "center", marginBottom: "24px" }}>
                      <h4 style={{ fontSize: "14px", color: "white", marginBottom: "14px", display: "flex", alignItems: "center", justifyContent: "center", gap: "6px" }}>
                        <span>📷 Scan & Pay via UPI App</span>
                      </h4>
                      
                      {/* Uploaded Seller Payment QR Code Image or Auto-Generated QR */}
                      {activePaymentOrder.sellerQrCode ? (
                        <div>
                          <div style={{ background: "white", padding: "12px", borderRadius: "12px", display: "inline-block", boxShadow: "0 8px 24px rgba(0,0,0,0.4)" }}>
                            <img 
                              src={activePaymentOrder.sellerQrCode.startsWith("http") ? activePaymentOrder.sellerQrCode : `${API_URL}${activePaymentOrder.sellerQrCode}`} 
                              alt="Seller Payment QR Code" 
                              style={{ width: "190px", height: "190px", objectFit: "contain", borderRadius: "6px" }} 
                            />
                          </div>
                          <p style={{ fontSize: "11.5px", color: "var(--secondary)", marginTop: "10px", fontWeight: "bold" }}>
                            ✅ Verified Payment QR Code Uploaded by Seller
                          </p>
                        </div>
                      ) : activePaymentOrder.sellerUpi ? (
                        <div>
                          <div style={{ background: "white", padding: "12px", borderRadius: "12px", display: "inline-block", boxShadow: "0 8px 24px rgba(0,0,0,0.4)" }}>
                            <QRCodeSVG 
                              value={`upi://pay?pa=${activePaymentOrder.sellerUpi}&pn=${encodeURIComponent(activePaymentOrder.sellerName || "Seller")}&am=${activePaymentOrder.amount}&cu=INR`} 
                              size={190} 
                            />
                          </div>
                          <p style={{ fontSize: "11.5px", color: "var(--primary)", marginTop: "10px", fontWeight: "bold" }}>
                            📱 Auto-Generated Payment QR from Seller UPI ({activePaymentOrder.sellerUpi})
                          </p>
                        </div>
                      ) : (
                        <div style={{ padding: "16px", background: "rgba(255,255,255,0.03)", borderRadius: "10px", color: "var(--text-secondary)", fontSize: "12.5px", border: "1px dashed var(--border-glass)" }}>
                          ℹ️ Seller has not uploaded payment details. Please contact seller directly to complete settlement.
                        </div>
                      )}


                      {/* Seller UPI ID with 1-click Copy */}
                      <div style={{ marginTop: "18px", display: "flex", alignItems: "center", justifyContent: "center", gap: "10px", flexWrap: "wrap" }}>
                        <div style={{ background: "var(--bg-deep)", padding: "8px 16px", borderRadius: "8px", border: "1px solid var(--border-glass)", textAlign: "left" }}>
                          <span style={{ fontSize: "10.5px", color: "var(--text-muted)", display: "block" }}>Seller UPI ID / VPA:</span>
                          <strong style={{ fontSize: "13.5px", color: "var(--accent-cyan)", letterSpacing: "0.03em" }}>
                            {activePaymentOrder.sellerUpi || "seller@okaxis"}
                          </strong>
                        </div>

                        <button 
                          type="button"
                          className="btn btn-secondary" 
                          style={{ padding: "10px 16px", fontSize: "12px", display: "flex", alignItems: "center", gap: "6px" }}
                          onClick={() => {
                            const upiToCopy = activePaymentOrder.sellerUpi || "seller@okaxis";
                            navigator.clipboard.writeText(upiToCopy);
                            showToast(`📋 Copied Seller UPI ID: ${upiToCopy}`);
                          }}
                        >
                          📋 Copy UPI
                        </button>
                      </div>

                      {/* Deep Link Mobile Button */}
                      <a 
                        href={`upi://pay?pa=${encodeURIComponent(activePaymentOrder.sellerUpi || "seller@okaxis")}&pn=${encodeURIComponent(activePaymentOrder.sellerName || "Seller")}&am=${activePaymentOrder.amount}&cu=INR`} 
                        className="btn btn-primary" 
                        style={{ display: "inline-flex", alignItems: "center", gap: "8px", marginTop: "18px", padding: "12px 24px", fontSize: "13px", textDecoration: "none", fontWeight: "bold" }}
                      >
                        📲 Open Payment App on Mobile
                      </a>
                    </div>

                    {/* Proof Submission Form */}
                    <div style={{ background: "rgba(255,255,255,0.02)", padding: "20px", borderRadius: "12px", border: "1px solid var(--border-glass)" }}>
                      <h4 style={{ fontSize: "13.5px", marginBottom: "14px", color: "white" }}>Submit Settlement Reference</h4>
                      <div className="form-group" style={{ marginBottom: "14px" }}>
                        <label>Transaction UTR / Reference ID</label>
                        <input
                          type="text"
                          required
                          className="form-control"
                          placeholder="e.g. 639211686... (12-digit UTR)"
                          value={upiTxnId}
                          onChange={(e) => setUpiTxnId(e.target.value)}
                        />
                      </div>
                      <div className="form-group" style={{ marginBottom: "16px" }}>
                        <label>Upload Payment Screenshot</label>
                        <input
                          type="file"
                          className="form-control"
                          accept="image/*"
                          onChange={(e) => {
                            if (e.target.files && e.target.files[0]) {
                              setUpiScreenshot(e.target.files[0]);
                              showToast("Screenshot attached successfully.");
                            }
                          }}
                        />
                      </div>
                      <button
                        className="btn btn-primary"
                        style={{ width: "100%", padding: "12px", fontWeight: "bold", display: "flex", gap: "8px", justifyContent: "center", alignItems: "center" }}
                        onClick={handleVerifyMockPayment}
                        disabled={uploadingReceipt}
                      >
                        {uploadingReceipt ? "Submitting Proof..." : "Submit Real-Time Payment Proof"}
                      </button>
                    </div>
                  </div>
                ) : (
                  // --- Won items table view ---
                  <div style={{ display: "flex", flexDirection: "column", gap: "32px" }}>
                    <div className="glass" style={{ padding: "20px" }}>
                      <h3 style={{ marginBottom: "16px", fontSize: "15px", borderBottom: "1px solid var(--border-glass)", paddingBottom: "8px" }}>{t("payments_needed")}</h3>
                      {wonAuctions.length === 0 ? (
                        <div style={{ textAlign: "center", padding: "32px", color: "var(--text-muted)", fontSize: "13px" }}>
                          {t("no_won_items")}
                        </div>
                      ) : (
                        <div style={{ overflowX: "auto" }}>
                          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px" }}>
                            <thead>
                              <tr style={{ borderBottom: "1px solid var(--border-glass)", textAlign: "left" }}>
                                <th style={{ padding: "10px 8px" }}>{t("listing_title")}</th>
                                <th style={{ padding: "10px 8px" }}>{t("seller")}</th>
                                <th style={{ padding: "10px 8px" }}>{t("final_bid")}</th>
                                <th style={{ padding: "10px 8px" }}>{t("checkout_action")}</th>
                              </tr>
                            </thead>
                            <tbody>
                              {wonAuctions.map(wonItem => (
                                <tr key={wonItem.id} style={{ borderBottom: "1px solid rgba(255,255,255,0.02)" }}>
                                  <td style={{ padding: "12px 8px", fontWeight: "bold" }}>{wonItem.auctionTitle}</td>
                                  <td style={{ padding: "12px 8px" }}>{wonItem.otherParty}</td>
                                  <td style={{ padding: "12px 8px", color: "var(--secondary)" }}>{formatCurrency(wonItem.amount)}</td>
                                  <td style={{ padding: "12px 8px" }}>
                                    <button className="btn btn-primary" style={{ padding: "6px 12px", fontSize: "12px" }} onClick={() => handleSelectPaymentOrder(wonItem)}>
                                      💰 {t("initiate_settlement")}
                                    </button>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>

                    {/* Settlements logs & Receipt downloading */}
                    <div className="glass" style={{ padding: "20px" }}>
                      <h3 style={{ marginBottom: "16px", fontSize: "15px", borderBottom: "1px solid var(--border-glass)", paddingBottom: "8px" }}>{t("settlement_logs")}</h3>
                      <SettlementsHistoryList userToken={token} onDownloadReceipt={handleDownloadReceipt} onDownloadLiveTranscript={handleDownloadLiveTranscript} />
                    </div>
                  </div>
                )}
              </div>
            )}
          </main>

          {/* --- DIALOG MODALS --- */}

          {viewProfileUser && (
            <div className="details-overlay" style={{ display: "flex", alignItems: "center", justifyContent: "center", zIndex: 99999 }}>

              <div className="glass details-modal" style={{ width: "95%", maxWidth: "600px", padding: "24px", maxHeight: "90vh", overflowY: "auto", position: "relative" }}>
                <button className="modal-close" onClick={() => {
                  setViewProfileUser(null);
                  setProfileDetails(null);
                  setProfileStats(null);
                  setProfileAuctions([]);
                }}>
                  <X size={20} />
                </button>

                {/* Profile Header Banner (Cover Photo) */}
                <div style={{ position: "relative", height: "150px", background: "linear-gradient(135deg, #0b0f19 0%, #6366f1 100%)", borderRadius: "16px 16px 0 0", overflow: "hidden" }}>
                  {profileDetails?.coverUrl ? (
                    <img src={profileDetails.coverUrl.startsWith("http") ? profileDetails.coverUrl : `${API_URL}${profileDetails.coverUrl}`} alt="Cover" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                  ) : (
                    <div style={{ width: "100%", height: "100%", background: "linear-gradient(135deg, #4f46e5 0%, #9333ea 100%)" }} />
                  )}

                  {/* Cover photo upload trigger for profile owner */}
                  {user && user.id === viewProfileUser.id && (
                    <label style={{ position: "absolute", top: "12px", right: "12px", background: "rgba(0,0,0,0.65)", padding: "6px 14px", borderRadius: "20px", color: "white", fontSize: "11px", cursor: "pointer", display: "flex", alignItems: "center", gap: "6px", backdropFilter: "blur(4px)", zIndex: 5 }}>
                      <Camera size={14} /> Change Cover
                      <input type="file" accept="image/*" style={{ display: "none" }} onChange={handleUploadCoverFile} />
                    </label>
                  )}
                </div>

                {/* Avatar Ring Container (Placed outside overflow:hidden so entire photo is 100% visible) */}
                <div style={{ position: "relative", marginTop: "-48px", padding: "0 16px 12px 16px", zIndex: 10, display: "flex", alignItems: "flex-end", justifyContent: "space-between" }}>
                  <div style={{ width: "96px", height: "96px", borderRadius: "50%", padding: "3px", background: "linear-gradient(45deg, #f09433, #e6683c, #dc2743, #cc2366, #bc1888)", boxShadow: "0 8px 24px rgba(0,0,0,0.5)", flexShrink: 0 }}>
                    <div style={{ width: "100%", height: "100%", borderRadius: "50%", overflow: "hidden", background: "var(--bg-deep)", position: "relative" }}>
                      {profileDetails?.avatarUrl ? (
                        <img src={profileDetails.avatarUrl.startsWith("http") ? profileDetails.avatarUrl : `${API_URL}${profileDetails.avatarUrl}`} alt="Avatar" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                      ) : (
                        <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "linear-gradient(135deg, #6366f1 0%, #4f46e5 100%)", color: "white", fontSize: "28px", fontWeight: "bold" }}>
                          {viewProfileUser.name ? viewProfileUser.name[0].toUpperCase() : "?"}
                        </div>
                      )}
                      {/* Avatar Photo upload trigger */}
                      {user && user.id === viewProfileUser.id && (
                        <label style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center", opacity: 0, transition: "opacity 0.2s", cursor: "pointer" }} onMouseEnter={e => e.currentTarget.style.opacity = "1"} onMouseLeave={e => e.currentTarget.style.opacity = "0"}>
                          <Camera size={20} color="white" />
                          <input type="file" accept="image/*" style={{ display: "none" }} onChange={handleUploadAvatarFile} />
                        </label>
                      )}
                    </div>
                  </div>
                </div>


                {/* Instagram Profile Meta Header */}
                <div style={{ padding: "0 8px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "12px" }}>
                    <div>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <h3 style={{ fontSize: "22px", margin: 0, fontWeight: "800", color: "var(--text-primary)" }}>@{viewProfileUser.name.toLowerCase().replace(/\s+/g, "_")}</h3>
                        <CheckCircle size={18} style={{ color: "#3897f0", fill: "#3897f0" }} />
                      </div>
                      <span style={{ fontSize: "12.5px", color: "var(--text-secondary)", marginTop: "2px", display: "block" }}>
                        {viewProfileUser.name} • {viewProfileUser.role === "admin" ? "System Administrator" : "Certified Trader"}
                      </span>
                    </div>

                    {/* Instagram Action Buttons */}
                    {user && user.id !== viewProfileUser.id ? (
                      <div style={{ display: "flex", gap: "8px" }}>
                        <button 
                          className={`btn ${followStatus === "accepted" || followStatus === "pending" ? "btn-secondary" : "btn-primary"}`} 
                          style={{ padding: "8px 22px", fontSize: "13px", fontWeight: "bold", borderRadius: "10px" }} 
                          onClick={() => handleFollowToggle(viewProfileUser.id)}
                        >
                          {followStatus === "accepted" && "Following"}
                          {followStatus === "pending" && "Pending ⏳"}
                          {followStatus === "none" && (profileDetails?.isPrivate ? "Request Follow" : "Follow")}
                        </button>
                        <button className="btn btn-secondary" style={{ padding: "8px 16px", fontSize: "13px", borderRadius: "10px" }} onClick={() => handleMessageSeller(viewProfileUser.id)}>
                          Message
                        </button>
                      </div>
                    ) : user && (
                      <div style={{ display: "flex", gap: "12px", alignItems: "center" }}>
                        <div style={{ display: "flex", gap: "8px", alignItems: "center", background: "rgba(255,255,255,0.03)", padding: "6px 14px", borderRadius: "20px", border: "1px solid var(--border-glass)" }}>
                          <span style={{ fontSize: "12px", color: "var(--text-secondary)" }}>🔒 Private</span>
                          <input 
                            type="checkbox" 
                            checked={profileDetails?.isPrivate || false} 
                            onChange={async (e) => {
                              const isChecked = e.target.checked;
                              try {
                                const res = await fetch(`${API_URL}/api/profiles/me`, {
                                  method: "PUT",
                                  headers: {
                                    "Content-Type": "application/json",
                                    Authorization: `Bearer ${token}`
                                  },
                                  body: JSON.stringify({ isPrivate: isChecked })
                                });
                                if (res.ok) {
                                  setProfileDetails(prev => ({ ...prev, isPrivate: isChecked }));
                                  showToast(`Account set to ${isChecked ? "Private" : "Public"}`);
                                }
                              } catch (err) {
                                console.error(err);
                              }
                            }} 
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Instagram Bio */}
                  <div style={{ margin: "14px 0", fontSize: "13.5px", lineHeight: "1.5", color: "var(--text-primary)" }}>
                    <p style={{ margin: 0, fontWeight: "600" }}>{viewProfileUser.name}</p>
                    <p style={{ margin: "2px 0 0 0", color: "var(--text-secondary)" }}>{profileDetails?.bio || "📦 Official AELAM Verified Marketplace Trader • Real-time Digital Bidding Floor #aelam"}</p>
                  </div>

                  {/* Instagram 4-Column Stats Row */}
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "10px", padding: "14px 0", borderTop: "1px solid var(--border-glass)", borderBottom: "1px solid var(--border-glass)", marginBottom: "16px", textAlign: "center" }}>
                    <div style={{ cursor: "pointer" }} onClick={() => setProfileActiveTab("posts")}>
                      <strong style={{ fontSize: "17px", color: "white", display: "block", fontWeight: "800" }}>{profileAuctions.length}</strong>
                      <span style={{ fontSize: "11px", color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.05em" }}>posts</span>
                    </div>
                    <div style={{ cursor: "pointer" }} onClick={() => openFollowListModal("followers", viewProfileUser.id)} title="Click to view followers list">
                      <strong style={{ fontSize: "17px", color: "#10b981", display: "block", fontWeight: "800" }}>{profileStats?.followers || 0}</strong>
                      <span style={{ fontSize: "11px", color: "#10b981", textTransform: "uppercase", letterSpacing: "0.05em", fontWeight: "bold" }}>followers</span>
                    </div>
                    <div style={{ cursor: "pointer" }} onClick={() => openFollowListModal("following", viewProfileUser.id)} title="Click to view following list">
                      <strong style={{ fontSize: "17px", color: "#3b82f6", display: "block", fontWeight: "800" }}>{profileStats?.following || 0}</strong>
                      <span style={{ fontSize: "11px", color: "#3b82f6", textTransform: "uppercase", letterSpacing: "0.05em", fontWeight: "bold" }}>following</span>
                    </div>
                    <div>
                      <strong style={{ fontSize: "17px", color: "#f59e0b", display: "block", fontWeight: "800" }}>👍 {calcTrustScore(profileReviews, auctionComments[viewProfileUser.id] || [], profileAuctions.length)}</strong>
                      <span style={{ fontSize: "11px", color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.05em" }}>trust score</span>
                    </div>
                  </div>


                  {/* Instagram-style Navigation Tabs */}
                  <div style={{ display: "flex", borderBottom: "1px solid var(--border-glass)", marginBottom: "20px" }}>
                    <button 
                      className={`btn ${profileActiveTab === "posts" ? "btn-primary" : "btn-secondary"}`}
                      style={{ flex: 1, borderRadius: 0, padding: "10px 0", fontSize: "12px", display: "flex", alignItems: "center", justifyContent: "center", gap: "6px" }}
                      onClick={() => setProfileActiveTab("posts")}
                    >
                      📷 POSTS ({profileAuctions.length})
                    </button>
                    <button 
                      className={`btn ${profileActiveTab === "reviews" ? "btn-primary" : "btn-secondary"}`}
                      style={{ flex: 1, borderRadius: 0, padding: "10px 0", fontSize: "12px", display: "flex", alignItems: "center", justifyContent: "center", gap: "6px" }}
                      onClick={() => setProfileActiveTab("reviews")}
                    >
                      ⭐ REVIEWS (98% POSITIVE)
                    </button>
                  </div>


                  {/* Tab 1: Posts (Instagram 3-column Grid) */}
                  {profileActiveTab === "posts" && (
                    <div>
                      {profileDetails?.isPrivate && user?.id !== viewProfileUser.id && followStatus !== "accepted" ? (
                        <div style={{ textAlign: "center", padding: "32px", color: "var(--text-muted)", fontSize: "12.5px" }}>
                          🔒 This account is private. Follow them to view their listings.
                        </div>
                      ) : profileAuctions.length === 0 ? (
                        <div style={{ textAlign: "center", padding: "32px", color: "var(--text-muted)", fontSize: "12.5px" }}>
                          No listings posted by this user yet.
                        </div>
                      ) : (
                        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "10px" }}>
                          {profileAuctions.map((auc) => (
                            <div key={auc.id} className="glass glass-hover" style={{ position: "relative", aspectRatio: "1/1", borderRadius: "10px", overflow: "hidden", cursor: "pointer", background: "var(--bg-deep)" }} onClick={() => openBidding(auc)}>
                              {auc.imageUrl ? (
                                <img src={`${API_URL}${auc.imageUrl}`} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                              ) : (
                                <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--text-muted)", fontSize: "12px" }}>AELAM</div>
                              )}
                              <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, background: "linear-gradient(transparent, rgba(0,0,0,0.85))", padding: "8px", fontSize: "11px", color: "white" }}>
                                <strong style={{ display: "block", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{auc.title}</strong>
                                <span style={{ color: "var(--secondary)", fontWeight: "bold" }}>{formatCurrency(auc.currentBid)}</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Tab 2: Saved / Wishlist */}
                  {profileActiveTab === "wishlist" && (
                    <div>
                      {wishlist.length === 0 ? (
                        <div style={{ textAlign: "center", padding: "32px", color: "var(--text-muted)", fontSize: "12.5px" }}>
                          No saved items in Wishlist yet. Click the heart icon on any product card to save it!
                        </div>
                      ) : (
                        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                          {wishlist.map((item) => (
                            <div key={item.id} className="glass" style={{ padding: "12px", borderRadius: "10px", display: "flex", gap: "10px" }}>
                              <div style={{ width: "60px", height: "60px", borderRadius: "8px", background: "var(--bg-deep)", overflow: "hidden", flexShrink: 0 }}>
                                {item.imageUrl ? <img src={`${API_URL}${item.imageUrl}`} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : null}
                              </div>
                              <div style={{ flex: 1 }}>
                                <strong style={{ fontSize: "13px", color: "white", display: "block" }}>{item.title}</strong>
                                <span style={{ fontSize: "12px", color: "var(--secondary)", fontWeight: "bold", display: "block", marginTop: "2px" }}>{formatCurrency(item.currentBid)}</span>
                                <button className="btn btn-primary" style={{ padding: "4px 10px", fontSize: "11px", marginTop: "8px" }} onClick={() => openBidding(item)}>
                                  Place Bid
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Tab 3: Reviews & Sentiment Breakdown */}
                  {profileActiveTab === "reviews" && (
                    <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                      <div className="glass" style={{ padding: "16px", borderRadius: "12px", display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: "12px", textAlign: "center" }}>
                        <div style={{ background: "rgba(16, 185, 129, 0.1)", padding: "12px", borderRadius: "8px", border: "1px solid rgba(16, 185, 129, 0.2)" }}>
                          <strong style={{ fontSize: "20px", color: "#10b981", display: "block" }}>
                            ⭐ {profileReviewStats.averageRating ? profileReviewStats.averageRating.toFixed(1) : "5.0"}
                          </strong>
                          <span style={{ fontSize: "11px", color: "var(--text-muted)" }}>Average Seller Rating</span>
                        </div>
                        <div style={{ background: "rgba(99, 102, 241, 0.1)", padding: "12px", borderRadius: "8px", border: "1px solid rgba(99, 102, 241, 0.2)" }}>
                          <strong style={{ fontSize: "20px", color: "var(--primary)", display: "block" }}>
                            {profileReviewStats.totalReviews || profileReviews.length || 0}
                          </strong>
                          <span style={{ fontSize: "11px", color: "var(--text-muted)" }}>Verified Reviews</span>
                        </div>
                      </div>

                      <div style={{ display: "flex", flexDirection: "column", gap: "10px", maxHeight: "280px", overflowY: "auto" }}>
                        {profileReviews.length === 0 ? (
                          <div style={{ textAlign: "center", padding: "28px", color: "var(--text-muted)", fontSize: "12.5px" }}>
                            No customer reviews logged for this seller yet. Completed purchases unlock seller reviews.
                          </div>
                        ) : (
                          profileReviews.map((rev, idx) => (
                            <div key={rev.id || idx} className="glass" style={{ padding: "12px 16px", borderRadius: "10px", fontSize: "12.5px", border: "1px solid var(--border-glass)" }}>
                              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "4px" }}>
                                <strong style={{ color: "white" }}>{rev.reviewerName || "Verified Buyer"}</strong>
                                <span style={{ color: "#f59e0b", fontWeight: "bold" }}>
                                  {"⭐".repeat(rev.rating || 5)} ({rev.rating || 5}.0)
                                </span>
                              </div>
                              <p style={{ margin: 0, color: "var(--text-secondary)", lineHeight: "1.4" }}>
                                "{rev.comment}"
                              </p>
                              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "6px" }}>
                                <span style={{ fontSize: "10px", color: "var(--secondary)", fontWeight: "600" }}>✔ Verified Purchase</span>
                                <span style={{ fontSize: "10px", color: "var(--text-muted)" }}>
                                  {rev.createdAt ? new Date(rev.createdAt).toLocaleDateString() : "Recent"}
                                </span>
                              </div>
                            </div>
                          ))
                        )}
                      </div>

                    </div>
                  )}

                </div>
              </div>
            </div>
          )}

          {/* --- FOLLOWERS / FOLLOWING LIST MODAL --- */}
          {followListModal && (
            <div className="details-overlay" style={{ display: "flex", alignItems: "center", justifyContent: "center", zIndex: 100000 }}>
              <div className="glass details-modal" style={{ width: "95%", maxWidth: "480px", padding: "24px", maxHeight: "85vh", overflowY: "auto", position: "relative", borderRadius: "20px" }}>
                <button className="modal-close" onClick={() => setFollowListModal(null)}>
                  <X size={20} />
                </button>

                <div style={{ borderBottom: "1px solid var(--border-glass)", paddingBottom: "14px", marginBottom: "16px" }}>
                  <h3 style={{ margin: 0, textTransform: "capitalize", fontSize: "18px", color: "white", display: "flex", alignItems: "center", gap: "8px" }}>
                    👥 {followListModal === "followers" ? "Followers List" : "Following List"} ({followListData.length})
                  </h3>
                  <p style={{ fontSize: "12px", color: "var(--text-secondary)", margin: "4px 0 0 0" }}>
                    {followListModal === "followers" ? "Accounts that follow this user" : "Accounts this user is following"}
                  </p>
                </div>

                {/* Filter Search Input */}
                <div style={{ marginBottom: "14px" }}>
                  <input
                    type="text"
                    className="form-control"
                    placeholder={`Search ${followListModal}...`}
                    value={followListSearch}
                    onChange={(e) => setFollowListSearch(e.target.value)}
                    style={{ padding: "10px 14px", fontSize: "13px" }}
                  />
                </div>

                {loadingFollowList ? (
                  <div style={{ textAlign: "center", padding: "30px", color: "var(--text-muted)" }}>
                    Loading real-time accounts...
                  </div>
                ) : followListData.filter(person => (person.name || "").toLowerCase().includes(followListSearch.toLowerCase())).length === 0 ? (
                  <div style={{ textAlign: "center", padding: "30px", color: "var(--text-muted)", fontSize: "13px" }}>
                    No {followListModal} found.
                  </div>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                    {followListData
                      .filter(person => (person.name || "").toLowerCase().includes(followListSearch.toLowerCase()))
                      .map((person) => (
                        <div 
                          key={person.id} 
                          className="glass glass-hover" 
                          style={{ 
                            padding: "12px 14px", 
                            borderRadius: "12px", 
                            display: "flex", 
                            alignItems: "center", 
                            justifyContent: "space-between", 
                            gap: "12px",
                            background: "rgba(255,255,255,0.02)",
                            border: "1px solid var(--border-glass)"
                          }}
                        >
                          <div 
                            style={{ display: "flex", alignItems: "center", gap: "12px", cursor: "pointer", flex: 1 }}
                            onClick={() => {
                              setFollowListModal(null);
                              handleNavigateToProfile(person.id);
                            }}
                          >
                            <div style={{ 
                              width: "42px", 
                              height: "42px", 
                              borderRadius: "50%", 
                              background: "linear-gradient(135deg, #6366f1 0%, #a855f7 100%)", 
                              display: "flex", 
                              alignItems: "center", 
                              justifyContent: "center", 
                              color: "white", 
                              fontWeight: "bold", 
                              fontSize: "16px",
                              overflow: "hidden",
                              flexShrink: 0
                            }}>
                              {person.avatarUrl ? (
                                <img src={person.avatarUrl.startsWith("http") ? person.avatarUrl : `${API_URL}${person.avatarUrl}`} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                              ) : (
                                (person.name || "U")[0].toUpperCase()
                              )}
                            </div>
                            <div>
                              <strong style={{ fontSize: "14.5px", color: "white", display: "block" }}>{person.name}</strong>
                              <span style={{ fontSize: "11.5px", color: "var(--text-secondary)" }}>
                                @{person.name?.toLowerCase().replace(/\s+/g, '')}
                              </span>
                            </div>
                          </div>

                          {user && user.id !== person.id && (
                            <button
                              className={`btn ${person.isFollowing ? "btn-secondary" : "btn-primary"}`}
                              style={{ padding: "6px 14px", fontSize: "12px", borderRadius: "8px", whiteSpace: "nowrap" }}
                              onClick={() => handleFollowToggleInList(person.id, person.isFollowing)}
                            >
                              {person.isFollowing ? "Following" : "Follow"}
                            </button>
                          )}
                        </div>
                      ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* --- GLOBAL USER SEARCH MODAL --- */}
          {showUserSearchModal && (
            <div className="details-overlay" style={{ display: "flex", alignItems: "center", justifyContent: "center", zIndex: 100000 }}>
              <div className="glass details-modal" style={{ width: "95%", maxWidth: "500px", padding: "24px", maxHeight: "85vh", overflowY: "auto", position: "relative", borderRadius: "20px" }}>
                <button className="modal-close" onClick={() => setShowUserSearchModal(false)}>
                  <X size={20} />
                </button>

                <div style={{ borderBottom: "1px solid var(--border-glass)", paddingBottom: "14px", marginBottom: "16px" }}>
                  <h3 style={{ margin: 0, fontSize: "18px", color: "white", display: "flex", alignItems: "center", gap: "8px" }}>
                    🔍 Search Users & Traders
                  </h3>
                  <p style={{ fontSize: "12px", color: "var(--text-secondary)", margin: "4px 0 0 0" }}>
                    Find users by username, view their profile, and send follow requests.
                  </p>
                </div>

                <div style={{ marginBottom: "16px" }}>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="Type username or name..."
                    autoFocus
                    value={userSearchQuery}
                    onChange={(e) => handleSearchUsers(e.target.value)}
                    style={{ padding: "12px 16px", fontSize: "14px" }}
                  />
                </div>

                {loadingUserSearch ? (
                  <div style={{ textAlign: "center", padding: "30px", color: "var(--text-muted)" }}>
                    Searching trader database...
                  </div>
                ) : userSearchQuery.trim() === "" ? (
                  <div>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px", padding: "0 4px" }}>
                      <strong style={{ fontSize: "14px", color: "white" }}>Recent Searches</strong>
                      {recentSearches.length > 0 && (
                        <button
                          style={{ background: "none", border: "none", color: "var(--primary)", cursor: "pointer", fontSize: "12px" }}
                          onClick={handleClearRecentSearches}
                        >
                          Clear All
                        </button>
                      )}
                    </div>

                    {recentSearches.length === 0 ? (
                      <div style={{ textAlign: "center", padding: "30px", color: "var(--text-muted)", fontSize: "13px" }}>
                        No recent searches. Type a username above to search.
                      </div>
                    ) : (
                      <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                        {recentSearches.map(item => (
                          <div
                            key={item.id}
                            className="glass glass-hover"
                            style={{
                              padding: "10px 14px",
                              borderRadius: "12px",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "space-between",
                              gap: "12px",
                              background: "rgba(255,255,255,0.02)",
                              border: "1px solid var(--border-glass)",
                              cursor: "pointer"
                            }}
                            onClick={() => {
                              handleSaveRecentSearch(item);
                              setShowUserSearchModal(false);
                              handleNavigateToProfile(item.id);
                            }}
                          >
                            <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                              <div style={{
                                width: "40px",
                                height: "40px",
                                borderRadius: "50%",
                                background: "linear-gradient(135deg, #6366f1 0%, #a855f7 100%)",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                color: "white",
                                fontWeight: "bold",
                                fontSize: "16px",
                                overflow: "hidden",
                                flexShrink: 0
                              }}>
                                {item.avatarUrl ? (
                                  <img src={item.avatarUrl.startsWith("http") ? item.avatarUrl : `${API_URL}${item.avatarUrl}`} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                                ) : (
                                  (item.name || "U")[0].toUpperCase()
                                )}
                              </div>
                              <div>
                                <strong style={{ fontSize: "14px", color: "white", display: "block" }}>{item.name}</strong>
                                <span style={{ fontSize: "11px", color: "var(--text-secondary)" }}>@{item.handle || item.name?.toLowerCase().replace(/\s+/g, '')}</span>
                              </div>
                            </div>
                            <button
                              style={{
                                background: "none",
                                border: "none",
                                color: "var(--text-muted)",
                                cursor: "pointer",
                                padding: "6px",
                                borderRadius: "50%",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center"
                              }}
                              title="Remove from recent searches"
                              onClick={(e) => handleRemoveRecentSearch(e, item.id)}
                            >
                              <X size={16} />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ) : userSearchResults.length === 0 ? (
                  <div style={{ textAlign: "center", padding: "30px", color: "var(--text-muted)", fontSize: "13px" }}>
                    No matching users found for "{userSearchQuery}".
                  </div>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                    {userSearchResults.map(targetUser => (
                      <div
                        key={targetUser.id}
                        className="glass glass-hover"
                        style={{
                          padding: "12px 16px",
                          borderRadius: "14px",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: "12px",
                          background: "rgba(255,255,255,0.02)",
                          border: "1px solid var(--border-glass)"
                        }}
                      >
                        <div
                          style={{ display: "flex", alignItems: "center", gap: "12px", cursor: "pointer", flex: 1 }}
                          onClick={() => {
                            handleSaveRecentSearch(targetUser);
                            setShowUserSearchModal(false);
                            handleNavigateToProfile(targetUser.id);
                          }}
                        >
                          <div style={{
                            width: "44px",
                            height: "44px",
                            borderRadius: "50%",
                            background: "linear-gradient(135deg, #6366f1 0%, #a855f7 100%)",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            color: "white",
                            fontWeight: "bold",
                            fontSize: "17px",
                            overflow: "hidden",
                            flexShrink: 0
                          }}>
                            {targetUser.avatarUrl ? (
                              <img src={targetUser.avatarUrl.startsWith("http") ? targetUser.avatarUrl : `${API_URL}${targetUser.avatarUrl}`} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                            ) : (
                              (targetUser.name || "U")[0].toUpperCase()
                            )}
                          </div>
                          <div>
                            <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                              <strong style={{ fontSize: "15px", color: "white" }}>{targetUser.name}</strong>
                              {targetUser.isPrivate && (
                                <span style={{ fontSize: "10px", color: "var(--text-muted)", background: "rgba(255,255,255,0.1)", padding: "2px 6px", borderRadius: "4px" }}>
                                  🔒 Private
                                </span>
                              )}
                            </div>
                            <span style={{ fontSize: "12px", color: "var(--text-secondary)" }}>
                              @{targetUser.name?.toLowerCase().replace(/\s+/g, '')}
                            </span>
                          </div>
                        </div>

                        {user && user.id !== targetUser.id && (
                          <button
                            className="btn btn-primary"
                            style={{ padding: "6px 14px", fontSize: "12px", borderRadius: "8px", whiteSpace: "nowrap" }}
                            onClick={() => {
                              handleSaveRecentSearch(targetUser);
                              setShowUserSearchModal(false);
                              handleNavigateToProfile(targetUser.id);
                            }}
                          >
                            View Profile
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* High-Clarity Product Photo Lightbox Gallery Modal */}
          {selectedGalleryAuction && (
            <div className="details-overlay" style={{ display: "flex", alignItems: "center", justifyContent: "center", zIndex: 2000, background: "rgba(0,0,0,0.85)" }}>
              <div className="glass details-modal" style={{ width: "95%", maxWidth: "750px", padding: "28px", maxHeight: "92vh", overflowY: "auto", position: "relative", border: "1px solid var(--border-glass)" }}>
                <button className="modal-close" onClick={() => { setSelectedGalleryAuction(null); setGalleryActiveIndex(0); }}>
                  <X size={22} />
                </button>

                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px", borderBottom: "1px solid var(--border-glass)", paddingBottom: "10px" }}>
                  <div>
                    <h3 style={{ margin: 0, fontSize: "18px", color: "white" }}>{selectedGalleryAuction.title}</h3>
                    <span style={{ fontSize: "12px", color: "var(--secondary)" }}>Category: {selectedGalleryAuction.category} | Standing Bid: {formatCurrency(selectedGalleryAuction.currentBid)}</span>
                  </div>
                  <span className="badge" style={{ background: "rgba(16, 185, 129, 0.15)", color: "var(--secondary)", fontSize: "11px" }}>
                    🔍 High Clarity Zoom
                  </span>
                </div>

                {(() => {
                  const imageList = [
                    selectedGalleryAuction.imageUrl
                  ].filter(Boolean);
                  const activeImg = imageList[galleryActiveIndex] || selectedGalleryAuction.imageUrl;

                  return (
                    <div style={{ display: "flex", flexDirection: "column", gap: "16px", alignItems: "center" }}>
                      <div style={{ position: "relative", width: "100%", height: "360px", background: "#05070c", borderRadius: "14px", overflow: "hidden", display: "flex", alignItems: "center", justifyContent: "center", border: "1px solid var(--border-glass)" }}>
                        {activeImg ? (
                          <img 
                            src={`${API_URL}${activeImg}`} 
                            alt={selectedGalleryAuction.title} 
                            style={{ maxWidth: "100%", maxHeight: "100%", objectFit: "contain", cursor: "zoom-in" }} 
                          />
                        ) : (
                          <div style={{ color: "var(--text-muted)", fontSize: "14px" }}>No Photo Available</div>
                        )}
                        <span style={{ position: "absolute", bottom: "12px", left: "12px", background: "rgba(0,0,0,0.75)", color: "white", padding: "4px 10px", borderRadius: "6px", fontSize: "11px", fontWeight: "bold" }}>
                          Photo {galleryActiveIndex + 1} of {imageList.length || 1}
                        </span>
                      </div>

                      {/* Item Details summary & Place Bid button */}
                      <div style={{ width: "100%", background: "rgba(255,255,255,0.02)", padding: "16px", borderRadius: "10px", border: "1px solid var(--border-glass)", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px" }}>
                        <div>
                          <p style={{ fontSize: "13px", color: "var(--text-secondary)", margin: "0 0 4px 0" }}>{selectedGalleryAuction.description}</p>
                          <span style={{ fontSize: "11.5px", color: "var(--text-muted)" }}>Seller: <strong style={{ color: "white" }}>{selectedGalleryAuction.seller}</strong></span>
                        </div>
                        <button 
                          className="btn btn-primary" 
                          style={{ padding: "10px 24px", fontWeight: "bold" }} 
                          onClick={() => {
                            const targetAuc = selectedGalleryAuction;
                            setSelectedGalleryAuction(null);
                            openBidding(targetAuc);
                          }}
                        >
                          Place Bid on Product
                        </button>
                      </div>
                    </div>
                  );
                })()}
              </div>
            </div>
          )}

          {showStartLiveModal && (

            <div className="details-overlay" style={{ display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000 }}>
              <div className="glass details-modal" style={{ width: "90%", maxWidth: "450px", padding: "28px" }}>
                <button className="modal-close" onClick={() => setShowStartLiveModal(false)}>
                  <X size={20} />
                </button>
                <h3 style={{ marginBottom: "12px" }}>Go Live Broadcast</h3>
                <p style={{ color: "var(--text-secondary)", fontSize: "13.5px", marginBottom: "20px" }}>
                  Select one of your active listings to start a real-time live telecast stream.
                </p>

                {(() => {
                  const myActiveListings = auctions.filter(a => String(a.sellerId) === String(user?.id) && a.status === "approved");
                  if (myActiveListings.length === 0) {
                    return (
                      <div style={{ textAlign: "center", padding: "20px 0" }}>
                        <span style={{ fontSize: "13px", color: "var(--text-muted)", display: "block", marginBottom: "16px" }}>
                          You don't have any approved listing assets waiting for launch.
                        </span>
                        <button className="btn btn-secondary" onClick={() => { setShowStartLiveModal(false); setCurrentView("seller"); }}>
                          Post a Listing First
                        </button>
                      </div>
                    );
                  }

                  return (
                    <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                      {myActiveListings.map(listing => (
                        <button 
                          key={listing.id} 
                          className="glass glass-hover" 
                          style={{ width: "100%", padding: "12px", borderRadius: "10px", textAlign: "left", display: "flex", gap: "12px", border: "1px solid var(--border-glass)", background: "rgba(255,255,255,0.02)" }}
                          onClick={async () => {
                            try {
                              const res = await fetch(`${API_URL}/api/auctions/${listing.id}/go-live`, {
                                method: "POST",
                                headers: { Authorization: `Bearer ${token}` }
                              });
                              if (res.ok) {
                                showToast("🎉 Live broadcast initiated!");
                                setShowStartLiveModal(false);
                                
                                loadAuctions();
                                setActiveLiveStreamId(listing.id);
                                setActiveLiveStreamProduct({ ...listing, status: "live" });
                                setCurrentView("live");
                              } else {
                                const err = await res.json();
                                showToast(err.error || "Failed to go live");
                              }
                            } catch (e) {
                              console.error(e);
                            }
                          }}
                        >
                          <div style={{ width: "40px", height: "40px", borderRadius: "6px", background: "var(--primary)", overflow: "hidden" }}>
                            {listing.imageUrl && <img src={`${API_URL}${listing.imageUrl}`} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />}
                          </div>
                          <div>
                            <strong style={{ fontSize: "13.5px", color: "white", display: "block" }}>{listing.title}</strong>
                            <span style={{ fontSize: "11px", color: "var(--secondary)" }}>Starting bid: {formatCurrency(listing.currentBid)}</span>
                          </div>
                        </button>
                      ))}
                    </div>
                  );
                })()}
              </div>
            </div>
          )}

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

          {showReviewModal && (
            <div className="details-overlay">
              <div className="glass details-modal" style={{ maxWidth: "450px", textAlign: "center" }}>
                <button className="modal-close" onClick={() => setShowReviewModal(false)}>
                  <X size={20} />
                </button>
                <h3 style={{ marginBottom: "8px" }}>⭐ Rate Your Settlement Experience</h3>
                <p style={{ color: "var(--text-secondary)", marginBottom: "16px", fontSize: "13.5px" }}>How was your transaction experience with the seller?</p>
                <div style={{ display: "flex", justifyContent: "center", gap: "10px", marginBottom: "20px" }}>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <span key={star} onClick={() => setReviewRating(star)}
                      style={{ fontSize: "36px", cursor: "pointer", transition: "transform 0.2s",
                        transform: reviewRating >= star ? "scale(1.25)" : "scale(1)",
                        filter: reviewRating >= star ? "none" : "grayscale(1) opacity(0.3)" }}>
                      ⭐
                    </span>
                  ))}
                </div>
                <textarea 
                  placeholder="Leave seller feedback review (optional)..."
                  value={reviewComment} 
                  onChange={(e) => setReviewComment(e.target.value)}
                  style={{ width: "100%", minHeight: "85px", padding: "12px", borderRadius: "12px",
                    background: "rgba(0,0,0,0.3)", color: "var(--text-primary)", border: "1px solid var(--border-glass)",
                    resize: "vertical", marginBottom: "18px", fontSize: "13.5px" }} 
                />
                <div style={{ display: "flex", gap: "12px" }}>
                  <button className="btn btn-secondary" style={{ flex: 1 }} onClick={() => setShowReviewModal(false)}>Skip</button>
                  <button className="btn btn-primary" style={{ flex: 1 }} onClick={handleSubmitReview}>Submit Seller Review</button>
                </div>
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

          {/* Full-Screen Product Image Inspection Lightbox Modal */}
          {previewImageUrl && (
            <div 
              style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.92)", backdropFilter: "blur(12px)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 100000, padding: "20px" }}
              onClick={() => setPreviewImageUrl(null)}
            >
              <div style={{ position: "relative", maxWidth: "92vw", maxHeight: "92vh", display: "flex", flexDirection: "column", alignItems: "center" }} onClick={e => e.stopPropagation()}>
                <button 
                  style={{ position: "absolute", top: "-50px", right: "0", background: "rgba(255,255,255,0.25)", border: "none", color: "white", borderRadius: "50%", width: "42px", height: "42px", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 5 }} 
                  onClick={() => setPreviewImageUrl(null)}
                >
                  <X size={24} />
                </button>
                <img 
                  src={previewImageUrl.startsWith("http") ? previewImageUrl : `${API_URL}${previewImageUrl}`} 
                  alt="Full Product Inspection View" 
                  style={{ maxWidth: "100%", maxHeight: "85vh", borderRadius: "16px", objectFit: "contain", boxShadow: "0 20px 50px rgba(0,0,0,0.85)", border: "1px solid rgba(255,255,255,0.2)" }} 
                />
                <div style={{ marginTop: "14px", color: "white", fontSize: "13px", fontWeight: "600", letterSpacing: "0.04em", background: "rgba(0,0,0,0.6)", padding: "6px 16px", borderRadius: "20px" }}>
                  🔍 High Resolution Inspection Mode
                </div>
              </div>
            </div>
          )}
        </div>
      )}


      {/* AI Bidding Assistant Widget floating in the bottom-right corner */}
      {token && user && user.role === "user" && !(currentView === "chat" && activeSession) && (
        <AIBotWidget 
          currentLanguage={appLanguage}
          activeAuction={biddingAuction} 
          onFillBid={(amount) => {
            setBidAmount(amount);
            showToast(`AI pre-filled optimal bid: ${formatCurrency(amount)}`);
          }}
          auctionsCount={auctions.length}
          token={token}
          onNavigate={(view) => {
            setCurrentView(view);
            setSidebarOpen(false);
          }}
          onSearch={(queryText) => {
            setSearchQueryText(queryText);
            setIsSearchActive(true);
            // Trigger local/remote search filter
            fetch(`${API_URL}/api/search?q=${encodeURIComponent(queryText)}`)
              .then(res => res.json())
              .then(data => setSearchResults(data.listings || data.auctions || []))
              .catch(e => console.error(e));
          }}
        />
      )}

      {/* Mobile Bottom Navigation Bar */}
      {token && user && (
        <nav className="mobile-bottom-nav">
          <button className={currentView === "bidder" ? "active" : ""} onClick={() => { setCurrentView("bidder"); setSidebarOpen(false); }}>
            <Gavel size={20} />
            <span>Bid</span>
          </button>
          <button className={currentView === "live" ? "active" : ""} onClick={() => { setCurrentView("live"); setSidebarOpen(false); }}>
            <Video size={20} />
            <span>Live</span>
          </button>
          <button className={currentView === "seller" ? "active" : ""} onClick={() => { setCurrentView("seller"); setSidebarOpen(false); }}>
            <PlusCircle size={20} />
            <span>Sell</span>
          </button>
          <button className={currentView === "chat" ? "active" : ""} onClick={() => { setCurrentView("chat"); setSidebarOpen(false); }}>
            <MessageSquare size={20} />
            <span>Chat</span>
          </button>
          <button className={currentView === "settings" ? "active" : ""} onClick={() => { setCurrentView("settings"); setSidebarOpen(false); }}>
            <User size={20} />
            <span>Profile</span>
          </button>
        </nav>
      )}
    </>
  );
}

const formatRecordTime = (totalSec) => {
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
};

const SettlementsHistoryList = ({ userToken, onDownloadReceipt, onDownloadLiveTranscript }) => {
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!userToken) return;
    fetch(`${API_URL}/api/payments/my-transactions`, {
      headers: { Authorization: `Bearer ${userToken}` }
    })
      .then(res => res.json())
      .then(data => {
        const completed = (data.asBuyer || []).filter(t => t.status === "completed");
        setHistory(completed);
        setLoading(false);
      })
      .catch(err => {
        console.error(err);
        setLoading(false);
      });
  }, [userToken]);

  if (loading) return <div style={{ fontSize: "12px", padding: "10px", color: "var(--text-muted)" }}>Loading logs...</div>;

  if (history.length === 0) {
    return (
      <div style={{ textAlign: "center", padding: "24px", color: "var(--text-muted)", fontSize: "12.5px" }}>
        No completed settlements logged yet. Complete a payment to generate a receipt.
      </div>
    );
  }

  return (
    <div style={{ overflowX: "auto" }}>
      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "12.5px" }}>
        <thead>
          <tr style={{ borderBottom: "1px solid var(--border-glass)", textAlign: "left" }}>
            <th style={{ padding: "8px", color: "var(--text-secondary)" }}>Listing Title</th>
            <th style={{ padding: "8px", color: "var(--text-secondary)" }}>Seller</th>
            <th style={{ padding: "8px", color: "var(--text-secondary)" }}>Transacted Amount</th>
            <th style={{ padding: "8px", color: "var(--text-secondary)" }}>Settlement Receipt</th>
          </tr>
        </thead>
        <tbody>
          {history.map(h => (
            <tr key={h.id} style={{ borderBottom: "1px solid rgba(255,255,255,0.02)" }}>
              <td style={{ padding: "10px 8px", fontWeight: "600" }}>{h.auctionTitle}</td>
              <td style={{ padding: "10px 8px" }}>{h.otherParty}</td>
              <td style={{ padding: "10px 8px", color: "var(--secondary)" }}>{formatCurrency(h.amount)}</td>
              <td style={{ padding: "10px 8px" }}>
                <div style={{ display: "flex", gap: "8px" }}>
                  <button 
                    className="btn btn-secondary" 
                    style={{ padding: "4px 10px", fontSize: "11px", display: "flex", alignItems: "center", gap: "4px" }}
                    onClick={() => onDownloadReceipt({
                      orderId: h.id,
                      paymentId: h.paymentId || "PAY-DEPOSITED",
                      auctionId: h.auctionId,
                      auctionTitle: h.auctionTitle,
                      amount: h.amount,
                      sellerName: h.otherParty
                    })}
                  >
                    📥 Download Receipt
                  </button>
                  <button 
                    className="btn btn-secondary" 
                    style={{ padding: "4px 10px", fontSize: "11px", display: "flex", alignItems: "center", gap: "4px", border: "1px solid var(--primary)", color: "var(--primary)" }}
                    onClick={() => onDownloadLiveTranscript({
                      orderId: h.id,
                      paymentId: h.paymentId || "PAY-DEPOSITED",
                      auctionId: h.auctionId,
                      auctionTitle: h.auctionTitle,
                      amount: h.amount,
                      sellerName: h.otherParty
                    })}
                  >
                    📄 Live Transcript
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
