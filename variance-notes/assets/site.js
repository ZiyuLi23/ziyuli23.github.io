// Shared footer: links the nine projects and the homepage projects list.
export const PROJECTS = [
  { slug: 'forecast-copilot', name: 'Forecast Copilot', icon: 'chart' },
  { slug: 'inference-margin', name: 'Inference Margin', icon: 'bolt' },
  { slug: 'accrual-detective', name: 'Accrual Detective', icon: 'check' },
  { slug: 'headcount-aop', name: 'Headcount & AOP', icon: 'user' },
  { slug: 'evm-dashboard', name: 'Earned Value', icon: 'gauge' },
  { slug: 'schedule-risk', name: 'Schedule Risk', icon: 'dice' },
  { slug: 'variance-notes', name: 'Variance Notes', icon: 'pen' },
  { slug: 'kitchen-table-finance', name: 'Kitchen-Table Finance', icon: 'home' },
  { slug: 'hydrogen-lcoh', name: 'Cost of Hydrogen', icon: 'drop' },
];
export function mountFooter(current) {
  const f = document.querySelector('footer');
  if (!f) return;
  f.innerHTML = `
    <div class="family">${PROJECTS.map(p => `
      <a href="/${p.slug}/"${p.slug === current ? ' aria-current="page"' : ''}>
        ${p.name}</a>`).join('')}
    </div>
    <div>Built by <a href="/#projects">Zoe Li</a> · MIT License · All sample data is synthetic.</div>`;
}
