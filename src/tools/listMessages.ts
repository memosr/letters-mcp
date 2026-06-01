import { getProvider, lettersV2 } from '../contract.js';

interface Message {
  id: string;
  content: string;
  author: string;
  timestamp: string;
  unlockTime: string | null;
  isLocked: boolean;
  isAnonymous: boolean;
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

  // Take the most recent `limit` messages
  const slice = (raw as unknown[]).slice(-Math.abs(limit));

  const messages: Message[] = slice.map((msg) => {
    // ethers returns tuple results as array-like objects; support both named and positional access
    const m = msg as { id?: bigint; content?: string; author?: string; timestamp?: bigint; unlockTime?: bigint; isAnonymous?: boolean } & unknown[];
    const id: bigint = m.id ?? (m as unknown[])[0] as bigint;
    const content: string = m.content ?? (m as unknown[])[1] as string;
    const author: string = m.author ?? (m as unknown[])[2] as string;
    const timestamp: bigint = m.timestamp ?? (m as unknown[])[3] as bigint;
    const unlockTime: bigint = m.unlockTime ?? (m as unknown[])[4] as bigint;
    const isAnonymous: boolean = m.isAnonymous ?? (m as unknown[])[5] as boolean;

    const isLocked = unlockTime > 0n && nowSeconds < unlockTime;
    const unlockDate = unlockTime > 0n ? new Date(Number(unlockTime) * 1000).toISOString() : null;

    return {
      id: id.toString(),
      content: isLocked ? `🔒 Locked until ${unlockDate}` : content,
      author: isAnonymous ? 'anonymous' : author,
      timestamp: new Date(Number(timestamp) * 1000).toISOString(),
      unlockTime: unlockDate,
      isLocked,
      isAnonymous,
    };
  });

  return messages;
}
