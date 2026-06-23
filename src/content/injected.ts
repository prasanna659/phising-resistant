// Injected script that runs in the page context
// This proxies window.ethereum to intercept transaction requests

export {};

interface EthereumProvider {
  request: (args: { method: string; params?: any[] }) => Promise<any>;
  isMetaMask?: boolean;
  selectedAddress?: string;
  on: (event: string, handler: any) => void;
  removeListener: (event: string, handler: any) => void;
}

declare global {
  interface Window {
    __guardian_original_ethereum?: EthereumProvider;
    ethereum?: EthereumProvider;
  }
}

// Store the original ethereum provider
const originalEthereum = window.ethereum;

if (originalEthereum) {
  window.__guardian_original_ethereum = originalEthereum;

  // Create a proxy for the ethereum provider
  const proxyEthereum = new Proxy(originalEthereum, {
    get(target, prop) {
      if (prop === 'request') {
        return async function (args: { method: string; params?: any[] }) {
          const { method, params = [] } = args;

          // Intercept transaction-related methods
          if (
            method === 'eth_sendTransaction' ||
            method === 'eth_signTypedData_v4' ||
            method === 'eth_signTypedData'
          ) {
            // Send to content script for analysis
            const response = await sendMessageToContentScript({
              type: 'INTERCEPT_TRANSACTION',
              method,
              params,
              from: window.ethereum?.selectedAddress || null
            });

            // If content script says to block, return error
            if (response && response.blocked) {
              throw new Error('Transaction rejected by Guardian: ' + (response.reason || 'User rejected'));
            }

            // Otherwise proceed with original request
            return target.request(args);
          }

          // For non-transaction methods, pass through
          return target.request(args);
        };
      }

      // Pass through all other properties
      return target[prop as keyof EthereumProvider];
    }
  });

  window.ethereum = proxyEthereum;
}

function sendMessageToContentScript(message: any): Promise<any> {
  return new Promise((resolve) => {
    const eventId = Math.random().toString(36).substring(7);
    
    const listener = (event: MessageEvent) => {
      if (event.data.type === 'GUARDIAN_RESPONSE' && event.data.eventId === eventId) {
        window.removeEventListener('message', listener);
        resolve(event.data.response);
      }
    };

    window.addEventListener('message', listener);
    
    window.postMessage({
      type: 'GUARDIAN_MESSAGE',
      eventId,
      message
    }, '*');
  });
}
