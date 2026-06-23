// Background service worker - handles simulation API calls and blocklist checks

console.log('Guardian background service worker loaded');

// Known scam addresses blocklist (seed data)
const INITIAL_BLOCKLIST: string[] = [
  // Example known drainer addresses (replace with real data from ScamSniffer, etc.)
  '0x0000000000000000000000000000000000000000', // Placeholder
];

interface SimulationRequest {
  type: 'SIMULATE_TRANSACTION';
  method: string;
  params: any[];
  from: string | null;
}

interface SimulationResponse {
  showWarning: boolean;
  riskLevel: 'low' | 'medium' | 'high';
  summary: string;
  effects: string[];
  rawTx: any;
}

// Load blocklist from storage
async function getBlocklist(): Promise<Set<string>> {
  const result = await chrome.storage.local.get('blocklist');
  const stored = result.blocklist || INITIAL_BLOCKLIST;
  return new Set(stored.map((addr: string) => addr.toLowerCase()));
}

// Check if address is in blocklist
async function isBlockedAddress(address: string): Promise<boolean> {
  const blocklist = await getBlocklist();
  return blocklist.has(address.toLowerCase());
}

// Analyze transaction and determine risk level
async function analyzeTransaction(tx: any): Promise<SimulationResponse> {
  const effects: string[] = [];
  let riskLevel: 'low' | 'medium' | 'high' = 'low';
  let summary = 'This transaction appears safe.';

  // Extract transaction details
  const to = tx.to?.toLowerCase() || '';
  const data = tx.data || '0x';
  const value = tx.value || '0x0';

  // Check if destination is blocked
  const isBlocked = await isBlockedAddress(to);
  if (isBlocked) {
    riskLevel = 'high';
    summary = 'This contract is a known scam address.';
    effects.push(`Interacting with flagged address ${truncateAddress(to)}`);
  }

  // Parse transaction data for common patterns
  if (data && data.length > 10) {
    const methodSig = data.slice(0, 10);
    
    // Check for approve() - 0x095ea7b3
    if (methodSig === '0x095ea7b3') {
      const spender = '0x' + data.slice(34, 74);
      const amount = '0x' + data.slice(74, 138);
      
      const isMaxUint = amount === '0xffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff' ||
                       amount === '0xffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff';
      
      const spenderBlocked = await isBlockedAddress(spender);
      
      if (spenderBlocked || isMaxUint) {
        riskLevel = 'high';
        summary = spenderBlocked 
          ? 'This will grant approval to a known scam address.'
          : 'This will grant unlimited token approval.';
        
        effects.push(`Grants ${isMaxUint ? 'unlimited' : 'limited'} token access to ${truncateAddress(spender)}${spenderBlocked ? ' (flagged)' : ''}`);
      } else {
        riskLevel = 'medium';
        summary = 'This transaction grants token approval.';
        effects.push(`Grants token approval to ${truncateAddress(spender)}`);
      }
    }
    
    // Check for setApprovalForAll() - 0xa22cb465
    if (methodSig === '0xa22cb465') {
      const operator = '0x' + data.slice(34, 74);
      const approved = data.slice(74, 138) === '0x0000000000000000000000000000000000000000000000000000000000000001';
      
      const operatorBlocked = await isBlockedAddress(operator);
      
      if (operatorBlocked || approved) {
        riskLevel = 'high';
        summary = operatorBlocked
          ? 'This will grant full NFT access to a known scam address.'
          : 'This will grant full NFT access to an operator.';
        
        effects.push(`Grants full NFT access to ${truncateAddress(operator)}${operatorBlocked ? ' (flagged)' : ''}`);
      }
    }
    
    // Check for permit() - 0x26121203 or similar permit patterns
    if (methodSig === '0x26121203' || methodSig === '0xd505accf') {
      riskLevel = 'medium';
      summary = 'This is a permit signature that grants spending rights.';
      effects.push('Creates an off-chain approval signature');
    }
  }

  // Check for ETH transfers
  if (value && value !== '0x0') {
    const ethValue = parseInt(value, 16) / 1e18;
    if (ethValue > 0) {
      effects.push(`Sends ${ethValue.toFixed(4)} ETH to ${truncateAddress(to)}`);
      if (ethValue > 0.1 && !isBlocked) {
        riskLevel = 'medium';
      }
    }
  }

  // If no specific effects detected but not blocked
  if (effects.length === 0 && !isBlocked) {
    effects.push(`Calls contract ${truncateAddress(to)}`);
    summary = 'This is a contract interaction. Review the destination address.';
    riskLevel = 'low';
  }

  return {
    showWarning: riskLevel !== 'low',
    riskLevel,
    summary,
    effects,
    rawTx: tx
  };
}

function truncateAddress(address: string): string {
  if (!address || address.length < 10) return address;
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}

// Handle messages from content script
chrome.runtime.onMessage.addListener((message: SimulationRequest, _sender: any, sendResponse: (response: any) => void) => {
  if (message.type === 'SIMULATE_TRANSACTION') {
    const { method, params } = message;
    
    // Extract transaction from params based on method
    let tx = {};
    if (method === 'eth_sendTransaction' && params[0]) {
      tx = params[0];
    } else if ((method === 'eth_signTypedData_v4' || method === 'eth_signTypedData') && params[1]) {
      try {
        const typedData = JSON.parse(params[1]);
        if (typedData.message && typedData.message.spender) {
          tx = { to: typedData.message.spender, data: 'permit' };
        }
      } catch (e) {
        // Parse error, continue with empty tx
      }
    }

    analyzeTransaction(tx).then(response => {
      sendResponse(response);
    }).catch(error => {
      console.error('Simulation error:', error);
      sendResponse({
        showWarning: false,
        riskLevel: 'low' as const,
        summary: 'Could not analyze transaction.',
        effects: [],
        rawTx: tx
      });
    });

    return true; // Keep message channel open for async response
  }
});

// Initialize blocklist on install
chrome.runtime.onInstalled.addListener(async () => {
  const existing = await chrome.storage.local.get('blocklist');
  if (!existing.blocklist) {
    await chrome.storage.local.set({ blocklist: INITIAL_BLOCKLIST });
  }
  
  // Initialize history
  await chrome.storage.local.set({ history: [] });
});
