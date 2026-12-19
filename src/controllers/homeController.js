function home(req, res) {
  return res.status(200).type('text/plain').send('Yash Window Working!!');
}

module.exports = { home };
