---
name: grill-plan
description: Stress-test a plan or a betting method in three rounds (does the idea hold up, what can go wrong with data or money, does it work day to day), then give a revised plan. Use when the user says "grill plan", "grillplan", "/grill-plan" or asks to have a plan or method pulled apart before building it. Reviews only; changes nothing.
argument-hint: [the plan, feature or method to review]
---

# Grill a plan

Review this: $ARGUMENTS

If that is empty, review the plan discussed most recently. If there is none, ask what to review.

## Rules
- Review only. Do not change code, settings, stakes or thresholds. End by asking which changes to make.
- This repo is public. Never write picks, stakes, results or the review itself to a file in it. The review goes in the chat; scratch scripts go in the scratchpad.
- Follow CLAUDE.md first (unlock the files before reading them).
- Evidence beats opinion. Read the code that really runs and compute from the saved records. Do not trust comments, labels or old summaries without checking them.
- Look in `research/model_study/EXPLORATION_LOG.md`, `research/model_study/FINDINGS.md` and `PAPER_TESTS.md` for earlier tests of the same idea. Do not re-propose something that already failed without new evidence, and say when it failed.
- You are reviewing work Claude probably wrote. Say so, and look hardest where the plan sounds most convincing.

## Before round 1
State the plan in five lines or fewer: the goal, how it works, what it relies on, and what would prove it wrong. Then collect the facts.

## Round 1: does the idea hold up?
Attack the main assumption first. What must be true for this to work, and is it? What is the simplest alternative, including doing nothing?

For a betting method, always check:
- Results against the break-even rate, with a range that groups bets from the same game or day, and the chance of the record being luck.
- The model against the market: are its win chances accurate, and does it improve on the no-vig price on later data it was not fitted to?
- Price paid against the last price before the start. This settles faster than wins and losses.
- Whether the rules were chosen after seeing the results they are judged on, and how many versions were tried.

## Round 2: what can go wrong with the data or the money?
Wrong, late or missing data; hindsight in back-tests; grading errors; saved files overwritten; private information exposed; what happens when a source fails. For bets: stake against proof, several bets riding on one game or one day, losing runs.

## Round 3: does it work day to day?
Can the user act on it from a phone in time? Are prices still there? What does it cost to run? How would we notice it had stopped working, and how is it switched off? Is there a stopping rule written before the results come in?

## Each round
Give every finding a level: **Must fix**, **Should fix** or **Minor**. Include the number or `file:line` behind it. Drop findings you cannot support. Revise the plan before starting the next round, and do not pad a round that finds nothing.

## Finish with
1. The verdict in one or two sentences.
2. The findings, worst first, in plain words.
3. The revised plan, with the exact numbers it would use.
4. What would change the verdict, and when to look again.
5. What was not checked.
