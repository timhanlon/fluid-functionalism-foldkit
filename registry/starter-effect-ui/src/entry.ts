import { BrowserHost } from '@effect/ui/html';
import { Effect, Layer } from 'effect';
import { Starter } from './main';
import './fluid/tailwind.css';
import './app.css';

const container = document.getElementById('app');
if (!container) throw new Error('Missing application host');
Layer.launch(Layer.suspend(() => BrowserHost.mount(Starter, {}, container))).pipe(Effect.runFork);
