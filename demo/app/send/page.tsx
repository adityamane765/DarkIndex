'use client';

import { useState } from 'react';
import { useAccount } from '@starknet-react/core';
import { Account, uint256, validateAndParseAddress } from 'starknet';
import { generateStealthAddress, getMetaAddress, parseMetaAddress, announce } from 'starkstealth';
import { provider, REGISTRY_ADDRESS } from '../../lib/starknet';

const STRK_ADDRESS = '0x04718f5a0fc34cc1af16a1cdee98ffb20c31f5cd61d6ab07201858f4287c938d';

export default function SendPage() {
  const { address, account: walletAccount } = useAccount();

  const [recipient, setRecipient] = useState('');
  const [amount, setAmount] = useState('');
  const [stealthOut, setStealthOut] = useState<{ stealthAddress: string; ephemeralPubKey: string; viewTag: number } | null>(null);
  const [status, setStatus] = useState('');
  const [txHash, setTxHash] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSend() {
    if (!walletAccount || !recipient || !amount) return;
    setLoading(true);
    setStatus('');
    setTxHash('');
    setStealthOut(null);

    try {
      let meta;
      if (recipient.startsWith('st:sn:')) {
        meta = parseMetaAddress(recipient);
      } else {
        setStatus('Looking up meta-address on-chain...');
        meta = await getMetaAddress(recipient, REGISTRY_ADDRESS, provider);
        if (!meta) {
          setStatus('No meta-address registered for this address.');
          setLoading(false);
          return;
        }
      }

      setStatus('Deriving stealth address...');
      const out = generateStealthAddress(meta);
      setStealthOut(out);

      setStatus('Sending STRK to stealth address...');
      const amountWei = BigInt(Math.floor(parseFloat(amount) * 1e18));
      const amountU256 = uint256.bnToUint256(amountWei);

      const transferResult = await (walletAccount as unknown as Account).execute({
        contractAddress: STRK_ADDRESS,
        entrypoint: 'transfer',
        calldata: [
          validateAndParseAddress(out.stealthAddress),
          amountU256.low.toString(),
          amountU256.high.toString(),
        ],
      });
      await provider.waitForTransaction(transferResult.transaction_hash);

      setStatus('Publishing announcement...');
      const announceTx = await announce(
        out.stealthAddress,
        out.ephemeralPubKey,
        out.viewTag,
        REGISTRY_ADDRESS,
        walletAccount as unknown as Account,
      );

      setTxHash(announceTx);
      setStatus('Done! Funds sent privately.');
    } catch (e: unknown) {
      setStatus(`Error: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <h2 style={heading}>Send Privately</h2>
      <p style={sub}>Send STRK to any Starknet address. The recipient&apos;s real wallet never appears on-chain.</p>

      {!address && (
        <p style={{ color: '#f87171', fontSize: '14px', marginBottom: '16px' }}>Connect your wallet using the button in the top right.</p>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <div>
          <label style={labelStyle}>Recipient (st:sn:0x... meta-address from Register page)</label>
          <input style={input} placeholder="st:sn:0x..." value={recipient} onChange={(e) => setRecipient(e.target.value)} />
        </div>

        <div>
          <label style={labelStyle}>Amount (STRK)</label>
          <input style={input} placeholder="0.01" type="number" value={amount} onChange={(e) => setAmount(e.target.value)} />
        </div>

        <button style={{ ...btn, opacity: loading || !address ? 0.6 : 1 }} onClick={handleSend} disabled={loading || !address}>
          {loading ? 'Sending...' : !address ? 'Connect wallet to send' : 'Send Privately'}
        </button>

        {stealthOut && (
          <div style={card}>
            <Label>One-Time Stealth Address (funds sent here)</Label>
            <Code>{stealthOut.stealthAddress}</Code>
            <Label>Ephemeral Public Key (published on-chain)</Label>
            <Code>{stealthOut.ephemeralPubKey}</Code>
            <Label>View Tag</Label>
            <Code>0x{stealthOut.viewTag.toString(16).padStart(2, '0')}</Code>
          </div>
        )}

        {status && <p style={{ color: '#737373', fontSize: '14px' }}>{status}</p>}
        {txHash && (
          <a href={`https://sepolia.voyager.online/tx/${txHash}`} target="_blank" rel="noreferrer" style={{ color: '#a78bfa', fontSize: '14px' }}>
            View announcement on Voyager →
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
