import {
  getProvider,
  getSigner,
  lettersV2,
  appendBuilderCode,
  LETTERS_V2_ADDRESS,
  CHAIN_ID,
} from '../contract.js';

export async function postMessage(
  content: string,
  unlockYears?: number,
  anonymous = false,
): Promise<{ txHash: string; messageId: string | null; unlockTime: string | null; anonymous: boolean }> {
  if (content.length > 500) {
    throw new Error(`Content is ${content.length} characters. Max allowed is 500.`);
  }

  const provider = await getProvider();

  const network = await provider.getNetwork();
  if (Number(network.chainId) !== CHAIN_ID) {
    throw new Error(
      `Wrong network. Expected Base mainnet (chainId ${CHAIN_ID}), connected to chainId ${network.chainId}.`,
    );
  }

  const signer = getSigner(provider);

  const nowSeconds = BigInt(Math.floor(Date.now() / 1000));
  const unlockTime =
    unlockYears && unlockYears > 0
      ? nowSeconds + BigInt(Math.floor(unlockYears * 365 * 24 * 3600))
      : 0n;

  const contract = lettersV2(provider);
  const data = contract.interface.encodeFunctionData('postMessage', [content, unlockTime, anonymous]);
  const dataWithBuilder = appendBuilderCode(data);

  let tx: Awaited<ReturnType<typeof signer.sendTransaction>>;
  try {
    tx = await signer.sendTransaction({
      to: LETTERS_V2_ADDRESS,
      data: dataWithBuilder,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(`Transaction rejected: ${msg}`);
  }

  const receipt = await tx.wait();
  if (!receipt || receipt.status !== 1) {
    throw new Error(`Transaction reverted. Hash: ${tx.hash}`);
  }

  // Try to extract messageId from receipt logs
  let messageId: string | null = null;
  try {
    const iface = contract.interface;
    for (const log of receipt.logs) {
      try {
        const parsed = iface.parseLog({ topics: Array.from(log.topics), data: log.data });
        if (parsed?.name === 'MessagePosted') {
          messageId = parsed.args[0].toString();
          break;
        }
      } catch {
        // skip unparseable logs
      }
    }
  } catch {
    // non-fatal
  }

  return {
    txHash: tx.hash,
    messageId,
    unlockTime: unlockTime > 0n ? new Date(Number(unlockTime) * 1000).toISOString() : null,
    anonymous,
  };
}
