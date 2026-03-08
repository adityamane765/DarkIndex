'use client';

import { ReactNode, useState } from 'react';
import Link from 'next/link';
import { sepolia } from '@starknet-react/chains';
import { StarknetConfig, jsonRpcProvider, argent, braavos, useInjectedConnectors, useAccount, useConnect, useDisconnect } from '@starknet-react/core';

const RPC_URL = 'https://starknet-sepolia.g.alchemy.com/starknet/version/rpc/v0_10/cf52O0RwFy1mEB0uoYsel';

function Navbar() {
  const { address } = useAccount();
  const { connect, connectors } = useConnect();
  const { disconnect } = useDisconnect();
  const [open, setOpen] = useState(false);

  return (
    <nav style={{ borderBottom: '1px solid #222', padding: '16px 32px', display: 'flex', gap: '24px', alignItems: 'center' }}>
      <Link href="/" style={{ fontWeight: 'bold', fontSize: '18px', color: '#a78bfa', textDecoration: 'none' }}>StarkStealth</Link>
      <Link href="/register" style={navLink}>Register</Link>
      <Link href="/send" style={navLink}>Send</Link>
      <Link href="/scan" style={navLink}>Scan</Link>
      <Link href="/spend" style={navLink}>Spend</Link>

      <div style={{ marginLeft: 'auto', position: 'relative' }}>
        {!address ? (
          <>
            <button style={connectBtn} onClick={() => setOpen((o) => !o)}>
              Connect Wallet
            </button>
            {open && (
              <div style={dropdown}>
                {connectors.map((c) => (
                  <button
                    key={c.id}
                    style={dropdownItem}
                    onClick={() => { connect({ connector: c }); setOpen(false); }}
                  >
                    {c.name}
                  </button>
                ))}
              </div>
            )}
          </>
        ) : (
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <span style={pill}>{address.slice(0, 8)}...{address.slice(-6)}</span>
            <button style={disconnectBtn} onClick={() => disconnect()}>Disconnect</button>
          </div>
        )}
      </div>
    </nav>
  );
}

function StarknetWrapper({ children }: { children: ReactNode }) {
  const { connectors } = useInjectedConnectors({
    recommended: [argent(), braavos()],
    includeRecommended: 'always',
    order: 'alphabetical',
  });
  return (
    <StarknetConfig
      chains={[sepolia]}
      provider={jsonRpcProvider({ rpc: () => ({ nodeUrl: RPC_URL }) })}
      connectors={connectors}
      autoConnect
    >
      <Navbar />
      <main style={{ maxWidth: '720px', margin: '48px auto', padding: '0 24px' }}>
        {children}
      </main>
    </StarknetConfig>
  );
}

export default function Providers({ children }: { children: ReactNode }) {
  return <StarknetWrapper>{children}</StarknetWrapper>;
}

const navLink: React.CSSProperties = { color: '#a3a3a3', textDecoration: 'none', fontSize: '14px' };

const connectBtn: React.CSSProperties = {
  background: '#a78bfa', color: '#0a0a0a', border: 'none',
  padding: '8px 16px', borderRadius: '6px', cursor: 'pointer',
  fontFamily: 'monospace', fontSize: '13px', fontWeight: '600',
};

const disconnectBtn: React.CSSProperties = {
  background: 'transparent', color: '#a3a3a3', border: '1px solid #333',
  padding: '6px 12px', borderRadius: '6px', cursor: 'pointer',
  fontFamily: 'monospace', fontSize: '12px',
};

const pill: React.CSSProperties = {
  padding: '4px 12px', background: '#1a1a1a', borderRadius: '20px',
  fontSize: '12px', color: '#a3a3a3',
};

const dropdown: React.CSSProperties = {
  position: 'absolute', right: 0, top: 'calc(100% + 8px)',
  background: '#111', border: '1px solid #222', borderRadius: '8px',
  display: 'flex', flexDirection: 'column', minWidth: '160px',
  zIndex: 100, overflow: 'hidden',
};

const dropdownItem: React.CSSProperties = {
  background: 'transparent', color: '#e5e5e5', border: 'none',
  padding: '12px 16px', cursor: 'pointer', fontFamily: 'monospace',
  fontSize: '13px', textAlign: 'left',
};
