import http from "node:http";
import net from "node:net";
import tls from "node:tls";
import dns from "node:dns/promises";
import { readFile, writeFile, mkdir, appendFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import crypto from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(fileURLToPath(import.meta.url));
const dbPath = path.join(root, "aelam-db.json");
const uploadDir = path.join(root, "uploads");
const sessions = new Map();
const clients = new Set();

const types = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp"
};

function now() {
  return Date.now();
}

function newId(rows) {
  return rows.reduce((max, row) => Math.max(max, row.id || 0), 0) + 1;
}

function hashPassword(password, salt = crypto.randomBytes(16).toString("hex")) {
  const hash = crypto.pbkdf2Sync(password, salt, 120000, 32, "sha256").toString("base64");
  return `${salt}$${hash}`;
}

function verifyPassword(password, stored) {
  const [salt] = stored.split("$");
  return crypto.timingSafeEqual(Buffer.from(hashPassword(password, salt)), Buffer.from(stored));
}

async function loadDb() {
  if (!existsSync(dbPath)) {
    const db = {
      users: [
        {
          id: 1,
          name: "AELAM Admin",
          email: "admin@aelam.local",
          passwordHash: hashPassword("admin123"),
          role: "admin",
          verified: true,
          status: "active",
          createdAt: now()
        }
      ],
      otps: [],
      auctions: [],
      bids: [],
      adminLogs: []
    };
    await saveDb(db);
    return db;
  }
  return JSON.parse(await readFile(dbPath, "utf8"));
}

async function saveDb(db) {
  await writeFile(dbPath, JSON.stringify(db, null, 2));
}

function publicUser(user) {
  if (!user) return null;
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    verified: user.verified,
    status: user.status
  };
}

function sendJson(res, status, data) {
  const body = Buffer.from(JSON.stringify(data));
  res.writeHead(status, {
    "Content-Type": "application/json",
    "Content-Length": body.length
  });
  res.end(body);
}

async function readBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  if (!chunks.length) return {};
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

async function currentUser(req, db) {
  const token = req.headers["x-session-token"];
  const userId = sessions.get(token);
  return db.users.find((user) => user.id === userId) || null;
}

async function requireUser(req, res, roles) {
  const db = await loadDb();
  const user = await currentUser(req, db);
  if (!user) {
    sendJson(res, 401, { error: "Login required" });
    return {};
  }
  if (user.status !== "active") {
    sendJson(res, 403, { error: "Account suspended" });
    return {};
  }
  if (roles && !roles.includes(user.role)) {
    sendJson(res, 403, { error: "Access denied" });
    return {};
  }
  return { db, user };
}

function auctionDto(db, auction) {
  const seller = db.users.find((user) => user.id === auction.sellerId);
  const bidCount = db.bids.filter((bid) => bid.auctionId === auction.id).length;
  return {
    ...auction,
    seller: seller?.name || "Unknown seller",
    bidCount
  };
}

function broadcast(event, data) {
  const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const res of clients) {
    try {
      res.write(payload);
    } catch {
      clients.delete(res);
    }
  }
}

async function sendOtp(email, otp) {
  const host = process.env.AELAM_SMTP_HOST;
  const from = process.env.AELAM_SMTP_FROM;
  const user = process.env.AELAM_SMTP_USER;
  const password = process.env.AELAM_SMTP_PASSWORD;
  const port = Number(process.env.AELAM_SMTP_PORT || 587);
  
  const logEntry = `${new Date().toLocaleString()} | ${email} | OTP: ${otp}\n`;
  await appendFile(path.join(root, "dev-mailbox.txt"), logEntry);

  if (host && from && user && password) {
    try {
      await smtpSend({
        host,
        port,
        user,
        password,
        from,
        to: email,
        subject: "Your AELAM OTP",
        body: `Your AELAM verification OTP is ${otp}. It expires in 10 minutes.`
      });
      return "sent_via_smtp";
    } catch (err) {
      console.error("SMTP failed, check dev-mailbox.txt:", err.message);
      return "sent_to_dev_mailbox";
    }
  }
  return "sent_to_dev_mailbox";
}

