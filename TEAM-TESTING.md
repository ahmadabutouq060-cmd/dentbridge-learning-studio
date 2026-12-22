# Share DENTBRIDGE with the team

`http://127.0.0.1:5179/` opens the app on the computer running it. Sending that URL to someone else will not open your computer's app.

## Use the existing Lovable project

1. The repository owner reviews and merges the update pull request into the branch connected to Lovable (currently documented as `main`).
2. Open [the existing Lovable project](https://lovable.dev/projects/096e4d93-8859-45a2-95c4-c84c54a4eb64). Confirm Git sync has brought in the change and the preview shows the new **Try the demo** link and footer pages.
3. Confirm the hosting environment has the app's existing configuration and server secrets. Names are listed in `.env.example`; the file contains placeholders, not working values.
4. For team testing, use **Share → Share a preview link** and copy that link. The shared preview opens the in-progress app without granting editor/source access. Team members still need DENTBRIDGE accounts for authenticated student/doctor actions.
5. To update the public website instead, use **Publish → Publish changes**, then send the published URL. A GitHub merge alone does not update the published website.

If shared preview links are disabled in the workspace, an owner can enable them or use the project’s permitted publishing/collaboration option.

Official instructions: [Share a preview](https://docs.lovable.dev/features/share-project), [publish changes](https://docs.lovable.dev/features/publish).

## Test the real workflow

Use separate test student and doctor accounts in the same university/group, and clearly fictional cases. `/demo` is a scripted visitor tour, not the AI patient or a real assessment.

- Student: sign up/sign in, start a published case, ask supported and unknown questions in English/Arabic, try contextual follow-ups, switch chat/inbox, request examinations, save notes and refresh.
- Submission: finish the interview, save a reasoning draft, refresh, submit once, verify the report and attempt history update without a manual refresh. Retry after a provider/storage failure and confirm one final report remains.
- Doctor: open the student attempt, leave feedback, publish/withdraw a case, and confirm the student's library refreshes while saved attempts remain. Incomplete publication requirements should be shown before approval.
- Clinical review: both dental teammates check all authored facts, answer keys, references, translations, rubric weights, actual images versus written radiograph reports, and sampled AI grades against their own grading.
- Study assistant: test uncertainty, attachment limits, tab refresh restoration, export and account switching. Its history is stored in the current tab's session, not a permanent server archive.

Record the page, account role, language, steps, expected result and actual result. The Support page can download a report; it does not send the report automatically.

## Run a copy locally

Use a recent supported Node.js version (validated with Node 24). After cloning and checking out the branch, configure `.env` privately, then run:

```powershell
npm ci --ignore-scripts
npm run dev -- --host 127.0.0.1 --port 5179
```

Each teammate's local URL opens their own running copy. The real patient, accounts and grading still require the correct backend configuration.
