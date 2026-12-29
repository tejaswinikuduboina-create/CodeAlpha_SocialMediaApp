async function post(url, body) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body || {})
  });
  const data = await res.json();
  document.getElementById('msg').textContent = data.message;
  return res.ok;
}

function send(action) {
  post('/api/' + action, {
    username: document.getElementById('username').value,
    password: document.getElementById('password').value
  });
}

async function createPost() {
  const box = document.getElementById('content');
  if (await post('/api/posts', { content: box.value })) {
    box.value = '';
    loadPosts();
  }
}

function saveBio() {
  post('/api/profile', { bio: document.getElementById('bio').value });
}

async function showProfile(id) {
  const u = await (await fetch('/api/users/' + id)).json();
  document.getElementById('profile').textContent =
    u.username + ' | ' + (u.bio || 'No bio yet') + ' | Posts: ' + u.posts +
    ' | Followers: ' + u.followers + ' | Following: ' + u.following;
}

function makeButton(label, onClick) {
  const button = document.createElement('button');
  button.textContent = label;
  button.onclick = onClick;
  return button;
}

async function toggle(url) {
  if (await post(url)) loadPosts();
}

async function loadPosts() {
  const posts = await (await fetch('/api/posts')).json();
  const list = document.getElementById('posts');
  list.textContent = '';
  for (const item of posts) {
    const div = document.createElement('div');
    div.className = 'post';
    const p = document.createElement('p');
    p.textContent = item.username + ': ' + item.content;
    p.style.cursor = 'pointer';
    p.onclick = () => showProfile(item.user_id);

    const comments = document.createElement('ul');
    const input = document.createElement('input');
    input.placeholder = 'Write a comment';
    const comment = makeButton('Comment', async () => {
      if (await post('/api/posts/' + item.id + '/comments', { content: input.value })) loadPosts();
    });
    const like = makeButton('Like (' + item.likes + ')', () => toggle('/api/posts/' + item.id + '/like'));
    const follow = makeButton('Follow / Unfollow (' + item.followers + ' followers)',
      () => toggle('/api/users/' + item.user_id + '/follow'));

    div.append(p, like, follow, comments, input, comment);
    list.appendChild(div);
    loadComments(item.id, comments);
  }
}

async function loadComments(postId, list) {
  const res = await fetch('/api/posts/' + postId + '/comments');
  for (const c of await res.json()) {
    const li = document.createElement('li');
    li.textContent = c.username + ': ' + c.content;
    list.appendChild(li);
  }
}

loadPosts();