async function canReceiveEmail(email) {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return false;
  const domain = email.split("@").pop();
  try {
    const records = await dns.resolveMx(domain);
    return records.length > 0;
  } catch {
    return false;
  }
}

function smtpSend({ host, port, user, password, from, to, subject, body }) {
  return new Promise((resolve, reject) => {
    const secure = port === 465;
    let socket = secure ? tls.connect(port, host, { servername: host }) : net.connect(port, host);
    let buffer = "";
    let step = 0;
    const commands = [];

    const write = (line) => socket.write(`${line}\r\n`);
    const auth = (value) => Buffer.from(value).toString("base64");
    const message = [
      `From: ${from}`,
      `To: ${to}`,
      `Subject: ${subject}`,
      "MIME-Version: 1.0",
      "Content-Type: text/plain; charset=utf-8",
      "",
      body
    ].join("\r\n");

    function next(line) {
      const code = Number(line.slice(0, 3));
      if (code >= 400) {
        reject(new Error(`SMTP failed: ${line}`));
        socket.end();
        return;
      }

      if (step === 0) {
        write(`EHLO localhost`);
        step = 1;
      } else if (step === 1 && !secure) {
        write("STARTTLS");
        step = 2;
      } else if (step === 2 && !secure) {
        socket.removeAllListeners("data");
        socket = tls.connect({ socket, servername: host }, () => {
          buffer = "";
          socket.on("data", onData);
          write("EHLO localhost");
          step = 3;
        });
        socket.on("error", reject);
      } else if ((step === 1 && secure) || step === 3) {
        write("AUTH LOGIN");
        step = 4;
      } else if (step === 4) {
        write(auth(user));
        step = 5;
      } else if (step === 5) {
        write(auth(password));
        step = 6;
      } else if (step === 6) {
        write(`MAIL FROM:<${from}>`);
        step = 7;
      } else if (step === 7) {
        write(`RCPT TO:<${to}>`);
        step = 8;
      } else if (step === 8) {
        write("DATA");
        step = 9;
      } else if (step === 9) {
        socket.write(`${message}\r\n.\r\n`);
        step = 10;
      } else if (step === 10) {
        write("QUIT");
        step = 11;
        resolve();
      }
    }

    function onData(data) {
      buffer += data.toString("utf8");
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() || "";
      for (const line of lines) {
        if (/^\d{3} /.test(line)) next(line);
      }
    }

    socket.on("data", onData);
    socket.on("error", reject);
    socket.setTimeout(15000, () => {
      reject(new Error("SMTP timeout"));
      socket.destroy();
    });
  });
}

async function saveImage(imageData, imageName = "upload.png") {
  if (!imageData) return null;
  const match = /^data:image\/(png|jpeg|jpg|webp);base64,(.+)$/.exec(imageData);
  if (!match) return null;
  await mkdir(uploadDir, { recursive: true });
  const ext = match[1] === "jpeg" ? "jpg" : match[1];
  const filename = `${Date.now()}_${crypto.randomBytes(4).toString("hex")}.${ext}`;
  await writeFile(path.join(uploadDir, filename), Buffer.from(match[2], "base64"));
  return `/uploads/${filename}`;
}

