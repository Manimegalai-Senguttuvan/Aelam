// Lightweight RFC 7395 XMPP-over-WebSocket client for AELAM Messaging Hub.
// Connects directly to ejabberd / Prosody (/ws) when enabled, and degrades gracefully
// so the app seamlessly uses SignalR + REST persistence when no XMPP broker is running.

const escapeXml = (str = "") =>
  String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");

const unescapeXml = (str = "") =>
  String(str)
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");

export class AelamXmppClient {
  constructor() {
    this.ws = null;
    this.config = null;
    this.connected = false;
    this.state = "disconnected"; // disconnected | connecting | auth | bind | ready
    this.onMessage = null;
    this.onStatusChange = null;
    this._pingTimer = null;
  }

  _setStatus(status) {
    this.state = status;
    this.connected = status === "ready";
    if (typeof this.onStatusChange === "function") {
      this.onStatusChange(status);
    }
  }

  connect(config) {
    this.disconnect();
    if (!config || !config.enabled || !config.wsUrl || !config.jid) {
      this._setStatus("disconnected");
      return;
    }

    this.config = config;
    this._setStatus("connecting");

    try {
      this.ws = new WebSocket(config.wsUrl, "xmpp");
    } catch {
      this._setStatus("disconnected");
      return;
    }

    this.ws.onopen = () => {
      this._send(`<open xmlns="urn:ietf:params:xml:ns:xmpp-framing" to="${escapeXml(config.domain)}" version="1.0"/>`);
    };

    this.ws.onmessage = (event) => {
      this._handleStanza(String(event.data || ""));
    };

    this.ws.onerror = () => {
      this._setStatus("disconnected");
    };

    this.ws.onclose = () => {
      this._clearPing();
      this._setStatus("disconnected");
    };
  }

  _handleStanza(xml) {
    if (!xml) return;

    // Step 1: Server stream features -> SASL PLAIN auth using short-lived backend token
    if (xml.includes("<stream:features") && this.state === "connecting") {
      const user = this.config.username;
      const secret = this.config.token;
      const authPayload = btoa(`\0${user}\0${secret}`);
      this._setStatus("auth");
      this._send(`<auth xmlns="urn:ietf:params:xml:ns:xmpp-sasl" mechanism="PLAIN">${authPayload}</auth>`);
      return;
    }

    // Step 2: SASL success -> restart stream
    if (xml.includes("<success") && this.state === "auth") {
      this._setStatus("bind");
      this._send(`<open xmlns="urn:ietf:params:xml:ns:xmpp-framing" to="${escapeXml(this.config.domain)}" version="1.0"/>`);
      return;
    }

    if (xml.includes("<failure") && this.state === "auth") {
      this.disconnect();
      return;
    }

    // Step 3: Bind resource after auth
    if (xml.includes("<stream:features") && xml.includes("bind") && this.state === "bind") {
      this._send(
        `<iq type="set" id="bind_1"><bind xmlns="urn:ietf:params:xml:ns:xmpp-bind"><resource>aelam-web</resource></bind></iq>`
      );
      return;
    }

    // Step 4: Bind acknowledged -> send presence & start keepalive ping
    if (xml.includes(`id="bind_1"`) || xml.includes(`id='bind_1'`)) {
      this._setStatus("ready");
      this._send(`<presence/>`);
      this._startPing();
      return;
    }

    // Incoming chat stanza
    if (xml.includes("<message") && xml.includes("<body>")) {
      const fromMatch = xml.match(/from=["']([^"']+)["']/);
      const bodyMatch = xml.match(/<body>([\s\S]*?)<\/body>/);
      const idMatch = xml.match(/id=["']([^"']+)["']/);
      const auctionMatch = xml.match(/auction-id=["']([^"']+)["']/);

      if (fromMatch && bodyMatch && typeof this.onMessage === "function") {
        const bareJid = fromMatch[1].split("/")[0];
        const userIdMatch = bareJid.match(/^user_(\d+)@/);
        const senderId = userIdMatch ? Number(userIdMatch[1]) : null;
        this.onMessage({
          id: idMatch ? idMatch[1] : `xmpp_${Date.now()}`,
          senderJid: bareJid,
          senderId,
          text: unescapeXml(bodyMatch[1]),
          auctionId: auctionMatch ? Number(auctionMatch[1]) : null,
          createdAt: new Date().toISOString(),
          transport: "xmpp"
        });
      }
    }
  }

  sendMessage(toUserId, text, auctionId = null) {
    if (!this.connected || !this.ws || this.ws.readyState !== WebSocket.OPEN) {
      return false;
    }
    const toJid = `user_${toUserId}@${this.config.domain}`;
    const id = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const auctionAttr = auctionId ? ` auction-id="${escapeXml(auctionId)}"` : "";
    this._send(
      `<message to="${escapeXml(toJid)}" type="chat" id="${id}"${auctionAttr}><body>${escapeXml(text)}</body></message>`
    );
    return true;
  }

  _startPing() {
    this._clearPing();
    this._pingTimer = setInterval(() => {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this._send(`<iq type="get" id="ping_${Date.now()}"><ping xmlns="urn:xmpp:ping"/></iq>`);
      }
    }, 45000);
  }

  _clearPing() {
    if (this._pingTimer) {
      clearInterval(this._pingTimer);
      this._pingTimer = null;
    }
  }

  _send(stanza) {
    try {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.ws.send(stanza);
      }
    } catch {
      // Ignore send errors on closing sockets
    }
  }

  disconnect() {
    this._clearPing();
    if (this.ws) {
      try {
        if (this.ws.readyState === WebSocket.OPEN) {
          this.ws.send(`<close xmlns="urn:ietf:params:xml:ns:xmpp-framing"/>`);
        }
        this.ws.close();
      } catch {
        // Ignore close errors
      }
      this.ws = null;
    }
    this._setStatus("disconnected");
  }
}
