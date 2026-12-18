// Runtime wiring for the dashboard links and the film.
(() => {
  // Every action on this page opens the dashboard in the same tab.
  const raw = String(window.LAWLOCK_CONFIG?.dashboardUrl || '').trim();
  let link = '';
  try {
    const url = new URL(raw || '/app/', document.baseURI);
    if (!url.username && !url.password && (url.protocol === 'https:' || url.origin === location.origin)) link = url.href;
  } catch {}
  if (link) document.querySelectorAll('.dashboard-link').forEach(a => { a.href = link; });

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
