// "Hire me" opens a panel, because a plain mail link does nothing on computers without an email app
{
const to = 'zuzupradeep@gmail.com', su = encodeURIComponent('DevOps role'), d = document.createElement('dialog');
d.id = 'hire'; d.setAttribute('aria-labelledby', 'hiret');
d.innerHTML = `<h2 id="hiret">Let's talk</h2><p>Choose how you want to email me.</p><div class="ways">
<a class="btn main" target="_blank" rel="noopener" href="https://mail.google.com/mail/?view=cm&fs=1&to=${to}&su=${su}">Open in Gmail</a>
<a class="btn" target="_blank" rel="noopener" href="https://outlook.office.com/mail/deeplink/compose?to=${to}&subject=${su}">Open in Outlook</a>
<a class="btn" href="mailto:${to}?subject=${su}">Use my email app</a>
<button class="btn" type="button" id="hirecopy">Copy the address</button></div><p class="addr">${to}</p><button type="button" class="shut" aria-label="Close">Close</button>`;
document.body.append(d);
const copy = d.querySelector('#hirecopy');
copy.onclick = async () => { try { await navigator.clipboard.writeText(to); copy.textContent = 'Copied'; } catch { getSelection().selectAllChildren(d.querySelector('.addr')); copy.textContent = 'Selected, now copy it'; } };
d.querySelector('.shut').onclick = () => d.close();
d.addEventListener('click', e => { if (e.target === d) d.close(); });
document.querySelectorAll('a[href^="mailto:"]').forEach(a => { if (d.contains(a)) return; a.addEventListener('click', e => { if (!d.showModal) return; e.preventDefault(); copy.textContent = 'Copy the address'; d.showModal(); }); });
}
