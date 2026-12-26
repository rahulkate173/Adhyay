"""Pre-seeded 3D Book Worlds and Leaderboard players for GranthVerse 3D."""

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from models import BookWorld, ChapterIsland, User
from services.sarvam_service import _render_concept_svg

SEED_WORLDS = [
    {
        "title": "Think Python",
        "author": "Allen B. Downey (3D World Edition)",
        "description": (
            "Fly across 4 procedural Python islands: bind memory nodes, master branching gates, "
            "ascend call-stack spires, and defeat the Infinite Recursion Dragon."
        ),
        "source_type": "seeded",
        "accent_hex": "#2563EB",
        "extracted_text": (
            "Think Python: Variables bind names to typed objects in memory. Conditional statements route execution "
            "top-down. Functions create isolated call-stack frames and return values. Recursion requires a base case "
            "and a recursive step toward that base case."
        ),
        "chapters": [
            {
                "chapter_number": 1,
                "title": "Island of Variables & Memory",
                "world_theme": {
                    "sky_hex": "#EFF6FF",
                    "ground_hex": "#F8FAFC",
                    "accent_hex": "#2563EB",
                    "prop_style": "cyber_nodes",
                },
                "knowledge_shards": [
                    {
                        "title": "Name-to-Object Binding",
                        "summary": "A Python variable is a reference label pointing to an object in heap memory, not a fixed box.",
                        "narration_script": (
                            "In Python, a variable name is like a glowing tether pointing to an object in memory. "
                            "The object itself lives on the heap and holds both a value and a type."
                        ),
                        "concept_svg": _render_concept_svg(
                            "#2563EB", "BINDING", "Variable Reference", "score (name)", "int: 100", "Names point to typed objects in memory"
                        ),
                    },
                    {
                        "title": "Dynamic Typing",
                        "summary": "Types belong to objects at runtime (`int`, `str`, `float`), so names can rebind freely.",
                        "narration_script": (
                            "Because types live on objects rather than variable labels, you can rebind a variable from "
                            "an integer to a string without declaring types upfront."
                        ),
                        "concept_svg": _render_concept_svg(
                            "#2563EB", "TYPES", "Runtime Object Types", "label x", "str / int / list", "Objects carry their own type metadata"
                        ),
                    },
                    {
                        "title": "Reassignment Moves Arrows",
                        "summary": "Reassigning `xp = 150` points the label to a new integer object without mutating the old one.",
                        "narration_script": (
                            "When you reassign xp from 100 to 150, Python creates a fresh 150 object and moves the arrow, "
                            "leaving the old 100 object untouched."
                        ),
                        "concept_svg": _render_concept_svg(
                            "#2563EB", "REBIND", "Immutable Reassignment", "xp -> 100 (old)", "xp -> 150 (new)", "Reassignment redirects the pointer"
                        ),
                    },
                ],
                "task_gate": {
                    "scenario": "You run `a = 10; b = a; a = 25`. What does `b` evaluate to?",
                    "options": ["25", "10", "Error: `a` was overwritten"],
                    "correct_index": 1,
                    "explanation": "`b` still points to the original `10` object while `a` rebounds to `25`.",
                },
                "boss": {
                    "name": "Sentinel Null-Ptr",
                    "title": "Keeper of Heap Memory",
                    "intro_speech": "I am Sentinel Null-Ptr! Explain how Python variables bind to memory objects to pass my bridge!",
                    "challenge_question": (
                        "Explain how Python variables point to objects in memory and what happens when "
                        "you reassign a variable like `xp = 100` to `xp = 150`."
                    ),
                    "grading_rubric": [
                        "Explains variables are labels/references pointing to memory objects",
                        "Notes objects carry their own value and data type",
                        "Explains reassignment redirects the label to a new object instead of mutating the old integer",
                    ],
                },
                "xp_reward": 150,
            },
            {
                "chapter_number": 2,
                "title": "Boolean Sanctuary (If / Elif)",
                "world_theme": {
                    "sky_hex": "#FFF7ED",
                    "ground_hex": "#FAFAF9",
                    "accent_hex": "#EA580C",
                    "prop_style": "zen_pillars",
                },
                "knowledge_shards": [
                    {
                        "title": "Boolean Truth Gates",
                        "summary": "Comparisons like `confidence >= 0.70` evaluate to `True` or `False` to steer code paths.",
                        "narration_script": (
                            "Every conditional gate tests a boolean expression that resolves cleanly to True or False."
                        ),
                        "concept_svg": _render_concept_svg(
                            "#EA580C", "BOOL", "Boolean Evaluation", "score >= 70", "True / False", "Decisions branch on boolean truth values"
                        ),
                    },
                    {
                        "title": "Top-Down Short-Circuit",
                        "summary": "Python checks `if` and `elif` top-to-bottom and executes only the FIRST branch that is True.",
                        "narration_script": (
                            "Order matters! Python exits the entire if-elif chain the moment it hits the first True condition."
                        ),
                        "concept_svg": _render_concept_svg(
                            "#EA580C", "ORDER", "First Match Wins", "if -> elif", "Exit Chain", "Only the first True branch executes"
                        ),
                    },
                    {
                        "title": "The Else Fallback",
                        "summary": "An `else` clause catches every case where all earlier `if` and `elif` checks were False.",
                        "narration_script": (
                            "Think of else as the safety bridge: it runs only when every condition above it evaluated to False."
                        ),
                        "concept_svg": _render_concept_svg(
                            "#EA580C", "ELSE", "Default Fallback", "All False", "Run else:", "Guarantees a clean fallback path"
                        ),
                    },
                ],
                "task_gate": {
                    "scenario": "Given `s = 85`, what runs in `if s >= 50: hit() elif s >= 80: crit()`?",
                    "options": ["Only `hit()`", "Only `crit()`", "Both `hit()` and `crit()`"],
                    "correct_index": 0,
                    "explanation": "Because `85 >= 50` is checked first and is True, `hit()` runs and `elif` is skipped.",
                },
                "boss": {
                    "name": "Gatekeeper Paradox",
                    "title": "Master of Conditional Paths",
                    "intro_speech": "One misplaced `elif` traps travelers forever! Tell me why branch order matters!",
                    "challenge_question": (
                        "Why does the order of `if` and `elif` conditions matter in Python, and what happens "
                        "when two conditions could both evaluate to True?"
                    ),
                    "grading_rubric": [
                        "States conditions are evaluated sequentially from top to bottom",
                        "Explains only the first True branch executes and remaining branches are skipped",
                        "Notes a broader condition first can shadow a stricter condition below it",
                    ],
                },
                "xp_reward": 150,
            },
            {
                "chapter_number": 3,
                "title": "Crystal Call-Stack Spires",
                "world_theme": {
                    "sky_hex": "#F5F3FF",
                    "ground_hex": "#FAF5FF",
                    "accent_hex": "#7C3AED",
                    "prop_style": "crystal_spires",
                },
                "knowledge_shards": [
                    {
                        "title": "Local Stack Frames",
                        "summary": "Each function call pushes a private frame onto the Call Stack for parameters and local variables.",
                        "narration_script": (
                            "Whenever you call a function, Python creates an isolated crystal chamber—a stack frame—just for that call."
                        ),
                        "concept_svg": _render_concept_svg(
                            "#7C3AED", "FRAME", "Local Call Stack", "def fn(x):", "Local Frame", "Variables inside live only during the call"
                        ),
                    },
                    {
                        "title": "`return` vs `print`",
                        "summary": "`print()` writes to screen; `return` hands a usable value back to the caller.",
                        "narration_script": (
                            "Remember this classic trap: print only shows text to humans, whereas return passes data back to your code."
                        ),
                        "concept_svg": _render_concept_svg(
                            "#7C3AED", "RETURN", "Return vs Print", "return val", "Caller Receives", "Without return, function yields None"
                        ),
                    },
                    {
                        "title": "Frame Popping",
                        "summary": "Once a function returns, its frame pops off the stack and local variables vanish.",
                        "narration_script": (
                            "When a function finishes returning, its local frame dissolves cleanly so variables don't leak outside."
                        ),
                        "concept_svg": _render_concept_svg(
                            "#7C3AED", "SCOPE", "Stack Cleanup", "Function Exits", "Frame Popped", "Local variables do not persist globally"
                        ),
                    },
                ],
                "task_gate": {
                    "scenario": "A function computes `total = a + b` and ends with `print(total)` instead of `return total`. What does `res = add(2, 3)` store?",
                    "options": ["5", "None", "'5'"],
                    "correct_index": 1,
                    "explanation": "Without an explicit `return`, Python functions implicitly return `None`.",
                },
                "boss": {
                    "name": "Archon Scope",
                    "title": "Lord of Stack Frames",
                    "intro_speech": "I am Archon Scope! Contrast `print()` and `return` before your frame expires!",
                    "challenge_question": (
                        "What is the difference between `print()` and `return` inside a Python function, "
                        "and what happens to local variables when the function exits?"
                    ),
                    "grading_rubric": [
                        "Distinguishes `print` (displays output) from `return` (sends value back to caller)",
                        "Mentions functions without `return` yield `None`",
                        "Explains local variables live in the stack frame and disappear on exit",
                    ],
                },
                "xp_reward": 150,
            },
            {
                "chapter_number": 4,
                "title": "Ancient Ruins of Recursion",
                "world_theme": {
                    "sky_hex": "#FEF2F2",
                    "ground_hex": "#FAF9F6",
                    "accent_hex": "#DC2626",
                    "prop_style": "ancient_ruins",
                },
                "knowledge_shards": [
                    {
                        "title": "Recursive Self-Call",
                        "summary": "A function breaks a problem down by calling itself on a smaller subproblem like `n - 1`.",
                        "narration_script": (
                            "Recursion solves giant problems by delegating a slightly smaller version of the task to itself."
                        ),
                        "concept_svg": _render_concept_svg(
                            "#DC2626", "STEP", "Recursive Step", "fact(3)", "3 * fact(2)", "Shrinks input toward the base case"
                        ),
                    },
                    {
                        "title": "The Base Case Anchor",
                        "summary": "Every recursive function needs a terminating Base Case (`if n <= 1: return 1`) to halt self-calls.",
                        "narration_script": (
                            "The Base Case is your anchor: when n hits 1, recursion stops and starts returning real numbers."
                        ),
                        "concept_svg": _render_concept_svg(
                            "#DC2626", "BASE", "Stopping Condition", "n <= 1", "return 1", "Halts infinite self-calling"
                        ),
                    },
                    {
                        "title": "Stack Unwinding",
                        "summary": "After hitting the Base Case, waiting frames unwind back up. Missing it triggers `RecursionError`.",
                        "narration_script": (
                            "Without a reachable base case, stack frames pile up endlessly until Python raises a RecursionError!"
                        ),
                        "concept_svg": _render_concept_svg(
                            "#DC2626", "UNWIND", "Stack Unwind", "Base -> Caller", "Final Value", "Missing base case overflows stack"
                        ),
                    },
                ],
                "task_gate": {
                    "scenario": "You write `def countdown(n): print(n); countdown(n - 1)` with no `if` check. What happens?",
                    "options": ["Stops automatically at 0", "Raises `RecursionError`", "Prints only once"],
                    "correct_index": 1,
                    "explanation": "Without a Base Case (`if n <= 0: return`), frames stack infinitely until `RecursionError`.",
                },
                "boss": {
                    "name": "Wyrm Infinitum",
                    "title": "Final Dragon of the Call Stack",
                    "intro_speech": "ROAR! I am Wyrm Infinitum! How do you conquer recursion without overflowing the stack?",
                    "challenge_question": (
                        "What are the two mandatory ingredients of every recursive function, and what happens "
                        "to the call stack if the base case is missing?"
                    ),
                    "grading_rubric": [
                        "Identifies the Base Case (stopping condition)",
                        "Identifies the Recursive Step (calling itself on smaller input)",
                        "Explains missing base case leads to infinite recursion and stack overflow / RecursionError",
                    ],
                },
                "xp_reward": 200,
            },
        ],
    },
    {
        "title": "Atomic Habits",
        "author": "James Clear (3D World Edition)",
        "description": (
            "Journey across 4 floating habit islands: harness 1% compounding, decode the Cue-Reward loop, "
            "engineer frictionless environments, and forge an unstoppable identity."
        ),
        "source_type": "seeded",
        "accent_hex": "#EA580C",
        "extracted_text": (
            "Atomic Habits: 1% daily improvements compound to 37.78x over a year. Habits follow Cue, Craving, "
            "Response, and Reward. Design environments to make good cues obvious and bad cues invisible. "
            "Identity-based habits cast daily votes for the person you want to become."
        ),
        "chapters": [
            {
                "chapter_number": 1,
                "title": "Compounding Zen Peaks",
                "world_theme": {
                    "sky_hex": "#FFF7ED",
                    "ground_hex": "#FAF8F5",
                    "accent_hex": "#EA580C",
                    "prop_style": "zen_pillars",
                },
                "knowledge_shards": [
                    {
                        "title": "1% Daily Compounding",
                        "summary": "Improving 1% daily yields `1.01^365 = 37.78x` growth in a year, while tiny declines erode results.",
                        "narration_script": (
                            "Small habits look tiny today, yet 1 percent daily growth multiplies into nearly 38 times better over one year!"
                        ),
                        "concept_svg": _render_concept_svg(
                            "#EA580C", "37.8x", "1% Compound Curve", "1.01 ^ 365", "37.78x Growth", "Tiny daily gains multiply exponentially"
                        ),
                    },
                    {
                        "title": "Plateau of Latent Potential",
                        "summary": "Results lag behind effort at first—like an ice cube melting only when warmed from 31°F to 32°F.",
                        "narration_script": (
                            "Do not quit in the Valley of Disappointment! Your stored effort breaks through once you cross the threshold."
                        ),
                        "concept_svg": _render_concept_svg(
                            "#EA580C", "32°F", "Latent Potential", "Stored Effort", "Breakthrough", "Patience precedes visible transformation"
                        ),
                    },
                    {
                        "title": "Systems Over Goals",
                        "summary": "Goals set a direction, but your repeatable daily system determines whether you actually improve.",
                        "narration_script": (
                            "Winners and losers often share the same goal. Your daily system is what builds real skill."
                        ),
                        "concept_svg": _render_concept_svg(
                            "#EA580C", "SYSTEM", "Systems Beat Goals", "Repeatable Process", "Lasting Mastery", "Fall in love with daily practice"
                        ),
                    },
                ],
                "task_gate": {
                    "scenario": "You practiced coding 15 minutes daily for two weeks and feel zero progress yet. What concept explains this?",
                    "options": [
                        "The Plateau of Latent Potential—effort is accumulating before the visible breakthrough",
                        "1% compounding only works for physical sports",
                        "You need a 10-hour cramming goal instead",
                    ],
                    "correct_index": 0,
                    "explanation": "Compounding curves stay flat early before surging upward once a threshold is crossed.",
                },
                "boss": {
                    "name": "Golem of Impatience",
                    "title": "Crusher of Early Streaks",
                    "intro_speech": "If you can't see results on Day 3, why keep going? Convince me!",
                    "challenge_question": (
                        "Why do repeatable daily systems outperform obsessing over big goals, and what does "
                        "the Plateau of Latent Potential teach us?"
                    ),
                    "grading_rubric": [
                        "Explains 1% daily habits compound exponentially over time",
                        "Describes the Plateau of Latent Potential where results lag behind early effort",
                        "Explains why daily systems drive progress better than isolated outcome goals",
                    ],
                },
                "xp_reward": 150,
            },
            {
                "chapter_number": 2,
                "title": "Cyber Loop Citadel",
                "world_theme": {
                    "sky_hex": "#EFF6FF",
                    "ground_hex": "#F8FAFC",
                    "accent_hex": "#2563EB",
                    "prop_style": "cyber_nodes",
                },
                "knowledge_shards": [
                    {
                        "title": "Cue & Craving",
                        "summary": "A Cue notices an opportunity and triggers a Craving—the motivational desire for a state change.",
                        "narration_script": (
                            "Every habit starts with a Cue that predicts a payoff, sparking a Craving to act."
                        ),
                        "concept_svg": _render_concept_svg(
                            "#2563EB", "1 -> 2", "Cue Sparks Craving", "Notice Cue", "Feel Craving", "Triggers initiate the habit loop"
                        ),
                    },
                    {
                        "title": "Response & Reward",
                        "summary": "The Response is the habit action you take, and the Reward teaches your brain to repeat the loop.",
                        "narration_script": (
                            "Your Response delivers the Reward, locking the neurological loop in place for next time."
                        ),
                        "concept_svg": _render_concept_svg(
                            "#2563EB", "3 -> 4", "Action & Payoff", "Perform Action", "Earn Reward", "Rewards reinforce future repetition"
                        ),
                    },
                    {
                        "title": "Habit Stacking",
                        "summary": "Anchor a new skill to a current routine: 'After I [CURRENT HABIT], I will [NEW HABIT].'",
                        "narration_script": (
                            "Use Habit Stacking to wire new habits onto routines you already do automatically every day."
                        ),
                        "concept_svg": _render_concept_svg(
                            "#2563EB", "STACK", "Habit Stacking", "Morning Chai", "10m Reading", "Piggyback new habits onto old cues"
                        ),
                    },
                ],
                "task_gate": {
                    "scenario": "Which order correctly represents the 4-stage Habit Loop?",
                    "options": [
                        "Reward -> Cue -> Response -> Craving",
                        "Cue -> Craving -> Response -> Reward",
                        "Craving -> Reward -> Cue -> Response",
                    ],
                    "correct_index": 1,
                    "explanation": "Cue triggers Craving, which motivates Response, which delivers the Reward.",
                },
                "boss": {
                    "name": "Phantom Dopamine",
                    "title": "Weaver of Loops",
                    "intro_speech": "I am Phantom Dopamine! Name my four stages and stack a habit to escape!",
                    "challenge_question": (
                        "Walk through the 4 stages of the habit loop and give one practical example of "
                        "Habit Stacking to learn a new skill."
                    ),
                    "grading_rubric": [
                        "Lists Cue, Craving, Response, and Reward in order",
                        "Explains how cue/craving drive action and reward reinforces repetition",
                        "Gives a concrete Habit Stacking example ('After X, I will do Y')",
                    ],
                },
                "xp_reward": 150,
            },
            {
                "chapter_number": 3,
                "title": "Ruins of Friction & Space",
                "world_theme": {
                    "sky_hex": "#ECFDF5",
                    "ground_hex": "#F8FAF9",
                    "accent_hex": "#16A34A",
                    "prop_style": "ancient_ruins",
                },
                "knowledge_shards": [
                    {
                        "title": "Make Good Cues Obvious",
                        "summary": "Shape your environment so good habits sit right in front of you—leave your book on your desk.",
                        "narration_script": (
                            "Environment is the invisible hand! Put cues for good habits right in your line of sight."
                        ),
                        "concept_svg": _render_concept_svg(
                            "#16A34A", "DESIGN", "Environment Design", "Visible Cue", "Automatic Action", "Reduce friction for good habits"
                        ),
                    },
                    {
                        "title": "The Two-Minute Rule",
                        "summary": "Scale down any new habit to under 2 minutes ('Read 1 page') so starting takes zero willpower.",
                        "narration_script": (
                            "Master the art of showing up: shrink any big habit down to a two-minute gateway ritual."
                        ),
                        "concept_svg": _render_concept_svg(
                            "#16A34A", "2 MIN", "Two-Minute Rule", "Read 1 Page", "Momentum Built", "Optimize the starting line first"
                        ),
                    },
                    {
                        "title": "Add Friction to Bad Habits",
                        "summary": "Hide cues and add steps between you and distractions—keep your phone in another room.",
                        "narration_script": (
                            "Invert the law for bad habits: add just 20 seconds of friction and distractions lose their grip."
                        ),
                        "concept_svg": _render_concept_svg(
                            "#16A34A", "FRICTION", "Block Distractions", "Phone Far Away", "Deep Focus", "Make bad habits invisible and hard"
                        ),
                    },
                ],
                "task_gate": {
                    "scenario": "You want to practice algorithms daily but keep procrastinating. How does the 2-Minute Rule help?",
                    "options": [
                        "Start with 'Open editor and solve 1 tiny test case'",
                        "Force yourself to grind 3 hours on Day 1",
                        "Wait until you feel inspired",
                    ],
                    "correct_index": 0,
                    "explanation": "Lowering the entry bar to 2 minutes eliminates starting friction.",
                },
                "boss": {
                    "name": "Hydra of Distraction",
                    "title": "Beast of High Friction",
                    "intro_speech": "Willpower always runs dry! How do you redesign your space to beat me?",
                    "challenge_question": (
                        "How can you use environment design and the Two-Minute Rule to make good habits easy "
                        "and bad habits hard?"
                    ),
                    "grading_rubric": [
                        "Explains making cues obvious and lowering friction for good habits",
                        "Describes the Two-Minute Rule to make starting effortless",
                        "Explains adding friction / hiding cues for bad habits",
                    ],
                },
                "xp_reward": 150,
            },
            {
                "chapter_number": 4,
                "title": "Crystal Summit of Identity",
                "world_theme": {
                    "sky_hex": "#F5F3FF",
                    "ground_hex": "#FAF5FF",
                    "accent_hex": "#7C3AED",
                    "prop_style": "crystal_spires",
                },
                "knowledge_shards": [
                    {
                        "title": "Identity-Based Habits",
                        "summary": "Shift from 'I want to finish a book' (outcome) to 'I am a lifelong learner' (identity).",
                        "narration_script": (
                            "True transformation starts inside: focus on who you wish to become, not just what you want to achieve."
                        ),
                        "concept_svg": _render_concept_svg(
                            "#7C3AED", "IDENTITY", "Who You Become", "Outcome Goal", "Core Identity", "Behavior follows self-belief"
                        ),
                    },
                    {
                        "title": "Every Action Is a Vote",
                        "summary": "Each small habit casts a vote for your new identity; you only need to win the majority of votes.",
                        "narration_script": (
                            "Every single 5-minute practice casts a vote of evidence for the new person you are becoming."
                        ),
                        "concept_svg": _render_concept_svg(
                            "#7C3AED", "VOTE", "Daily Evidence", "1 Small Rep", "+1 Identity Vote", "Majority of votes shapes identity"
                        ),
                    },
                    {
                        "title": "Never Miss Twice",
                        "summary": "Missing once is an accident; missing twice starts a bad streak. Rebound with a tiny session.",
                        "narration_script": (
                            "Lost a day? Never miss twice! Even a two-minute rebound keeps your identity alive."
                        ),
                        "concept_svg": _render_concept_svg(
                            "#7C3AED", "REBOUND", "Never Miss Twice", "1 Slip (OK)", "Immediate Return", "Protect consistency over perfection"
                        ),
                    },
                ],
                "task_gate": {
                    "scenario": "You missed yesterday's study session due to travel. What is the Atomic Habits recovery rule?",
                    "options": [
                        "Restart next Monday from scratch",
                        "Never miss twice—do a 2-minute session today",
                        "Punish yourself with double hours",
                    ],
                    "correct_index": 1,
                    "explanation": "Rebounding immediately prevents one slip from turning into a new habit of quitting.",
                },
                "boss": {
                    "name": "Titan of Old Habits",
                    "title": "Final Shadow Boss",
                    "intro_speech": "I am your Old Self! Prove your new identity won't shatter after one missed day!",
                    "challenge_question": (
                        "Explain what Identity-Based Habits mean ('every action is a vote') and how the "
                        "'Never Miss Twice' rule sustains long-term mastery."
                    ),
                    "grading_rubric": [
                        "Contrasts outcome-based habits with identity-based habits",
                        "Explains each action casts a vote / builds evidence for your identity",
                        "Explains Never Miss Twice—rebounding fast after a slip",
                    ],
                },
                "xp_reward": 200,
            },
        ],
    },
]

