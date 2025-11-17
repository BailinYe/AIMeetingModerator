import express from 'express';
import crypto from 'crypto';
import { handleError, sanitize } from '../helpers/routing.js';
import { zoomApp } from '../config.js';
import db from '../helpers/database.js';

const router = express.Router();

/*
 * Receives transcription webhooks from the Recall Bot
 * @see https://recallai.readme.io/reference/webhook-reference#real-time-transcription
 */
router.post('/transcription', async (req, res, next) => {
    try {
        sanitize(req);

        if (
            !crypto.timingSafeEqual(
                Buffer.from(req.query.secret, 'utf8'),
                Buffer.from(zoomApp.webhookSecret, 'utf8')
            )
        ) {
            return res.status(401).json({ error: 'Unauthorized' });
        }

        console.log(
            'transcription webhook received: ',
            JSON.stringify(req.body, null, 2)
        );

        // Handle new webhook data structure
        let botId, transcriptData;

        if (req.body.data && req.body.data.bot) {
            // New format from realtime_endpoints
            botId = req.body.data.bot.id;
            transcriptData = {
                speaker: req.body.data.data.participant?.name || 'Unknown',
                words: req.body.data.data.words || [],
                is_final: true,
                participant: req.body.data.data.participant,
            };
        } else if (req.body.data && req.body.data.bot_id) {
            // Old format fallback
            botId = req.body.data.bot_id;
            transcriptData = req.body.data.transcript;
        } else {
            console.log('Unknown webhook format:', req.body);
            return res.status(400).json({ error: 'Invalid webhook format' });
        }

        console.log(`Processing transcript for bot ${botId}:`, transcriptData);

        if (!db.transcripts[botId]) {
            db.transcripts[botId] = [];
        }

        if (transcriptData) {
            db.transcripts[botId].push(transcriptData);
            console.log(
                `Total transcripts for bot ${botId}:`,
                db.transcripts[botId].length
            );
        }
        res.status(200).json({ success: true });
    } catch (e) {
        next(handleError(e));
    }
});

export default router;
