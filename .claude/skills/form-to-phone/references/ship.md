# Handing over, deploying

## Contents

1. What the user gets
2. Two questions before anything becomes public
3. Deploying with the Vercel CLI
4. Moving a folder to its own repository
5. The hand-off prompt
6. The final message

## 1. What the user gets

In the repository:

- The form's row in the README's table of forms: its address, whose it is, the source document, what comes out, who receives it.
- `docs/source/<id>/`: the document as received, its rendering, the inventory.
- `docs/screens/<id>/`: a picture of every screen and the PDF the browser produced, from
  `SHOTS=docs/screens/<id> npx playwright test forms.spec.ts --project=iphone -g "<id>:"`. These hold only the sample's invented answers.
- The form's own tests.

Send the user four or five of the pictures as you finish (welcome, one step, the review, the finish, and the output beside the original). They are usually reading on a phone.

## 2. Two questions before anything becomes public

The app shows an organization's name and serves its blank form. Ask the user, once, before a production deployment and again before a repository is made public:

1. **Does the organization know?** A link the user sends to the three people who must fill the form is one thing. An address that anyone can find, carrying the organization's name, is another. The page says it is not their site and is marked `noindex`, but the decision is the user's, and often the right move is to show it to the person who sent the form first.
2. **May the document and the names in it be published?** A public repository contains the blank form, the recipient's e-mail address and any name printed on the form. If the answer is no or unknown, the repository stays private, or the form's folders (`src/forms/<id>`, `public/forms/<id>`, `docs/source/<id>`) are kept out of the public copy: `new_project.py` makes exactly such a copy, with the example form only.

Do not turn on paid protection features, and do not make a repository public, on your own initiative.

## 3. Deploying with the Vercel CLI

The app is a static site. `vercel.json` names the framework, the build command and the output folder, rewrites every address to `index.html` (so `/<id>` opens directly), and sets `noindex` and no-referrer headers. There are no environment variables and no functions. `.vercelignore` keeps `docs/`, the tests and `.claude/` out of the upload.

```bash
npm i -g vercel@latest        # if missing
vercel login                  # the user does this; it opens a browser
vercel link                   # the user's team; "Create a new project"; confirm the detected Vite settings
vercel deploy                 # a preview deployment; prints its address
vercel deploy --prod          # production: https://<project>.vercel.app
vercel git connect            # optional: deploy on every push
vercel domains add <sub.domain> <project>   # optional: a custom address; then follow the DNS instructions
```

- **Scope.** Use the same Vercel team as the user's other projects (`--scope <team>`).
- **Who can open it.** Preview deployments are usually behind Vercel's login, so they cannot be sent to the people who fill the form. The production address is open to anyone who has it. Ask before `--prod` (section 2).
- **Check the deployed copy on a real phone**: open `/<id>`, fill two steps, attach a photo with the camera, reload, continue, produce the document, share it to the mail app. Then open the browser console on a desktop once: it must be free of content-security-policy errors.
- Commands change. If a flag is refused, read `vercel help <command>` instead of guessing.

## 4. Moving a folder to its own repository

When the session could not create a repository, the project sits in a folder of another repository, on a branch. On a machine with full GitHub access:

```bash
git fetch origin <branch> && git checkout <branch>
git subtree split --prefix=<folder> -b <folder>-only      # the folder's history, as if it had always been the root
gh repo create <owner>/<new-name> --private --description "…"
git push https://github.com/<owner>/<new-name>.git <folder>-only:main
```

Clone the new repository, run the checks there, and only then delete the old branch, with the user's word. Files that only work at a repository root (`.github/workflows/`, `.claude/`) start working after the move; they are kept inside the folder from the start for that reason. Then update "Getting it" in `references/project.md` with the new repository's name.

## 5. The hand-off prompt

When work must continue on the user's computer (to create the repository, to deploy, to publish something), leave a prompt they can paste into a session there. Fill `assets/handoff-prompt.template.md`: where the work is (repository, branch, folder, last commit), what was verified and with which numbers, the steps in order with exact commands, where the local session must stop and ask, and what is left. Save it as `docs/handoff-prompt.md` and also show it in the chat: the chat may not be at hand when they sit down at the computer. Write the commands so they work on Windows as well as macOS (no shell-only syntax in the steps the person may run by hand).

## 6. The final message

In the user's language, short, leading with what exists and where:

- the form's address in the project, and what comes out of it;
- the numbers from the checks you ran yourself;
- **what to know before sending the link**: what you assumed (which fields are required, the recipient's address and where it came from), the contradictions found in the document, what the app cannot do (it cannot pre-fill the recipient of a shared file; a document can still be attached to the mail by hand);
- the unknowns only the user or the organization can settle;
- one question at most (usually: whether and where to deploy).

Do not claim more than you verified, and do not pad.
