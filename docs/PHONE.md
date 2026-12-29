# Phone camera setup

1. Use a trusted private Wi-Fi network with both devices on the same LAN. Start QueueIQ on the computer. Keep the dashboard and inference server on 127.0.0.1.
2. Choose **Change source → Pair smartphone**. Only this action starts the temporary HTTPS signalling service. It binds a private IPv4 address and a temporary port. The code expires after two minutes. Keep it private.
3. Confirm that the endpoint under Connection setup is the computer's Wi-Fi address. Scan the QR and open it in your phone browser. Only continue with a trusted HTTPS connection. Tap **Start camera** and grant video permission. Leave this tab open. No microphone is requested.
4. On the desktop, configure the zones for the new view. Use **Disconnect phone** or **Stop sharing** on the phone when finished. Verify the phone camera indicator turns off.

## Certificate and network

The developer fallback generates a 30-day self-signed leaf in .local. Phones generally do not trust it automatically. Do not bypass certificate warnings. For physical devices, supply a certificate chain trusted by that phone with the LAN IP in its subject alternative names. Use your own managed development certificate or an organisation-issued certificate. Keep its PEM private key on the laptop only. No trust store or firewall settings are changed by this application.

Example PowerShell settings for a new worker, replacing all example values with your own:

```powershell
$env:QUEUEIQ_PAIR_IP = "192.168.1.20"
$env:QUEUEIQ_CERT = "C:\private\queueiq-chain.pem"
$env:QUEUEIQ_KEY = "C:\private\queueiq-key.pem"
.\.venv\Scripts\python.exe -m uvicorn server:app --host 127.0.0.1 --port 8719
```

If automatic selection chooses a virtual adapter, set QUEUEIQ_PAIR_IP to the laptop Wi-Fi IPv4 before launch. A firewall or guest network can block the temporary listener or direct WebRTC. There is no relay or public endpoint. The listener exposes only the phone camera page and authenticated offer/answer. The pairing link is a bearer credential in the URL fragment. Its first valid answer consumes the code. Active video flows peer to peer after signalling closes.

## Test scope

Run .\.venv\Scripts\python.exe tests/history_browser.py --phone after building. Two Chrome clients on loopback exercise the polygon editor, generated QR image, pairing link, denied unauthorised offer and history requests, WebRTC video, local inference and disconnection. The simulated phone context tolerates its temporary test certificate only for this test. This does not test optical QR scanning, physical camera quality, Wi-Fi reachability or mobile certificate trust. A Windows ConnectionResetError can appear when the isolated test browser tears down the connection after all assertions pass.