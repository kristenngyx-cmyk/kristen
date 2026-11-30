const express = require('express');
const sql = require('mssql');

const app = express();
app.use(express.json()); 

require('dotenv').config({
    path: '../../.env'
});

const dbConfig = {
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  server: process.env.DB_SERVER,
  database: process.env.DB_DATABASE,
  options: {
    encrypt: false,
    trustServerCertificate: true
  }
};

const poolPromise = new sql.ConnectionPool(dbConfig)
  .connect()
  .catch(err => {
    console.error('Failed to connect to database', err);
    process.exit(1);
  });

const SMALLMONEY_MAX = 214748.3647;
const SMALLMONEY_MIN = -214748.3648;

function parseKey(req, res) {
  const isbn = String(req.params.isbn).toUpperCase();
  const copyNo = Number(req.params.copyNo);

  if (!/^\d{9}[\dX]$/.test(isbn)) {
    res.status(400).json({ error: 'ISBN must be 10 characters (9 digits followed by a digit or X)' });
    return null;
  }
  if (!Number.isInteger(copyNo) || copyNo < 0 || copyNo > 255) {
    res.status(400).json({ error: 'copyNo must be an integer between 0 and 255' });
    return null;
  }
  return { isbn, copyNo };
}

function keyedRequest(pool, key) {
  return pool.request()
    .input('isbn', sql.Char(10), key.isbn)
    .input('copyNo', sql.TinyInt, key.copyNo);
}

app.get('/books/:isbn/copies/:copyNo', async (req, res) => {
  const key = parseKey(req, res);
  if (!key) return;

  try {
    const pool = await poolPromise;
    const result = await keyedRequest(pool, key).query(
      'SELECT ISBN, CopyNo, RentalRate, Status FROM BookCopy ' +
      'WHERE ISBN = @isbn AND CopyNo = @copyNo'
    );
    if (result.recordset.length === 0) {
      return res.status(404).json({ error: 'Not found' });
    }
    res.status(200).json(result.recordset[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error' });
  }
});

app.put('/books/:isbn/copies/:copyNo', async (req, res) => {
  const key = parseKey(req, res);
  if (!key) return;

  const rentalRate = req.body ? req.body.rentalRate : undefined;
  if (
    typeof rentalRate !== 'number' ||
    !Number.isFinite(rentalRate) ||
    rentalRate < 0 ||
    rentalRate > SMALLMONEY_MAX
  ) {
    return res.status(400).json({ error: 'rentalRate must be a non-negative number' });
  }

  try {
    const pool = await poolPromise;
    const result = await keyedRequest(pool, key)
      .input('rentalRate', sql.SmallMoney, rentalRate)
      .query(
        'UPDATE BookCopy SET RentalRate = @rentalRate ' +
        'OUTPUT INSERTED.ISBN, INSERTED.CopyNo, INSERTED.RentalRate, INSERTED.Status ' +
        'WHERE ISBN = @isbn AND CopyNo = @copyNo'
      );
    if (result.recordset.length === 0) {
      return res.status(404).json({ error: 'Not found' });
    }
    res.status(200).json(result.recordset[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error' });
  }
});

app.delete('/books/:isbn/copies/:copyNo', async (req, res) => {
  const key = parseKey(req, res);
  if (!key) return;

  try {
    const pool = await poolPromise;
    const result = await keyedRequest(pool, key).query(
      'DELETE FROM BookCopy WHERE ISBN = @isbn AND CopyNo = @copyNo'
    );
    if (result.rowsAffected[0] === 0) {
      return res.status(404).json({ error: 'Not found' });
    }
    res.status(204).send();
  } catch (err) {
    console.error(err);
    if (err.number === 547) {
      return res.status(409).json({ error: 'Copy is referenced by other records and cannot be deleted' });
    }
    res.status(500).json({ error: 'Database error' });
  }
});

process.on('SIGINT', async () => {
  try { (await poolPromise).close(); } finally { process.exit(0); }
});

const PORT = 3000;
app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
