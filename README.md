# RefFarm

A Chrome extension that auto-fills LinkedIn connection request messages with personalized templates — so you can farm referrals without typing the same message over and over.

## Features

- Auto-fills the "Add a note" textarea when you click Connect on a LinkedIn profile
- Extracts the person's name and company from their profile automatically
- Detects if you share the same university and switches to a tailored template
- Tracks outreach history (name, company, date, profile link) in the popup
- Fully customizable message templates with live preview in settings

## Template Variables

| Variable | Description |
|---|---|
| `{firstName}` | Their first name |
| `{theirName}` | Their full name |
| `{myName}` | Your name |
| `{school}` | Your school |
| `{theirSchool}` | Their school (extracted from profile) |
| `{year}` | Your year / program |
| `{company}` | Their current company |
| `{referralLink}` | Your referral link |

## Installation

1. Clone this repo
2. Open `chrome://extensions/` in Chrome
3. Enable **Developer mode** (top right)
4. Click **Load unpacked** and select the `RefFarm` folder
5. Open the extension settings (⚙ icon in the popup) and fill in your info

## Usage

1. Navigate to any `linkedin.com/in/` profile
2. Click **Connect** → **Add a note**
3. The message is auto-filled instantly
4. Click the extension icon to view your outreach history

## File Structure

```
RefFarm/
├── manifest.json       # Extension config (MV3)
├── content.js          # Profile detection + modal autofill
├── background.js       # Sets default storage on install
├── popup.html/js/css   # History popup
├── settings.html/js/css # Settings page
└── icons/
```
