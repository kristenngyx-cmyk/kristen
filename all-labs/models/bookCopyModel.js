const sql = require('mssql');
const dbConfig = require('../dbConfig');

async function keyedRequest(isbn, copyNo) {
  const pool = await sql.connect(dbConfig);
  return pool.request()
    .input('isbn', sql.Char(10), isbn)
    .input('copyNo', sql.TinyInt, copyNo);
}

async function getCopy(isbn, copyNo) {
  const request = await keyedRequest(isbn, copyNo);
  const result = await request.query(
    'SELECT ISBN, CopyNo, RentalRate, Status FROM BookCopy ' +
    'WHERE ISBN = @isbn AND CopyNo = @copyNo'
  );
  return result.recordset[0] || null;
}

async function updateRate(isbn, copyNo, rentalRate) {
  const request = await keyedRequest(isbn, copyNo);
  const result = await request
    .input('rentalRate', sql.SmallMoney, rentalRate)
    .query(
      'UPDATE BookCopy SET RentalRate = @rentalRate ' +
      'OUTPUT INSERTED.ISBN, INSERTED.CopyNo, INSERTED.RentalRate, INSERTED.Status ' +
      'WHERE ISBN = @isbn AND CopyNo = @copyNo'
    );
  return result.recordset[0];
}

async function deleteCopy(isbn, copyNo) {
  const request = await keyedRequest(isbn, copyNo);
  const result = await request.query(
    'DELETE FROM BookCopy WHERE ISBN = @isbn AND CopyNo = @copyNo'
  );
  return result.rowsAffected[0];
}

async function checkAvailable(isbn, copyNo) {
  const request = await keyedRequest(isbn, copyNo);
  const result = await request.query(
    'SELECT Status FROM BookCopy WHERE ISBN = @isbn AND CopyNo = @copyNo'
  );
  if (result.recordset.length === 0) return null;
  return result.recordset[0].Status === 'D';
}

async function markRented(isbn, copyNo) {
  const request = await keyedRequest(isbn, copyNo);
  await request.query("UPDATE BookCopy SET Status = 'M' WHERE ISBN = @isbn AND CopyNo = @copyNo");
}

async function markReturned(isbn, copyNo) {
  const request = await keyedRequest(isbn, copyNo);
  await request.query("UPDATE BookCopy SET Status = 'D' WHERE ISBN = @isbn AND CopyNo = @copyNo");
}

async function addCopy(isbn, copyNo, rentalRate) {
  let connection;
  try {
    connection = await sql.connect(dbConfig);
    const result = await connection.request()
      .input('isbn', sql.Char(10), isbn)
      .input('copyNo', sql.TinyInt, copyNo)
      .input('rentalRate', sql.SmallMoney, rentalRate)
      .query(`INSERT INTO BookCopy
                (ISBN, CopyNo, RentalRate, Status, DateIn)
              OUTPUT INSERTED.*
              VALUES (@isbn, @copyNo, @rentalRate, 'D',
                      CAST(GETDATE() AS date))`);
    return result.recordset[0];
  } finally {
    if (connection) await connection.close();
  }
}

module.exports = { getCopy, updateRate, deleteCopy, checkAvailable, markRented, markReturned, addCopy };
