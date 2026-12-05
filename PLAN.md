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
- Contact email shown on the site: rmhill529@yahoo.com (approved by Rhett 2026-12-04). Other links and resume details come later.

## Stack
- **Astro 7**, a static site generator. Every entry is a Markdown file, so adding a diary post or review means adding one file.
- Content collections (`src/content.config.ts`): `projects`, `diary`, `reviews`. Entries with `draft: true` show only in `npm run dev`.
- Photos: drop image files in `src/assets/photos/`. The file name becomes the caption (`canyon-sunset.jpg` → "Canyon sunset").
- Site-wide details (name, tagline, links) live in `src/site.ts`. Resume content lives in `src/resume.ts`.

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
- Diary: `src/content/diary/2026-12-04-title.md` with `title`, `date`.
- Review: `src/content/reviews/name.md` with `title`, `category` (`movie` | `music` | `clothes`), `rating` (0–5, halves allowed), `date`.
- Project: `src/content/projects/name.md` with `title`, `summary`, `tech` (list), `date`, optional `repo`, `url`, `featured`.
- Run `npm run dev` to preview, then commit and push. The site redeploys in about a minute.

## Current status
- 2026-12-04: Phase 1 built and pushed. Live at https://rmhill18.github.io/personal-website/. Contact email set.
- 2026-12-04: UI cleanup: sticky header, hero with monogram and buttons, project cards, star ratings, diary/review rows, friendlier empty states, light and dark themes, phone layout checked.
- Next: Rhett supplies content (see the checklist in the last session): resume, about text, photo, projects, links, first diary/review/photos.
- Preview for comments: claude.ai artifact 51c8468c-6b9b-40bf-a6aa-cdcce193a1a9, built with `PUBLIC_SHOW_DRAFTS=1 npx astro build --base / --outDir <dir>` and bundled into one hash-routed page.
