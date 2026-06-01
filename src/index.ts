#!/usr/bin/env node
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';

import { postMessage } from './tools/postMessage.js';
import { listMessages } from './tools/listMessages.js';
import { mintLetterNFT } from './tools/mintLetterNFT.js';
import { getMyNFTs } from './tools/getMyNFTs.js';
import { getMessageCount } from './tools/getMessageCount.js';

const server = new Server(
  { name: 'letters-mcp', version: '1.0.0' },
  { capabilities: { tools: {} } },
);

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [
    {
      name: 'post_message',
      description:
        'Post a message to Letters to the Future on Base mainnet. Optionally time-lock it so it only becomes visible after a number of years.',
      inputSchema: {
        type: 'object',
        properties: {
          content: {
            type: 'string',
            description: 'The message to post (max 500 characters).',
          },
          unlockYears: {
            type: 'number',
            description:
              'Years from now until the message becomes publicly visible. Omit or set 0 for immediate visibility.',
          },
          anonymous: {
            type: 'boolean',
            description: 'Post without revealing your address. Defaults to false.',
          },
        },
        required: ['content'],
      },
    },
    {
      name: 'list_messages',
      description:
        'Fetch recent messages from Letters to the Future. Locked messages are shown with their unlock date instead of content.',
      inputSchema: {
        type: 'object',
        properties: {
          limit: {
            type: 'number',
            description: 'Max number of messages to return (default 10, most recent first).',
          },
        },
      },
    },
    {
      name: 'mint_letter_nft',
      description:
        'Mint a Letter NFT on Base mainnet. The content is stored on-chain as an SVG. Costs 0.001 ETH.',
      inputSchema: {
        type: 'object',
        properties: {
          content: {
            type: 'string',
            description: 'The letter content to encode in the NFT (max 200 characters).',
          },
        },
        required: ['content'],
      },
    },
    {
      name: 'get_my_nfts',
      description: "List all Letter NFTs owned by the wallet configured in PRIVATE_KEY.",
      inputSchema: {
        type: 'object',
        properties: {},
      },
    },
    {
      name: 'get_message_count',
      description: 'Return the total number of messages posted to Letters to the Future.',
      inputSchema: {
        type: 'object',
        properties: {},
      },
    },
  ],
}));

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args = {} } = request.params;

  try {
    switch (name) {
      case 'post_message': {
        const result = await postMessage(
          args['content'] as string,
          args['unlockYears'] as number | undefined,
          args['anonymous'] as boolean | undefined,
        );
        return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] };
      }

      case 'list_messages': {
        const result = await listMessages(args['limit'] as number | undefined);
        return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] };
      }

      case 'mint_letter_nft': {
        const result = await mintLetterNFT(args['content'] as string);
        return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] };
      }

      case 'get_my_nfts': {
        const result = await getMyNFTs();
        return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] };
      }

      case 'get_message_count': {
        const result = await getMessageCount();
        return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] };
      }

      default:
        throw new Error(`Unknown tool: ${name}`);
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return {
      content: [{ type: 'text', text: `Error: ${message}` }],
      isError: true,
    };
  }
});

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  console.error('letters-mcp failed to start:', err);
  process.exit(1);
});
