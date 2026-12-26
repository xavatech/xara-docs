---
name: add-xara-to-whatsapp-bot
description: >-
  Adds Xara as a second channel to an existing WhatsApp bot, so the same bot
  answers customers in the Xara app through the Xara chat assistant API. Use
  when a project already talks to WhatsApp (Meta Cloud API, 360dialog, Twilio,
  Termii, Gupshup, Infobip, Baileys, whatsapp-web.js) and the user asks to add,
  connect, integrate, or move it to Xara, or mentions Xara chat assistants
  alongside WhatsApp.
---

# Add Xara to a WhatsApp bot

The project already has a WhatsApp bot. Add Xara as a second channel: a customer who chats with the business's assistant in the Xara app reaches the same bot logic and gets the same answers. WhatsApp keeps working exactly as it does now.

Xara's assistant API follows WhatsApp's. Customers are addressed by phone number, and buttons, lists, text formatting and Flows-style forms have the same limits. So the work is one new webhook route, a Xara branch in each send function, and the wording of any templates. Do not rewrite the bot, and do not change what WhatsApp customers see.

Each section links the Xara docs page it draws on, as Markdown. Fetch that page when you need a field or a limit this skill doesn't give.

## Follow the project's patterns

Write the Xara code the way this project already writes its WhatsApp code, so it reads as if the same person wrote both. Build each Xara piece on its WhatsApp twin: the Xara route on the WhatsApp route, the Xara sender on the WhatsApp sender, the Xara tests on the WhatsApp tests. Where this file suggests a shape (a Xara module, a `xara:` prefix, a function per check), the project's own way of doing the same thing wins, as long as the behaviour this file asks for is kept. Add no abstraction the project doesn't already use, such as a base class, an interface or a plugin system, just to fit Xara in. Where the project has no pattern for something, such as no tests for its WhatsApp route, use the plainest way its language and tools allow.

## 1. Read the WhatsApp integration

Before changing anything, find:

- **The provider.**

  | Signs in the code | Provider |
  | --- | --- |
  | `graph.facebook.com/v…/{phone-number-id}/messages`, `messaging_product: "whatsapp"`, `hub.verify_token`, `X-Hub-Signature-256` | Meta Cloud API |
  | `waba.360dialog.io`, `waba-v2.360dialog.io`, `D360-API-KEY` | 360dialog, with Cloud API payloads |
  | `twilio`, `whatsapp:+234…`, TwiML `MessagingResponse`, `X-Twilio-Signature`, `ContentSid` | Twilio |
  | `termii`, `gupshup`, `infobip` with a WhatsApp channel | Termii, Gupshup, Infobip |
  | `@whiskeysockets/baileys`, `whatsapp-web.js`, `venom-bot`, `@wppconnect` | An unofficial library: no webhook, messages arrive as events in the process |

- **Where a message comes in**: the route or event handler, and the point where the provider's payload becomes what the bot logic reads.
- **Where messages go out**: every call that sends to WhatsApp, including text, buttons, lists, media, templates, locations, Flows, read receipts and typing. Also any reply returned in the webhook's own response, as with Twilio TwiML.
- **What keys a conversation**: the phone number, a session store, a database row.
- **What sends without an incoming message**: reminders, order updates, broadcasts and one-time codes, usually from a job or an admin action.
- **The language, framework and HTTP client**, from the code itself. Add no new language, framework, library, or system tool such as ffmpeg. This file describes Xara as HTTP requests and JSON, which every language can send; translate it.
- **How the code is written.** Read the WhatsApp route, the WhatsApp sender and their tests, and note how this project:
  - lays out files and folders, and names files, functions, types and constants
  - registers routes and reads settings
  - handles, returns and logs errors
  - stores data (the session store, the database layer, the cache)
  - writes tests: the test runner, where tests live, fixtures, and how HTTP is mocked
  - formats and comments code, and which linter or formatter it runs

