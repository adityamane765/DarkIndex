'use client';

import { useState, useEffect } from 'react';
import { useAccount } from '@starknet-react/core';
import { Account } from 'starknet';
import { generateMetaAddress, registerMetaAddress, updateMetaAddress, getMetaAddress } from 'starkstealth';
import { stark } from 'starknet';
import { provider, REGISTRY_ADDRESS } from '../../lib/starknet';

export default function RegisterPage() {
  const { address, account: walletAccount } = useAccount();

  const [spendPrivKey, setSpendPrivKey] = useState('');
  const [viewPrivKey, setViewPrivKey] = useState('');
  const [metaAddress, setMetaAddress] = useState('');
  const [txHash, setTxHash] = useState('');
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(false);
  const [registered, setRegistered] = useState(false);
  const [existingMeta, setExistingMeta] = useState<string | null>(null);

  useEffect(() => {
    if (!address) return;
    setRegistered(false);
    setExistingMeta(null);
    getMetaAddress(address, REGISTRY_ADDRESS, provider).then((meta) => {
      if (meta) {
        setExistingMeta(meta.formatted);
      }
    }).catch(() => {});
  }, [address]);

  function generateKeys() {
    const sp = stark.randomAddress();
    const vp = stark.randomAddress();
    setSpendPrivKey(sp);
    setViewPrivKey(vp);
    const meta = generateMetaAddress(sp, vp);
    setMetaAddress(meta.formatted);
    setStatus('Keys generated. Save your private keys securely before registering.');
  }

  async function handleRegister() {
    if (!walletAccount || !spendPrivKey || !viewPrivKey) return;
    setLoading(true);
    setStatus('Sending transaction...');
    try {
      const meta = generateMetaAddress(spendPrivKey, viewPrivKey);
      const fn = existingMeta ? updateMetaAddress : registerMetaAddress;
      const txHash = await fn(
        meta.spendPubKey,
        meta.viewPubKey,
        REGISTRY_ADDRESS,
        walletAccount as unknown as Account,
      );
      setTxHash(txHash);
      setRegistered(true);
      setExistingMeta(meta.formatted);
      setStatus(existingMeta ? 'Meta-address updated.' : 'Registered successfully.');
    } catch (e: unknown) {
      setStatus(`Error: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <h2 style={heading}>Register Meta-Address</h2>
      <p style={sub}>Generate your stealth keypair and publish your spending + viewing public keys on-chain.</p>

      {!address && (
        <p style={{ color: '#f87171', fontSize: '14px', marginBottom: '16px' }}>Connect your wallet using the button in the top right.</p>
      )}

      {existingMeta && (
        <div style={{ ...card, marginBottom: '16px', borderColor: '#166534' }}>
          <Label>Already Registered — Your Stealth Meta-Address</Label>
          <Code style={{ color: '#a78bfa', wordBreak: 'break-all' }}>{existingMeta}</Code>
          <p style={{ color: '#4ade80', fontSize: '13px', margin: 0 }}>This wallet already has a meta-address on-chain. To update it, generate a new keypair and register again.</p>
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <button style={btn} onClick={generateKeys}>
          Generate New Keypair
        </button>

        {spendPrivKey && (
          <div style={card}>
            <Label>Spend Private Key (keep secret)</Label>
            <Code>{spendPrivKey}</Code>
            <Label>View Private Key (keep secret)</Label>
            <Code>{viewPrivKey}</Code>
            <Label>Your Stealth Meta-Address (share this)</Label>
            <Code style={{ color: '#a78bfa', wordBreak: 'break-all' }}>{metaAddress}</Code>
          </div>
        )}

        {spendPrivKey && (
          <button
            style={{ ...btn, opacity: loading || !address || registered ? 0.6 : 1, background: registered ? '#1a1a1a' : btn.background, color: registered ? '#4ade80' : btn.color, border: registered ? '1px solid #166534' : 'none' }}
            onClick={handleRegister}
            disabled={loading || !address || registered}
          >
            {loading
              ? (existingMeta ? 'Updating...' : 'Registering...')
              : registered
                ? (existingMeta ? 'Updated' : 'Registered')
                : !address
                  ? 'Connect wallet to register'
                  : existingMeta
                    ? 'Update On-Chain'
                    : 'Register On-Chain'}
          </button>
        )}

        {status && <p style={{ color: '#737373', fontSize: '14px' }}>{status}</p>}
        {txHash && (
          <a href={`https://sepolia.voyager.online/tx/${txHash}`} target="_blank" rel="noreferrer" style={{ color: '#a78bfa', fontSize: '14px' }}>
            View on Voyager →
          </a>
        )}
      </div>
    </div>
  );
}

const heading: React.CSSProperties = { fontSize: '24px', marginBottom: '8px' };
const sub: React.CSSProperties = { color: '#737373', fontSize: '14px', marginBottom: '24px' };
const btn: React.CSSProperties = { background: '#a78bfa', color: '#0a0a0a', border: 'none', padding: '10px 20px', borderRadius: '6px', cursor: 'pointer', fontFamily: 'monospace', fontSize: '14px', fontWeight: '600' };
const card: React.CSSProperties = { background: '#111', border: '1px solid #1e1e1e', borderRadius: '8px', padding: '16px', display: 'flex', flexDirection: 'column', gap: '8px' };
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
      <code style={{ fontSize: '12px', color: '#e5e5e5', background: '#0a0a0a', padding: '8px 36px 8px 8px', borderRadius: '4px', display: 'block', ...style }}>{children}</code>
      <button onClick={copy} style={{ position: 'absolute', top: '6px', right: '6px', background: 'none', border: '1px solid #333', borderRadius: '4px', color: copied ? '#4ade80' : '#525252', fontSize: '10px', padding: '2px 6px', cursor: 'pointer', fontFamily: 'monospace' }}>
        {copied ? '✓' : 'copy'}
      </button>
    </div>
  );
}
