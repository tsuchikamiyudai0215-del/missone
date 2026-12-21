// アプリの入り口。ここは基本的に触らなくてよい。
import './style.css';
import { startRouter } from './router.js';

startRouter(document.querySelector('#app'));