If the conversation lives in a hosted bot platform (Botpress, Voiceflow, ManyChat, Chatfuel, Typebot and similar) and the repository only holds glue code, tell the user and ask before going on.

This file names WhatsApp things by their Meta Cloud API names. For any other provider, map by meaning: find what the existing code does for a button tap, a list or a photo, and use the Xara row for that.

On Twilio, quick replies and list pickers are Content templates (`ContentSid` with `ContentVariables`) even inside the 24-hour window. Their wording, button ids and titles live in Twilio's Content Template Builder, not in the code. Treat every `ContentSid` the code sends like a template: see [Templates](#templates).

## 2. Add the Xara webhook

Full reference: [Webhook events](https://docs.usexara.ai/raw/chat-assistants/get-started/webhooks.md).

Add a new route next to the WhatsApp one, such as `POST /webhooks/xara` (or `xara-webhook.php` in a project without a router). Do not reuse the WhatsApp route. If an unofficial library leaves the project with no HTTP server, add the smallest server its stack allows, in the same process, and leave the WhatsApp events as they are.

Xara sends each event as a JSON `POST`:

| Header | Value |
| --- | --- |
| `X-Xara-Event` | The event name, also in the body as `event`. Trust the body: it is signed. |
| `X-Xara-Delivery-Id` | The same on every retry of one event. It equals the body's `id`; dedupe on the body's `id`, which is signed. |
| `X-Xara-Signature` | Base64 HMAC-SHA256 of the raw body, keyed with the assistant's webhook secret. |

There is no GET verification handshake. The route does this, in order:

1. Refuses every event with `401` when the secret or ref setting is empty, the signature doesn't match, or the body's `assistant.ref` isn't the configured ref. Check the signature over the **raw** body, before parsing. Log a ref mismatch with both refs. Every event carries `assistant.ref`, pings included, so **Test webhook** fails when the ref setting is wrong.
2. Answers `2xx` to `assistant.ping`. **Test webhook** in the dashboard sends one.
3. Answers `assistant.form_exchange` in the response body. Only a dynamic form sends it, so add this step only when porting a Flow with a data-exchange endpoint (see [Flows](#flows)). Don't dedupe it.
4. Answers `2xx` without handling the event again when its `id` was already handled. Xara retries after 1, 5 and 30 minutes when it gets no `2xx`. Keep handled ids for at least an hour, in the store the project already uses: the WhatsApp dedupe if there is one, else its database or cache. Prefix only the new Xara ids with the channel; leave WhatsApp's as they are.
5. Marks the id handled, then hands `assistant.message` to the same bot logic as a WhatsApp message. A failure while handling is logged and not retried, so a customer never gets a reply twice.
6. Answers `2xx` to events the bot doesn't use, such as `assistant.mention`.

Xara waits 15 seconds for the answer. Answer first, then handle the event, wherever the stack allows it:

- A long-running server (Node, Go, Java, .NET, Python with an async server) can answer and keep working. Do what the WhatsApp route does.
- A queue or background job, if the project has one.
- PHP under FPM: answer, then call `fastcgi_finish_request()` (check `function_exists` first), then handle.

Where nothing can run after the response (PHP without FPM, a serverless function), handle first and keep all the Xara calls for one event under 15 seconds together. A reply is always a separate API call, never the webhook's response body.

Keep the route itself thin: put the checks and the handling in functions that take the raw body and headers, so tests can call them without a server.

### Check the signature

Compute HMAC-SHA256 over the raw body bytes exactly as received, keyed with the webhook secret as UTF-8 bytes. Encode the 32-byte digest as standard base64 (with `+`, `/` and `=` padding; not hex, not URL-safe). Compare it with `X-Xara-Signature` in constant time. WhatsApp's `X-Hub-Signature-256` is hex with a `sha256=` prefix, and Twilio signs the URL and form fields with SHA-1: reuse neither helper.

Test the function with this before going on. The secret `xara_test_secret` and the 40-byte body `{"event":"assistant.ping","id":"ping-1"}` (no spaces, no trailing newline) give:

```text
swVOIuTIBtTRdFctf7izAGHRBv+ioX2EpBqrWLs8h/E=
```

| Language | Base64 HMAC-SHA256 | Constant-time compare |
| --- | --- | --- |
| Node.js | `crypto.createHmac("sha256", secret).update(raw).digest("base64")` | `crypto.timingSafeEqual`, after checking the lengths match |
| Python | `base64.b64encode(hmac.new(secret.encode(), raw, hashlib.sha256).digest()).decode()` | `hmac.compare_digest` |
| PHP | `base64_encode(hash_hmac('sha256', $raw, $secret, true))` | `hash_equals` |
| Go | `hmac.New(sha256.New, []byte(secret))`, `Write(raw)`, then `base64.StdEncoding.EncodeToString(mac.Sum(nil))` | `hmac.Equal` |
| Java, Kotlin | `Mac.getInstance("HmacSHA256")` with a `SecretKeySpec`, then `Base64.getEncoder().encodeToString(mac.doFinal(raw))` | `MessageDigest.isEqual` |
| C# | `Convert.ToBase64String(HMACSHA256.HashData(key, raw))` | `CryptographicOperations.FixedTimeEquals` |
| Ruby | `Base64.strict_encode64(OpenSSL::HMAC.digest("SHA256", secret, raw))` | `Rack::Utils.secure_compare` |

The raw body is the bytes before any JSON parsing. Re-serialising parsed JSON can change them and break the check. Where to get them:

| Framework | Raw body |
| --- | --- |
| Express | `express.raw({ type: "application/json" })` on this route, or `express.json({ verify: (req, _res, buf) => { req.rawBody = buf } })` |
| Fastify | The `fastify-raw-body` plugin, or a content-type parser with `parseAs: "buffer"` |
| NestJS | `NestFactory.create(AppModule, { rawBody: true })`, then `req.rawBody` |
| Next.js, Hono, Bun, Deno, Workers | `await request.text()` before parsing |
| Node `http` | Collect the request's chunks into one `Buffer` |
| Plain PHP | `file_get_contents('php://input')` |
| Laravel, Symfony | `$request->getContent()` |
| Django | `request.body` |
| Flask | `request.get_data()` |
| FastAPI | `await request.body()` |
| Go `net/http` | `io.ReadAll(r.Body)` |
| Spring | `@RequestBody byte[] body` |
| ASP.NET Core | Read `Request.Body` into a byte array |
| Rails | `request.raw_post` |

### The message event

```json
{
  "event": "assistant.message",
  "id": "48213",
  "assistant": { "ref": "bolt-orders-3f9a1c2e", "name": "Bolt Orders", "branding": "Friendly, short replies." },
  "business": { "id": 12, "name": "Bolt Foods" },
  "customer": { "id": 901, "name": "Ada Obi", "phone": "2348012345678" },
  "message": {
    "id": "48213",
    "type": "text",
    "text": "Do you deliver to Yaba?",
    "reply_to": null,
    "forwarded": false,
    "sent_at": "2026-11-03T10:14:22.000Z"
  }
}
```

Other messages change only `message`:

```json
{ "id": "48215", "type": "text", "text": "Pick up", "reply": { "type": "button", "id": "pickup", "title": "Pick up" } }
{ "id": "48216", "type": "text", "text": "Large", "reply": { "type": "list", "id": "large", "title": "Large" } }
{ "id": "48217", "type": "image", "text": "Is this one in stock?", "mime_type": "image/jpeg", "file_url": "https://…" }
{ "id": "48218", "type": "audio", "text": "", "mime_type": "audio/mp4", "file_url": "https://…", "duration_ms": 4200 }
{ "id": "48219", "type": "location", "text": "📍 Yaba Market", "location": { "latitude": 6.5095, "longitude": 3.3711, "name": "Yaba Market", "address": "Herbert Macaulay Way", "url": "https://maps.google.com/?q=6.5095,3.3711" } }
```

| Xara | WhatsApp |
| --- | --- |
| `customer.phone` | `messages[].from`, `contacts[].wa_id`. The same digits with the country code and no `+`, such as `2348012345678`. Twilio writes `whatsapp:+2348012345678`. |
| `customer.id` | No match. A number that never changes; `phone_number` is enough to reply. |
| `customer.name` | `contacts[].profile.name`, Twilio `ProfileName` |
| `message.id` | `messages[].id` |
| `message.type` | `type`: `text`, `image`, `audio` or `location`. |
| `message.text` | `text.body`, a photo's caption, or a tapped button's or row's title. A location's is `📍` and the place's name, and a voice note's is empty. |
| `message.reply_to` | `context.id` |
| `message.reply.id`, `message.reply.title` | `interactive.button_reply`, `interactive.list_reply`, a template quick reply's `button.payload`, Twilio's `ButtonPayload` for a quick reply. For a Twilio list pick, read the fields the existing code reads. `message.reply.type` is `button` or `list`. |
| `message.file_url`, `message.mime_type` | `image.id`, `audio.id`; Twilio's `NumMedia`, `MediaUrl0` and `MediaContentType0`. `file_url` is a signed link: `GET` it directly, with no token, within one day. |
| `message.location` | `location`; Twilio's `Latitude` and `Longitude`, with an empty `Body`. `name` and `address` are `null` for a dropped pin. |
| `assistant.branding` | No match: the business's notes for the bot. |

Read only what the WhatsApp parser already reads, so both channels behave the same: if it ignores captions, ignore them on Xara too, and if it gives a location no text, give it none. When the bot transcribes voice notes or reads photos, pass `mime_type` along instead of assuming WhatsApp's `audio/ogg`.

Customers can't send video, stickers, contact cards, documents or reactions to an assistant, and Xara sends no delivery or read statuses. WhatsApp code for those never runs on Xara; leave it.

## 3. One bot, two channels

Change as little as possible.

- **Incoming.** Turn the Xara event into exactly what the WhatsApp handler already gives the bot logic: the same object, or the provider's own field names (`From`, `Body`, `ButtonPayload` on Twilio). Then the WhatsApp side needs no change. Only if the bot logic reads the raw provider payload deeply, add a small shared shape with the fields it reads and build it from both.
- **Outgoing.** Every send needs to know its channel. Use the least change the code allows: a prefixed string such as `xara:2348012345678` next to Twilio's `whatsapp:+234…`, or a union type, a small class or struct, or a dictionary with a `channel` key. Put the Xara branch inside the existing send functions, or in a Xara module they call. The bot logic keeps calling the same functions; changing their first argument at the call sites is fine. A send that takes only a message id, such as marking a message read, gets the recipient added, since Xara's typing call needs it.
- **Who to send to.** Address Xara customers by `phone_number`, the same digits as WhatsApp's number, so nothing new needs storing. `customer_id` works too.
- **Conversation state** (the step a customer is on, a cart being built): key it by channel and number, such as `xara:2348012345678`. A person on both apps then never shares one half-finished flow.
- **Sends without an incoming message.** Store the channel on what the job reads (the order, the booking, the session), and send on that channel. Xara only delivers to customers who have messaged the assistant; for anyone else the call fails with HTTP `404`, whether or not they have Xara. When a Xara send gets `404`, send it on WhatsApp to the same number instead, as a template if WhatsApp's 24-hour window may have closed.

Add three settings wherever the WhatsApp ones are configured (an `.env.example`, `settings.py`, `application.properties`, `appsettings.json` or similar). Use the project's naming for settings if it has one, and put any comment on its own line. Never commit real values.

| Setting | Where it comes from |
| --- | --- |
| `XARA_API_TOKEN` | The business dashboard, Developers |
| `XARA_ASSISTANT_REF` | The assistant's card in the dashboard |
| `XARA_ASSISTANT_SECRET` | The assistant's webhook secret, on the same card |

## 4. Send through the Xara API

Full reference: [Replies](https://docs.usexara.ai/raw/chat-assistants/messages/replies.md) and [Errors](https://docs.usexara.ai/raw/chat-assistants/manage/errors.md).

Every call is an HTTPS request to `https://graph.usexara.ai/rest/` and the endpoint, with the token as a Bearer header and the assistant's `ref` in the JSON body:

```http
POST https://graph.usexara.ai/rest/ChatAssistant/reply
Authorization: Bearer <XARA_API_TOKEN>
Content-Type: application/json

{"ref":"<XARA_ASSISTANT_REF>","phone_number":"2348012345678","text":"Yes, we deliver to Yaba.","reply_to":"48213"}
```

```json
{ "msg": "Reply sent", "data": { "message_id": "48214" }, "status_code": 200 }
```

The result is always in `data`. A failure has a `4xx` HTTP status, the same as the body's `status_code`, and `msg` says why. Add one small function that makes this call, with the HTTP client and error handling the WhatsApp sender already uses, and send every Xara call through it. Where it throws or logs, include the endpoint, the HTTP status and `msg`, never the request body, and keep the status where the caller can read it to spot a `404`. Retry only where the WhatsApp sender retries, since a retried send can arrive twice.

`phone_number` takes `2348012345678`, `+2348012345678`, `08012345678` or `whatsapp:+2348012345678`. Send `phone_number` or `customer_id`.

| WhatsApp send | Xara |
| --- | --- |
| `type: "text"`, `text.body` | `ChatAssistant/reply` with `phone_number` and `text`; `type` defaults to `text`. Formatting (`*bold*`, `_italic_`, `~strike~`, `` `code` ``, `- ` bullets) is the same, and a tap on `` `code` `` copies it. Any reply's `text`, with buttons, a list or as a caption too, is up to 4,000 characters, counted as UTF-16 units (WhatsApp allows 4,096). Split longer text at a paragraph, then a line, then a space, never inside an emoji. Put `reply_to` on the first part, and buttons, a list or media on the last. |
| `context.message_id` | `reply_to` |
| `interactive.type: "button"` | `reply` with `text` and `buttons: [{ id, title }]`, from `action.buttons[].reply`. Same limits: 1 to 3 buttons, titles up to 20 characters, ids up to 256. |
| `interactive.type: "list"` | `reply` with `text` and `list: { button, sections: [{ title, rows: [{ id, title, description }] }] }`. Same limits: up to 10 rows in all; `button` up to 20 characters; row titles up to 24 and descriptions up to 72; a section `title` when there is more than one. |
| `interactive.header.text`, `interactive.footer.text` | No header or footer. Make the header a bold first line, `*Header*`, and the footer a last line in `_italics_`, each with a blank line between it and the body. |
| Buttons with an image header | `reply` with `type: "image"`, `media_url`, the body as `text`, and `buttons`. Only in a chat with one customer. |
| `interactive.type: "cta_url"` | `text` with `[label](https://…)` in it. |
| `image` with `link` or `id`, and `caption` | `reply` with `type: "image"`, `media_url`, and `text` as the caption. JPEG, PNG or WebP, up to 5 MB. A WhatsApp media id means nothing to Xara: send a link, or upload the file. |
| `video` | `type: "video"`. MP4 or MOV, up to 20 MB. |
| `audio` | `reply` with `type: "audio"` and `media_url`, and no `text`: audio has no caption. M4A (`audio/mp4`), AAC (`audio/aac`) or MP3 (`audio/mpeg`), up to 5 MB. OGG/Opus and AMR are refused. See [Audio](#audio). |
| `document` | No document message. Send `text` with the caption, then `[file name](https://…)`. |
| `sticker` | `type: "image"` with the WebP. |
| `contacts` | `text` with the name and number. |
| `location` | `ChatAssistant/sendLocation` with `latitude`, `longitude`, `name` (up to 100) and `address` (up to 200). |
| `interactive.type: "location_request_message"` | `ChatAssistant/requestLocation` with `text`. The answer arrives as an `assistant.message` of type `location`. |
| `interactive.type: "flow"` | A form. See [Flows](#flows). |
| `interactive.type: "product"` or `"product_list"` | `ChatAssistant/sendCarousel`: `text` (up to 1,024) and 2 to 10 `cards`. Each card has an `id`, a public https `image_url`, a `title` (up to 40), an optional `subtitle` and `price` in whole naira, and 1 or 2 buttons. Build the cards from the business's own product data. One product is a photo with `buttons` and `price`. Xara has no catalog sync and no `order` message: keep the cart in the bot's state. |
| `type: "template"`, Twilio `ContentSid` | See [Templates](#templates). |
| `type: "reaction"` | Nothing. Skip it on Xara. |
| Mark as read (`status: "read"`) | Nothing. When the same call also sets `typing_indicator`, send `ChatAssistant/typing` instead. |
| `typing_indicator` | `ChatAssistant/typing` with `phone_number`. Call it again if the reply takes a while. |

Media goes as either of these, and must really be the type it claims (a renamed file is refused):

- A public https `media_url` that Xara downloads within 20 seconds. No username or password in the link. Xara reads its type from the link's `Content-Type`; send `mime_type` only to override that.
- An uploaded `file`: a multipart form field, or a base64 string in the JSON body, with `mime_type`.

When the code doesn't know a media link's type, judge it by the file extension, and send anything unknown as a link in the text. Each assistant can send 30 photos, videos and audio files a minute; text isn't limited that way. Titles written in the code are fixed, even a hard-coded product list: check them against the limits once. Truncate only titles read at runtime, from a database, an API or the customer.

On WhatsApp, old buttons stay tappable. On Xara, buttons and lists under a text message work until the assistant's next reply or product card replaces them, for up to 7 days; the customer's own messages and the assistant's other sends (a location, a progress card, a form) don't end them. A photo's buttons and product cards keep working. Don't change the shared bot logic for this. Tell the user where a menu stops working on Xara.

### Audio

Xara refuses WhatsApp's voice-note formats.

- **A fixed recording** (a greeting, a jingle): convert it once to M4A or MP3, host the copy next to the original, and send the copy's link on Xara. Give the user the command, such as `ffmpeg -i greeting.ogg -c:a aac greeting.m4a`, and tell them the Xara send fails until the copy is there.
- **Audio the bot makes** (text-to-speech): ask the speech service for MP3 or AAC on the Xara branch. Most services offer it.
- **Converting on every send** needs a tool on the server. Do it only if the project already has one; otherwise send the text instead and tell the user.

### Templates

Xara has no templates and no 24-hour window. A message reaches anyone who has messaged the assistant, at any time. For each template send, or each Twilio `ContentSid`:

- On Xara, fill the template's parameters (`{{1}}`, `{{2}}`, in order) wherever they appear, in the body and in button or row ids and titles, and send it as an ordinary `reply`. Quick-reply buttons become `buttons`. A list picker (Twilio's `twilio/list-picker`) becomes a `list`. URL buttons become links in the text. A text header and footer go as for interactive messages. A media header becomes a photo, with the text as its caption.
- The wording lives with the provider (Meta's template manager, Twilio's Content Template Builder), not in the code. Ask the user for each template's text, its buttons' ids and titles, and for a list its button label and rows. Keep them in one map in the Xara module, keyed by the template name or Content SID, where every sender can reach it. Until the user answers, write plausible wording with a TODO comment in the code, never in text customers see, and list every placeholder for the user.
- A template missing from the map goes out on WhatsApp only, with a log line naming it.
- Sends to people who never messaged the assistant (first contact, a bought list, one-time codes) stay on WhatsApp only. Xara answers them with `404`. List these sends for the user.

If the bot sends broadcasts, tell the user that Xara has `ChatAssistant/postStatus` for an announcement to everyone who has messaged the assistant; it shows with their contacts' updates. Don't switch to it.

### Flows

A WhatsApp Flow becomes a Xara form. The customer fills it in on a sheet in the Xara app. Full reference: [Forms](https://docs.usexara.ai/raw/chat-assistants/messages/forms.md).

| WhatsApp Flows | Xara forms |
| --- | --- |
| A Flow built in Meta's builder and sent by `flow_id` | A form the user saves in the business dashboard (Chat Assistants, Forms), sent with `ChatAssistant/sendForm` and `form_id`. Xara reviews it before customers can get it. |
| Flow JSON kept in the code | An inline `form` in `ChatAssistant/sendForm`. Inline forms only reach the business's own account and its testers. For customers, give the user the definition to save in the dashboard. |
| `TextInput` (text, email, phone, number) | `text`, `email`, `phone`, `number` |
| `TextInput` with `input-type: "password"` or `"passcode"` | `text` with `secret: true`: hidden as it's typed, sent to the webhook, and never saved by Xara |
| `TextArea` | `textarea` |
| `DatePicker` | `date`, answered as `YYYY-MM-DD` |
| `Dropdown`, `RadioButtonsGroup` | `choice`, with `options: [{ id, title }]` |
| `CheckboxGroup` | `multi_choice` |
| `OptIn` | `checkbox` |
| `TextHeading`, `TextSubheading`, `TextBody` | `info` |
| A screen's `Footer` label | The screen's `button` |
| `visible` conditions and fixed routing | A screen's `show_if`: `{ "field", "equals" }`, `{ "field", "in" }` or `{ "field", "answered" }` |
| A data-exchange endpoint, encrypted, answering `{ screen, data }` | `"dynamic": true`. See below. |
| An `nfm_reply` message with `response_json` | An `assistant.form_response` event. `response.answers` holds each answer under its field `id`, and `form.request_id` matches what `sendForm` returned. |

A form has a `title` (up to 60 characters), 1 to 5 `screens` with 1 to 10 `fields` each and 20 in all. Field ids start with a lowercase letter and use lowercase letters, digits and `_`, up to 40. Labels are up to 60 characters; `choice` options 1 to 20, titles up to 40. A Flow bigger than that becomes two forms, or ask the user. A form is answered once and expires after 7 days.

A dynamic form posts `assistant.form_exchange` to the webhook each time the customer taps a screen's button, signed like every event and not encrypted:

```json
{
  "event": "assistant.form_exchange",
  "id": "frq_Q7mT2xLp9aB4cK1zR8sW:2",
  "assistant": { "ref": "bolt-orders-3f9a1c2e" },
  "customer": { "id": 901, "name": "Ada Obi", "phone": "2348012345678" },
  "form": { "id": "frm_x8Kq2LmP0aZr7TbC", "request_id": "frq_Q7mT2xLp9aB4cK1zR8sW", "title": "Create your account" },
  "step": 2,
  "screen": { "id": "verify" },
  "answers": { "code": "123456" },
  "all_answers": { "account": { "full_name": "Ada Obi" }, "verify": { "code": "123456" } }
}
```

Answer `200` within 10 seconds with one of these JSON bodies:

- `{ "action": "next" }` goes to the next screen.
- `{ "action": "next", "screen_id": "…" }` goes to that screen.
- `{ "action": "next", "screen": { … } }` shows a screen you send.
- `{ "action": "error", "errors": { "code": "That code isn't right" } }` keeps the customer on this screen and shows the message under the field.
- `{ "action": "complete", "message": "…" }` finishes the form.

### Payments

Leave the bot's payment flow as it is. Paystack, Flutterwave and other payment links work in Xara text and open in the app's browser.

Xara can also take payment inside the chat, from the customer's Xara wallet ([Payments](https://docs.usexara.ai/raw/chat-assistants/messages/payments.md)):

1. Send `ChatAssistant/requestPayment` with `phone_number`, `amount` in whole naira, and a `note`.
2. Xara sends an `assistant.payment` event with the same `request_id`.
3. Before delivering, call `GET ChatAssistant/verifyPayment?ref=…&request_id=…`.

The money goes to the business's Xara wallet, less Xara's charge. That changes where the business is paid, so offer it and build it only if the user says yes.

## 5. Offer what Xara adds

Once both channels work, tell the user what Xara can do that WhatsApp can't, and build only what they pick:

- Payment in the chat from the customer's wallet, with a cart that becomes the receipt (`requestPayment` with `items`; [Payments](https://docs.usexara.ai/raw/chat-assistants/messages/payments.md)).
- One order card that updates in place, instead of a new message for each step (`sendProgress`, `updateProgress`, `updateProgressStep`; [Progress cards](https://docs.usexara.ai/raw/chat-assistants/messages/progress-cards.md)).
- A map whose pointer moves while a rider is on the way (`sendLocation`, `updateLocation`; [Locations](https://docs.usexara.ai/raw/chat-assistants/messages/locations.md)).
- Subscriptions billed from the wallet (`requestSubscription`; [Subscriptions](https://docs.usexara.ai/raw/chat-assistants/messages/subscriptions.md)).
- Answers in group chats when someone mentions the assistant (`assistant.mention`, replying with `group_id`; [Webhook events](https://docs.usexara.ai/raw/chat-assistants/get-started/webhooks.md)).

Before building one, fetch its page.

## Check

1. The WhatsApp tests still pass. WhatsApp customers get the same messages as before: before editing, record every WhatsApp payload a scripted conversation and each job produce, then record them again after and compare.
2. Tests for the Xara route:
   - The test vector above passes.
   - A wrong signature, a hex signature, a body changed after signing, another assistant's ref, and an empty secret or ref setting each get `401`.
   - The same delivery id twice is handled once.
   - `assistant.ping` and an unknown event each get `2xx` and send nothing.
3. One conversation on both channels. Replay a WhatsApp fixture and the matching Xara fixture through the bot with HTTP mocked, for each kind of message the bot handles, such as text, button tap, list pick, photo, voice note and location. The Xara calls must carry the same text, ids and titles as the WhatsApp sends. Templates and Content SIDs are compared against their Xara versions.
4. Text over 4,000 characters is split. A proactive send to a WhatsApp-only customer makes no Xara call, and a Xara `404` sends it on WhatsApp. If the bot sends audio, no OGG or AMR reaches Xara.
5. Tests never call the real Xara API. Send no real message unless the user asks.
6. The Xara code follows the project's patterns: the same layout, naming, error handling and test style as the WhatsApp code. The project's linter, formatter and type checker pass, if it has them.

## What to tell the user

- The three settings and where each comes from.
- How to go live:
  1. In the business dashboard at https://business.usexara.ai/dashboard/chat-assistants, select **Submit an assistant**. Give it a name, a description, and the URL of the route you added.
  2. Xara refuses `localhost` and private addresses. To test locally, use a tunnel such as ngrok.
  3. Copy the assistant's ref and webhook secret into the settings, then select **Test webhook**.
  4. Add up to 5 testers by phone number, or chat with the assistant from the business's own Xara account. Xara reviews the assistant before customers can find it.
- Every TODO placeholder, especially template and Content template wording.
- Any forms to save in the dashboard for review.
- What was flagged:
  - sends that stay WhatsApp-only
  - documents sent as links
  - audio that needs converting
  - menus that stop working on Xara
  - Flows that didn't fit
- The Xara-only features from step 5.

Do not submit the assistant, deploy, or change the WhatsApp setup unless the user asks.
