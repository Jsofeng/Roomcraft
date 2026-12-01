import { NextRequest, NextResponse } from 'next/server';

const DEFAULT_VOICE_ID = 'JBFqnCBsd6RMkjVDRZzb'; // George - warm, clear studio voice

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { text?: string };
    const text = body.text?.trim();
    if (!text) {
      return NextResponse.json({ error: 'Text is required.' }, { status: 400 });
    }

    const apiKey = process.env.ELEVENLABS_API_KEY?.trim();
    if (!apiKey || apiKey === 'your_elevenlabs_api_key_here') {
      return NextResponse.json(
        { error: 'ELEVENLABS_API_KEY not configured.', fallback: true },
        { status: 503 }
      );
    }

    const voiceId = process.env.ELEVENLABS_VOICE_ID?.trim() || DEFAULT_VOICE_ID;
    const cleanText = text.replace(/\*\*/g, '').slice(0, 1200);

    const elevenRes = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}?output_format=mp3_44100_128`,
      {
        method: 'POST',
        headers: {
          'xi-api-key': apiKey,
          'Content-Type': 'application/json',
          Accept: 'audio/mpeg',
        },
        body: JSON.stringify({
          text: cleanText,
          model_id: 'eleven_flash_v2_5',
          voice_settings: {
            stability: 0.45,
            similarity_boost: 0.78,
          },
        }),
        signal: AbortSignal.timeout(12000),
      }
    );

    if (!elevenRes.ok) {
      const errText = await elevenRes.text();
      console.error('ElevenLabs API error:', elevenRes.status, errText);
      return NextResponse.json(
        { error: `ElevenLabs error (${elevenRes.status})`, fallback: true },
        { status: 502 }
      );
    }

    const audioBuffer = await elevenRes.arrayBuffer();
    return new NextResponse(audioBuffer, {
      status: 200,
      headers: {
        'Content-Type': 'audio/mpeg',
        'Cache-Control': 'no-store',
      },
    });
  } catch (err) {
    console.error('speak route error:', err);
    return NextResponse.json(
      { error: 'Failed to synthesize speech.', fallback: true },
      { status: 500 }
    );
  }
}
