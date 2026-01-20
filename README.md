# X Post Optimizer

A Chrome extension that analyzes your X (Twitter) posts in real-time and provides engagement optimization suggestions based on X's recommendation algorithm.

![X Post Optimizer](assets/icons/icon128.svg)

## Features

### 📊 Real-time Post Analysis

- Instant scoring as you type in X's compose box
- Visual overlay showing engagement potential (0-100)

### 🎯 Algorithm-Based Scoring

Based on X's 19 engagement signals, the extension evaluates:

- **Hook Strength** - First line impact for dwell time
- **Reply Potential** - Questions and CTAs that drive conversation
- **Shareability** - Content that gets retweets and quotes
- **Media Boost** - Bonus for images, videos, polls
- **Readability** - Text structure for optimal reading

### ✨ AI-Powered Analysis (Optional)

Enable OpenAI integration for deeper insights:

- GPT-4 powered content analysis
- Smart hook and CTA detection
- Image analysis for media attachments
- Personalized improvement suggestions

### ⚠️ Risk Detection

Warns about content patterns that may hurt engagement:

- Excessive caps, hashtags, or mentions
- Spam-like phrases
- Potentially controversial terms

---

## Installation

### From Source (Developer Mode)

1. **Clone or download this repository**

   ```bash
   git clone https://github.com/yourusername/x-post-optimizer.git
   cd x-post-optimizer
   ```

2. **Install dependencies**

   ```bash
   npm install
   ```

3. **Build the extension**

   ```bash
   npm run build
   ```

4. **Load in Chrome**
   - Open Chrome and go to `chrome://extensions`
   - Enable **Developer mode** (toggle in top-right)
   - Click **Load unpacked**
   - Select the `x-post-optimizer` folder

5. **Pin the extension** (optional)
   - Click the puzzle piece icon in Chrome toolbar
   - Pin "X Post Optimizer" for easy access

---

## Usage

### Basic Usage (No API Key Required)

1. Navigate to [x.com](https://x.com) or [twitter.com](https://twitter.com)
2. Click on the compose box to start a new post
3. The score overlay will appear to the right of the compose box
4. Start typing - your score updates in real-time!

### AI-Enhanced Analysis (Requires OpenAI API Key)

1. Click the extension icon to open settings
2. Enter your OpenAI API key (get one at [platform.openai.com](https://platform.openai.com/api-keys))
3. Click **Save** - wait for validation
4. Enable **AI Analysis** toggle
5. Optionally enable **Analyze Images** for media analysis

---

## Settings

| Setting                | Description                      |
| ---------------------- | -------------------------------- |
| **Enable Overlay**     | Show/hide the score panel        |
| **Auto-expand Panel**  | Automatically expand when typing |
| **Show Suggestions**   | Display improvement tips         |
| **Enable AI Analysis** | Use GPT-4 for deeper analysis    |
| **Analyze Images**     | Use GPT-4 Vision for media       |

---

## How Scoring Works

The extension uses a weighted scoring system based on X's algorithm:

| Factor          | Weight | What It Measures                      |
| --------------- | ------ | ------------------------------------- |
| Hook Strength   | 20%    | First line engagement potential       |
| Reply Potential | 25%    | CTAs and questions that drive replies |
| Shareability    | 20%    | Quote-worthy content                  |
| Media Boost     | 15%    | Images, videos, polls                 |
| Readability     | 10%    | Text structure and formatting         |
| Length Score    | 10%    | Optimal character count               |

### Score Thresholds

| Score | Label      | Meaning              |
| ----- | ---------- | -------------------- |
| 85+   | Excellent  | High viral potential |
| 70-84 | Good       | Should perform well  |
| 50-69 | Fair       | Room for improvement |
| < 50  | Needs Work | Consider revising    |

---

## Development

### Project Structure

```
x-post-optimizer/
├── manifest.json         # Chrome extension manifest v3
├── package.json          # Node.js dependencies
├── tsconfig.json         # TypeScript configuration
├── src/
│   ├── content/
│   │   └── index.ts      # Injected into X compose box
│   ├── background/
│   │   └── index.ts      # Service worker for API calls
│   ├── popup/
│   │   ├── popup.html    # Extension popup UI
│   │   └── popup.ts      # Popup logic & settings
│   └── lib/
│       ├── openai.ts     # OpenAI API integration
│       ├── scoring.ts    # Score calculation engine
│       ├── patterns.ts   # Content pattern detection
│       ├── constants.ts  # Algorithm weights & thresholds
│       └── ui.ts         # Overlay UI components
├── styles/
│   └── overlay.css       # Overlay styling
└── assets/
    └── icons/            # Extension icons
```

### Scripts

```bash
# Build all components
npm run build

# Build individual components
npm run build:content     # Content script
npm run build:background  # Background worker
npm run build:popup       # Popup script

# Watch mode (rebuilds on changes)
npm run watch

# Type check
npx tsc --noEmit

# Package for distribution
npm run package
```

### Tech Stack

- **TypeScript** - Type-safe JavaScript
- **esbuild** - Fast bundler
- **Chrome Extension Manifest V3**
- **OpenAI API** - GPT-4 & GPT-4 Vision

---

## API Costs (AI Features)

When AI analysis is enabled:

| Model       | Use            | Cost (approx)     |
| ----------- | -------------- | ----------------- |
| gpt-4o-mini | Text analysis  | $0.15 / 1M tokens |
| gpt-4o      | Image analysis | $2.50 / 1M tokens |

Cost optimization features:

- 500ms debounce (waits after typing stops)
- Low-detail image analysis
- AI can be toggled on/off

---

## Algorithm Insights

This extension is based on insights from X's recommendation algorithm, which uses:

### Positive Signals (increase reach)

- Likes, Replies, Retweets, Quotes
- Shares (especially DM and copy link)
- Video Quality Views (for videos > 5s)
- Profile clicks
- Dwell time (reading duration)

### Negative Signals (decrease reach)

- "Not Interested" clicks
- Mute/Block author actions
- Reports

### Key Findings

1. **Engagement velocity matters** - Quick engagement = boost
2. **Replies are weighted heavily** - Spark conversations!
3. **Author diversity penalty** - Don't post too frequently
4. **In-network priority** - Followers see you first

---

## Privacy

- **No data collection** - All analysis happens locally or via your own OpenAI API key
- **API key stored locally** - In Chrome's sync storage, never sent to third parties
- **No tracking** - We don't track your posts or activity

---

## Troubleshooting

### Extension not appearing?

- Make sure you're on x.com or twitter.com
- Check that "Enable Overlay" is on in settings
- Try refreshing the page

### AI analysis not working?

- Verify your API key starts with `sk-`
- Check that "Enable AI Analysis" is toggled on
- Ensure you have API credits in your OpenAI account

### Overlay position is wrong?

- The overlay tries to position to the right of the compose box
- If there's no room, it appears below
- Try resizing your browser window

---

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

---

## License

MIT License - See [LICENSE](LICENSE) for details.

---

## Credits

Built with insights from X's open-source recommendation algorithm.
