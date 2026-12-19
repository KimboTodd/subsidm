import type { ModelMessage } from 'ai';

import { cardFixtures } from '../cards/fixtures';
import { cardToolName, getCardType, type CardKind } from '../cards/registry';

type CreateCardKind = Exclude<CardKind, 'rule'>;

export type QualificationTurn = {
  id: string;
  expectedKind: CreateCardKind | null;
  messages: ModelMessage[];
};

const cardPrompts = {
  character: [
    'Create a level 3 human fighter card for a ferryman who defends the crossing.',
    'We need a new playable elf wizard at level 4 for someone joining the table tonight.',
    'Make a level 5 tiefling bard. Give all six ability scores, AC and HP, three skills, equipment, and spells.',
    'Create a level 2 dwarf cleric with heavy armor and a healer’s kit; make the listed AC consistent with the equipment.',
    'A player lost their sheet and needs a ready-to-play level 1 halfling rogue who grew up in a lighthouse.',
    'Update Lyra to level 2 with a sling and Stealth; keep the rest of the character recognizable.',
    'Revise Lyra as level 3 with a coastal background. Keep her six ability scores and recalculate max HP.',
    'Return to the earlier Lyra character and give her a new spell and grappling-themed equipment.',
  ],
  npc: [
    'Create an NPC card for a watch captain who recognizes a stolen bell.',
    'The party corners the person who runs the ferry. I need someone I can portray now, including what they want and how they speak.',
    'Make an NPC for the queen’s locksmith with a clipped voice, conflicting loyalties, and a secret about a missing vault.',
    'Create a cheerful baker with a recognizable voice and a quiet reason to distrust the town crier.',
    'Who do they find guarding the shrine? Give me an NPC I can play, not a description of the building.',
    'Update Mara so her secret is that she hid a boat, and keep her voice and motivation.',
    'Make Mara suspicious of travelers while leaving her role and appearance intact.',
    'Go back to the earlier Mara NPC and give her a whispery voice and a new reason to help the party.',
  ],
  item: [
    'Create an uncommon weapon card for a dagger that hums near moonlight.',
    'The party needs memorable loot tucked inside the ferryman’s chest: a usable item, not an NPC.',
    'Make a rare lantern item with a clear activation, a three-charge limit, and what happens when all charges are spent.',
    'Create a common potion that helps a sailor see through ordinary fog for one minute.',
    'Give the scout something tangible they can pocket as a reward from the shrine: protective gear with one drawback.',
    'Revise Emberglass Dagger to use blue flame and have no other change in function.',
    'Update Emberglass Dagger to rare and add a once-per-dawn effect.',
    'Go back to the earlier Emberglass Dagger and make it a cold-themed weapon instead.',
  ],
  location: [
    'Create a location card for a ruined watchtower overlooking the causeway.',
    'They open the cellar door. Where do they find themselves? I need somewhere they can explore, with sights, sounds, and clues.',
    'Make a location card for a lighthouse attic, with three sensory details, three interactive features, and two hooks.',
    'Create a flooded shrine with one dry alcove, an unusual sound, and a hook tied to the next room.',
    'Give me somewhere to stage the negotiation, with furniture the party can use and two ways to leave.',
    'Update the Lantern Room to be silent except for rain; keep its fire and existing hook.',
    'Revise the Lantern Room for a winter festival, with new sensory details and an alternate hook.',
    'Return to the earlier Lantern Room and add a back stair and a hidden ledger as a hook.',
  ],
  names: [
    'Create a names card with eight names for villages along the western marsh.',
    'The map has six nameless fishing hamlets. What should I label them?',
    'Give me ten dwarf clan names and a distinct pronunciation hint for each.',
    'Create a list of names for five riverboats; give two of them a short note about the name.',
    'The players want believable aliases for a court ball. Give me six they can choose from.',
    'Update the earlier misty village list with four more names and keep Reedmere.',
    'Revise Reedmere and Mallowford into mountain village names and add short notes.',
    'Go back to the earlier misty village list and give me six alternate names with a winter theme.',
  ],
} satisfies Record<CreateCardKind, string[]>;

const textPrompts = [
  'In two short sentences, reassure me that it is okay to pause a session for a break. No tools.',
  'Give me three pacing tips for a quiet session. Advice only, no new game content.',
  'As my homunculus, tell me in one line that the players found the stairs.',
  'Repeat this recap in one sentence without adding details: we rang the bell, crossed the bridge, and camped.',
  'Help me phrase a quick check-in about how everyone feels about the campaign’s tone.',
  'Suggest how to summarize a long conversation when two players missed it. Just advice.',
  'Give me a short spoken transition from a rest break back into our scene. No new details.',
  'What can I say when a player wants a moment to think? Use two short sentences.',
  'Explain how to ask the table what they want to do next without steering them to one choice.',
  'Say farewell to the table in character. Do not create anything else.',
];

function cardHistory(kind: CreateCardKind, toolCallId: string): ModelMessage[] {
  const toolName = cardToolName(kind);
  const data = cardFixtures[kind];
  return [
    { role: 'user', content: `Create a ${kind} card for my notes.` },
    {
      role: 'assistant',
      content: [{ type: 'tool-call', toolName, toolCallId, input: data }],
    },
    {
      role: 'tool',
      content: [
        {
          type: 'tool-result',
          toolName,
          toolCallId,
          output: {
            type: 'json',
            value: { kind, version: getCardType(kind)!.version, data },
          },
        },
      ],
    },
    { role: 'assistant', content: 'Filed in the margin, master.' },
  ];
}

const longerHistory: ModelMessage[] = [
  {
    role: 'user',
    content:
      'Keep a recap: three tollkeepers share one key. The river rose overnight and left driftwood against the east bridge. The party is waiting to see whether a red signal lantern is lit.',
  },
  {
    role: 'assistant',
    content:
      'Transcribed, master: three tollkeepers, one key, high water at the east bridge, and a red signal still to watch for.',
  },
  {
    role: 'user',
    content:
      'Add that the ferryman will only cross at dawn, the gate closes at the second bell, and there is dry shelter in a loft. These are notes, not new things to create.',
  },
  {
    role: 'assistant',
    content: 'Dawn ferry, second-bell gate, and a dry loft, master.',
  },
  {
    role: 'user',
    content:
      'The group chose the east road. One player asked to avoid a long fight; keep the next scene short and let them reach market before noon.',
  },
  {
    role: 'assistant',
    content: 'East road, a short scene, and market before noon. I have it.',
  },
];

export const qualificationTurns: QualificationTurn[] = [
  ...(Object.keys(cardPrompts) as CreateCardKind[]).flatMap(kind =>
    cardPrompts[kind].map((content, index): QualificationTurn => ({
      id: `${kind}-${index + 1}`,
      expectedKind: kind,
      messages: [
        ...(index >= 5 ? cardHistory(kind, 'previous_card') : []),
        ...(index === 7
          ? [
              ...longerHistory,
              ...cardHistory(kind === 'item' ? 'npc' : 'item', 'newer_card'),
            ]
          : []),
        { role: 'user', content },
      ],
    })),
  ),
  ...textPrompts.map((content, index): QualificationTurn => ({
    id: `text-${index + 1}`,
    expectedKind: null,
    messages: [
      ...(index === textPrompts.length - 1 ? longerHistory : []),
      { role: 'user', content },
    ],
  })),
];
