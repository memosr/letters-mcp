import { ethers } from 'ethers';

export const LETTERS_V2_ADDRESS = '0x8FeF460431Ae853fA74fA53f9B005de5cb9Df0EF';
export const LETTER_NFT_ADDRESS = '0x3C01937B5d7a800C960170F9AF47aBB4237CB6C6';
export const CHAIN_ID = 8453;
export const MINT_FEE = ethers.parseEther('0.001');

// Appended to all write TX calldata for builder attribution
export const BUILDER_CODE = '62635f61356d6c3468376d0b0080218021802180218021802180218021';

const RPC_URLS = [
  'https://base.llamarpc.com',
  'https://base-rpc.publicnode.com',
  'https://mainnet.base.org',
];

export const LETTERS_V2_ABI = [
  'function postMessage(string content, uint256 unlockTime, bool anonymous) external',
  'function getMessages() external view returns (tuple(uint256 id, string content, address author, uint256 timestamp, uint256 unlockTime, bool isAnonymous)[])',
  'function getMessage(uint256 id) external view returns (tuple(uint256 id, string content, address author, uint256 timestamp, uint256 unlockTime, bool isAnonymous))',
  'event MessagePosted(uint256 indexed id, address indexed author, uint256 unlockTime)',
];

export const LETTER_NFT_ABI = [
  'function mint(string content) external payable',
  'function tokenURI(uint256 tokenId) external view returns (string)',
  'function balanceOf(address owner) external view returns (uint256)',
  'function tokenOfOwnerByIndex(address owner, uint256 index) external view returns (uint256)',
  'function ownerOf(uint256 tokenId) external view returns (address)',
  'event Transfer(address indexed from, address indexed to, uint256 indexed tokenId)',
];

export async function getProvider(): Promise<ethers.JsonRpcProvider> {
  const errors: string[] = [];
  for (const url of RPC_URLS) {
    try {
      const provider = new ethers.JsonRpcProvider(url);
      const blockNum = await provider.getBlockNumber();
      if (blockNum > 0) return provider;
    } catch (err) {
      errors.push(`${url}: ${err instanceof Error ? err.message : String(err)}`);
    }
  }
  throw new Error(`All Base mainnet RPC endpoints failed:\n${errors.join('\n')}`);
}

export function getSigner(provider: ethers.JsonRpcProvider): ethers.Wallet {
  const privateKey = process.env.PRIVATE_KEY;
  if (!privateKey) {
    throw new Error(
      'PRIVATE_KEY environment variable is not set. ' +
        'Add it to your Claude Desktop MCP config under "env": { "PRIVATE_KEY": "0x..." }',
    );
  }
  try {
    return new ethers.Wallet(privateKey, provider);
  } catch {
    throw new Error('PRIVATE_KEY is invalid. Must be a 32-byte hex string (with or without 0x prefix).');
  }
}

export function lettersV2(
  signerOrProvider: ethers.JsonRpcProvider | ethers.Wallet,
): ethers.Contract {
  return new ethers.Contract(LETTERS_V2_ADDRESS, LETTERS_V2_ABI, signerOrProvider);
}

export function letterNFT(
  signerOrProvider: ethers.JsonRpcProvider | ethers.Wallet,
): ethers.Contract {
  return new ethers.Contract(LETTER_NFT_ADDRESS, LETTER_NFT_ABI, signerOrProvider);
}

export function appendBuilderCode(data: string): string {
  return data + BUILDER_CODE;
}

export function parseTokenUri(uri: string): string {
  try {
    if (uri.startsWith('data:')) {
      const [, encoded] = uri.split(',');
      const json = JSON.parse(Buffer.from(encoded, 'base64').toString('utf-8')) as Record<string, unknown>;

      // Try common locations for the letter content
      if (Array.isArray(json.attributes)) {
        const attr = (json.attributes as Array<{ trait_type?: string; value?: unknown }>).find(
          (a) => typeof a.trait_type === 'string' && /content|message|letter/i.test(a.trait_type),
        );
        if (attr?.value) return String(attr.value);
      }
      if (typeof json.description === 'string' && json.description.length > 0) {
        return json.description;
      }
      if (typeof json.name === 'string') return json.name;
    }
  } catch {
    // fall through
  }
  return uri;
}
