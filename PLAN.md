# Personal website: plan and status

Read this before working in this repo. Update **Current status** after each step.

## Goal
One public home base for Rhett: a software developer and AI enthusiast in Amarillo, TX.
It has two sides that never mix:

| Side | Audience | Pages | Linked from proposals and emails? |
|---|---|---|---|
| **Professional** (`/`) | employers, clients | Home/about, Projects, Resume, Contact | Yes |
| **Personal** (`/life/`) | friends, anyone curious | Diary, Reviews (movies, music, clothes), Photos | No |

## Decisions (agreed with Rhett)
- **Personal side is public but separate** (2026-12-04). Professional pages never link to `/life/`.
  `/life/` pages carry `noindex`, and `robots.txt` asks search engines to skip them. Anyone with the link can still read them.
- **Hosting:** GitHub Pages from the public repo `rmhill18/personal-website`, deployed by GitHub Actions on every push to `main`. Free, and business use is allowed.
- **Address:** `https://rmhill18.github.io/personal-website/` for now. A custom domain (about $10–12/yr) can be added later: set `site` and drop `base` in `astro.config.mjs`, then add a `public/CNAME`.
- **Education** goes on the resume as normal.
- Contact email: his personal address, shown on the site (approved by Rhett 2026-12-04; stored in `src/data/site.json`). Other links and resume details come later.

## Stack
- **Astro 7**, a static site generator. Every entry is a Markdown file, so adding a diary post or review means adding one file.
- Content collections (`src/content.config.ts`): `projects`, `diary`, `reviews`. Entries with `draft: true` show only in `npm run dev`.
- Photos are entries in `src/content/photos/` (image file + a small Markdown file with caption and date).
- Site-wide details (name, tagline, links, intros) live in `src/data/site.json`; resume content in `src/data/resume.json`. `src/site.ts` loads both.

## Inspiration
- Brittany Chiang's portfolio: a short intro, then projects and experience on one clean page.
- Derek Sivers' `/now` page: a short "what I'm up to now" section on the home page.
- Maggie Appleton's digital garden and personal blogs like Rauno Freiberg's: the personal side is looser, with its own look.
- Letterboxd and Rate Your Music style ratings for the reviews: a star rating, the subject, and a short take.

## Phases
1. **Skeleton (done):** both sides, layouts, collections, empty states, deploy workflow.
2. **Real content:** resume details, the about text, first projects (the samples from other work, once they exist), first diary entry, review and photos.
3. **Polish:** custom domain, Open Graph images, an RSS feed for the diary, a review filter by category.

## How to add content
**Easiest: admin mode, right on the site.** Open https://rmhill18.github.io/personal-website/?admin once per device and sign in.
- Sign-in uses a GitHub fine-grained personal access token (repo: personal-website only; permission: Contents read/write). Rhett creates and pastes it himself; it never goes through Claude. It is kept in that browser's localStorage (`rh-admin-token`).
- Signed in, every page shows "+ New" and "Edit" buttons, and a bar at the bottom: + Diary, + Review, + Photo, + Project, Site info, Resume, Sign out.
- Forms open on the page. Saving commits straight to `main` through the GitHub contents API; the page waits until the live site's `<meta name="build">` shows that commit, then opens the item.
- Photos are shrunk in the browser (max 2000px JPEG) before upload. A resume PDF uploads to `public/resume.pdf`.
- Code: `src/scripts/admin.ts` (tiny loader every visitor gets; does nothing without a key or `?admin`) and `src/scripts/admin-ui.ts` (loaded only for the owner). Buttons: `src/components/AdminButton.astro`.
- **Run `git pull` before working locally**, since admin mode commits straight to GitHub.

By hand (Markdown files):
- Diary: `src/content/diary/2026-12-04-title.md` with `title`, `date`, optional `mood`.
- Review: `src/content/reviews/name.md` with `title`, `category` (`movie` | `music` | `clothes`), `rating` (0-5, halves allowed), `date`, optional `creator`.
- Project: `src/content/projects/name.md` with `title`, `summary`, `tech` (list), `date`, optional `repo`, `url`, `featured`.
- Photo: image file plus `src/content/photos/2026-12-04-name.md` with `image` (the file name), `caption`, `date`.
- `draft: true` hides any entry from the live site.

## Waiting on Rhett (content checklist)
Ask for these over time; he can also add them himself in the editor.
- [ ] Resume: jobs (title, company, dates, 2-4 points), school/degree/grad date, skills by group, optional PDF
- [ ] Confirm or rewrite the tagline and the two "Now" lines
- [ ] Headshot to replace the RH monogram (optional)
- [ ] Projects, once the samples exist: name, summary, tech, links, screenshot
- [ ] LinkedIn and any other profile links (Upwork, Fiverr...)
- [ ] Confirm or rewrite the personal-side intro
- [ ] First diary entry, first reviews, first photos
- [ ] Extra personal sections? (art, gym: listed interests with no section yet)
- [ ] Custom domain? (~$10-12/yr; free subdomain for now)
- [x] Contact email set (2026-12-04)
- [x] Location: "Amarillo, TX" (2026-12-04)

## Current status
- 2026-12-04: Phase 1 built and pushed. Live at https://rmhill18.github.io/personal-website/. Contact email set.
- 2026-12-04: UI cleanup: sticky header, hero with monogram and buttons, project cards, star ratings, diary/review rows, friendlier empty states, light and dark themes, phone layout checked.
- Next: Rhett supplies content (see the checklist in the last session): resume, about text, photo, projects, links, first diary/review/photos.
- Preview for comments: claude.ai artifact 51c8468c-6b9b-40bf-a6aa-cdcce193a1a9, built with `PUBLIC_SHOW_DRAFTS=1 npx astro build --base / --outDir <dir>` and bundled into one hash-routed page.
- 2026-12-05: Added the site editor (/admin/, Sveltia CMS with token sign-in), editor-only + New / Edit buttons, photos as entries, site text and resume moved to JSON.
- 2026-12-05: Replaced the /admin/ editor with admin mode built into the site (Rhett wanted to add things directly on the site). Tested every save path against a mocked GitHub API.
