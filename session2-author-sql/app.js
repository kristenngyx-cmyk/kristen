require('dotenv').config();

const express = require('express');
const app = express();
const sql = require('mssql');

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



app.get('/authors', async (req, res) => {
    let connection;
    try{
        connection = await sql.connect(dbConfig);
        const result = await connection.request().query('SELECT AuthorID, Name FROM Author');
        res.status(200).json(result.recordset);
    }
    catch (error) {
        console.error('Database connection failed.', error.message)
        res.status(500).json({error: 'Database connection failed'});
    }
    finally{
        if (connection) {
            await connection.close();
        }
    }
} )

app.get('/authors/:id', async (req, res) => {
    const authorID = parseInt (req.params.id);
    if(isNaN(authorID)) {
        return res.status(400).json({error: 'Invalid author ID'});
    }
    let connection;
    try{
        connection = await sql.connect(dbConfig);
        const request = connection.request();
        request.input('id', sql.Int, authorID)

        const result = await request.query('SELECT AuthorID, Name FROM Author WHERE AuthorID = @id');

        if(result.recordset.length === 0){
         return res.status(404).json({error: 'Author not found'});
        }
        res.status(200).json(result.recordset[0]);
    }catch (err) {
        console.error('Database connection failed:', err);
        res.status(500).json({error: 'Database connection failed'});
    }
    finally {
        if (connection) {
            await connection.close();
        }
    }
} )

app.post('/echo-test/:id', async (req, res)=> {
    const id = req.params.id
    const queryParams = req.query;
    const data = req.body;

    res.status(200).json({id, data});
} )

app.post('/authors', async (req, res)=> {
    const {id, name} = req.body;
    let connection;
    try{
        connection = await sql.connect(dbConfig);
        const request = connection.request();
        request.input('id', id);
        request.input('name', name);
    const result = await request.query(
        'INSERT INTO Author (AuthorID, Name) OUTPUT INSERTED. * VALUES (@id, @name)'
    );
    res.status(201).json(result.recordset[0]);
    } catch (err) {
        console.error(err);
        res.status(500).json({error: 'Internal server error'});
    } finally {
        if (connection) {
            try {
                await connection.close();
            } catch (closeErr) {
                console.error('Error closing connection:', closeErr);
            }
        }
    }
})
app.listen(3000, () => {
console.log('Listening on port 3000');
});
