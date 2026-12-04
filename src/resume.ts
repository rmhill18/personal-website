// Resume content. Sections with no entries are hidden on the page.
export const resume = {
  summary: '',
  experience: [] as { role: string; org: string; when: string; points: string[] }[],
  education: [] as { school: string; degree: string; when: string; notes?: string }[],
  skills: [] as { group: string; items: string[] }[],
  pdf: '', // e.g. 'resume.pdf' after putting the file in /public
};
