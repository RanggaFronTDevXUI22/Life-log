function badRequest(message) {
  const err = new Error(message);
  err.status = 400;
  return err;
}

function parseId(value) {
  const id = Number(value);
  if (!Number.isInteger(id)) throw badRequest('ID tidak valid');
  return id;
}

module.exports = { badRequest, parseId };