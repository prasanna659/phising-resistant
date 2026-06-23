// Transaction simulation utilities
// This module handles integration with Tenderly Simulation API

export interface SimulationConfig {
  apiKey?: string;
  networkId?: string;
}

export interface TransactionSimulation {
  from: string;
  to: string;
  data: string;
  value: string;
  gas?: number;
  gasPrice?: string;
}

export interface SimulationResult {
  success: boolean;
  assetChanges: AssetChange[];
  balanceChanges: BalanceChange[];
  error?: string;
}

export interface AssetChange {
  token: string;
  tokenSymbol: string;
  amount: string;
  from: string;
  to: string;
  type: 'transfer' | 'approval' | 'mint' | 'burn';
}

export interface BalanceChange {
  address: string;
  token: string;
  tokenSymbol: string;
  balanceBefore: string;
  balanceAfter: string;
  difference: string;
}

// Simulate transaction using Tenderly API
export async function simulateTransaction(
  tx: TransactionSimulation,
  config: SimulationConfig = {}
): Promise<SimulationResult> {
  const { apiKey, networkId = '1' } = config;

  if (!apiKey) {
    // Return mock result if no API key provided
    return getMockSimulationResult(tx);
  }

  try {
    const response = await fetch('https://api.tenderly.co/api/v1/simulate', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Access-Key': apiKey,
      },
      body: JSON.stringify({
        network_id: networkId,
        from: tx.from,
        to: tx.to,
        input: tx.data,
        value: tx.value,
        gas: tx.gas || 1000000,
        gas_price: tx.gasPrice || '0',
        save: false,
      }),
    });

    if (!response.ok) {
      throw new Error(`Tenderly API error: ${response.statusText}`);
    }

    const data = await response.json();
    return parseTenderlyResponse(data);
  } catch (error) {
    console.error('Simulation error:', error);
    return {
      success: false,
      assetChanges: [],
      balanceChanges: [],
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

function parseTenderlyResponse(data: any): SimulationResult {
  // Parse Tenderly's simulation response
  // This is a simplified parser - adjust based on actual Tenderly response structure
  const assetChanges: AssetChange[] = [];
  const balanceChanges: BalanceChange[] = [];

  if (data.transaction && data.transaction.asset_changes) {
    for (const change of data.transaction.asset_changes) {
      assetChanges.push({
        token: change.contract_address || 'ETH',
        tokenSymbol: change.token_symbol || 'ETH',
        amount: change.amount || '0',
        from: change.from || '0x0',
        to: change.to || '0x0',
        type: change.type || 'transfer',
      });
    }
  }

  if (data.transaction && data.transaction.balance_changes) {
    for (const change of data.transaction.balance_changes) {
      balanceChanges.push({
        address: change.address || '0x0',
        token: change.token || 'ETH',
        tokenSymbol: change.token_symbol || 'ETH',
        balanceBefore: change.balance_before || '0',
        balanceAfter: change.balance_after || '0',
        difference: change.difference || '0',
      });
    }
  }

  return {
    success: data.transaction?.status === 'success',
    assetChanges,
    balanceChanges,
  };
}

function getMockSimulationResult(tx: TransactionSimulation): SimulationResult {
  // Return a mock result for development/testing without API key
  const assetChanges: AssetChange[] = [];
  const balanceChanges: BalanceChange[] = [];

  // Parse basic transaction data to generate mock changes
  if (tx.data && tx.data.length > 10) {
    const methodSig = tx.data.slice(0, 10);

    // Mock approve() call
    if (methodSig === '0x095ea7b3') {
      const spender = '0x' + tx.data.slice(34, 74);
      const amount = '0x' + tx.data.slice(74, 138);
      
      assetChanges.push({
        token: tx.to,
        tokenSymbol: 'TOKEN',
        amount,
        from: tx.from,
        to: spender,
        type: 'approval',
      });
    }
  }

  // Mock ETH transfer
  if (tx.value && tx.value !== '0x0') {
    balanceChanges.push({
      address: tx.from,
      token: 'ETH',
      tokenSymbol: 'ETH',
      balanceBefore: '1000000000000000000',
      balanceAfter: (BigInt('1000000000000000000') - BigInt(tx.value)).toString(),
      difference: `-${tx.value}`,
    });
    balanceChanges.push({
      address: tx.to,
      token: 'ETH',
      tokenSymbol: 'ETH',
      balanceBefore: '0',
      balanceAfter: tx.value,
      difference: tx.value,
    });
  }

  return {
    success: true,
    assetChanges,
    balanceChanges,
  };
}
