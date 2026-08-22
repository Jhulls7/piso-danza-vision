import './ui/styles.css';
import { AppController } from './app/AppController';

const root = document.querySelector<HTMLElement>('#app');
if (!root) throw new Error('App root not found');

const controller = new AppController(root);
window.addEventListener('beforeunload', () => controller.destroy(), { once: true });
