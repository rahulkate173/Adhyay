import { SarvamAIClient } from 'sarvamai';
import { getSarvamApiKey, isSarvamConfigured } from './config.js';

async function main(): Promise<void> {
  if (!isSarvamConfigured()) {
    console.error('ERROR: SARVAM_API_KEY is missing or still set to placeholder in .env.');
    process.exit(1);
  }

  console.log('Initializing SarvamAIClient (TypeScript) for Adhyay...');
  const client = new SarvamAIClient({ apiSubscriptionKey: getSarvamApiKey() });

  const response = await client.chat.completions({
    model: 'sarvam-105b-conversations',
    messages: [
      { role: 'system', content: 'You are the Sky Guardian of Adhyay, a voice-first 3D book learning world.' },
      { role: 'user', content: 'Welcome the traveler in Hinglish to Chapter Island 1 in one punchy sentence.' },
    ],
    temperature: 0.7,
    max_tokens: 100,
  });

  console.log('\n--- Adhyay TypeScript Smoke Test Response ---');
  console.log(response.choices[0]?.message?.content);
  console.log('---------------------------------------------');
  console.log('SUCCESS: Sarvam AI TypeScript connection verified!');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
