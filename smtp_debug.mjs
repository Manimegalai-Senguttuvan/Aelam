import net from "node:net";
import tls from "node:tls";

async function testSmtp() {
  const config = {
    host: process.env.AELAM_SMTP_HOST || "smtp.gmail.com",
    port: Number(process.env.AELAM_SMTP_PORT || 465),
    user: process.env.AELAM_SMTP_USER,
    password: process.env.AELAM_SMTP_PASSWORD,
    from: process.env.AELAM_SMTP_FROM,
    to: process.env.AELAM_SMTP_USER // Send a test mail to yourself
  };

  console.log("--- SMTP Debug Started ---");
  console.log(`Connecting to: ${config.host}:${config.port}`);
  console.log(`User: ${config.user}`);
  console.log(`Password length: ${config.password?.length || 0} characters`);
  console.log("--------------------------\n");

  if (!config.user || !config.password) {
    console.error("ERROR: SMTP_USER or SMTP_PASSWORD environment variables are not set!");
    return;
  }

  return new Promise((resolve, reject) => {
    const secure = config.port === 465;
    let socket = secure ? tls.connect(config.port, config.host, { servername: config.host }) : net.connect(config.port, config.host);
    let buffer = "";
    let step = 0;

    const write = (line) => {
      console.log(`> ${line.startsWith("AUTH") ? "AUTH LOGIN" : line.length > 30 ? line.substring(0, 10) + "..." : line}`);
      socket.write(`${line}\r\n`);
    };

    const auth = (value) => Buffer.from(value).toString("base64");
    
    const message = [
      `From: ${config.from}`,
      `To: ${config.to}`,
      `Subject: AELAM SMTP Test`,
      "",
      "This is a test email from your AELAM debug script. If you see this, your SMTP settings are correct!"
    ].join("\r\n");

    function next(line) {
      console.log(`< ${line}`);
      const code = Number(line.slice(0, 3));
      
      if (code >= 400) {
        console.error(`\n❌ FAILED at Step ${step}: ${line}`);
        if (line.includes("BadCredentials")) {
          console.error("TIP: This means your email or App Password is wrong. Check for typos or extra spaces.");
        }
        socket.end();
        resolve();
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
        socket = tls.connect({ socket, servername: config.host }, () => {
          console.log("--- TLS Tunnel Established ---");
          buffer = "";
          socket.on("data", onData);
          write("EHLO localhost");
          step = 3;
        });
      } else if ((step === 1 && secure) || step === 3) {
        write("AUTH LOGIN");
        step = 4;
      } else if (step === 4) {
        console.log("> [Sending Base64 Username]");
        socket.write(`${auth(config.user)}\r\n`);
        step = 5;
      } else if (step === 5) {
        console.log("> [Sending Base64 Password]");
        socket.write(`${auth(config.password)}\r\n`);
        step = 6;
      } else if (step === 6) {
        write(`MAIL FROM:<${config.from}>`);
        step = 7;
      } else if (step === 7) {
        write(`RCPT TO:<${config.to}>`);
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
        console.log("\n✅ SUCCESS! Your SMTP connection is working perfectly.");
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
    socket.on("error", (err) => {
      console.error(`\n❌ SOCKET ERROR: ${err.message}`);
      resolve();
    });
    socket.setTimeout(10000, () => {
      console.error("\n❌ TIMEOUT: The server took too long to respond.");
      socket.destroy();
      resolve();
    });
  });
}

testSmtp();
