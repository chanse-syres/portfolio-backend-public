// Controllers for the Video Game Collection

import 'dotenv/config';
import express from 'express';
import * as games from './games-model.mjs';
import cors from 'cors';
import { collectionAccess } from './collection-access.mjs';
import nodemailer from 'nodemailer'; // ########################################################Added 11/15/2025
import { registerContactRoutes } from './contact-controller.mjs'; // ########################################################Added 11/16/2025

// ✅ ADD THESE (you’ll create/ensure these exports exist in order-controller.mjs)
import {
  registerOrderRoutes,
  registerOrderWebhookRoute
} from './order-controller.mjs';
// ✅ ADD THESE (end)

const PORT = process.env.PORT || 3000;
const app = express();

const allow = (process.env.SITE_ORIGIN || '')
  .split(',')
  .map(s => s.trim())
  .filter(Boolean);

app.use(cors({
  origin: allow.length ? allow : '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE']
}));

// Configured Nodemailer transporter for Brevo SMTP ############################# Added 11/15/2025
const mailer = nodemailer.createTransport({
  host: (process.env.SMTP_HOST || '').trim(),
  port: Number((process.env.SMTP_PORT || '587').trim()),
  secure: false,
  auth: {
    user: (process.env.SMTP_USER || '').trim(),
    pass: (process.env.SMTP_PASS || '').trim()
  },
  authMethod: 'LOGIN',
  logger: process.env.NODE_ENV !== 'production',
  debug: process.env.NODE_ENV !== 'production'
});
// nodemailer #################################################################### Added 11/15/2025 (end)

// ✅ IMPORTANT: Stripe webhook must be registered BEFORE body parsers
registerOrderWebhookRoute(app, mailer);
// ✅ IMPORTANT: Stripe webhook must be registered BEFORE body parsers (end)

// ✅ IMPORTANT: moved from line 29 01/18/2026
app.use('/videoGames', collectionAccess);
app.use(express.json()); //
app.use(express.urlencoded({ extended: true })); // REST needs JSON MIME type. ############################################ changed from app.use(express.json()); to app.use(express.urlencoded({ extended: true })) on 11/15/2025
// ✅ IMPORTANT: moved from line 30 01/18/2026

registerContactRoutes(app, mailer); // ######################################################## Added 11/16/2025

// ✅ Normal Stripe routes (create checkout session, etc.)
registerOrderRoutes(app, mailer);
// ✅ Normal Stripe routes (create checkout session, etc.)

app.get('/', (req, res) => {
  res.send('Portfolio backend is live!');
});

// CREATE controller ******************************************
app.post('/videoGames', (req, res) => { 
    games.createGame(
        req.body.title, 
        req.body.year, 
        req.body.genre,
        req.body.platforms
    )
    .then(game => {
        console.log(`"${game.title}" was added to the collection.`);
        res.status(201).json(game);
    })
    .catch(error => {
        console.log(error);
        res.status(400).json({ Error: 'Error while adding the game.' });
    });
});


// RETRIEVE controller (all games) ****************************************************
app.get('/videoGames', (req, res) => {
    games.retrieveGames()
        .then(allGames => {
            if (allGames.length > 0) {
                console.log(`All games were retrieved from the collection.`);
                res.json(allGames);
            } else {
                res.status(404).json({ Error: 'No games found in the collection.' });
            }
        })
        .catch(error => {
            console.log(error);
            res.status(400).json({ Error: 'Error while retrieving games.' });
        });
});

// RETRIEVE controller (single game by ID) *****************************
app.get('/videoGames/:_id', (req, res) => {
    games.retrieveGameByID(req.params._id)
        .then(game => {
            if (game) {
                console.log(`Game "${game.title}" retrieved by ID.`);
                res.json(game);
            } else {
                res.status(404).json({ Error: 'Game not found with the given ID.' });
            }
        })
        .catch(error => {
            console.log(error);
            res.status(400).json({ Error: 'Error while retrieving the game.' });
        });
});

// UPDATE controller **************************************************
app.put('/videoGames/:_id', (req, res) => {
    games.updateGame(
        req.params._id, 
        req.body.title, 
        req.body.year, 
        req.body.genre,
        req.body.platforms
    )
    .then(game => {
        if (game) {
            console.log(`Game "${game.title}" was updated.`);
            res.json(game);
        } else {
            res.status(404).json({ Error: 'Game not found or could not be updated.' });
        }
    })
    .catch(error => {
        console.log(error);
        res.status(400).json({ Error: 'Error while updating the game.' });
    });
});

// DELETE controller **************************************************
app.delete('/videoGames/:_id', (req, res) => {
    games.deleteGameById(req.params._id)
        .then(deletedCount => {
            if (deletedCount === 1) {
                console.log(`Game with ID ${req.params._id} was deleted.`);
                res.status(200).json({ Success: 'Game successfully deleted.' });
            } else {
                res.status(404).json({ Error: 'Game not found or already deleted.' });
            }
        })
        .catch(error => {
            console.error(error);
            res.status(400).json({ Error: 'Error while deleting the game.' });
        });
});

app.listen(PORT, () => {
    console.log(`Server listening on port ${PORT}...`);
});