async function handleApi(req, res, url) {
  if (req.method === "GET" && url.pathname === "/api/events") {
    res.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive"
    });
    clients.add(res);
    res.write('event: connected\ndata: {"ok":true}\n\n');
    req.on("close", () => clients.delete(res));
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/me") {
    const db = await loadDb();
    const user = await currentUser(req, db);
    sendJson(res, 200, { user: publicUser(user) });
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/auctions") {
    const db = await loadDb();
    let auctions = db.auctions.map((auction) => auctionDto(db, auction));
    const status = url.searchParams.get("status");
    if (status) auctions = auctions.filter((auction) => auction.status === status);
    auctions.sort((a, b) => b.createdAt - a.createdAt);
    sendJson(res, 200, { auctions });
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/bids") {
    const db = await loadDb();
    const auctionId = Number(url.searchParams.get("auctionId"));
    const bids = db.bids
      .filter((bid) => bid.auctionId === auctionId)
      .sort((a, b) => b.amount - a.amount || b.createdAt - a.createdAt)
      .map((bid) => ({
        amount: bid.amount,
        createdAt: bid.createdAt,
        bidder: db.users.find((user) => user.id === bid.bidderId)?.name || "Bidder"
      }));
    sendJson(res, 200, { bids });
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/register") {
    const db = await loadDb();
    const data = await readBody(req);
    const name = String(data.name || "").trim();
    const email = String(data.email || "").trim().toLowerCase();
    const password = String(data.password || "");
    const role = String(data.role || "");
    if (!name || !email || password.length < 6 || !["seller", "bidder"].includes(role)) {
      sendJson(res, 400, { error: "Name, email, role, and 6+ character password required" });
      return;
    }
    if (!(await canReceiveEmail(email))) {
      sendJson(res, 400, { error: "Enter a real email domain that can receive mail" });
      return;
    }
    if (db.users.some((user) => user.email === email)) {
      sendJson(res, 409, { error: "Email already exists" });
      return;
    }
    const otp = String(crypto.randomInt(100000, 1000000));
    let delivery;
    try {
      delivery = await sendOtp(email, otp);
    } catch (error) {
      sendJson(res, 500, { error: error.message });
      return;
    }
    db.users.push({
      id: newId(db.users),
      name,
      email,
      passwordHash: hashPassword(password),
      role,
      verified: false,
      status: "active",
      createdAt: now()
    });
    db.otps.push({
      id: newId(db.otps),
      email,
      otp,
      purpose: "register",
      expiresAt: now() + 10 * 60 * 1000,
      consumed: false
    });
    await saveDb(db);
    sendJson(res, 200, { message: "OTP sent", delivery });
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/verify-otp") {
    const db = await loadDb();
    const data = await readBody(req);
    const email = String(data.email || "").trim().toLowerCase();
    const otp = String(data.otp || "").trim();
    const row = [...db.otps]
      .reverse()
      .find((item) => item.email === email && item.otp === otp && item.purpose === "register" && !item.consumed && item.expiresAt > now());
    if (!row) {
      sendJson(res, 400, { error: "Invalid or expired OTP" });
      return;
    }
    row.consumed = true;
    const user = db.users.find((item) => item.email === email);
    if (user) user.verified = true;
    await saveDb(db);
    sendJson(res, 200, { message: "Account verified" });
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/resend-otp") {
    const db = await loadDb();
    const data = await readBody(req);
    const email = String(data.email || "").trim().toLowerCase();
    
    const user = db.users.find((u) => u.email === email);
    if (!user) {
      sendJson(res, 404, { error: "User not found" });
      return;
    }
    
    if (user.verified) {
      sendJson(res, 400, { error: "Email already verified" });
      return;
    }

    const otp = String(crypto.randomInt(100000, 1000000));
    let delivery;
    try {
      delivery = await sendOtp(email, otp);
    } catch (error) {
      sendJson(res, 500, { error: error.message });
      return;
    }

    db.otps.push({
      id: newId(db.otps),
      email,
      otp,
      purpose: "register",
      expiresAt: now() + 10 * 60 * 1000,
      consumed: false
    });
    await saveDb(db);
    sendJson(res, 200, { message: "New OTP sent", delivery });
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/login") {
    const db = await loadDb();
    const data = await readBody(req);
    const email = String(data.email || "").trim().toLowerCase();
    const password = String(data.password || "");
    const user = db.users.find((item) => item.email === email);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      sendJson(res, 401, { error: "Wrong email or password" });
      return;
    }
    if (!user.verified) {
      sendJson(res, 403, { error: "Verify OTP before login" });
      return;
    }
    const token = crypto.randomBytes(32).toString("base64url");
    sessions.set(token, user.id);
    sendJson(res, 200, { token, user: publicUser(user) });
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/auctions") {
    const auth = await requireUser(req, res, ["seller"]);
    if (!auth.user) return;
    const data = await readBody(req);
    const title = String(data.title || "").trim();
    const category = String(data.category || "").trim();
    const description = String(data.description || "").trim();
    const startPrice = Number(data.startPrice || 0);
    const reservePrice = Number(data.reservePrice || 0);
    const minIncrement = Number(data.minIncrement || 0);
    if (!title || !category || !description || startPrice <= 0 || reservePrice <= 0 || minIncrement <= 0) {
      sendJson(res, 400, { error: "All auction fields are required" });
      return;
    }
    const imageUrl = await saveImage(data.imageData, data.imageName);
    const suspicious = /fake|illegal|stolen|fraud|weapon|drugs/i.test(`${title} ${description}`);
    const auction = {
      id: newId(auth.db.auctions),
      sellerId: auth.user.id,
      title,
      category,
      description,
      imageUrl,
      startPrice,
      reservePrice,
      minIncrement,
      currentBid: startPrice,
      status: "pending",
      suspicious,
      createdAt: now()
    };
    auth.db.auctions.push(auction);
    await saveDb(auth.db);
    broadcast("auction_created", { id: auction.id });
    sendJson(res, 200, { message: "Auction sent to admin approval", id: auction.id });
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/bids") {
    const auth = await requireUser(req, res, ["bidder"]);
    if (!auth.user) return;
    const data = await readBody(req);
    const auction = auth.db.auctions.find((item) => item.id === Number(data.auctionId));
    const amount = Number(data.amount || 0);
    if (!auction || auction.status !== "live") {
      sendJson(res, 400, { error: "Auction is not live" });
      return;
    }
    const minimum = auction.currentBid + auction.minIncrement;
    if (amount < minimum) {
      sendJson(res, 400, { error: `Minimum bid is ${minimum}` });
      return;
    }
    auction.currentBid = amount;
    auth.db.bids.push({
      id: newId(auth.db.bids),
      auctionId: auction.id,
      bidderId: auth.user.id,
      amount,
      createdAt: now()
    });
    await saveDb(auth.db);
    const payload = { auctionId: auction.id, amount, bidder: auth.user.name };
    broadcast("bid", payload);
    sendJson(res, 200, { message: "Bid placed", ...payload });
    return;
  }

  const adminMatch = /^\/api\/admin\/auctions\/(\d+)\/(approve|reject|remove)$/.exec(url.pathname);
  if (req.method === "POST" && adminMatch) {
    const auth = await requireUser(req, res, ["admin"]);
    if (!auth.user) return;
    const auction = auth.db.auctions.find((item) => item.id === Number(adminMatch[1]));
    if (!auction) {
      sendJson(res, 404, { error: "Auction not found" });
      return;
    }
    const action = adminMatch[2];
    auction.status = { approve: "live", reject: "rejected", remove: "removed" }[action];
    auth.db.adminLogs.push({
      id: newId(auth.db.adminLogs),
      adminId: auth.user.id,
      action,
      targetType: "auction",
      targetId: auction.id,
      createdAt: now()
    });
    await saveDb(auth.db);
    broadcast("admin_action", { auctionId: auction.id, status: auction.status });
    sendJson(res, 200, { message: `Auction ${auction.status}` });
    return;
  }

  sendJson(res, 404, { error: "Not found" });
}

async function serveStatic(req, res, url) {
  const requested = decodeURIComponent(url.pathname === "/" ? "/index.html" : url.pathname);
  const target = path.normalize(path.join(root, requested));
  if (!target.startsWith(root)) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }
  if (!existsSync(target)) {
    res.writeHead(404);
    res.end("Not found");
    return;
  }
  const body = await readFile(target);
  res.writeHead(200, { "Content-Type": types[path.extname(target)] || "application/octet-stream" });
  res.end(body);
}

await mkdir(uploadDir, { recursive: true });
await loadDb();

http
  .createServer(async (req, res) => {
    try {
      const url = new URL(req.url, "http://127.0.0.1:5177");
      if (url.pathname.startsWith("/api/")) {
        await handleApi(req, res, url);
      } else {
        await serveStatic(req, res, url);
      }
    } catch (error) {
      sendJson(res, 500, { error: error.message });
    }
  })
  .listen(5177, "127.0.0.1", () => {
    console.log("AELAM real-time app running at http://127.0.0.1:5177/");
    console.log("Default admin: admin@aelam.local / admin123");
    console.log("OTP mode: real email through SMTP environment variables");
    console.log("Database file: aelam-db.json");
  });
