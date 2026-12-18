// Runtime wiring for the two landing page links and the film.
(() => {
  const hint = document.getElementById('dashboardInfo');
  const raw = String(window.LAWLOCK_CONFIG?.dashboardUrl || '').trim();
  function dashboardURL(value) {
    if (!value || value[0] === '#' || value[0] === '?') return '';
    try {
      const url = new URL(value, document.baseURI);
      if (url.username || url.password) return '';
      const local = ['127.0.0.1','localhost','[::1]'].includes(url.hostname);
      if (url.protocol === 'https:' ||
          (url.protocol === 'http:' && (local || url.origin === location.origin))) return url.href;
      if (location.protocol === 'file:' && url.protocol === 'file:' && !value.includes(':')) return url.href;
    } catch {}
    return '';
  }
  const link = dashboardURL(raw);
  if (raw && !link) console.warn('Check the dashboard URL in config.js. Showing the demo instead.');
  document.querySelectorAll('.dashboard-link').forEach(button => {
    if (link) {
      button.href = link;
      button.target = '_blank';
      button.rel = 'noopener noreferrer';
      button.title = 'Open dashboard in a new tab';
      return;
    }
    button.setAttribute('aria-haspopup','dialog');
    button.setAttribute('aria-controls',hint.id);
    button.addEventListener('click', event => {
      event.preventDefault();
      menu(false);
      if (!hint.open) hint.showModal();
    });
  });
  hint.addEventListener('click', event => { if (event.target === hint) hint.close(); });
  document.getElementById('dashboardDemo').addEventListener('click', event => {
    event.preventDefault();
    hint.close();
    document.getElementById('start').click();
  });

  // Preserve optional captions when a colleague opens index.html directly from disk.
  const movie = document.getElementById('movie');
  const track = movie.querySelector('track');
  track.src = location.protocol === 'file:' ? 'data:text/vtt;base64,V0VCVlRUCgowMDowMDowMC4wMDAgLS0+IDAwOjAwOjAxLjgwMApbQSBtZWNoYW5pY2FsIGNsb2NrIGZsaXBzIHRvIG1pZG5pZ2h0Ll0KCjAwOjAwOjAxLjgwMCAtLT4gMDA6MDA6MDMuODAwClRoZSBsYXcgY2hhbmdlZC4KCjAwOjAwOjAzLjgwMCAtLT4gMDA6MDA6MDUuODAwCllvdXIgY29kZSBkaWRu4oCZdC4KCjAwOjAwOjA1LjgwMCAtLT4gMDA6MDA6MDguODAwCkNvbm5lY3QgeW91ciBHaXRIdWIgcmVwby4KT25lIHNjYW4gY3JlYXRlcyBhIGxhdy5sb2NrIHByb2ZpbGUuCgowMDowMDowOC44MDAgLS0+IDAwOjAwOjEyLjIwMApsYXcubG9jayB0cmFja3MgbGVnYWwgY2hhbmdlcy4KUmVwbGF5IG9mIGEgbmV3IG9ubGluZSB3aXRoZHJhd2FsIHJ1bGUuCgowMDowMDoxMi4yMDAgLS0+IDAwOjAwOjE0LjQwMApHaXRIdWIgaXNzdWUgIzIzIGZsYWdzIGEgbWlzc2luZyBvcHRpb24KYXQgbGluZSA4NiBvZiBvcmRlcnMudHN4LgoKMDA6MDA6MTQuNDAwIC0tPiAwMDowMDoxNy4yMDAKQWRkIG9ubGluZSB3aXRoZHJhd2FsIGZvciBlbGlnaWJsZSBvcmRlcnMuCgowMDowMDoxNy4yMDAgLS0+IDAwOjAwOjIwLjAwMApsYXcubG9jay4gRm9yIEF1c3RyaWFuIHdlYnNob3BzLgpbTXVzaWMgcmVzb2x2ZXMuXQo=' : track.dataset.src;
  if (matchMedia('(max-width:600px) and (orientation:portrait)').matches) {
    movie.poster = 'film/poster-mobile.jpg';
  }
  movie.addEventListener('loadedmetadata', () => {
    movie.style.aspectRatio = movie.videoWidth + ' / ' + movie.videoHeight;
  });
})();