SEED_PLAYERS = [
    {
        "username": "Aarav_3D",
        "total_xp": 660,
        "current_streak": 4,
        "best_streak": 4,
        "chapters_conquered": 4,
        "books_completed": 1,
        "preferred_language": "hi-IN",
    },
    {
        "username": "Diya_Sage",
        "total_xp": 350,
        "current_streak": 2,
        "best_streak": 3,
        "chapters_conquered": 2,
        "books_completed": 0,
        "preferred_language": "ta-IN",
    },
    {
        "username": "Kabir_Quest",
        "total_xp": 160,
        "current_streak": 1,
        "best_streak": 2,
        "chapters_conquered": 1,
        "books_completed": 0,
        "preferred_language": "mr-IN",
    },
]


async def seed_database(db: AsyncSession) -> None:
    """Seed 2 complete 3D book worlds and 3 starter leaderboard players if DB is empty."""
    existing_worlds = (await db.execute(select(BookWorld.id).limit(1))).first()
    if not existing_worlds:
        for spec in SEED_WORLDS:
            world = BookWorld(
                title=spec["title"],
                author=spec["author"],
                description=spec["description"],
                source_type=spec["source_type"],
                extracted_text=spec["extracted_text"],
                accent_hex=spec["accent_hex"],
                total_chapters=len(spec["chapters"]),
            )
            db.add(world)
            await db.flush()

            for ch in spec["chapters"]:
                db.add(
                    ChapterIsland(
                        world_id=world.id,
                        chapter_number=ch["chapter_number"],
                        title=ch["title"],
                        world_theme=ch["world_theme"],
                        knowledge_shards=ch["knowledge_shards"],
                        task_gate=ch["task_gate"],
                        boss=ch["boss"],
                        xp_reward=ch["xp_reward"],
                    )
                )

    existing_users = (await db.execute(select(User.id).limit(1))).first()
    if not existing_users:
        for player in SEED_PLAYERS:
            db.add(User(**player))

    await db.commit()
