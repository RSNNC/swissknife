const d = document.getElementById('prenota');
for (const b of document.querySelectorAll('[data-apri]')) b.addEventListener('click', () => d.showModal());
for (const b of document.querySelectorAll('[data-chiudi]')) b.addEventListener('click', () => d.close());
