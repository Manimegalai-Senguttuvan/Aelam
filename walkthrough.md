# Walkthrough: AELAM Enhancements (Location, AI Appraisal & Audio Translation)

We have successfully implemented the requested modifications:
1. **Public Marketing Landing Page**: A landing page with stats and showcases before logging in.
2. **Real-time SMTP Email Verification**: Dispatching 6-digit OTP codes directly from `manimegalaisenguttuvan1009@gmail.com` via Gmail SMTP.
3. **Password Eye Toggles**: Toggles passwords between dots and text with an eye icon.
4. **Bidding Floor Stream**: A real-time scrolling log showing active bids being made on the site.
5. **Real-time Bid Flashing**: When a bid updates, the bid box on the auction card flashes green to alert other operators instantly.
6. **Direct Message to Seller**: Added a **"Message Seller"** button directly on the auction cards. Bidders can chat with the seller while the auction is active.
7. **Video Chat Messages**: In the chat panel, users can click the Video icon to upload and play video messages (`.mp4`, `.mov`, etc.) using an HTML5 video player.
8. **Forgot Password via SMTP**: Password resets now send the temporary password directly to the registered email via SMTP instead of returning it in the API response.
9. **Auction Expiration & Upload Notifications**: When an auction ends, both the winner and seller receive summary emails via SMTP. For new uploads, all verified traders receive notification alerts.
10. **Proof ID Verification & Anti-Counterfeit checks**: Added a mandatory "Proof ID" field to listing forms. The system runs anti-counterfeit scanning rules to automatically flag mock or replica listings as suspicious.
11. **Dedicated Geolocation Upload**: A new GPS geolocation locator in the seller console allows capturing live coordinate strings (`Lat,Lng`) which display as interactive map links on product cards.
12. **Speech Translation & Playback**: Voice transcriptions are logged automatically. Users can translate transcripts to any of the 5 target languages and click a speaker icon to play the translation using Web Speech Synthesis.

Both servers are currently running:
- **Frontend App**: [http://localhost:5173/](http://localhost:5173/)
- **Backend API**: [http://localhost:5069](http://localhost:5069)
- **Swagger Documentation**: [http://localhost:5069/swagger](http://localhost:5069/swagger)

---

## Direct Messaging & Video Flow Testing Guide

### 1. View Direct messaging
- Open [http://localhost:5173/](http://localhost:5173/).
- Log in with your verified bidder credentials.
- In the **Bidder Terminal**, hover over any live listing card and look at the bottom action buttons.
- You will see a new **"Message Seller"** button.
- Click **"Message Seller"**. The app will automatically redirect you to the **Message Center** and open a chat thread with the seller of that specific item.

### 2. Exchange Video Messages
- Inside the chat window, look at the bottom input bar next to the photo icon.
- You will see a new **Video Camera icon**.
- Click the Video icon and upload a video file (`.mp4` / `.mov` / `.webm`).
- Once uploaded, it converts to base64, uploads securely, and renders as a playable video message with play/pause controls in the chat log for both the bidder and the seller in real-time.

### 3. AI Appraisal & Proof ID checks
- Navigate to the **Seller Panel**.
- Fill out the details. Input a certificate or invoice string in **Asset Proof ID** (e.g. `CERT-ART-9811`).
- Click **"AI Authenticity Appraisal"** next to the Title field.
- The AI appraisal will run, calculate an authenticity rating, generate a professional description, and suggest valuation reserve limits.
- If no Proof ID is provided or if it is too short, the item will be flagged as a Counterfeit Risk (`Suspicious` status).

### 4. Spoken Translation Playback
- Go to the **Message Center** for ended auction threads.
- Select your target translation language (e.g. Tamil or Hindi) in the chat header dropdown.
- Record a voice message using the microphone button. When you stop, it transcribes your speech.
- Under the transcript bubble, click **"Translate"**.
- Click the speaker icon next to the translated text. The app will speak the translation back in the chosen target language.
