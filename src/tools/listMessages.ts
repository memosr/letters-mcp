import { getProvider, lettersV2 } from '../contract.js';

interface Message {
  index: number;
  sender: string;
  content: string;
  timestamp: string;
  unlockTime: string | null;
  isLocked: boolean;
}

export async function listMessages(limit = 10): Promise<Message[]> {
  const provider = await getProvider();
  const contract = lettersV2(provider);

  let raw: unknown[];
  try {
    raw = await contract.getMessages();
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(`Failed to fetch messages: ${msg}`);
  }

  const nowSeconds = BigInt(Math.floor(Date.now() / 1000));
  const total = raw.length;
  const startIdx = Math.max(0, total - Math.abs(limit));
  const slice = raw.slice(startIdx);

  const messages: Message[] = slice.map((msg, i) => {
    // Struct: tuple(address sender, uint96 timestamp, uint256 unlockTime, string text)
    const m = msg as { sender?: string; timestamp?: bigint; unlockTime?: bigint; text?: string } & unknown[];
    const sender: string = m.sender ?? (m as unknown[])[0] as string;
    const timestamp: bigint = m.timestamp ?? (m as unknown[])[1] as bigint;
    const unlockTime: bigint = m.unlockTime ?? (m as unknown[])[2] as bigint;
    const text: string = m.text ?? (m as unknown[])[3] as string;

    const isLocked = unlockTime > 0n && nowSeconds < unlockTime;
    const unlockDate = unlockTime > 0n ? new Date(Number(unlockTime) * 1000).toISOString() : null;

    return {
      index: startIdx + i,
      sender,
      content: isLocked ? `🔒 Locked until ${unlockDate}` : text,
      timestamp: new Date(Number(timestamp) * 1000).toISOString(),
      unlockTime: unlockDate,
      isLocked,
    };
  });

  return messages;
}
