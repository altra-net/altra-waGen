const bcrypt = require('bcryptjs');
const { User } = require('../models');

exports.showLogin = (req, res) => {
  if (req.session && req.session.userId) return res.redirect('/');
  res.render('login', { error: null });
};

exports.login = async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.render('login', { error: 'Username dan password wajib diisi.' });
    }

    const user = await User.findOne({ where: { username: username.trim() } });
    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.render('login', { error: 'Username atau password salah.' });
    }

    req.session.userId = user.id;
    req.session.username = user.username;
    return res.redirect('/');
  } catch (err) {
    console.error('[Auth] Login error:', err.message);
    return res.render('login', { error: 'Terjadi kesalahan server saat login.' });
  }
};

exports.changePassword = async (req, res) => {
  try {
    const { oldPassword, newPassword } = req.body;
    if (!oldPassword || !newPassword || newPassword.length < 6) {
      return res.status(400).json({
        status: false,
        message: 'Password baru minimal 6 karakter.'
      });
    }

    const user = await User.findByPk(req.session.userId);
    if (!user) {
      return res.status(404).json({ status: false, message: 'User tidak ditemukan.' });
    }

    if (!(await bcrypt.compare(oldPassword, user.password))) {
      return res.status(400).json({ status: false, message: 'Password lama salah.' });
    }

    user.password = await bcrypt.hash(newPassword, 10);
    await user.save();
    return res.json({ status: true, message: 'Password berhasil diperbarui.' });
  } catch (err) {
    return res.status(500).json({ status: false, message: err.message });
  }
};

exports.logout = (req, res) => {
  req.session.destroy(() => {
    res.clearCookie('altra_wagen_sid');
    res.redirect('/login');
  });
};
