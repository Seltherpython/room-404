import '@fontsource-variable/fraunces/index.css';
import './ui/style.css';
import { portfolioView } from './ui/portfolioView.js';
import { h, $ } from './ui/dom.js';
const st = document.createElement('style'); st.textContent = 'html,body{overflow:auto;height:auto;user-select:text;-webkit-user-select:text}#pf{max-width:680px;margin:0 auto;padding:clamp(28px,8vw,84px) 22px 70px}.pf h1{font-size:clamp(40px,9vw,68px)}'; document.head.append(st);
$('pf').append(portfolioView({ withQr: false }), h('p', { style: { marginTop: '44px' } }, h('a', { href: './index.html' }, 'This portfolio is also hidden inside a horror game. Go and find it.')));
