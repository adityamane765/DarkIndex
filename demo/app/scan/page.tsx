'use client';

import { useState } from 'react';
import { generateMetaAddress, scanAnnouncements } from 'starkstealth';
import type { ReceivedStealth } from 'starkstealth';
import { provider, REGISTRY_ADDRESS } from '../../lib/starknet';

export default function ScanPage() {
  const [viewPrivKey, setViewPrivKey] = useState('');
  const [spendPrivKey, setSpendPrivKey] = useState('');
  const [fromBlock, setFromBlock] = useState('0');
  const [results, setResults] = useState<ReceivedStealth[]>([]);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState('');
  const [scanned, setScanned] = useState(false);

  async function handleScan() {
    if (!viewPrivKey || !spendPrivKey) return;
    setLoading(true);
    setStatus('Scanning announcements...');
    setResults([]);
    setScanned(false);

    try {
      const meta = generateMetaAddress(spendPrivKey, viewPrivKey);
      const received = await scanAnnouncements(
        viewPrivKey,
        spendPrivKey,
        meta.spendPubKey,
        REGISTRY_ADDRESS,
        provider,
        parseInt(fromBlock) || 0,
      );
      setResults(received);
      setScanned(true);
      setStatus(received.length > 0
        ? `Found ${received.length} stealth address${received.length > 1 ? 'es' : ''} with funds.`
        : 'No funds found for these keys.');
    } catch (e: unknown) {
      setStatus(`Error: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <h2 style={heading}>Scan for Funds</h2>
      <p style={sub}>
        Enter your viewing and spending keys to scan all on-chain announcements and discover funds sent to your stealth addresses.
      </p>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <div>
          <label style={labelStyle}>View Private Key</label>
          <input style={input} type="password" placeholder="0x..." value={viewPrivKey} onChange={(e) => setViewPrivKey(e.target.value)} />
        </div>

        <div>
          <label style={labelStyle}>Spend Private Key</label>
          <input style={input} type="password" placeholder="0x..." value={spendPrivKey} onChange={(e) => setSpendPrivKey(e.target.value)} />
        </div>

        <div>
          <label style={labelStyle}>Scan From Block (optional, 0 = all)</label>
          <input style={input} type="number" placeholder="0" value={fromBlock} onChange={(e) => setFromBlock(e.target.value)} />
        </div>

        <button style={{ ...btn, opacity: loading ? 0.6 : 1 }} onClick={handleScan} disabled={loading || !viewPrivKey || !spendPrivKey}>
          {loading ? 'Scanning...' : 'Scan Announcements'}
        </button>

        {status && <p style={{ color: '#737373', fontSize: '14px' }}>{status}</p>}

        {scanned && results.length === 0 && (
          <div style={{ ...card, color: '#525252', fontSize: '14px' }}>No stealth funds found for these keys.</div>
        )}

        {results.map((r, i) => (
          <div key={i} style={card}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
              <span style={{ color: '#a78bfa', fontWeight: '600' }}>Stealth Address #{i + 1}</span>
              <a
                href={`https://sepolia.voyager.online/tx/${r.announcement.txHash}`}
                target="_blank"
                rel="noreferrer"
                style={{ color: '#525252', fontSize: '12px' }}
              >
                Block {r.announcement.blockNumber} →
              </a>
            </div>
            <Label>Stealth Address</Label>
            <Code>{r.stealthAddress}</Code>
            <Label>Recovered Spend Key (use in /spend)</Label>
            <Code style={{ color: '#fbbf24' }}>{r.stealthPrivKey}</Code>
            <Label>Ephemeral Pub Key</Label>
            <Code>{r.announcement.ephemeralPubKey}</Code>
          </div>
        ))}
      </div>
    </div>
  );
}

const heading: React.CSSProperties = { fontSize: '24px', marginBottom: '8px' };
const sub: React.CSSProperties = { color: '#737373', fontSize: '14px', marginBottom: '24px' };
const btn: React.CSSProperties = { background: '#a78bfa', color: '#0a0a0a', border: 'none', padding: '10px 20px', borderRadius: '6px', cursor: 'pointer', fontFamily: 'monospace', fontSize: '14px', fontWeight: '600' };
const card: React.CSSProperties = { background: '#111', border: '1px solid #1e1e1e', borderRadius: '8px', padding: '16px', display: 'flex', flexDirection: 'column', gap: '8px' };
const input: React.CSSProperties = { width: '100%', background: '#111', border: '1px solid #222', borderRadius: '6px', padding: '10px 12px', color: '#e5e5e5', fontFamily: 'monospace', fontSize: '13px', boxSizing: 'border-box', marginTop: '6px' };
const labelStyle: React.CSSProperties = { fontSize: '12px', color: '#525252', textTransform: 'uppercase', letterSpacing: '0.05em' };
function Label({ children }: { children: React.ReactNode }) {
  return <span style={{ fontSize: '11px', color: '#525252', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{children}</span>;
}
function Code({ children, style }: { children: React.ReactNode; style?: React.CSSProperties }) {
  const [copied, setCopied] = useState(false);
  const text = typeof children === 'string' ? children : String(children);
  function copy() {
    navigator.clipboard.writeText(text).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); });
  }
  return (
    <div style={{ position: 'relative' }}>
      <code style={{ fontSize: '12px', color: '#e5e5e5', background: '#0a0a0a', padding: '8px 36px 8px 8px', borderRadius: '4px', display: 'block', wordBreak: 'break-all', ...style }}>{children}</code>
      <button onClick={copy} style={{ position: 'absolute', top: '6px', right: '6px', background: 'none', border: '1px solid #333', borderRadius: '4px', color: copied ? '#4ade80' : '#525252', fontSize: '10px', padding: '2px 6px', cursor: 'pointer', fontFamily: 'monospace' }}>
        {copied ? '✓' : 'copy'}
      </button>
    </div>
  );
}
