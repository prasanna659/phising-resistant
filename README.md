# Guardian — Phishing-Resistant Transaction Simulator

A browser extension that intercepts wallet transactions before signing, simulates them, and explains the real-world outcome in plain English — catching wallet-drainer approvals, malicious contracts, and phishing transactions.

## Features

- **Transaction Interception**: Hooks into `window.ethereum.request` to intercept transactions before they reach the wallet
- **Simulation Engine**: Analyzes transaction data to detect dangerous patterns (unlimited approvals, known scam addresses)
- **Plain-English Warnings**: Translates complex transaction data into human-readable explanations
- **Risk Scoring**: Color-coded risk assessment (Green/Yellow/Red) based on transaction analysis
- **Address Reputation**: Checks against a blocklist of known scam addresses
- **Warning Modal**: Clear, non-intrusive UI that shows before wallet signing
- **Popup Dashboard**: View recent transaction checks and blocklist status

## Installation

### Development

1. Install dependencies:
```bash
npm install
```

2. Build the extension:
```bash
npm run build
```

3. Load in Chrome/Brave:
   - Open `chrome://extensions/`
   - Enable "Developer mode"
   - Click "Load unpacked"
   - Select the `dist` folder

### Production Build

```bash
npm run build:extension
```

## Configuration

### Tenderly API (Optional)

For advanced transaction simulation, configure your Tenderly API key:

1. Get a free API key from [Tenderly](https://tenderly.co/)
2. Add it to the extension settings (future feature)
3. The extension will use real transaction simulation instead of pattern matching

### Blocklist

The extension includes a seed blocklist of known scam addresses. To update:

1. Edit `data/blocklist.json`
2. Or use the community submission feature (future feature)

## Architecture

```
┌─────────────┐      intercept       ┌───────────────────┐
│   dApp Page │ ───────────────────▶ │  Guardian Inject   │
│ (web3 call) │                      │  Script (content)  │
└─────────────┘                      └─────────┬──────────┘
                                                │ tx payload
                                                ▼
                                      ┌───────────────────┐
                                      │  Background SW     │
                                      │  - Analysis call    │
                                      │  - Blocklist check   │
                                      └─────────┬──────────┘
                                                │ result
                                                ▼
                                      ┌───────────────────┐
                                      │  Warning Popup UI  │
                                      │  (in-page modal)   │
                                      └─────────┬──────────┘
                                                │ user decision
                                                ▼
                                      ┌───────────────────┐
                                      │  Forward to Wallet  │
                                      │  (MetaMask, etc.)   │
                                      └───────────────────┘
```

## How It Works

1. **Interception**: When a dApp calls `eth_sendTransaction` or `eth_signTypedData_v4`, Guardian intercepts the call
2. **Analysis**: The transaction is analyzed for dangerous patterns:
   - Known scam addresses (blocklist check)
   - Unlimited token approvals (`approve(spender, MAX_UINT)`)
   - Full NFT access (`setApprovalForAll(operator, true)`)
   - Large ETH transfers
3. **Risk Assessment**: Based on the analysis, a risk level is assigned:
   - 🟢 **Green**: Safe transaction
   - 🟡 **Yellow**: Caution warranted (unlimited approval to unknown address)
   - 🔴 **Red**: Dangerous (known scam address, unlimited approval to flagged address)
4. **User Decision**: A modal shows the analysis and lets the user approve or reject

## Security & Privacy

- All analysis happens locally in the extension
- No data is sent to external servers (unless Tenderly API is configured)
- Blocklist is stored locally in `chrome.storage.local`
- Transaction history is stored locally only

## Development

### Project Structure

```
guardian-extension/
├── src/
│   ├── background/       # Service worker (simulation, blocklist)
│   ├── content/          # Content script (injection, modal)
│   ├── popup/            # Extension popup UI
│   └── utils/            # Utilities (simulation, analysis)
├── data/                 # Blocklist data
├── public/               # Icons, static assets
├── manifest.json         # Extension manifest
└── package.json          # Dependencies
```

### Tech Stack

- **Extension Shell**: Manifest V3
- **Frontend**: React + Vite
- **TypeScript**: Full type safety
- **Simulation**: Tenderly API (optional) with local pattern matching fallback

## Contributing

Contributions welcome! Areas for improvement:

- Add more transaction patterns to detect
- Integrate with additional blocklist sources (ScamSniffer, MetaMask)
- Add USD value-at-risk calculation
- Support for more chains (Base, Arbitrum, Polygon)
- Community blocklist submission system

## License

MIT

## Disclaimer

This extension is a security tool to help users make informed decisions. It does not guarantee protection against all scams or malicious contracts. Always verify transactions independently.
