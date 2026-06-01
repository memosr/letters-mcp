import { ethers } from 'ethers';
import {
  getProvider,
  getSigner,
  letterNFT,
  LETTER_NFT_ADDRESS,
  parseTokenUri,
} from '../contract.js';

interface OwnedNFT {
  tokenId: string;
  content: string;
}

export async function getMyNFTs(): Promise<OwnedNFT[]> {
  const provider = await getProvider();
  const signer = getSigner(provider);
  const address = signer.address;
  const contract = letterNFT(provider);

  const balance = Number(await contract.balanceOf(address));
  if (balance === 0) return [];

  // Primary: ERC721Enumerable tokenOfOwnerByIndex
  try {
    const nfts: OwnedNFT[] = [];
    for (let i = 0; i < balance; i++) {
      const tokenId: bigint = await contract.tokenOfOwnerByIndex(address, i);
      const uri: string = await contract.tokenURI(tokenId);
      nfts.push({ tokenId: tokenId.toString(), content: parseTokenUri(uri) });
    }
    return nfts;
  } catch {
    // Contract may not implement ERC721Enumerable — fall back to event scanning
  }

  // Fallback: scan Transfer events to find tokens ever sent to this address
  const transferSig = ethers.id('Transfer(address,address,uint256)');
  const paddedAddress = ethers.zeroPadValue(address.toLowerCase(), 32);

  let logs: ethers.Log[];
  try {
    logs = await provider.getLogs({
      address: LETTER_NFT_ADDRESS,
      topics: [transferSig, null, paddedAddress],
      fromBlock: 0,
      toBlock: 'latest',
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(`Failed to fetch NFT transfer history: ${msg}`);
  }

  // Deduplicate tokenIds and verify current ownership
  const seen = new Set<string>();
  const nfts: OwnedNFT[] = [];

  for (const log of logs) {
    const tokenId = BigInt(log.topics[3]);
    const tokenIdStr = tokenId.toString();
    if (seen.has(tokenIdStr)) continue;
    seen.add(tokenIdStr);

    try {
      const owner: string = await contract.ownerOf(tokenId);
      if (owner.toLowerCase() !== address.toLowerCase()) continue;

      const uri: string = await contract.tokenURI(tokenId);
      nfts.push({ tokenId: tokenIdStr, content: parseTokenUri(uri) });
    } catch {
      // token may have been burned or ownerOf may not exist — skip
    }
  }

  return nfts;
}
