import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const legacyDir = path.join(__dirname, '.old');
const parityDir = path.join(__dirname, 'deployments', 'parity-25');
const fusionDir = path.join(__dirname, 'deployments', 'fusion-preview');

const app = express();
const port = Number(process.env.PORT) || 3000;
const host = '0.0.0.0';

app.use('/v2/fusion-preview', express.static(fusionDir, { dotfiles: 'allow' }));
app.use('/v2', express.static(parityDir, { dotfiles: 'allow' }));
app.use('/legacy', express.static(legacyDir, { dotfiles: 'allow' }));
app.use('/scenario-lab', express.static(__dirname, { dotfiles: 'allow' }));
app.use(express.static(__dirname, { dotfiles: 'allow' }));

app.get('/', (_req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.listen(port, host, () => {
  console.log(`Boids server listening at http://${host}:${port}`);
});
