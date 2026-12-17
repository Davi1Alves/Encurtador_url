import express from 'express';
import ejs from 'ejs';
import bodyParser from 'body-parser';
import { nanoid } from 'nanoid';
import knex from 'knex';
import dotenv from 'dotenv/config';

const app = express();

const db = knex({client:'mysql2', connection:{
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    host: process.env.DB_HOST
} });

const PORT = 3000;

app.use(bodyParser.urlencoded({extended:true}));


function normalizarUrl(url) {
    if (!url) return null;

    const texto = url.trim();

    try {
        const newUrl = new URL(texto);

        if (newUrl.protocol !== 'http:' && newUrl.protocol !== 'https:') return null;
        if (!newUrl.hostname.includes('.')) return null;

        return newUrl.href;
    }
    catch (error) {
        return null;
    }
}
async function inserirComAlias(url, tentativas = 5) {
  for (let i = 0; i < tentativas; i++) {
    const alias = nanoid(7);

    try {
      await db('urls').insert({ url, alias });
      return alias;
    } catch (err) {
      if (err.code !== 'ER_DUP_ENTRY') throw err;
    }
  }

  throw new Error('Não foi possível gerar um alias único');
}

app.post('/', async (req, res) => {
  const url = normalizarUrl(req.body.url);

  if (!url) {
    return ejs.renderFile(
      'index.ejs',
      { name: 'Davi', link: null, erro: 'URL inválida. Exemplo: https://google.com' },
      (err, html) => res.status(400).send(html)
    );
  }

  try {
    const alias = await inserirComAlias(url);
    const link = `http://localhost:${PORT}/${alias}`;

    ejs.renderFile('index.ejs', { name: 'Davi', link, erro: null }, (err, html) => {
      res.send(html);
    });
  } catch (err) {
    console.error(err);
    res.status(500).send('Erro ao salvar');
  }
});

app.get('/', (req, res) => {
  ejs.renderFile('index.ejs', { name: 'Davi', link: null, erro: null }, (err, html) => {
    res.send(html);
  });
});

app.get('/:alias', (req, res) => {
    db('urls')
        .where({ alias: req.params.alias })
        .first()
        .then(row => {
            if (!row) {
                return res.status(404).send('Link não encontrado');
            }

            return db('urls')
                .where({ alias: req.params.alias })
                .increment('cliques', 1)
                .then(() => res.redirect(row.url));
        })
        .catch(err => {
            console.log(err);
            res.status(500).send('Erro no servidor');
        });
});

app.listen(PORT, () => {
    console.log(`Servidor rodando na porta ${PORT}`);
});


