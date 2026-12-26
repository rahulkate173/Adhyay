"""Phase 0 Smoke Test for GranthVerse 3D Sarvam AI SDK (`sarvam-105b-conversations`)."""

import os
import sys
from pathlib import Path
from dotenv import load_dotenv
from sarvamai import SarvamAI


def main() -> int:
    root_env = Path(__file__).resolve().parent.parent / ".env"
    backend_env = Path(__file__).resolve().parent / ".env"
    if root_env.exists():
        load_dotenv(root_env)
    elif backend_env.exists():
        load_dotenv(backend_env)

    api_key = os.getenv("SARVAM_API_KEY", "").strip()
    if not api_key or api_key == "your_sarvam_api_key_here":
        print(
            "ERROR: SARVAM_API_KEY is missing or still set to the placeholder.\n"
            f"Please add SARVAM_API_KEY to {root_env} and re-run."
        )
        return 1

    print("Initializing SarvamAI client for GranthVerse 3D...")
    client = SarvamAI(api_subscription_key=api_key)

    response = client.chat.completions(
        model="sarvam-105b-conversations",
        messages=[
            {
                "role": "system",
                "content": "You are the Sky Guardian of GranthVerse 3D, a voice-first 3D book learning world.",
            },
            {
                "role": "user",
                "content": "Welcome the traveler in Hinglish to Chapter Island 1 in one punchy sentence.",
            },
        ],
        temperature=0.7,
        max_tokens=100,
    )

    print("\n--- GranthVerse 3D Smoke Test Response ---")
    print(response.choices[0].message.content)
    print("------------------------------------------")
    print("SUCCESS: Sarvam AI connection verified!")
    return 0


if __name__ == "__main__":
    sys.exit(main())
