import Link from 'next/link';

export default function Home() {
  return (
    <div>
      <h1 style={{ fontSize: '32px', marginBottom: '8px', color: '#a78bfa' }}>StarkStealth</h1>
      <p style={{ color: '#737373', marginBottom: '40px', fontSize: '16px' }}>
        Stealth addresses for Starknet — receive assets without exposing your wallet address.
      </p>

      <div style={{ display: 'grid', gap: '16px' }}>
        <Card
          href="/register"
          title="Register"
          description="Generate your stealth meta-address and publish your spending + viewing keys on-chain."
          step="01"
        />
        <Card
          href="/send"
          title="Send Privately"
          description="Send ETH or STRK to any wallet address. The recipient's real address never appears on-chain."
          step="02"
        />
        <Card
          href="/scan"
          title="Scan for Funds"
          description="Enter your viewing key to scan all announcements and discover funds sent to your stealth addresses."
          step="03"
        />
        <Card
          href="/spend"
          title="Spend"
          description="Deploy your stealth account and send funds from it to any destination."
          step="04"
        />
      </div>

      <div style={{ marginTop: '48px', padding: '16px', border: '1px solid #1e1e1e', borderRadius: '8px', fontSize: '13px', color: '#525252' }}>
        <strong style={{ color: '#737373' }}>How it works:</strong> The sender generates a one-time stealth address for the receiver using ECDH on Starknet&apos;s stark_curve. Only the receiver (with their viewing key) can discover funds sent to their stealth addresses. Based on{' '}
        <a href="https://eips.ethereum.org/EIPS/eip-5564" style={{ color: '#a78bfa' }}>ERC-5564</a>
        {' '}— adapted natively for Starknet with Poseidon hashing and Cairo account abstraction.
      </div>
    </div>
  );
}

function Card({ href, title, description, step }: { href: string; title: string; description: string; step: string }) {
  return (
    <Link href={href} style={{ textDecoration: 'none' }}>
      <div style={{
        border: '1px solid #1e1e1e',
        borderRadius: '8px',
        padding: '20px 24px',
        display: 'flex',
        gap: '20px',
        alignItems: 'flex-start',
        cursor: 'pointer',
        transition: 'border-color 0.15s',
      }}>
        <span style={{ color: '#404040', fontSize: '13px', paddingTop: '2px', minWidth: '24px' }}>{step}</span>
        <div>
          <div style={{ color: '#e5e5e5', fontWeight: '600', marginBottom: '4px' }}>{title}</div>
          <div style={{ color: '#737373', fontSize: '14px' }}>{description}</div>
        </div>
      </div>
    </Link>
  );
}
