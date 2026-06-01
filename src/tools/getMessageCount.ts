import { getProvider, lettersV2 } from '../contract.js';

export async function getMessageCount(): Promise<{ count: number }> {
  const provider = await getProvider();
  const contract = lettersV2(provider);

  let count: bigint;
  try {
    count = await contract.getMessageCount();
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(`Failed to fetch message count: ${msg}`);
  }

  return { count: Number(count) };
}
