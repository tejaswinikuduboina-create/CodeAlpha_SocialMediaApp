const express = require('express');
const session = require('express-session');
const bcrypt = require('bcryptjs');
const db = require('./db');
const app = express();

app.use(express.json());
app.use(express.static('public'));
app.use(session({ secret: 'change-this', resave: false, saveUninitialized: false }));

function requireLogin(req, res, next) {
  if (!req.session.userId) return res.status(401).json({ message: 'Please log in first' });
  next();
}

app.post('/api/register', (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) return res.status(400).json({ message: 'Fill both fields' });
  try {
    db.prepare('INSERT INTO users (username, password) VALUES (?, ?)')
      .run(username, bcrypt.hashSync(password, 10));
    res.json({ message: 'Registered! Now log in.' });
  } catch {
    res.status(400).json({ message: 'Username already taken' });
  }
});

app.post('/api/login', (req, res) => {
  const { username, password } = req.body;
  const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username || '');
  if (!user || !bcrypt.compareSync(password || '', user.password)) {
    return res.status(401).json({ message: 'Wrong username or password' });
  }
  req.session.userId = user.id;
  res.json({ message: 'Welcome ' + user.username });
});

app.post('/api/posts', requireLogin, (req, res) => {
  const content = (req.body.content || '').trim();
  if (!content) return res.status(400).json({ message: 'Write something first' });
  db.prepare('INSERT INTO posts (user_id, content) VALUES (?, ?)').run(req.session.userId, content);
  res.json({ message: 'Posted!' });
});

app.get('/api/posts', (req, res) => {
  res.json(db.prepare(`
    SELECT posts.id, posts.user_id, posts.content, users.username,
      (SELECT COUNT(*) FROM likes WHERE post_id = posts.id) AS likes,
      (SELECT COUNT(*) FROM follows WHERE following_id = posts.user_id) AS followers
    FROM posts JOIN users ON users.id = posts.user_id
    ORDER BY posts.id DESC
  `).all());
});

app.post('/api/posts/:id/comments', requireLogin, (req, res) => {
  const content = (req.body.content || '').trim();
  if (!content) return res.status(400).json({ message: 'Write a comment first' });
  db.prepare('INSERT INTO comments (post_id, user_id, content) VALUES (?, ?, ?)')
    .run(req.params.id, req.session.userId, content);
  res.json({ message: 'Comment added!' });
});

app.get('/api/posts/:id/comments', (req, res) => {
  res.json(db.prepare(`
    SELECT comments.content, users.username
    FROM comments JOIN users ON users.id = comments.user_id
    WHERE comments.post_id = ? ORDER BY comments.id
  `).all(req.params.id));
});

app.post('/api/posts/:id/like', requireLogin, (req, res) => {
  const me = req.session.userId;
  const removed = db.prepare('DELETE FROM likes WHERE user_id = ? AND post_id = ?').run(me, req.params.id);
  if (!removed.changes) db.prepare('INSERT INTO likes VALUES (?, ?)').run(me, req.params.id);
  res.json({ message: removed.changes ? 'Unliked' : 'Liked!' });
});

app.post('/api/users/:id/follow', requireLogin, (req, res) => {
  const me = req.session.userId;
  if (me === Number(req.params.id)) return res.status(400).json({ message: "You can't follow yourself" });
  const removed = db.prepare('DELETE FROM follows WHERE follower_id = ? AND following_id = ?').run(me, req.params.id);
  if (!removed.changes) db.prepare('INSERT INTO follows VALUES (?, ?)').run(me, req.params.id);
  res.json({ message: removed.changes ? 'Unfollowed' : 'Followed!' });
});

app.get('/api/users/:id', (req, res) => {
  const user = db.prepare(`
    SELECT id, username, bio,
      (SELECT COUNT(*) FROM posts WHERE user_id = users.id) AS posts,
      (SELECT COUNT(*) FROM follows WHERE following_id = users.id) AS followers,
      (SELECT COUNT(*) FROM follows WHERE follower_id = users.id) AS following
    FROM users WHERE id = ?
  `).get(req.params.id);
  if (!user) return res.status(404).json({ message: 'User not found' });
  res.json(user);
});

app.post('/api/profile', requireLogin, (req, res) => {
  db.prepare('UPDATE users SET bio = ? WHERE id = ?').run(req.body.bio || '', req.session.userId);
  res.json({ message: 'Bio saved!' });
});

app.listen(3000, () => console.log('http://localhost:3000'));
