function notFound(req, res) {
  res.status(404).json({ error: 'Endpoint tidak ditemukan' });
}

function errorHandler(err, req, res, _next) {
  console.error(err);

  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Format JSON tidak valid' });
  }
  if (err.code === 'P2002') {
    return res.status(409).json({ error: 'Data sudah ada (duplikat)' });
  }
  if (err.code === 'P2025') {
    return res.status(404).json({ error: 'Data tidak ditemukan' });
  }

  const status = err.status || 500;
  const message = status === 500 ? 'Terjadi kesalahan server' : err.message;
  res.status(status).json({ error: message });
}

module.exports = { notFound, errorHandler };