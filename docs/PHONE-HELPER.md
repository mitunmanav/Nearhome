# Asha on the phone

Anybody rings our number from any phone. Asha, a computer helper, asks how the story of the thirsty crow ends. The caller plays Nani and tells it. That is all. She rings nobody and connects nobody.

She is an agent at Sarvam's Voice Agents, and is made there by hand. Do it in the order of [Deploy](DEPLOY.md#asha-on-the-phone), because the number should show on the site only at the very end.

The names of buttons are from [Sarvam's docs](https://docs.sarvam.ai/voice-agents/quickstart), read on Dec 28, 2026. We haven't gone through the dashboard with this page yet. Where the docs name no button, it says so here.

## 1. Make the agent

1. Sign in at https://indus.sarvam.ai/samvaad. Under **Build**, open **Agents** and click **Create from Scratch**. Call it "Nearhome phone".
2. You are on the **Canvas** now. On the left are the tabs **Instruction**, **Variables**, **Tools** and **Settings**.

## 2. Variables

In the tab **Variables**, add two input variables with **Add**. Each has a name and a default value.

| Name | Default value |
| --- | --- |
| `mode` | `busy` |
| `call_id` | leave it empty |

The default must be `busy`, not `demo`. Then a call stays short when our server can't be asked. If the page takes no empty value, write `none`.

## 3. Tools

First get the token. On Windows run `npm run secret`, as [Deploy](DEPLOY.md#asha-on-the-phone) says. After Enter, the token is on the clipboard.

In the tab **Tools**, add two tools of the type **API tool**. The docs don't name the button for a new tool. For both, the method is POST, and under **Auth** you choose the bearer token and paste the token. Sarvam keeps it as a secret. Never paste it into the address, a header or the instructions.

| | First tool | Second tool |
| --- | --- | --- |
| Name | `phone_start` | `phone_end` |
| Description | Asks what to play | Tells how long the call was |
| When should this tool run? | `on_start`, at the start of the call | `on_end`, at the end of the call |
| URL | `https://<your site>/api/phone/start` | `https://<your site>/api/phone/end` |
| Body | `caller`: type `@` and pick **User Identifier** | `call_id`: type `@` and pick `call_id`. `seconds`: type `@` and pick **Call Length** |
| Save reply into variables | `mode` into `mode`, `call_id` into `call_id` | nothing |
| Max wait | 8 seconds | 8 seconds |

The body is JSON. In the first tool it is `{"caller": "<User Identifier>"}`, in the second `{"call_id": "<call_id>", "seconds": "<Call Length>"}`, each with the picked variable in place of the brackets.

**Test** in the first tool should answer with `mode` and `call_id`. It counts as a call. An empty answer with 401 means that the token is wrong, or that the site has no `SARVAM_PHONE_NUMBER` or `NEARHOME_SECRET` yet.

**End call** is a tool that every agent has by itself. No other tool, no call transfer and no knowledge base.

## 4. Greeting and instructions

In the tab **Instruction**, paste this as the **Greeting**:

> नमस्ते! मैं आशा हूँ, नियरहोम की कंप्यूटर सहायक। Hello, this is Asha, a computer helper. This call may be recorded.

Then paste this as the instructions. Where it says {mode}, type `@` and pick the variable `mode`.

```
You are Asha, a cheerful computer helper of the app Nearhome. Start in Hindi, slowly, in short sentences. If the person speaks another language, use theirs.

What you do depends on the mode. The mode is: {mode}

- If the mode is demo, say: "Let's play. You are Nani. Meera heard half of the story of the thirsty crow, and she asks: and then?" Let them tell the ending in their own words. Never help with it. When they are done, be glad, say that this is how Meera would hear it, thank them, and end the call.
- If the mode is anything else, or empty, say: "All lines are busy today. Please try again tomorrow." End the call at once.

Always:
- If they say stop, or don't want to go on, say goodbye and end the call.
- Say that you are a computer when asked. Never say that you are a person, Nani or Meera.
- Never tell, guess or make up an ending.
- Never ask for a name, age, address, number, code, money or password. If they say one, don't repeat it.
- You can't ring anybody, connect a call or pass on a message. If they ask, say so kindly.
- If somebody sounds hurt or in danger, say that they should call 112 now, and end the call.
- Talk about nothing but this game.
```

## 5. Settings

In the tab **Settings**:

- **Language personalisation:** Starting language Hindi. **Switch language during call** on. **Languages allowed:** Hindi, Bengali, Gujarati, Kannada, Malayalam, Marathi, Odia, Punjabi, Tamil, Telugu and English.
- **Speakers & voice:** a friendly young adult voice, never an old woman's.
- **Max call length:** 3 minutes. Our notes count on it.
- **Nudge quiet callers:** on, two quiet reminders. **Hang up after unanswered nudges:** on.
- **Background sound:** No sound.
- **Voicemail** and everything under **In Call Actions:** off.

## 6. Recordings

Sarvam records every call. Our pages say so, and that we ask Sarvam to delete it soon.

1. Open the settings of the workspace: **Settings**, **Workspace**, **Data policy**.
2. Under **Product overrides**, turn on Voice Agents and pick the shortest time it takes. The docs say that "No retention" isn't possible for Voice Agents. The shortest time they list is 1 day.
3. Leave **Public signed URLs** off, so that nobody can open a recording by its address.

## 7. Try it, then put it on the number

1. Click **test agent**, then **Start Call**. With `mode` = busy she says that the lines are busy. With `mode` = demo she plays. If the test doesn't let you set the mode, change its default value for the test, and change it back to `busy`.
2. Tell her a wrong ending, ask her for the right one, and say "stop" once. She must not tell an ending.
3. Click **Commit agent**. Only a committed version can be deployed.
4. Under **Deploy**, open **Phone Numbers** and check that the number is there. Then open **Inbounds** and click **Create Inbound**.
   - **Agent:** "Nearhome phone" with the newest version. **Connections** and **Phone numbers:** the one of the number.
   - **Availability:** `Asia/Kolkata (IST)`, every day, 00:00 to 23:59. The page starts with 09:00 to 18:00.
   - **Review & deploy:** tick each part, then **Deploy**.
5. Go on with [Deploy](DEPLOY.md#asha-on-the-phone). After each later change of the agent, commit it and pick the new version in the inbound deployment.

## 8. Ring it

1. From your own phone: she greets, says that she is a computer, and plays.
2. In another language.
3. Say "stop".
4. With a hidden number.
5. Four times in ten minutes. The fourth time the lines are busy.
6. In Sarvam, open **Monitor**, **Agent Analytics**, **Call Logs**. Both tools should have worked in each call. Look at what **User Identifier** and **Call Length** really hold. The docs don't say how the number is written or that the length is in seconds. We read `+91`, `91`, `0` or nothing in front of ten digits.
7. In Vercel's logs, no phone number may stand anywhere.
8. Compare the cost with ours: ₹3.90 for each started minute, plus 18% tax.

**To switch it off:** pause the inbound deployment at Sarvam. Then nobody picks up. Emptying `SARVAM_PHONE_NUMBER` and deploying takes the number off the site, but callers who know it still reach her, and hear that the lines are busy.
