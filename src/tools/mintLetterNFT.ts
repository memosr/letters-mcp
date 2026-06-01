import { ethers } from 'ethers';
import {
  getProvider,
  getSigner,
  letterNFT,
  appendBuilderCode,
  LETTER_NFT_ADDRESS,
  MINT_FEE,
  CHAIN_ID,
} from '../contract.js';

export async function mintLetterNFT(
  content: string,
): Promise<{ txHash: string; tokenId: string | null; content: string }> {
  if (content.length > 200) {
    throw new Error(`Content is ${content.length} characters. Max allowed for NFTs is 200.`);
  }

  const provider = await getProvider();

  const network = await provider.getNetwork();
  if (Number(network.chainId) !== CHAIN_ID) {
    throw new Error(
      `Wrong network. Expected Base mainnet (chainId ${CHAIN_ID}), connected to chainId ${network.chainId}.`,
    );
  }

  const signer = getSigner(provider);

  const balance = await provider.getBalance(signer.address);
  if (balance < MINT_FEE) {
    throw new Error(
      `Insufficient ETH. Mint fee is 0.001 ETH but wallet ${signer.address} only has ` +
        `${ethers.formatEther(balance)} ETH. Please fund your wallet with some ETH on Base mainnet.`,
    );
  }

  const contract = letterNFT(provider);
  const data = contract.interface.encodeFunctionData('mint', [content]);
  const dataWithBuilder = appendBuilderCode(data);

  let tx: Awaited<ReturnType<typeof signer.sendTransaction>>;
  try {
    tx = await signer.sendTransaction({
      to: LETTER_NFT_ADDRESS,
      data: dataWithBuilder,
      value: MINT_FEE,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(`Mint transaction rejected: ${msg}`);
  }

  const receipt = await tx.wait();
  if (!receipt || receipt.status !== 1) {
    throw new Error(`Mint transaction reverted. Hash: ${tx.hash}`);
  }

  // Extract tokenId from the ERC-721 Transfer(from=0, to=minter, tokenId) event
  let tokenId: string | null = null;
  const transferSig = ethers.id('Transfer(address,address,uint256)');
  const zeroAddress = ethers.zeroPadValue(ethers.toBeHex(0n), 32);

  for (const log of receipt.logs) {
    if (
      log.address.toLowerCase() === LETTER_NFT_ADDRESS.toLowerCase() &&
      log.topics[0] === transferSig &&
      log.topics[1] === zeroAddress
    ) {
      tokenId = BigInt(log.topics[3]).toString();
      break;
    }
  }

  return { txHash: tx.hash, tokenId, content };
}
