// Content script - runs in extension context, receives messages from injected script

console.log('Guardian content script loaded');

// Listen for messages from injected script
window.addEventListener('message', async (event) => {
  if (event.data.type === 'GUARDIAN_MESSAGE') {
    const { eventId, message } = event.data;
    
    try {
      const response = await handleInterceptedTransaction(message);
      
      window.postMessage({
        type: 'GUARDIAN_RESPONSE',
        eventId,
        response
      }, '*');
    } catch (error) {
      console.error('Error handling intercepted transaction:', error);
      window.postMessage({
        type: 'GUARDIAN_RESPONSE',
        eventId,
        response: { blocked: false } // Allow on error to not break user experience
      }, '*');
    }
  }
});

async function handleInterceptedTransaction(message: any) {
  const { method, params, from } = message;
  
  // Send to background script for simulation and analysis
  const response = await chrome.runtime.sendMessage({
    type: 'SIMULATE_TRANSACTION',
    method,
    params,
    from
  });

  // If background says to show warning, inject the modal
  if (response.showWarning) {
    const userDecision = await showWarningModal(response);
    
    if (userDecision === 'reject') {
      return { blocked: true, reason: 'User rejected after seeing warning' };
    }
  }

  return { blocked: false };
}

async function showWarningModal(simulationResult: any): Promise<'approve' | 'reject'> {
  return new Promise((resolve) => {
    // Create and inject the warning modal
    const modalContainer = document.createElement('div');
    modalContainer.id = 'guardian-modal-container';
    modalContainer.style.cssText = `
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      z-index: 2147483647;
      display: flex;
      align-items: center;
      justify-content: center;
      background: rgba(0, 0, 0, 0.5);
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    `;

    const riskColor = simulationResult.riskLevel === 'high' ? '#DC2626' 
                     : simulationResult.riskLevel === 'medium' ? '#D97706' 
                     : '#16A34A';

    modalContainer.innerHTML = `
      <div style="
        background: #FFFFFF;
        border-radius: 12px;
        box-shadow: 0 4px 20px rgba(0,0,0,0.06);
        max-width: 480px;
        width: 90%;
        padding: 24px;
        border: 1px solid #E7E5E4;
      ">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px;">
          <div style="display: flex; align-items: center; gap: 8px; font-weight: 600; font-size: 16px; color: #1C1C1A;">
            🛡 Guardian
          </div>
          <button id="guardian-close" style="background: none; border: none; font-size: 20px; cursor: pointer; color: #6B6B68; padding: 4px;">✕</button>
        </div>
        
        <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 16px;">
          <div style="width: 8px; height: 8px; border-radius: 50%; background: ${riskColor};"></div>
          <span style="font-weight: 600; color: ${riskColor}; font-size: 14px;">
            RISK: ${simulationResult.riskLevel.toUpperCase()}
          </span>
        </div>
        
        <p style="color: #1C1C1A; font-size: 14px; line-height: 1.5; margin-bottom: 16px;">
          ${simulationResult.summary}
        </p>
        
        <div style="background: #FAFAF9; border-radius: 8px; padding: 16px; margin-bottom: 16px; border: 1px solid #E7E5E4;">
          <div style="font-size: 13px; color: #6B6B68; margin-bottom: 8px;">What will happen if you sign:</div>
          ${simulationResult.effects.map((effect: string) => `
            <div style="color: #1C1C1A; font-size: 14px; line-height: 1.6; margin-bottom: 4px;">
              ↗ ${effect}
            </div>
          `).join('')}
        </div>
        
        <div style="margin-bottom: 20px;">
          <button id="guardian-toggle-raw" style="
            background: none;
            border: none;
            color: #2563EB;
            font-size: 13px;
            cursor: pointer;
            padding: 0;
            display: flex;
            align-items: center;
            gap: 4px;
          ">
            ▸ View raw transaction data
          </button>
          <div id="guardian-raw-data" style="
            display: none;
            background: #FAFAF9;
            border-radius: 8px;
            padding: 12px;
            margin-top: 8px;
            font-family: 'JetBrains Mono', ui-monospace, monospace;
            font-size: 11px;
            color: #6B6B68;
            word-break: break-all;
            border: 1px solid #E7E5E4;
          ">
            ${JSON.stringify(simulationResult.rawTx, null, 2)}
          </div>
        </div>
        
        <div style="display: flex; gap: 12px;">
          <button id="guardian-reject" style="
            flex: 1;
            background: ${riskColor};
            color: white;
            border: none;
            padding: 12px 16px;
            border-radius: 8px;
            font-weight: 600;
            font-size: 14px;
            cursor: pointer;
            transition: background-color 150ms ease;
          ">
            Reject Transaction
          </button>
          <button id="guardian-proceed" style="
            flex: 1;
            background: transparent;
            color: #6B6B68;
            border: 1px solid #E7E5E4;
            padding: 12px 16px;
            border-radius: 8px;
            font-weight: 500;
            font-size: 14px;
            cursor: pointer;
            transition: all 150ms ease;
          ">
            Proceed Anyway
          </button>
        </div>
      </div>
    `;

    document.body.appendChild(modalContainer);

    // Add event listeners
    const closeBtn = modalContainer.querySelector('#guardian-close') as HTMLElement;
    const rejectBtn = modalContainer.querySelector('#guardian-reject') as HTMLElement;
    const proceedBtn = modalContainer.querySelector('#guardian-proceed') as HTMLElement;
    const toggleRawBtn = modalContainer.querySelector('#guardian-toggle-raw') as HTMLElement;
    const rawDataDiv = modalContainer.querySelector('#guardian-raw-data') as HTMLElement;

    const cleanup = () => {
      modalContainer.remove();
    };

    closeBtn.onclick = () => {
      cleanup();
      resolve('reject');
    };

    rejectBtn.onclick = () => {
      cleanup();
      resolve('reject');
    };

    proceedBtn.onclick = () => {
      cleanup();
      resolve('approve');
    };

    toggleRawBtn.onclick = () => {
      const isHidden = rawDataDiv.style.display === 'none';
      rawDataDiv.style.display = isHidden ? 'block' : 'none';
      toggleRawBtn.innerHTML = isHidden ? '▾ Hide raw transaction data' : '▸ View raw transaction data';
    };

    // Hover effects
    rejectBtn.onmouseenter = () => {
      rejectBtn.style.backgroundColor = riskColor === '#DC2626' ? '#B91C1C' : 
                                       riskColor === '#D97706' ? '#B45309' : '#15803D';
    };
    rejectBtn.onmouseleave = () => {
      rejectBtn.style.backgroundColor = riskColor;
    };

    proceedBtn.onmouseenter = () => {
      proceedBtn.style.borderColor = '#2563EB';
      proceedBtn.style.color = '#2563EB';
    };
    proceedBtn.onmouseleave = () => {
      proceedBtn.style.borderColor = '#E7E5E4';
      proceedBtn.style.color = '#6B6B68';
    };
  });
}
