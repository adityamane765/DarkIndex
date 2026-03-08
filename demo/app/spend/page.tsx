'use client';

import { useState } from 'react';
import { Account, uint256, validateAndParseAddress } from 'starknet';
import { deployStealthAccount, isStealthAccountDeployed, stealthPubKeyFromPriv, computeStealthAddress } from 'starkstealth';
import { provider } from '../../lib/starknet';

const STRK_ADDRESS = '0x04718f5a0fc34cc1af16a1cdee98ffb20c31f5cd61d6ab07201858f4287c938d';

export default function SpendPage() {
  const [stealthPrivKey, setStealthPrivKey] = useState('');
  const [stealthAddress, setStealthAddress] = useState('');
  const [destination, setDestination] = useState('');
  const [amount, setAmount] = useState('');
  const [balance, setBalance] = useState<string | null>(null);
  const [deployed, setDeployed] = useState<boolean | null>(null);
  const [status, setStatus] = useState('');
  const [txHash, setTxHash] = useState('');
  const [loading, setLoading] = useState(false);

  async function checkStatus() {
    if (!stealthAddress) return;
    setLoading(true);
    try {
      const isDeployed = await isStealthAccountDeployed(stealthAddress, provider);
      setDeployed(isDeployed);

      const balResult = await provider.callContract(
        { contractAddress: STRK_ADDRESS, entrypoint: 'balanceOf', calldata: [validateAndParseAddress(stealthAddress)] },
        'latest',
      );
      const bal = uint256.uint256ToBN({ low: BigInt(balResult[0]), high: BigInt(balResult[1]) });
      const balStrk = (bal * 10000n / BigInt(1e18));
      setBalance(`${Number(balStrk) / 10000} STRK`);
      setStatus('');
    } catch (e: unknown) {
      setStatus(`Error: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setLoading(false);
    }
  }

  async function handleDeploy() {
    if (!stealthPrivKey) return;
    setLoading(true);
    setStatus('Deploying stealth account...');
    try {
      const stealthPubKey = stealthPubKeyFromPriv(stealthPrivKey);
      // Debug: check y-parity of the signing key
      const { ec: _ec } = await import('starknet');
      const fullPub = _ec.starkCurve.getPublicKey(stealthPrivKey, true);
      console.log('[deploy] stealthPrivKey:', stealthPrivKey);
      console.log('[deploy] stealthPubKey (x-coord):', stealthPubKey);
      console.log('[deploy] y-parity byte:', fullPub[0], '(2=even ✓, 3=odd → sig will fail)');
      console.log('[deploy] computeStealthAddress:', computeStealthAddress(stealthPubKey));
      const { address, txHash } = await deployStealthAccount(stealthPrivKey, stealthPubKey, provider);
      console.log('[deploy] deployed address:', address);
      setStealthAddress(address);
      setTxHash(txHash);
      setDeployed(true);
      setStatus('Stealth account deployed.');
    } catch (e: unknown) {
      setStatus(`Error: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setLoading(false);
    }
  }

  async function handleSpend() {
    if (!stealthPrivKey || !stealthAddress || !destination || !amount) return;
    setLoading(true);
    setStatus('Sending transaction from stealth account...');
    setTxHash('');
    try {
      const stealthAccount = new Account(provider, stealthAddress, stealthPrivKey);
      const amountWei = BigInt(Math.floor(parseFloat(amount) * 1e18));
      const amountU256 = uint256.bnToUint256(amountWei);

      const { transaction_hash } = await stealthAccount.execute([{
        contractAddress: STRK_ADDRESS,
        entrypoint: 'transfer',
        calldata: [destination, amountU256.low.toString(), amountU256.high.toString()],
      }]);

      await provider.waitForTransaction(transaction_hash);
      setTxHash(transaction_hash);
      setStatus('Sent successfully.');
    } catch (e: unknown) {
      setStatus(`Error: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <h2 style={heading}>Spend from Stealth Address</h2>
      <p style={sub}>
        Enter your recovered stealth private key (from the Scan page) to deploy the account and send funds from it.
      </p>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <div>
          <label style={labelStyle}>Stealth Private Key (from Scan)</label>
          <input style={input} type="password" placeholder="0x..." value={stealthPrivKey} onChange={(e) => setStealthPrivKey(e.target.value)} />
        </div>

        <div>
          <label style={labelStyle}>Stealth Address (auto-filled after deploy, or paste)</label>
          <input style={input} placeholder="0x..." value={stealthAddress} onChange={(e) => setStealthAddress(e.target.value)} />
        </div>

        <div style={{ display: 'flex', gap: '12px' }}>
          <button style={{ ...btn, flex: 1, opacity: loading ? 0.6 : 1 }} onClick={checkStatus} disabled={loading || !stealthAddress}>
            Check Status
          </button>
          <button style={{ ...btn, flex: 1, opacity: loading || deployed === true ? 0.6 : 1 }} onClick={handleDeploy} disabled={loading || deployed === true || !stealthPrivKey}>
            {deployed ? 'Already Deployed' : 'Deploy Account'}
          </button>
        </div>

        {balance !== null && (
          <div style={card}>
            <Label>Balance</Label>
            <Code style={{ color: '#4ade80' }}>{balance}</Code>
            <Label>Deployed</Label>
            <Code style={{ color: deployed ? '#4ade80' : '#f87171' }}>{deployed ? 'Yes' : 'No'}</Code>
          </div>
        )}

        {deployed && (
          <>
            <div>
              <label style={labelStyle}>Destination Address</label>
              <input style={input} placeholder="0x..." value={destination} onChange={(e) => setDestination(e.target.value)} />
            </div>
            <div>
              <label style={labelStyle}>Amount (STRK)</label>
              <input style={input} type="number" placeholder="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} />
            </div>
            <button style={{ ...btn, opacity: loading ? 0.6 : 1 }} onClick={handleSpend} disabled={loading || !destination || !amount}>
              {loading ? 'Sending...' : 'Send STRK'}
            </button>
          </>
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
