const blogList = document.querySelector('#blog-list');
document.querySelector('#year').textContent = new Date().getFullYear();

function formatDate(value) {
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime())
    ? value
    : new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'long', year: 'numeric' }).format(date);
}

function showPosts(posts) {
  blogList.replaceChildren();
  if (!Array.isArray(posts) || posts.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'empty';
    empty.textContent = 'Noch keine Beiträge veröffentlicht.';
    blogList.append(empty);
    return;
  }

  [...posts]
    .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')))
    .forEach(post => {
      const article = document.createElement('article');
      article.className = 'blog-post';
      if (post.image) {
        const image = document.createElement('img');
        image.src = post.image;
        image.alt = '';
        image.loading = 'lazy';
        article.append(image);
      }

      const body = document.createElement('div');
      body.className = 'blog-post-body';
      const date = document.createElement('time');
      date.dateTime = post.date || '';
      date.textContent = formatDate(post.date || '');
      const title = document.createElement('h3');
      title.textContent = post.title || 'Ohne Titel';
      const content = document.createElement('p');
      content.textContent = post.content || '';
      body.append(date, title, content);
      article.append(body);
      blogList.append(article);
    });
}

async function loadPosts() {
  try {
    const response = await fetch('/api/posts', { headers: { Accept: 'application/json' } });
    if (!response.ok) throw new Error('Beiträge konnten nicht geladen werden.');
    const data = await response.json();
    showPosts(Array.isArray(data) ? data : data.posts);
  } catch {
    const error = document.createElement('p');
    error.className = 'empty';
    error.textContent = 'Beiträge sind gerade nicht erreichbar.';
    blogList.replaceChildren(error);
  }
}

loadPosts();
